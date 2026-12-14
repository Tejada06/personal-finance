import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  ne,
  or,
} from "drizzle-orm";
import { getDb } from "@/db";
import {
  accounts,
  categories,
  installmentPlans,
  passkeys,
  recurringTemplates,
  tags,
  transactions,
  transactionTags,
  type Account,
  type Category,
} from "@/db/schema";
import {
  addMonthsToParts,
  calculateStatementPaymentDue,
  computePaymentDueDate,
  computeStatementCycleDate,
  getDaysInMonth,
  getTodayMexicoCity,
} from "./credit-card";
import { syncRecurringTransactions } from "./recurring";

export interface AccountWithBalance extends Account {
  balanceCents: number; // Para débito/efectivo/ahorro: saldo disponible. Para TC: deuda actual total.
  availableCreditCents: number | null;
  currentCycleDate: string | null;
  paymentDueDate: string | null;
  paymentDueCents: number | null;
}

export interface TransactionView {
  id: string;
  accountId: string;
  accountName: string;
  accountType: Account["type"];
  transferAccountId: string | null;
  transferAccountName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  installmentPlanId: string | null;
  installmentNumber: number | null;
  installmentTotal: number | null;
  recurringTemplateId: string | null;
  type: "income" | "expense" | "transfer" | "cc_payment" | "adjustment";
  status: "posted" | "needs_review" | "pending_confirmation";
  amountCents: number;
  originalAmount: string | null;
  originalCurrency: string | null;
  merchantName: string | null;
  description: string | null;
  transactionDate: string;
  statementCycleDate: string | null;
  tags: Array<{ id: string; name: string }>;
}

export async function getAccountsWithBalances(includeArchived = false): Promise<AccountWithBalance[]> {
  const db = getDb();
  const today = getTodayMexicoCity();

  const accountRows = includeArchived
    ? await db.select().from(accounts).orderBy(asc(accounts.createdAt))
    : await db
        .select()
        .from(accounts)
        .where(eq(accounts.isArchived, false))
        .orderBy(asc(accounts.createdAt));

  const activeTxs = await db
    .select({
      id: transactions.id,
      accountId: transactions.accountId,
      transferAccountId: transactions.transferAccountId,
      type: transactions.type,
      status: transactions.status,
      amountCents: transactions.amountCents,
      statementCycleDate: transactions.statementCycleDate,
    })
    .from(transactions)
    .where(ne(transactions.status, "pending_confirmation"));

  return accountRows.map((acc) => {
    if (acc.type === "credit_card") {
      let debtCents = acc.initialBalanceCents;
      const currentCycleDate = acc.cutoffDay
        ? computeStatementCycleDate(today, acc.cutoffDay)
        : null;
      const paymentDueDate =
        currentCycleDate && acc.cutoffDay && acc.paymentDueDay
          ? computePaymentDueDate(currentCycleDate, acc.cutoffDay, acc.paymentDueDay)
          : null;

      const cycleTxs: Array<{
        type: "income" | "expense" | "transfer" | "cc_payment" | "adjustment";
        status: "posted" | "needs_review" | "pending_confirmation";
        amountCents: number;
      }> = [];

      for (const tx of activeTxs) {
        const isSource = tx.accountId === acc.id;
        const isTarget = tx.transferAccountId === acc.id;
        if (!isSource && !isTarget) continue;

        if (isSource && tx.type === "expense") {
          debtCents += tx.amountCents;
        } else if (isSource && tx.type === "income") {
          debtCents -= tx.amountCents;
        } else if (isSource && tx.type === "adjustment") {
          debtCents += tx.amountCents;
        } else if (
          isTarget &&
          (tx.type === "cc_payment" || tx.type === "transfer")
        ) {
          debtCents -= tx.amountCents;
        }

        if (currentCycleDate && tx.statementCycleDate === currentCycleDate) {
          if (isTarget && (tx.type === "cc_payment" || tx.type === "transfer")) {
            cycleTxs.push({
              type: "cc_payment",
              status: tx.status,
              amountCents: tx.amountCents,
            });
          } else if (isSource && tx.type !== "adjustment") {
            cycleTxs.push({
              type: tx.type,
              status: tx.status,
              amountCents: tx.amountCents,
            });
          }
        }
      }

      const paymentDueCents = currentCycleDate
        ? calculateStatementPaymentDue(cycleTxs)
        : null;
      const availableCreditCents =
        acc.creditLimitCents !== null ? acc.creditLimitCents - debtCents : null;

      return {
        ...acc,
        balanceCents: debtCents,
        availableCreditCents,
        currentCycleDate,
        paymentDueDate,
        paymentDueCents,
      };
    }

    // Débito, efectivo, ahorro
    let balanceCents = acc.initialBalanceCents;
    for (const tx of activeTxs) {
      if (tx.accountId === acc.id) {
        if (tx.type === "income" || tx.type === "adjustment") {
          balanceCents += tx.amountCents;
        } else if (
          tx.type === "expense" ||
          tx.type === "transfer" ||
          tx.type === "cc_payment"
        ) {
          balanceCents -= tx.amountCents;
        }
      }
      if (tx.transferAccountId === acc.id) {
        if (tx.type === "transfer" || tx.type === "cc_payment") {
          balanceCents += tx.amountCents;
        }
      }
    }

    return {
      ...acc,
      balanceCents,
      availableCreditCents: null,
      currentCycleDate: null,
      paymentDueDate: null,
      paymentDueCents: null,
    };
  });
}

async function hydrateTransactions(
  rows: Array<typeof transactions.$inferSelect>
): Promise<TransactionView[]> {
  if (rows.length === 0) return [];

  const db = getDb();
  const txIds = rows.map((r) => r.id);

  const [allAccounts, allCategories, allPlans, relTags, allTags] =
    await Promise.all([
      db.select().from(accounts),
      db.select().from(categories),
      db.select().from(installmentPlans),
      db
        .select()
        .from(transactionTags)
        .where(inArray(transactionTags.transactionId, txIds)),
      db.select().from(tags),
    ]);

  const accMap = new Map(allAccounts.map((a) => [a.id, a]));
  const catMap = new Map(allCategories.map((c) => [c.id, c]));
  const planMap = new Map(allPlans.map((p) => [p.id, p]));
  const tagMap = new Map(allTags.map((t) => [t.id, t]));

  const txTagMap = new Map<string, Array<{ id: string; name: string }>>();
  for (const rel of relTags) {
    const tag = tagMap.get(rel.tagId);
    if (!tag) continue;
    const list = txTagMap.get(rel.transactionId) ?? [];
    list.push({ id: tag.id, name: tag.name });
    txTagMap.set(rel.transactionId, list);
  }

  return rows.map((tx) => {
    const acc = accMap.get(tx.accountId);
    const transferAcc = tx.transferAccountId
      ? accMap.get(tx.transferAccountId)
      : undefined;
    const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
    const plan = tx.installmentPlanId
      ? planMap.get(tx.installmentPlanId)
      : undefined;

    return {
      id: tx.id,
      accountId: tx.accountId,
      accountName: acc?.name ?? "Cuenta",
      accountType: acc?.type ?? "debit",
      transferAccountId: tx.transferAccountId,
      transferAccountName: transferAcc?.name ?? null,
      categoryId: tx.categoryId,
      categoryName: cat?.name ?? null,
      categoryColor: cat?.color ?? null,
      installmentPlanId: tx.installmentPlanId,
      installmentNumber: tx.installmentNumber,
      installmentTotal: plan?.totalInstallments ?? null,
      recurringTemplateId: tx.recurringTemplateId,
      type: tx.type,
      status: tx.status,
      amountCents: tx.amountCents,
      originalAmount: tx.originalAmount,
      originalCurrency: tx.originalCurrency,
      merchantName: tx.merchantName,
      description: tx.description,
      transactionDate: tx.transactionDate,
      statementCycleDate: tx.statementCycleDate,
      tags: txTagMap.get(tx.id) ?? [],
    };
  });
}

export async function getQuickCaptureMetadata(): Promise<{
  accounts: AccountWithBalance[];
  categories: Category[];
  tags: Array<{ id: string; name: string }>;
  inboxCount: number;
}> {
  const db = getDb();
  const [accountsWithBal, allCategories, allTags, pendingRows] =
    await Promise.all([
      getAccountsWithBalances(false),
      db
        .select()
        .from(categories)
        .orderBy(asc(categories.type), asc(categories.sortOrder)),
      db.select().from(tags).orderBy(asc(tags.name)),
      db
        .select({ id: transactions.id })
        .from(transactions)
        .where(
          or(
            eq(transactions.status, "needs_review"),
            eq(transactions.status, "pending_confirmation")
          )
        ),
    ]);

  return {
    accounts: accountsWithBal,
    categories: allCategories,
    tags: allTags,
    inboxCount: pendingRows.length,
  };
}

export async function getDashboardData() {
  const db = getDb();
  await syncRecurringTransactions(db);

  const [accountsWithBal, recentRaw, pendingRaw] = await Promise.all([
    getAccountsWithBalances(false),
    db
      .select()
      .from(transactions)
      .where(ne(transactions.status, "pending_confirmation"))
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
      .limit(12),
    db
      .select({ status: transactions.status })
      .from(transactions)
      .where(
        or(
          eq(transactions.status, "needs_review"),
          eq(transactions.status, "pending_confirmation")
        )
      ),
  ]);

  const liquidAccounts = accountsWithBal.filter((a) => a.type !== "credit_card");
  const creditCards = accountsWithBal.filter((a) => a.type === "credit_card");

  const totalLiquidCents = liquidAccounts.reduce(
    (sum, a) => sum + a.balanceCents,
    0
  );
  const totalCreditDebtCents = creditCards.reduce(
    (sum, a) => sum + a.balanceCents,
    0
  );

  const needsReviewCount = pendingRaw.filter(
    (r) => r.status === "needs_review"
  ).length;
  const pendingConfirmationCount = pendingRaw.filter(
    (r) => r.status === "pending_confirmation"
  ).length;

  const recentTransactions = await hydrateTransactions(recentRaw);

  return {
    totalLiquidCents,
    totalCreditDebtCents,
    liquidAccounts,
    creditCards,
    needsReviewCount,
    pendingConfirmationCount,
    recentTransactions,
  };
}

export async function getInboxData() {
  const db = getDb();
  await syncRecurringTransactions(db);

  const [needsReviewRaw, pendingConfRaw, allCategories] = await Promise.all([
    db
      .select()
      .from(transactions)
      .where(eq(transactions.status, "needs_review"))
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt)),
    db
      .select()
      .from(transactions)
      .where(eq(transactions.status, "pending_confirmation"))
      .orderBy(asc(transactions.transactionDate)),
    db
      .select()
      .from(categories)
      .orderBy(asc(categories.type), asc(categories.sortOrder)),
  ]);

  const [needsReview, pendingConfirmation] = await Promise.all([
    hydrateTransactions(needsReviewRaw),
    hydrateTransactions(pendingConfRaw),
  ]);

  return {
    needsReview,
    pendingConfirmation,
    categories: allCategories,
  };
}

export interface ActiveInstallmentPlanView {
  id: string;
  accountId: string;
  accountName: string;
  categoryName: string;
  description: string;
  merchantName: string | null;
  totalAmountCents: number;
  totalInstallments: number;
  startDate: string;
  paidInstallments: number;
  remainingAmountCents: number;
  monthlyAmountCents: number;
}

export async function getActiveInstallmentPlans(): Promise<
  ActiveInstallmentPlanView[]
> {
  const db = getDb();
  const today = getTodayMexicoCity();

  const [plans, allAccounts, allCategories, planTxs] = await Promise.all([
    db
      .select()
      .from(installmentPlans)
      .where(eq(installmentPlans.status, "active"))
      .orderBy(desc(installmentPlans.createdAt)),
    db.select().from(accounts),
    db.select().from(categories),
    db
      .select()
      .from(transactions)
      .where(eq(transactions.type, "expense")),
  ]);

  const accMap = new Map(allAccounts.map((a) => [a.id, a]));
  const catMap = new Map(allCategories.map((c) => [c.id, c]));

  return plans.map((plan) => {
    const slices = planTxs.filter((t) => t.installmentPlanId === plan.id);
    const paidSlices = slices.filter(
      (s) => s.transactionDate <= today && s.status !== "pending_confirmation"
    );
    const remainingAmountCents = slices
      .filter((s) => s.transactionDate > today)
      .reduce((sum, s) => sum + s.amountCents, 0);

    return {
      id: plan.id,
      accountId: plan.accountId,
      accountName: accMap.get(plan.accountId)?.name ?? "Tarjeta",
      categoryName: catMap.get(plan.categoryId)?.name ?? "Sin categoría",
      description: plan.description,
      merchantName: plan.merchantName,
      totalAmountCents: plan.totalAmountCents,
      totalInstallments: plan.totalInstallments,
      startDate: plan.startDate,
      paidInstallments: paidSlices.length,
      remainingAmountCents,
      monthlyAmountCents: Math.floor(
        plan.totalAmountCents / plan.totalInstallments
      ),
    };
  });
}

export async function getMonthlyReportData(
  yearMonth: string,
  tagFilterIds: string[] = []
) {
  const db = getDb();
  const [yearStr, monthStr] = yearMonth.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const startDate = `${yearMonth}-01`;
  const endDate = `${yearMonth}-${String(getDaysInMonth(year, month)).padStart(2, "0")}`;

  const [monthRaw, allCategories, allTags] = await Promise.all([
    db
      .select()
      .from(transactions)
      .where(
        and(
          gte(transactions.transactionDate, startDate),
          lte(transactions.transactionDate, endDate),
          ne(transactions.status, "pending_confirmation")
        )
      )
      .orderBy(desc(transactions.transactionDate)),
    db.select().from(categories),
    db.select().from(tags).orderBy(asc(tags.name)),
  ]);

  let hydrated = await hydrateTransactions(monthRaw);

  if (tagFilterIds.length > 0) {
    const tagSet = new Set(tagFilterIds);
    hydrated = hydrated.filter((tx) =>
      tx.tags.some((t) => tagSet.has(t.id))
    );
  }

  let totalIncomeCents = 0;
  let totalExpenseCents = 0;
  const catBudgetMap = new Map(
    allCategories.map((c) => [c.id, c.monthlyBudgetCents ?? null])
  );
  const expenseByCategory = new Map<
    string,
    {
      categoryId: string;
      name: string;
      color: string;
      amountCents: number;
      monthlyBudgetCents: number | null;
    }
  >();
  const incomeByCategory = new Map<
    string,
    { categoryId: string; name: string; color: string; amountCents: number }
  >();

  for (const tx of hydrated) {
    if (
      tx.type === "transfer" ||
      tx.type === "cc_payment" ||
      tx.type === "adjustment"
    ) {
      continue;
    }

    const catKey = tx.categoryId ?? "uncategorized";
    const catName = tx.categoryName ?? "Sin categoría";
    const catColor = tx.categoryColor ?? "#71717a";

    if (tx.type === "income") {
      totalIncomeCents += tx.amountCents;
      const current = incomeByCategory.get(catKey) ?? {
        categoryId: catKey,
        name: catName,
        color: catColor,
        amountCents: 0,
      };
      current.amountCents += tx.amountCents;
      incomeByCategory.set(catKey, current);
    } else if (tx.type === "expense") {
      totalExpenseCents += tx.amountCents;
      const current = expenseByCategory.get(catKey) ?? {
        categoryId: catKey,
        name: catName,
        color: catColor,
        amountCents: 0,
        monthlyBudgetCents: catBudgetMap.get(catKey) ?? null,
      };
      current.amountCents += tx.amountCents;
      expenseByCategory.set(catKey, current);
    }
  }

  // Tendencia de últimos 6 meses para gráfica comparativa
  const sixMonthsStart = addMonthsToParts(year, month, -5);
  const trendStart = `${sixMonthsStart.year}-${String(sixMonthsStart.month).padStart(2, "0")}-01`;
  const trendRows = await db
    .select({
      type: transactions.type,
      amountCents: transactions.amountCents,
      transactionDate: transactions.transactionDate,
    })
    .from(transactions)
    .where(
      and(
        gte(transactions.transactionDate, trendStart),
        lte(transactions.transactionDate, endDate),
        ne(transactions.status, "pending_confirmation")
      )
    );

  const trendMap = new Map<
    string,
    { month: string; income: number; expense: number }
  >();
  for (let offset = -5; offset <= 0; offset++) {
    const p = addMonthsToParts(year, month, offset);
    const key = `${p.year}-${String(p.month).padStart(2, "0")}`;
    trendMap.set(key, { month: key, income: 0, expense: 0 });
  }

  for (const row of trendRows) {
    const key = row.transactionDate.slice(0, 7);
    const entry = trendMap.get(key);
    if (!entry) continue;
    if (row.type === "income") entry.income += row.amountCents / 100;
    else if (row.type === "expense") entry.expense += row.amountCents / 100;
  }

  return {
    yearMonth,
    totalIncomeCents,
    totalExpenseCents,
    netCents: totalIncomeCents - totalExpenseCents,
    expenseBreakdown: Array.from(expenseByCategory.values()).sort(
      (a, b) => b.amountCents - a.amountCents
    ),
    incomeBreakdown: Array.from(incomeByCategory.values()).sort(
      (a, b) => b.amountCents - a.amountCents
    ),
    monthlyTrend: Array.from(trendMap.values()),
    transactions: hydrated,
    allCategories,
    allTags,
  };
}

export async function getAccountHistoryData() {
  const db = getDb();
  const [recentRaw, allTags] = await Promise.all([
    db
      .select()
      .from(transactions)
      .where(ne(transactions.status, "pending_confirmation"))
      .orderBy(desc(transactions.transactionDate), desc(transactions.createdAt))
      .limit(150),
    db.select().from(tags).orderBy(asc(tags.name)),
  ]);

  const items = await hydrateTransactions(recentRaw);
  return { transactions: items, tags: allTags };
}

export async function getSettingsData() {
  const db = getDb();
  const [allCategories, allRecurring, allPasskeys, allAccounts] =
    await Promise.all([
      db
        .select()
        .from(categories)
        .orderBy(asc(categories.type), asc(categories.sortOrder)),
      db
        .select()
        .from(recurringTemplates)
        .orderBy(asc(recurringTemplates.nextDueDate)),
      db
        .select({
          id: passkeys.id,
          deviceName: passkeys.deviceName,
          createdAt: passkeys.createdAt,
        })
        .from(passkeys)
        .orderBy(desc(passkeys.createdAt)),
      db
        .select()
        .from(accounts)
        .where(eq(accounts.isArchived, false))
        .orderBy(asc(accounts.createdAt)),
    ]);

  return {
    categories: allCategories,
    recurringTemplates: allRecurring,
    passkeys: allPasskeys,
    accounts: allAccounts,
  };
}

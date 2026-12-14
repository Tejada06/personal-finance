"use server";

import { revalidatePath } from "next/cache";
import { and, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  accounts,
  categories,
  installmentPlans,
  tags,
  transactions,
  transactionTags,
} from "@/db/schema";
import { requireSession } from "@/lib/auth/require-session";
import {
  buildInstallmentSchedule,
  computeStatementCycleDate,
  getTodayMexicoCity,
} from "@/lib/finance/credit-card";
import { normalizeMerchant } from "@/lib/finance/merchant";
import { parseMxnToCents } from "@/lib/finance/money";

const createTxSchema = z.object({
  accountId: z.string().uuid(),
  transferAccountId: z.string().uuid().optional().nullable(),
  categoryId: z.string().uuid().optional().nullable(),
  type: z.enum(["income", "expense", "transfer", "cc_payment"]),
  amount: z.string().min(1),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  merchantName: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(240).optional().nullable(),
  installments: z.number().int().min(2).max(48).optional().nullable(),
  originalAmount: z.string().optional().nullable(),
  originalCurrency: z.string().trim().length(3).optional().nullable(),
  tagNames: z.array(z.string().trim().min(1).max(40)).optional(),
});

async function resolveTagIds(
  txDb: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  tagNames: string[]
): Promise<string[]> {
  const uniqueNames = Array.from(
    new Set(tagNames.map((n) => n.trim().toLowerCase()).filter(Boolean))
  );
  if (uniqueNames.length === 0) return [];

  const existing = await txDb
    .select()
    .from(tags)
    .where(inArray(tags.name, uniqueNames));
  const existingMap = new Map(existing.map((t) => [t.name, t.id]));

  const ids: string[] = [];
  for (const name of uniqueNames) {
    const found = existingMap.get(name);
    if (found) {
      ids.push(found);
    } else {
      const [inserted] = await txDb
        .insert(tags)
        .values({ name })
        .onConflictDoNothing({ target: tags.name })
        .returning({ id: tags.id });
      if (inserted) {
        ids.push(inserted.id);
      } else {
        const [retry] = await txDb
          .select({ id: tags.id })
          .from(tags)
          .where(eq(tags.name, name))
          .limit(1);
        if (retry) ids.push(retry.id);
      }
    }
  }
  return ids;
}

export async function createTransactionAction(
  input: z.infer<typeof createTxSchema>
) {
  await requireSession();
  const data = createTxSchema.parse(input);
  const db = getDb();

  const amountCents = parseMxnToCents(data.amount);
  if (amountCents <= 0) {
    throw new Error("El monto debe ser mayor a cero");
  }

  const txDate = data.transactionDate ?? getTodayMexicoCity();
  const [account] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.id, data.accountId))
    .limit(1);

  if (!account) {
    throw new Error("Cuenta no encontrada");
  }

  if (
    (data.type === "transfer" || data.type === "cc_payment") &&
    (!data.transferAccountId || data.transferAccountId === data.accountId)
  ) {
    throw new Error("Selecciona una cuenta destino válida");
  }

  const merchantNormalized = data.merchantName
    ? normalizeMerchant(data.merchantName)
    : null;

  // Caso 1: Compra a Meses Sin Intereses (MSI)
  if (
    data.type === "expense" &&
    account.type === "credit_card" &&
    data.installments &&
    data.installments >= 2
  ) {
    const cutoffDay = account.cutoffDay ?? 1;
    let categoryId = data.categoryId ?? null;
    if (!categoryId) {
      const [fallbackCat] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.type, "expense"))
        .limit(1);
      if (!fallbackCat) {
        throw new Error("Crea al menos una categoría de gasto antes de usar MSI");
      }
      categoryId = fallbackCat.id;
    }

    const schedule = buildInstallmentSchedule({
      totalAmountCents: amountCents,
      totalInstallments: data.installments,
      startDate: txDate,
      cutoffDay,
    });

    await db.transaction(async (tx) => {
      const [plan] = await tx
        .insert(installmentPlans)
        .values({
          accountId: account.id,
          categoryId,
          description:
            data.description || data.merchantName || `Compra ${data.installments} MSI`,
          merchantName: data.merchantName || null,
          totalAmountCents: amountCents,
          totalInstallments: data.installments!,
          startDate: txDate,
        })
        .returning({ id: installmentPlans.id });

      const tagIds = await resolveTagIds(tx, data.tagNames ?? []);

      for (const slice of schedule) {
        const [createdTx] = await tx
          .insert(transactions)
          .values({
            accountId: account.id,
            categoryId,
            installmentPlanId: plan.id,
            installmentNumber: slice.installmentNumber,
            type: "expense",
            status: "posted",
            amountCents: slice.amountCents,
            originalAmount: data.originalAmount || null,
            originalCurrency: data.originalCurrency
              ? data.originalCurrency.toUpperCase()
              : null,
            merchantName: data.merchantName || null,
            merchantNormalized,
            description: `${data.description || data.merchantName || "MSI"} (${slice.installmentNumber}/${data.installments})`,
            transactionDate: slice.transactionDate,
            statementCycleDate: slice.statementCycleDate,
          })
          .returning({ id: transactions.id });

        if (slice.installmentNumber === 1 && tagIds.length > 0) {
          await tx.insert(transactionTags).values(
            tagIds.map((tagId) => ({
              transactionId: createdTx.id,
              tagId,
            }))
          );
        }
      }
    });
  } else {
    // Caso 2: Movimiento normal o transferencia / pago de tarjeta
    let statementCycleDate: string | null = null;
    if (account.type === "credit_card" && account.cutoffDay) {
      statementCycleDate = computeStatementCycleDate(txDate, account.cutoffDay);
    } else if (data.type === "cc_payment" && data.transferAccountId) {
      const [targetCard] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.id, data.transferAccountId))
        .limit(1);
      if (targetCard?.type === "credit_card" && targetCard.cutoffDay) {
        statementCycleDate = computeStatementCycleDate(
          txDate,
          targetCard.cutoffDay
        );
      }
    }

    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(transactions)
        .values({
          accountId: account.id,
          transferAccountId: data.transferAccountId || null,
          categoryId:
            data.type === "transfer" || data.type === "cc_payment"
              ? null
              : (data.categoryId || null),
          type: data.type,
          status: "posted",
          amountCents,
          originalAmount: data.originalAmount || null,
          originalCurrency: data.originalCurrency
            ? data.originalCurrency.toUpperCase()
            : null,
          merchantName: data.merchantName || null,
          merchantNormalized,
          description: data.description || data.merchantName || null,
          transactionDate: txDate,
          statementCycleDate,
        })
        .returning({ id: transactions.id });

      const tagIds = await resolveTagIds(tx, data.tagNames ?? []);
      if (tagIds.length > 0) {
        await tx.insert(transactionTags).values(
          tagIds.map((tagId) => ({
            transactionId: created.id,
            tagId,
          }))
        );
      }
    });
  }

  revalidatePath("/");
  revalidatePath("/inbox");
  revalidatePath("/accounts");
  revalidatePath("/reports");
}

export async function approveReviewTransactionAction(input: {
  id: string;
  categoryId: string | null;
  description?: string | null;
}) {
  await requireSession();
  const db = getDb();

  await db
    .update(transactions)
    .set({
      categoryId: input.categoryId,
      description: input.description ?? undefined,
      status: "posted",
      updatedAt: new Date(),
    })
    .where(eq(transactions.id, input.id));

  revalidatePath("/");
  revalidatePath("/inbox");
  revalidatePath("/reports");
}

export async function convertTransactionToMsiAction(input: {
  transactionId: string;
  installments: number;
  categoryId?: string | null;
}) {
  await requireSession();
  const installments = z.number().int().min(2).max(48).parse(input.installments);
  const db = getDb();

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(transactions)
      .where(eq(transactions.id, input.transactionId))
      .limit(1);

    if (!existing) {
      throw new Error("Movimiento no encontrado");
    }
    if (existing.installmentPlanId) {
      throw new Error("Este movimiento ya pertenece a un plan MSI");
    }
    if (existing.type !== "expense") {
      throw new Error("Solo los gastos pueden convertirse a MSI");
    }

    const [account] = await tx
      .select()
      .from(accounts)
      .where(eq(accounts.id, existing.accountId))
      .limit(1);

    if (!account || account.type !== "credit_card") {
      throw new Error("El movimiento debe pertenecer a una tarjeta de crédito");
    }

    let categoryId = input.categoryId ?? existing.categoryId;
    if (!categoryId) {
      const [fallbackCat] = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.type, "expense"))
        .limit(1);
      if (!fallbackCat) {
        throw new Error("No hay categorías de gasto disponibles");
      }
      categoryId = fallbackCat.id;
    }

    const cutoffDay = account.cutoffDay ?? 1;
    const schedule = buildInstallmentSchedule({
      totalAmountCents: existing.amountCents,
      totalInstallments: installments,
      startDate: existing.transactionDate,
      cutoffDay,
    });

    const baseDesc =
      existing.description || existing.merchantName || "Compra a MSI";

    const [plan] = await tx
      .insert(installmentPlans)
      .values({
        accountId: account.id,
        categoryId,
        description: baseDesc,
        merchantName: existing.merchantName,
        totalAmountCents: existing.amountCents,
        totalInstallments: installments,
        startDate: existing.transactionDate,
      })
      .returning({ id: installmentPlans.id });

    const first = schedule[0];
    await tx
      .update(transactions)
      .set({
        categoryId,
        installmentPlanId: plan.id,
        installmentNumber: 1,
        status: "posted",
        amountCents: first.amountCents,
        description: `${baseDesc} (1/${installments})`,
        statementCycleDate: first.statementCycleDate,
        updatedAt: new Date(),
      })
      .where(eq(transactions.id, existing.id));

    for (const slice of schedule.slice(1)) {
      await tx.insert(transactions).values({
        accountId: account.id,
        categoryId,
        installmentPlanId: plan.id,
        installmentNumber: slice.installmentNumber,
        type: "expense",
        status: "posted",
        amountCents: slice.amountCents,
        merchantName: existing.merchantName,
        merchantNormalized: existing.merchantNormalized,
        description: `${baseDesc} (${slice.installmentNumber}/${installments})`,
        transactionDate: slice.transactionDate,
        statementCycleDate: slice.statementCycleDate,
      });
    }
  });

  revalidatePath("/");
  revalidatePath("/inbox");
  revalidatePath("/accounts");
  revalidatePath("/reports");
}

export async function confirmRecurringTransactionAction(input: {
  id: string;
  amount: string;
}) {
  await requireSession();
  const amountCents = parseMxnToCents(input.amount);
  if (amountCents <= 0) {
    throw new Error("El monto debe ser mayor a cero");
  }

  const db = getDb();
  await db
    .update(transactions)
    .set({
      amountCents,
      status: "posted",
      updatedAt: new Date(),
    })
    .where(eq(transactions.id, input.id));

  revalidatePath("/");
  revalidatePath("/inbox");
  revalidatePath("/accounts");
  revalidatePath("/reports");
}

export async function deleteTransactionAction(id: string) {
  await requireSession();
  const db = getDb();

  const [existing] = await db
    .select({ installmentPlanId: transactions.installmentPlanId })
    .from(transactions)
    .where(eq(transactions.id, id))
    .limit(1);

  if (!existing) return;

  if (existing.installmentPlanId) {
    await db
      .delete(installmentPlans)
      .where(eq(installmentPlans.id, existing.installmentPlanId));
  } else {
    await db.delete(transactions).where(eq(transactions.id, id));
  }

  revalidatePath("/");
  revalidatePath("/inbox");
  revalidatePath("/accounts");
  revalidatePath("/reports");
}

export async function adjustAccountBalanceAction(input: {
  accountId: string;
  currentDisplayedBalanceCents: number;
  realBalance: string;
  note?: string | null;
}) {
  await requireSession();
  const realBalanceCents = parseMxnToCents(input.realBalance);
  const deltaCents = realBalanceCents - input.currentDisplayedBalanceCents;
  if (deltaCents === 0) return;

  const db = getDb();
  const today = getTodayMexicoCity();

  await db.insert(transactions).values({
    accountId: input.accountId,
    type: "adjustment",
    status: "posted",
    amountCents: deltaCents,
    description: input.note?.trim() || "Ajuste rápido de saldo real",
    transactionDate: today,
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/reports");
}

export async function settleInstallmentPlanEarlyAction(planId: string) {
  await requireSession();
  const db = getDb();
  const today = getTodayMexicoCity();

  await db.transaction(async (tx) => {
    const [plan] = await tx
      .select()
      .from(installmentPlans)
      .where(eq(installmentPlans.id, planId))
      .limit(1);

    if (!plan) {
      throw new Error("Plan MSI no encontrado");
    }

    await tx
      .update(installmentPlans)
      .set({ status: "cancelled_early" })
      .where(eq(installmentPlans.id, planId));

    await tx
      .delete(transactions)
      .where(
        and(
          eq(transactions.installmentPlanId, planId),
          gt(transactions.transactionDate, today)
        )
      );
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/reports");
}

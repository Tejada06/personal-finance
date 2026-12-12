import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import {
  accounts,
  categories,
  installmentPlans,
  recurringTemplates,
  tags,
  transactions,
  transactionTags,
} from "@/db/schema";
import { isAuthenticated } from "@/lib/auth/require-session";
import { getTodayMexicoCity } from "@/lib/finance/credit-card";
import {
  buildFullJsonBackup,
  transactionsToCsv,
  type ExportTransactionRow,
} from "@/lib/finance/export";

export async function GET(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const format = request.nextUrl.searchParams.get("format") ?? "csv";
  const db = getDb();
  const today = getTodayMexicoCity();

  const [
    allAccounts,
    allCategories,
    allTags,
    allPlans,
    allRecurring,
    allTransactions,
    allTxTags,
  ] = await Promise.all([
    db.select().from(accounts),
    db.select().from(categories),
    db.select().from(tags),
    db.select().from(installmentPlans),
    db.select().from(recurringTemplates),
    db.select().from(transactions).orderBy(desc(transactions.transactionDate)),
    db.select().from(transactionTags),
  ]);

  if (format === "json") {
    const jsonContent = buildFullJsonBackup({
      accounts: allAccounts,
      categories: allCategories,
      tags: allTags,
      installmentPlans: allPlans,
      recurringTemplates: allRecurring,
      transactions: allTransactions,
      transactionTags: allTxTags,
    });

    return new NextResponse(jsonContent, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="finanzas-backup-${today}.json"`,
      },
    });
  }

  const accountMap = new Map(allAccounts.map((a) => [a.id, a.name]));
  const categoryMap = new Map(allCategories.map((c) => [c.id, c.name]));
  const tagMap = new Map(allTags.map((t) => [t.id, t.name]));

  const txTagsMap = new Map<string, string[]>();
  for (const rel of allTxTags) {
    const tagName = tagMap.get(rel.tagId);
    if (!tagName) continue;
    const list = txTagsMap.get(rel.transactionId) ?? [];
    list.push(tagName);
    txTagsMap.set(rel.transactionId, list);
  }

  const rows: ExportTransactionRow[] = allTransactions.map((tx) => ({
    id: tx.id,
    transactionDate: tx.transactionDate,
    statementCycleDate: tx.statementCycleDate,
    type: tx.type,
    status: tx.status,
    accountName: accountMap.get(tx.accountId) ?? "Desconocida",
    transferAccountName: tx.transferAccountId
      ? (accountMap.get(tx.transferAccountId) ?? null)
      : null,
    categoryName: tx.categoryId ? (categoryMap.get(tx.categoryId) ?? null) : null,
    amountCents: tx.amountCents,
    originalAmount: tx.originalAmount,
    originalCurrency: tx.originalCurrency,
    merchantName: tx.merchantName,
    description: tx.description,
    installmentPlanId: tx.installmentPlanId,
    installmentNumber: tx.installmentNumber,
    tags: txTagsMap.get(tx.id) ?? [],
  }));

  const csvContent = transactionsToCsv(rows);

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="finanzas-movimientos-${today}.csv"`,
    },
  });
}

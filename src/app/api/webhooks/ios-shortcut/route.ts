import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, gte, ilike } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { accounts, transactions } from "@/db/schema";
import { constantTimeTokenEqual } from "@/lib/auth/password";
import {
  computeStatementCycleDate,
  getTodayMexicoCity,
} from "@/lib/finance/credit-card";
import {
  computeWebhookFingerprint,
  findLastCategoryForMerchant,
  normalizeMerchant,
} from "@/lib/finance/merchant";
import { parseMxnToCents } from "@/lib/finance/money";

const shortcutPayloadSchema = z.object({
  amount: z.union([z.number().positive(), z.string().min(1)]),
  merchant: z.string().trim().min(1).max(160),
  cardAlias: z.string().trim().max(80).optional(),
  note: z.string().trim().max(240).optional(),
  currency: z.string().trim().length(3).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

const DEDUP_WINDOW_MS = 30_000;

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  const expectedSecret =
    process.env.WEBHOOK_SECRET || process.env.IOS_SHORTCUT_TOKEN;
  if (!constantTimeTokenEqual(token, expectedSecret)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const parsed = shortcutPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload inválido", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  let amountCents: number;
  try {
    amountCents = parseMxnToCents(parsed.data.amount);
  } catch {
    return NextResponse.json({ error: "Monto inválido" }, { status: 400 });
  }

  if (amountCents <= 0) {
    return NextResponse.json(
      { error: "El monto debe ser mayor a 0" },
      { status: 400 }
    );
  }

  const db = getDb();
  const { merchant, cardAlias, note, currency, date } = parsed.data;
  const txDate = date ?? getTodayMexicoCity();
  const merchantNormalized = normalizeMerchant(merchant);
  const dedupFingerprint = computeWebhookFingerprint(
    amountCents,
    merchantNormalized,
    cardAlias
  );

  // Deduplicación de 30 segundos
  const windowStart = new Date(Date.now() - DEDUP_WINDOW_MS);
  const [recentDup] = await db
    .select({
      id: transactions.id,
      status: transactions.status,
      accountId: transactions.accountId,
      categoryId: transactions.categoryId,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.dedupFingerprint, dedupFingerprint),
        gte(transactions.createdAt, windowStart)
      )
    )
    .orderBy(desc(transactions.createdAt))
    .limit(1);

  if (recentDup) {
    return NextResponse.json(
      { ok: true, deduplicated: true, transaction: recentDup },
      { status: 200 }
    );
  }

  // Resolver cuenta por alias o por bandera default
  let targetAccount = cardAlias
    ? (
        await db
          .select()
          .from(accounts)
          .where(
            and(
              eq(accounts.isArchived, false),
              ilike(accounts.shortcutAlias, cardAlias)
            )
          )
          .limit(1)
      )[0]
    : undefined;

  if (!targetAccount) {
    targetAccount = (
      await db
        .select()
        .from(accounts)
        .where(
          and(
            eq(accounts.isArchived, false),
            eq(accounts.isDefaultShortcut, true)
          )
        )
        .limit(1)
    )[0];
  }

  if (!targetAccount) {
    targetAccount = (
      await db
        .select()
        .from(accounts)
        .where(eq(accounts.isArchived, false))
        .limit(1)
    )[0];
  }

  if (!targetAccount) {
    return NextResponse.json(
      { error: "No existe ninguna cuenta activa registrada" },
      { status: 422 }
    );
  }

  const suggestedCategoryId = await findLastCategoryForMerchant(
    db,
    merchantNormalized
  );

  const statementCycleDate =
    targetAccount.type === "credit_card" && targetAccount.cutoffDay
      ? computeStatementCycleDate(txDate, targetAccount.cutoffDay)
      : null;

  const upperCurrency = currency ? currency.toUpperCase() : null;
  const isForeign = upperCurrency && upperCurrency !== "MXN";

  const [created] = await db
    .insert(transactions)
    .values({
      accountId: targetAccount.id,
      categoryId: suggestedCategoryId,
      type: "expense",
      status: "needs_review",
      amountCents,
      originalAmount: isForeign ? (amountCents / 100).toFixed(2) : null,
      originalCurrency: isForeign ? upperCurrency : null,
      merchantName: merchant,
      merchantNormalized,
      description: note || merchant,
      dedupFingerprint,
      transactionDate: txDate,
      statementCycleDate,
    })
    .returning({
      id: transactions.id,
      status: transactions.status,
      accountId: transactions.accountId,
      categoryId: transactions.categoryId,
    });

  return NextResponse.json(
    {
      ok: true,
      deduplicated: false,
      transaction: created,
      accountName: targetAccount.name,
    },
    { status: 201 }
  );
}

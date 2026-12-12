"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { requireSession } from "@/lib/auth/require-session";
import { parseMxnToCents } from "@/lib/finance/money";

const accountSchema = z.object({
  name: z.string().trim().min(1, "Nombre requerido").max(60),
  type: z.enum(["debit", "cash", "savings", "credit_card"]),
  initialBalance: z.string().default("0"),
  creditLimit: z.string().optional(),
  cutoffDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
  paymentDueDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
  shortcutAlias: z.string().trim().max(50).optional().nullable(),
  isDefaultShortcut: z.boolean().optional(),
});

export async function createAccountAction(input: z.infer<typeof accountSchema>) {
  await requireSession();
  const data = accountSchema.parse(input);
  const db = getDb();

  const initialBalanceCents = parseMxnToCents(data.initialBalance || "0");
  const creditLimitCents =
    data.type === "credit_card" && data.creditLimit
      ? parseMxnToCents(data.creditLimit)
      : null;

  const alias = data.shortcutAlias ? data.shortcutAlias.trim() : null;

  await db.transaction(async (tx) => {
    if (data.isDefaultShortcut) {
      await tx.update(accounts).set({ isDefaultShortcut: false });
    }

    await tx.insert(accounts).values({
      name: data.name,
      type: data.type,
      initialBalanceCents,
      creditLimitCents,
      cutoffDay: data.type === "credit_card" ? (data.cutoffDay ?? 1) : null,
      paymentDueDay:
        data.type === "credit_card" ? (data.paymentDueDay ?? 20) : null,
      shortcutAlias: alias || null,
      isDefaultShortcut: Boolean(data.isDefaultShortcut),
    });
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/settings");
}

export async function updateAccountAction(
  id: string,
  input: z.infer<typeof accountSchema>
) {
  await requireSession();
  const data = accountSchema.parse(input);
  const db = getDb();

  const initialBalanceCents = parseMxnToCents(data.initialBalance || "0");
  const creditLimitCents =
    data.type === "credit_card" && data.creditLimit
      ? parseMxnToCents(data.creditLimit)
      : null;
  const alias = data.shortcutAlias ? data.shortcutAlias.trim() : null;

  await db.transaction(async (tx) => {
    if (data.isDefaultShortcut) {
      await tx.update(accounts).set({ isDefaultShortcut: false });
    }

    await tx
      .update(accounts)
      .set({
        name: data.name,
        type: data.type,
        initialBalanceCents,
        creditLimitCents,
        cutoffDay: data.type === "credit_card" ? (data.cutoffDay ?? 1) : null,
        paymentDueDay:
          data.type === "credit_card" ? (data.paymentDueDay ?? 20) : null,
        shortcutAlias: alias || null,
        isDefaultShortcut: Boolean(data.isDefaultShortcut),
      })
      .where(eq(accounts.id, id));
  });

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/settings");
}

export async function toggleArchiveAccountAction(id: string, isArchived: boolean) {
  await requireSession();
  const db = getDb();
  await db
    .update(accounts)
    .set({ isArchived, isDefaultShortcut: isArchived ? false : undefined })
    .where(eq(accounts.id, id));

  revalidatePath("/");
  revalidatePath("/accounts");
  revalidatePath("/settings");
}

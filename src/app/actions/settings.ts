"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { categories, passkeys, recurringTemplates } from "@/db/schema";
import { requireSession } from "@/lib/auth/require-session";
import { parseIsoDate } from "@/lib/finance/credit-card";
import { parseMxnToCents } from "@/lib/finance/money";

const categorySchema = z.object({
  name: z.string().trim().min(1).max(40),
  type: z.enum(["income", "expense"]),
  color: z.string().trim().min(4).max(20).default("#10b981"),
  monthlyBudget: z.string().optional().nullable(),
});

export async function createCategoryAction(input: z.infer<typeof categorySchema>) {
  await requireSession();
  const data = categorySchema.parse(input);
  const db = getDb();
  const monthlyBudgetCents =
    data.monthlyBudget && data.monthlyBudget.trim() !== ""
      ? parseMxnToCents(data.monthlyBudget)
      : null;

  await db.insert(categories).values({
    name: data.name,
    type: data.type,
    color: data.color,
    icon: "tag",
    sortOrder: 99,
    monthlyBudgetCents:
      monthlyBudgetCents && monthlyBudgetCents > 0 ? monthlyBudgetCents : null,
  });

  revalidatePath("/");
  revalidatePath("/inbox");
  revalidatePath("/reports");
  revalidatePath("/settings");
}

export async function deleteCategoryAction(id: string) {
  await requireSession();
  const db = getDb();
  await db.delete(categories).where(eq(categories.id, id));

  revalidatePath("/");
  revalidatePath("/inbox");
  revalidatePath("/reports");
  revalidatePath("/settings");
}

const recurringSchema = z.object({
  accountId: z.string().uuid(),
  categoryId: z.string().uuid(),
  type: z.enum(["income", "expense"]),
  description: z.string().trim().min(1).max(120),
  merchantName: z.string().trim().max(120).optional().nullable(),
  estimatedAmount: z.string().min(1),
  frequency: z.enum(["weekly", "biweekly", "monthly", "yearly"]),
  nextDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function createRecurringTemplateAction(
  input: z.infer<typeof recurringSchema>
) {
  await requireSession();
  const data = recurringSchema.parse(input);
  const estimatedAmountCents = parseMxnToCents(data.estimatedAmount);
  if (estimatedAmountCents <= 0) {
    throw new Error("El monto estimado debe ser mayor a cero");
  }

  const { day } = parseIsoDate(data.nextDueDate);
  const db = getDb();

  await db.insert(recurringTemplates).values({
    accountId: data.accountId,
    categoryId: data.categoryId,
    type: data.type,
    description: data.description,
    merchantName: data.merchantName || null,
    estimatedAmountCents,
    frequency: data.frequency,
    dayOfMonth:
      data.frequency === "monthly" || data.frequency === "yearly" ? day : null,
    nextDueDate: data.nextDueDate,
    isActive: true,
  });

  revalidatePath("/");
  revalidatePath("/inbox");
  revalidatePath("/settings");
}

export async function toggleRecurringTemplateAction(
  id: string,
  isActive: boolean
) {
  await requireSession();
  const db = getDb();
  await db
    .update(recurringTemplates)
    .set({ isActive })
    .where(eq(recurringTemplates.id, id));

  revalidatePath("/settings");
}

export async function deleteRecurringTemplateAction(id: string) {
  await requireSession();
  const db = getDb();
  await db.delete(recurringTemplates).where(eq(recurringTemplates.id, id));
  revalidatePath("/settings");
}

export async function deletePasskeyAction(id: string) {
  await requireSession();
  const db = getDb();
  await db.delete(passkeys).where(eq(passkeys.id, id));
  revalidatePath("/settings");
}

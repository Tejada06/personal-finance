import { and, eq, lte } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { accounts, recurringTemplates, transactions } from "@/db/schema";
import {
  addMonthsToParts,
  clampDayToMonth,
  computeStatementCycleDate,
  formatIsoDate,
  getTodayMexicoCity,
  parseIsoDate,
} from "./credit-card";
import { normalizeMerchant } from "./merchant";

export type RecurringFrequency = "weekly" | "biweekly" | "monthly" | "yearly";

function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parseIsoDate(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Calcula la siguiente fecha de vencimiento preservando `dayOfMonth`
 * en frecuencias mensuales para no perder el día 31 tras meses cortos.
 */
export function advanceDueDate(
  currentDueDate: string,
  frequency: RecurringFrequency,
  dayOfMonth?: number | null
): string {
  const { year, month, day } = parseIsoDate(currentDueDate);

  switch (frequency) {
    case "weekly":
      return addDays(currentDueDate, 7);
    case "biweekly":
      return addDays(currentDueDate, 14);
    case "monthly": {
      const targetDay = dayOfMonth ?? day;
      const next = addMonthsToParts(year, month, 1);
      return formatIsoDate({
        year: next.year,
        month: next.month,
        day: clampDayToMonth(next.year, next.month, targetDay),
      });
    }
    case "yearly": {
      const targetDay = dayOfMonth ?? day;
      const nextYear = year + 1;
      return formatIsoDate({
        year: nextYear,
        month,
        day: clampDayToMonth(nextYear, month, targetDay),
      });
    }
  }
}

export interface RecurringTemplateSnapshot {
  id: string;
  nextDueDate: string;
  frequency: RecurringFrequency;
  dayOfMonth: number | null;
}

/**
 * Función pura que determina todas las fechas vencidas (`<= todayStr`)
 * que deben generarse y la nueva `next_due_date`.
 */
export function computePendingOccurrences(
  template: RecurringTemplateSnapshot,
  todayStr: string,
  maxCatchUp = 12
): { dueDates: string[]; nextDueDate: string } {
  const dueDates: string[] = [];
  let cursor = template.nextDueDate;
  let guard = 0;

  while (cursor <= todayStr && guard < maxCatchUp) {
    dueDates.push(cursor);
    cursor = advanceDueDate(cursor, template.frequency, template.dayOfMonth);
    guard++;
  }

  return { dueDates, nextDueDate: cursor };
}

/**
 * Sincroniza de forma idempotente todas las plantillas recurrentes activas
 * cuya `nextDueDate <= today`. Diseñado para ejecutarse al abrir el dashboard.
 */
export async function syncRecurringTransactions(
  db: AppDatabase,
  todayStr: string = getTodayMexicoCity()
): Promise<{ createdCount: number }> {
  const activeTemplates = await db
    .select({
      template: recurringTemplates,
      accountType: accounts.type,
      cutoffDay: accounts.cutoffDay,
    })
    .from(recurringTemplates)
    .innerJoin(accounts, eq(recurringTemplates.accountId, accounts.id))
    .where(
      and(
        eq(recurringTemplates.isActive, true),
        lte(recurringTemplates.nextDueDate, todayStr)
      )
    );

  if (activeTemplates.length === 0) {
    return { createdCount: 0 };
  }

  let createdCount = 0;

  await db.transaction(async (tx) => {
    for (const row of activeTemplates) {
      const { template, accountType, cutoffDay } = row;
      const { dueDates, nextDueDate } = computePendingOccurrences(
        {
          id: template.id,
          nextDueDate: template.nextDueDate,
          frequency: template.frequency,
          dayOfMonth: template.dayOfMonth,
        },
        todayStr
      );

      if (dueDates.length === 0) continue;

      const merchantNorm = template.merchantName
        ? normalizeMerchant(template.merchantName)
        : null;

      for (const dueDate of dueDates) {
        const statementCycleDate =
          accountType === "credit_card" && cutoffDay
            ? computeStatementCycleDate(dueDate, cutoffDay)
            : null;

        const inserted = await tx
          .insert(transactions)
          .values({
            accountId: template.accountId,
            categoryId: template.categoryId,
            recurringTemplateId: template.id,
            type: template.type,
            status: "pending_confirmation",
            amountCents: template.estimatedAmountCents,
            merchantName: template.merchantName,
            merchantNormalized: merchantNorm,
            description: template.description,
            transactionDate: dueDate,
            statementCycleDate,
          })
          .onConflictDoNothing({
            target: [transactions.recurringTemplateId, transactions.transactionDate],
          })
          .returning({ id: transactions.id });

        if (inserted.length > 0) {
          createdCount++;
        }
      }

      await tx
        .update(recurringTemplates)
        .set({ nextDueDate })
        .where(eq(recurringTemplates.id, template.id));
    }
  });

  return { createdCount };
}

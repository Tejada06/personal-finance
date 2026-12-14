export interface DateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

export function parseIsoDate(dateStr: string): DateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Fecha ISO inválida (esperado YYYY-MM-DD): "${dateStr}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) {
    throw new Error(`Mes inválido en fecha: "${dateStr}"`);
  }
  const maxDay = getDaysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    throw new Error(`Día inválido en fecha: "${dateStr}"`);
  }
  return { year, month, day };
}

export function formatIsoDate({ year, month, day }: DateParts): string {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function clampDayToMonth(year: number, month: number, day: number): number {
  const maxDay = getDaysInMonth(year, month);
  return Math.min(Math.max(1, day), maxDay);
}

export function addMonthsToParts(
  year: number,
  month: number,
  monthsToAdd: number
): { year: number; month: number } {
  const zeroBasedMonth = year * 12 + (month - 1) + monthsToAdd;
  const nextYear = Math.floor(zeroBasedMonth / 12);
  const nextMonth = (zeroBasedMonth % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

export function getTodayMexicoCity(): string {
  const timeZone = process.env.APP_TIMEZONE || "America/Monterrey";
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

/**
 * Calcula la fecha de corte (`statement_cycle_date`) para una transacción en tarjeta de crédito.
 * - Si `transactionDate` ocurre antes o en el `cutoffDay` efectivo del mes, pertenece al corte de ese mes.
 * - Si ocurre después, pertenece al corte del mes siguiente.
 */
export function computeStatementCycleDate(
  transactionDate: string,
  cutoffDay: number
): string {
  if (cutoffDay < 1 || cutoffDay > 31) {
    throw new Error(`cutoffDay inválido: ${cutoffDay}`);
  }
  const { year, month, day } = parseIsoDate(transactionDate);
  const effectiveCutoffThisMonth = clampDayToMonth(year, month, cutoffDay);

  if (day <= effectiveCutoffThisMonth) {
    return formatIsoDate({
      year,
      month,
      day: effectiveCutoffThisMonth,
    });
  }

  const next = addMonthsToParts(year, month, 1);
  return formatIsoDate({
    year: next.year,
    month: next.month,
    day: clampDayToMonth(next.year, next.month, cutoffDay),
  });
}

/**
 * Calcula la fecha límite de pago correspondiente a un ciclo de corte.
 */
export function computePaymentDueDate(
  statementCycleDate: string,
  cutoffDay: number,
  paymentDueDay: number
): string {
  const { year, month } = parseIsoDate(statementCycleDate);
  if (paymentDueDay > cutoffDay) {
    return formatIsoDate({
      year,
      month,
      day: clampDayToMonth(year, month, paymentDueDay),
    });
  }
  const next = addMonthsToParts(year, month, 1);
  return formatIsoDate({
    year: next.year,
    month: next.month,
    day: clampDayToMonth(next.year, next.month, paymentDueDay),
  });
}

/**
 * Divide un monto en centavos en `totalInstallments` cuotas exactas.
 * Cualquier residuo se suma a la primera mensualidad (`index === 0`).
 */
export function splitInstallments(
  totalAmountCents: number,
  totalInstallments: number
): number[] {
  if (!Number.isInteger(totalAmountCents) || totalAmountCents <= 0) {
    throw new Error("El monto total en centavos debe ser un entero positivo");
  }
  if (!Number.isInteger(totalInstallments) || totalInstallments < 2) {
    throw new Error("El número de mensualidades debe ser al menos 2");
  }

  const base = Math.floor(totalAmountCents / totalInstallments);
  const remainder = totalAmountCents % totalInstallments;

  return Array.from({ length: totalInstallments }, (_, index) =>
    index === 0 ? base + remainder : base
  );
}

export interface InstallmentSlice {
  installmentNumber: number;
  amountCents: number;
  transactionDate: string;
  statementCycleDate: string;
}

/**
 * Construye el calendario completo de N mensualidades MSI a partir de la fecha de compra
 * y el día de corte de la tarjeta.
 */
export function buildInstallmentSchedule(params: {
  totalAmountCents: number;
  totalInstallments: number;
  startDate: string;
  cutoffDay: number;
}): InstallmentSlice[] {
  const { totalAmountCents, totalInstallments, startDate, cutoffDay } = params;
  const amounts = splitInstallments(totalAmountCents, totalInstallments);
  const firstCycleStr = computeStatementCycleDate(startDate, cutoffDay);
  const firstCycle = parseIsoDate(firstCycleStr);
  const startParts = parseIsoDate(startDate);

  return amounts.map((amountCents, index) => {
    const installmentNumber = index + 1;
    if (index === 0) {
      return {
        installmentNumber,
        amountCents,
        transactionDate: startDate,
        statementCycleDate: firstCycleStr,
      };
    }

    const cycleTarget = addMonthsToParts(firstCycle.year, firstCycle.month, index);
    const statementCycleDate = formatIsoDate({
      year: cycleTarget.year,
      month: cycleTarget.month,
      day: clampDayToMonth(cycleTarget.year, cycleTarget.month, cutoffDay),
    });

    const txTarget = addMonthsToParts(startParts.year, startParts.month, index);
    const transactionDate = formatIsoDate({
      year: txTarget.year,
      month: txTarget.month,
      day: clampDayToMonth(txTarget.year, txTarget.month, startParts.day),
    });

    return {
      installmentNumber,
      amountCents,
      transactionDate,
      statementCycleDate,
    };
  });
}

export interface CycleTransactionInput {
  type: "income" | "expense" | "transfer" | "cc_payment" | "adjustment";
  status: "posted" | "needs_review" | "pending_confirmation";
  amountCents: number;
}

/**
 * Calcula el monto "para no generar intereses" de un ciclo de corte específico.
 * Solo considera movimientos `posted` y `needs_review`.
 */
export function calculateStatementPaymentDue(
  transactionsInCycle: CycleTransactionInput[]
): number {
  let balance = 0;
  for (const tx of transactionsInCycle) {
    if (tx.status === "pending_confirmation") continue;
    if (tx.type === "expense") {
      balance += tx.amountCents;
    } else if (tx.type === "cc_payment" || tx.type === "income") {
      balance -= tx.amountCents;
    }
  }
  return Math.max(0, balance);
}

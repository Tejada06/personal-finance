import { describe, expect, it } from "vitest";
import {
  buildInstallmentSchedule,
  calculateStatementPaymentDue,
  computePaymentDueDate,
  computeStatementCycleDate,
  splitInstallments,
} from "../credit-card";

describe("credit-card", () => {
  it("asigna statement_cycle_date antes, en y después del día de corte", () => {
    // Corte día 15
    expect(computeStatementCycleDate("2026-03-10", 15)).toBe("2026-03-15");
    expect(computeStatementCycleDate("2026-03-15", 15)).toBe("2026-03-15");
    expect(computeStatementCycleDate("2026-03-16", 15)).toBe("2026-04-15");
    // Cambio de año en diciembre
    expect(computeStatementCycleDate("2026-12-20", 15)).toBe("2027-01-15");
  });

  it("ajusta cutoff_day 31 en febrero (bisiesto y no bisiesto) y meses de 30 días", () => {
    expect(computeStatementCycleDate("2026-02-28", 31)).toBe("2026-02-28");
    expect(computeStatementCycleDate("2024-02-28", 31)).toBe("2024-02-29");
    expect(computeStatementCycleDate("2026-01-31", 31)).toBe("2026-01-31");
    expect(computeStatementCycleDate("2026-03-31", 31)).toBe("2026-03-31");
    expect(computeStatementCycleDate("2026-04-29", 31)).toBe("2026-04-30");
    expect(computeStatementCycleDate("2026-03-31", 30)).toBe("2026-04-30");
  });

  it("calcula la fecha límite de pago según cutoff_day y payment_due_day", () => {
    expect(computePaymentDueDate("2026-03-15", 15, 5)).toBe("2026-04-05");
    expect(computePaymentDueDate("2026-03-05", 5, 25)).toBe("2026-03-25");
    expect(computePaymentDueDate("2026-02-28", 28, 31)).toBe("2026-02-28");
  });

  it("divide MSI sumando el residuo a la primera mensualidad", () => {
    const parts = splitInstallments(100000, 3);
    expect(parts).toEqual([33334, 33333, 33333]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(100000);

    const six = splitInstallments(100000, 6);
    expect(six).toEqual([16670, 16666, 16666, 16666, 16666, 16666]);
    expect(six.reduce((a, b) => a + b, 0)).toBe(100000);
  });

  it("construye calendario MSI asignando ciclos futuros correctamente", () => {
    // Compra el 16 de marzo con corte día 15 -> entra al corte de abril
    const schedule = buildInstallmentSchedule({
      totalAmountCents: 100000,
      totalInstallments: 3,
      startDate: "2026-03-16",
      cutoffDay: 15,
    });

    expect(schedule).toEqual([
      {
        installmentNumber: 1,
        amountCents: 33334,
        transactionDate: "2026-03-16",
        statementCycleDate: "2026-04-15",
      },
      {
        installmentNumber: 2,
        amountCents: 33333,
        transactionDate: "2026-04-16",
        statementCycleDate: "2026-05-15",
      },
      {
        installmentNumber: 3,
        amountCents: 33333,
        transactionDate: "2026-05-16",
        statementCycleDate: "2026-06-15",
      },
    ]);
  });

  it("calcula el monto para no generar intereses ignorando pending_confirmation", () => {
    const due = calculateStatementPaymentDue([
      { type: "expense", status: "posted", amountCents: 50000 },
      { type: "expense", status: "needs_review", amountCents: 25000 },
      { type: "expense", status: "pending_confirmation", amountCents: 99900 },
      { type: "cc_payment", status: "posted", amountCents: 30000 },
      { type: "income", status: "posted", amountCents: 5000 },
    ]);
    expect(due).toBe(40000);
  });
});

import { describe, expect, it } from "vitest";
import { buildFullJsonBackup, transactionsToCsv } from "../export";

describe("export", () => {
  it("genera CSV válido con BOM UTF-8 y escapado RFC 4180", () => {
    const csv = transactionsToCsv([
      {
        id: "tx-1",
        transactionDate: "2026-03-15",
        statementCycleDate: "2026-03-15",
        type: "expense",
        status: "posted",
        accountName: "BBVA Azul",
        transferAccountName: null,
        categoryName: "Comida",
        amountCents: 14550,
        originalAmount: null,
        originalCurrency: null,
        merchantName: 'Tacos "El Güero", CDMX',
        description: "=SUM(A1:A2)",
        installmentPlanId: null,
        installmentNumber: null,
        tags: ["trabajo", "cdmx"],
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Tacos ""El Güero"", CDMX"');
    expect(csv).toContain("'=SUM(A1:A2)");
    expect(csv).toContain("145.50");
    expect(csv).toContain("trabajo|cdmx");
  });

  it("construye respaldo JSON íntegro con versión de esquema", () => {
    const raw = buildFullJsonBackup(
      {
        accounts: [{ id: "acc-1" }],
        categories: [],
        tags: [],
        installmentPlans: [],
        recurringTemplates: [],
        transactions: [{ id: "tx-1" }],
        transactionTags: [],
      },
      "2026-03-15T12:00:00.000Z"
    );

    const parsed = JSON.parse(raw);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.exportedAt).toBe("2026-03-15T12:00:00.000Z");
    expect(parsed.tables.accounts).toHaveLength(1);
    expect(parsed.tables.transactions).toHaveLength(1);
  });
});

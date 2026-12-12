export interface ExportTransactionRow {
  id: string;
  transactionDate: string;
  statementCycleDate: string | null;
  type: string;
  status: string;
  accountName: string;
  transferAccountName: string | null;
  categoryName: string | null;
  amountCents: number;
  originalAmount: string | null;
  originalCurrency: string | null;
  merchantName: string | null;
  description: string | null;
  installmentPlanId: string | null;
  installmentNumber: number | null;
  tags: string[];
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);

  // Mitigar CSV formula injection al abrir en Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const CSV_HEADERS = [
  "id",
  "fecha",
  "ciclo_corte",
  "tipo",
  "estado",
  "cuenta",
  "cuenta_destino",
  "categoria",
  "monto_mxn",
  "monto_centavos",
  "monto_original",
  "moneda_original",
  "comercio",
  "descripcion",
  "plan_msi_id",
  "cuota_num",
  "etiquetas",
];

/**
 * Serializa movimientos a CSV RFC 4180 con BOM UTF-8 para compatibilidad con Excel.
 */
export function transactionsToCsv(rows: ExportTransactionRow[]): string {
  const lines: string[] = [CSV_HEADERS.join(",")];

  for (const row of rows) {
    const cells = [
      row.id,
      row.transactionDate,
      row.statementCycleDate ?? "",
      row.type,
      row.status,
      row.accountName,
      row.transferAccountName ?? "",
      row.categoryName ?? "",
      (row.amountCents / 100).toFixed(2),
      row.amountCents,
      row.originalAmount ?? "",
      row.originalCurrency ?? "",
      row.merchantName ?? "",
      row.description ?? "",
      row.installmentPlanId ?? "",
      row.installmentNumber ?? "",
      row.tags.join("|"),
    ];
    lines.push(cells.map(escapeCsvCell).join(","));
  }

  return "\uFEFF" + lines.join("\r\n");
}

export interface FullBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  tables: {
    accounts: unknown[];
    categories: unknown[];
    tags: unknown[];
    installmentPlans: unknown[];
    recurringTemplates: unknown[];
    transactions: unknown[];
    transactionTags: unknown[];
  };
}

export function buildFullJsonBackup(
  tables: FullBackupPayload["tables"],
  exportedAt: string = new Date().toISOString()
): string {
  const payload: FullBackupPayload = {
    schemaVersion: 1,
    exportedAt,
    tables,
  };
  return JSON.stringify(payload, null, 2);
}

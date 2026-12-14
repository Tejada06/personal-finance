import crypto from "node:crypto";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { transactions } from "@/db/schema";

/**
 * Normaliza el nombre de un comercio para agrupar compras similares
 * provenientes de Apple Pay / Atajos de iOS y preasignar la última categoría usada.
 */
export function normalizeMerchant(raw: string): string {
  const withoutAccents = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  // Eliminar signos de puntuación y secuencias numéricas largas (ej. número de sucursal o folio)
  const cleaned = withoutAccents
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b\d{3,}\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return cleaned || withoutAccents.trim();
}

/**
 * Busca la última categoría confirmada (`posted`) o revisada para el comercio normalizado.
 */
export async function findLastCategoryForMerchant(
  db: AppDatabase,
  merchantNormalized: string
): Promise<string | null> {
  if (!merchantNormalized) return null;

  const rows = await db
    .select({ categoryId: transactions.categoryId })
    .from(transactions)
    .where(
      and(
        eq(transactions.merchantNormalized, merchantNormalized),
        isNotNull(transactions.categoryId)
      )
    )
    .orderBy(desc(transactions.createdAt))
    .limit(1);

  return rows[0]?.categoryId ?? null;
}

/**
 * Calcula un fingerprint determinístico para deduplicar envíos repetidos del webhook
 * de Atajos de iOS dentro de una ventana de 30 segundos.
 */
export function computeWebhookFingerprint(
  amountCents: number,
  merchantNormalized: string,
  cardAlias?: string | null
): string {
  const aliasNorm = (cardAlias ?? "").trim().toLowerCase();
  return crypto
    .createHash("sha256")
    .update(`${amountCents}:${merchantNormalized}:${aliasNorm}`)
    .digest("hex");
}

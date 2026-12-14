import { describe, expect, it } from "vitest";
import { computeWebhookFingerprint, normalizeMerchant } from "../merchant";

describe("merchant", () => {
  it("normaliza comercios eliminando acentos, puntuación y folios numéricos", () => {
    expect(normalizeMerchant("OXXO 50291 CDMX")).toBe("oxxo cdmx");
    expect(normalizeMerchant("Café Punta del Cielo #0412")).toBe("cafe punta del cielo");
    expect(normalizeMerchant("STARBUCKS*MÉXICO 12345")).toBe("starbucks mexico");
  });

  it("genera fingerprints determinísticos para deduplicación de webhook", () => {
    const f1 = computeWebhookFingerprint(18550, "oxxo", "BBVA Azul");
    const f2 = computeWebhookFingerprint(18550, "oxxo", "bbva azul");
    const f3 = computeWebhookFingerprint(18551, "oxxo", "BBVA Azul");
    expect(f1).toBe(f2);
    expect(f1).not.toBe(f3);
  });
});

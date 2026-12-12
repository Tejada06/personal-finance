import { describe, expect, it } from "vitest";
import { normalizeMerchant } from "../merchant";

describe("merchant", () => {
  it("normaliza comercios eliminando acentos, puntuación y folios numéricos", () => {
    expect(normalizeMerchant("OXXO 50291 CDMX")).toBe("oxxo cdmx");
    expect(normalizeMerchant("Café Punta del Cielo #0412")).toBe("cafe punta del cielo");
    expect(normalizeMerchant("STARBUCKS*MÉXICO 12345")).toBe("starbucks mexico");
  });
});

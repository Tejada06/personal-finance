import { describe, expect, it } from "vitest";
import { centsToDecimalString, formatCentsMxn, parseMxnToCents } from "../money";

describe("money", () => {
  it("convierte strings y números a centavos exactos sin errores flotantes", () => {
    expect(parseMxnToCents("1000")).toBe(100000);
    expect(parseMxnToCents("1,234.56")).toBe(123456);
    expect(parseMxnToCents("$ 145.5")).toBe(14550);
    expect(parseMxnToCents("19.99")).toBe(1999);
    expect(parseMxnToCents(19.99)).toBe(1999);
    expect(parseMxnToCents("0.01")).toBe(1);
    expect(parseMxnToCents("12.345")).toBe(1235);
    expect(parseMxnToCents("-250.75")).toBe(-25075);
  });

  it("rechaza formatos inválidos o vacíos", () => {
    expect(() => parseMxnToCents("")).toThrow();
    expect(() => parseMxnToCents("abc")).toThrow();
    expect(() => parseMxnToCents("12.34.56")).toThrow();
  });

  it("formatea centavos en es-MX y decimal string", () => {
    expect(formatCentsMxn(123456)).toContain("1,234.56");
    expect(centsToDecimalString(100000)).toBe("1000.00");
    expect(centsToDecimalString(33334)).toBe("333.34");
  });
});

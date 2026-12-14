import { describe, expect, it } from "vitest";
import { applyKeypadKey } from "../numeric-keypad";

describe("applyKeypadKey", () => {
  it("maneja dígitos, decimales y borrado correctamente", () => {
    let v = "";
    v = applyKeypadKey(v, "1");
    v = applyKeypadKey(v, "4");
    v = applyKeypadKey(v, "5");
    v = applyKeypadKey(v, ".");
    v = applyKeypadKey(v, "5");
    v = applyKeypadKey(v, "0");
    // Tercer decimal ignorado
    v = applyKeypadKey(v, "9");
    expect(v).toBe("145.50");

    // Segundo punto decimal ignorado
    expect(applyKeypadKey(v, ".")).toBe("145.50");

    // Borrado
    expect(applyKeypadKey(v, "DEL")).toBe("145.5");

    // Punto inicial agrega 0.
    expect(applyKeypadKey("", ".")).toBe("0.");
  });
});

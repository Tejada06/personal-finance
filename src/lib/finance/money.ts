/**
 * Convierte una entrada monetaria en MXN (ej. "1,234.56", "$145.5", 100)
 * a centavos enteros exactos usando aritmética de strings.
 */
export function parseMxnToCents(input: string | number): number {
  const raw =
    typeof input === "number"
      ? Number.isFinite(input)
        ? input.toFixed(2)
        : ""
      : input;

  const cleaned = raw.replace(/[\s$,]/g, "").trim();
  if (!cleaned) {
    throw new Error("Monto vacío o inválido");
  }

  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) {
    throw new Error(`Formato de monto inválido: "${input}"`);
  }

  const sign = match[1] === "-" ? -1 : 1;
  const whole = match[2];
  const fracRaw = match[3] ?? "";

  if (fracRaw.length > 2) {
    // Redondeo exacto al centavo si vienen más de 2 decimales (ej. 12.345 -> 1235)
    const centsPrefix = Number(whole) * 100 + Number(fracRaw.slice(0, 2));
    const thirdDigit = Number(fracRaw[2]);
    const rounded = thirdDigit >= 5 ? centsPrefix + 1 : centsPrefix;
    return sign * rounded;
  }

  const fracPadded = fracRaw.padEnd(2, "0");
  return sign * (Number(whole) * 100 + Number(fracPadded));
}

const mxnFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formatea centavos enteros como moneda MXN (ej. 123456 -> "$1,234.56").
 */
export function formatCentsMxn(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  return mxnFormatter.format(safe / 100);
}

/**
 * Convierte centavos a string decimal simple para inputs de edición ("1234.56").
 */
export function centsToDecimalString(cents: number): string {
  return (cents / 100).toFixed(2);
}

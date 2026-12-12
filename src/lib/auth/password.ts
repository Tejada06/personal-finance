import crypto from "node:crypto";

/**
 * Verifica la contraseña maestra en tiempo constante usando `scrypt`.
 * Formato esperado en AUTH_PASSWORD_HASH: `<saltHex>:<derivedKeyHex>`
 */
export function verifyMasterPassword(password: string): boolean {
  const storedHash = process.env.AUTH_PASSWORD_HASH;
  if (!storedHash || !password) return false;

  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;

  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    const derivedBuf = crypto.scryptSync(password, salt, expectedBuf.length);
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

/**
 * Compara dos secretos en tiempo constante (para Bearer token de Atajos de iOS).
 */
export function constantTimeTokenEqual(
  provided: string | null | undefined,
  expected: string | undefined
): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

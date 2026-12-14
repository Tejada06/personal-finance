import { cookies } from "next/headers";
import { signToken, verifyToken } from "./session";

export const BIOMETRIC_UNLOCK_COOKIE = "biometric_unlocked_until";
export const BIOMETRIC_UNLOCK_TTL_SECONDS = 300; // 5 minutos

/**
 * Regla de exclusividad Passkey (Opción A) con respaldo de emergencia:
 * El login por contraseña maestra solo se permite cuando aún no hay Passkeys
 * registradas o cuando ALLOW_PASSWORD_FALLBACK === "true".
 */
export function shouldAllowPasswordLogin(
  passkeyCount: number,
  allowPasswordFallback: boolean = process.env.ALLOW_PASSWORD_FALLBACK === "true"
): boolean {
  return passkeyCount === 0 || allowPasswordFallback;
}

export async function createBiometricUnlockToken(
  secret: string,
  ttlSeconds: number = BIOMETRIC_UNLOCK_TTL_SECONDS
): Promise<{ token: string; unlockedUntil: number }> {
  const now = Math.floor(Date.now() / 1000);
  const unlockedUntil = now + ttlSeconds;
  const token = await signToken(
    { type: "bio_unlock", iat: now, exp: unlockedUntil },
    secret
  );
  return { token, unlockedUntil };
}

export function buildBiometricCookieOptions(
  maxAge: number = BIOMETRIC_UNLOCK_TTL_SECONDS
) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export async function hasValidBiometricUnlockCookie(): Promise<boolean> {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return false;

  const store = await cookies();
  const token = store.get(BIOMETRIC_UNLOCK_COOKIE)?.value;
  if (!token) return false;

  const payload = await verifyToken<{ type: string; exp: number }>(
    token,
    secret
  );
  return payload?.type === "bio_unlock";
}

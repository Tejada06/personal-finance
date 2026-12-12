import { cookies } from "next/headers";
import { signToken, verifyToken } from "./session";

export const WEBAUTHN_CHALLENGE_COOKIE = "fp_webauthn_challenge";

export function getWebAuthnConfig() {
  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const rpID = process.env.WEBAUTHN_RP_ID || vercelHost || "localhost";
  const origin =
    process.env.WEBAUTHN_ORIGIN ||
    (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");
  const rpName = "Finanzas Personales";
  return { rpID, origin, rpName };
}

export async function setWebAuthnChallengeCookie(challenge: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET no configurado");

  const exp = Math.floor(Date.now() / 1000) + 300; // 5 minutos
  const token = await signToken({ challenge, exp }, secret);
  const store = await cookies();

  store.set(WEBAUTHN_CHALLENGE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 300,
  });
}

export async function consumeWebAuthnChallengeCookie(): Promise<string | null> {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return null;

  const store = await cookies();
  const token = store.get(WEBAUTHN_CHALLENGE_COOKIE)?.value;
  store.delete(WEBAUTHN_CHALLENGE_COOKIE);

  if (!token) return null;
  const parsed = await verifyToken<{ challenge: string; exp: number }>(
    token,
    secret
  );
  return parsed?.challenge ?? null;
}

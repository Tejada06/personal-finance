import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./session";

export async function isAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token, process.env.SESSION_SECRET);
  return session !== null;
}

export async function requireSession(): Promise<void> {
  const ok = await isAuthenticated();
  if (!ok) {
    throw new Error("Sesión no válida o expirada");
  }
}

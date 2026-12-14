import { NextResponse } from "next/server";
import { BIOMETRIC_UNLOCK_COOKIE } from "@/lib/auth/biometric-lock";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.delete(BIOMETRIC_UNLOCK_COOKIE);
  return response;
}

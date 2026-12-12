import { NextResponse } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { getDb } from "@/db";
import { passkeys } from "@/db/schema";
import { isAuthenticated } from "@/lib/auth/require-session";
import {
  getWebAuthnConfig,
  setWebAuthnChallengeCookie,
} from "@/lib/auth/webauthn";

export async function POST() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const db = getDb();
  const existing = await db.select().from(passkeys);
  const { rpID, rpName } = getWebAuthnConfig();

  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: "owner",
    userDisplayName: "Propietario",
    attestationType: "none",
    excludeCredentials: existing.map((pk) => ({
      id: pk.credentialId,
      transports: pk.transports as AuthenticatorTransport[],
    })),
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "preferred",
    },
  });

  await setWebAuthnChallengeCookie(options.challenge);
  return NextResponse.json(options);
}

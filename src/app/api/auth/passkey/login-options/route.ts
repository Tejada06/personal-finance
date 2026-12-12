import { NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { getDb } from "@/db";
import { passkeys } from "@/db/schema";
import {
  getWebAuthnConfig,
  setWebAuthnChallengeCookie,
} from "@/lib/auth/webauthn";

export async function POST() {
  const db = getDb();
  const registered = await db.select().from(passkeys);

  if (registered.length === 0) {
    return NextResponse.json(
      { error: "No hay Passkeys registradas" },
      { status: 404 }
    );
  }

  const { rpID } = getWebAuthnConfig();
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "preferred",
    allowCredentials: registered.map((pk) => ({
      id: pk.credentialId,
      transports: pk.transports as AuthenticatorTransport[],
    })),
  });

  await setWebAuthnChallengeCookie(options.challenge);
  return NextResponse.json(options);
}

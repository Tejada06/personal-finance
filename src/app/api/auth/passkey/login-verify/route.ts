import { NextRequest, NextResponse } from "next/server";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { passkeys } from "@/db/schema";
import {
  BIOMETRIC_UNLOCK_COOKIE,
  buildBiometricCookieOptions,
  createBiometricUnlockToken,
} from "@/lib/auth/biometric-lock";
import {
  buildSessionCookieOptions,
  createSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import {
  consumeWebAuthnChallengeCookie,
  getWebAuthnConfig,
} from "@/lib/auth/webauthn";

export async function POST(request: NextRequest) {
  const expectedChallenge = await consumeWebAuthnChallengeCookie();
  if (!expectedChallenge) {
    return NextResponse.json(
      { error: "Challenge expirado o ausente" },
      { status: 400 }
    );
  }

  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "SESSION_SECRET no configurado" },
      { status: 500 }
    );
  }

  const body = await request.json();
  const credentialId = body?.id;
  if (typeof credentialId !== "string") {
    return NextResponse.json(
      { error: "Credencial inválida" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [pk] = await db
    .select()
    .from(passkeys)
    .where(eq(passkeys.credentialId, credentialId))
    .limit(1);

  if (!pk) {
    return NextResponse.json(
      { error: "Passkey no reconocida" },
      { status: 401 }
    );
  }

  const { rpID, origin } = getWebAuthnConfig();

  try {
    const verification = await verifyAuthenticationResponse({
      response: body,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: pk.credentialId,
        publicKey: new Uint8Array(pk.publicKey),
        counter: pk.counter,
        transports: pk.transports as AuthenticatorTransport[],
      },
    });

    if (!verification.verified) {
      return NextResponse.json(
        { error: "Autenticación biométrica fallida" },
        { status: 401 }
      );
    }

    await db
      .update(passkeys)
      .set({ counter: verification.authenticationInfo.newCounter })
      .where(eq(passkeys.id, pk.id));

    const token = await createSessionToken(secret);
    const bio = await createBiometricUnlockToken(secret);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      buildSessionCookieOptions()
    );
    response.cookies.set(
      BIOMETRIC_UNLOCK_COOKIE,
      bio.token,
      buildBiometricCookieOptions()
    );
    return response;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error verificando Passkey",
      },
      { status: 400 }
    );
  }
}

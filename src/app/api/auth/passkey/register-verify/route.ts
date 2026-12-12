import { NextRequest, NextResponse } from "next/server";
import { verifyRegistrationResponse } from "@simplewebauthn/server";
import { z } from "zod";
import { getDb } from "@/db";
import { passkeys } from "@/db/schema";
import { isAuthenticated } from "@/lib/auth/require-session";
import {
  consumeWebAuthnChallengeCookie,
  getWebAuthnConfig,
} from "@/lib/auth/webauthn";

const bodySchema = z.object({
  deviceName: z.string().trim().min(1).max(60).optional(),
  response: z.any(),
});

export async function POST(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const expectedChallenge = await consumeWebAuthnChallengeCookie();
  if (!expectedChallenge) {
    return NextResponse.json(
      { error: "Challenge expirado o ausente" },
      { status: 400 }
    );
  }

  const body = await request.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }

  const { rpID, origin } = getWebAuthnConfig();

  try {
    const verification = await verifyRegistrationResponse({
      response: parsed.data.response,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
    });

    if (!verification.verified || !verification.registrationInfo) {
      return NextResponse.json(
        { error: "Verificación de Passkey fallida" },
        { status: 400 }
      );
    }

    const { credential } = verification.registrationInfo;
    const db = getDb();

    await db.insert(passkeys).values({
      credentialId: credential.id,
      publicKey: credential.publicKey,
      counter: credential.counter,
      transports: (credential.transports ?? []) as string[],
      deviceName: parsed.data.deviceName || "Dispositivo",
    });

    return NextResponse.json({ verified: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error al registrar Passkey",
      },
      { status: 400 }
    );
  }
}

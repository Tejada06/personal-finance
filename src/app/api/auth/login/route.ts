import { NextRequest, NextResponse } from "next/server";
import { count } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { passkeys } from "@/db/schema";
import { shouldAllowPasswordLogin } from "@/lib/auth/biometric-lock";
import { verifyMasterPassword } from "@/lib/auth/password";
import {
  buildSessionCookieOptions,
  createSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";

const loginSchema = z.object({
  password: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const db = getDb();
    const [{ total }] = await db.select({ total: count() }).from(passkeys);
    if (!shouldAllowPasswordLogin(total)) {
      return NextResponse.json(
        {
          error:
            "El inicio de sesión con contraseña está deshabilitado porque ya existe un Passkey activo. Usa Face ID / Passkey.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Contraseña requerida" },
        { status: 400 }
      );
    }

    const secret = process.env.SESSION_SECRET;
    if (!secret) {
      return NextResponse.json(
        { error: "SESSION_SECRET no configurado en el servidor" },
        { status: 500 }
      );
    }

    if (!verifyMasterPassword(parsed.data.password)) {
      return NextResponse.json(
        { error: "Contraseña incorrecta" },
        { status: 401 }
      );
    }

    const token = await createSessionToken(secret);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      buildSessionCookieOptions()
    );
    return response;
  } catch {
    return NextResponse.json(
      { error: "Error procesando solicitud" },
      { status: 400 }
    );
  }
}

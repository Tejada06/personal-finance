import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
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

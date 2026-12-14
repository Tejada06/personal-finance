"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { startAuthentication } from "@simplewebauthn/browser";
import { Fingerprint, Lock } from "lucide-react";

interface LoginFormProps {
  passkeyOnly?: boolean;
}

export function LoginForm({ passkeyOnly = false }: LoginFormProps) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo iniciar sesión");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Error de conexión al servidor");
    } finally {
      setLoading(false);
    }
  }

  async function handlePasskeyLogin() {
    setError(null);
    setPasskeyLoading(true);

    try {
      const optRes = await fetch("/api/auth/passkey/login-options", {
        method: "POST",
      });
      const options = await optRes.json();

      if (!optRes.ok) {
        setError(options.error ?? "No hay Passkeys registradas");
        return;
      }

      const authResponse = await startAuthentication({ optionsJSON: options });
      const verifyRes = await fetch("/api/auth/passkey/login-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authResponse),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) {
        setError(verifyData.error ?? "Falló la verificación biométrica");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      if (err instanceof Error && err.name === "NotAllowedError") {
        setError("Autenticación cancelada");
      } else {
        setError("No se pudo validar con Face ID / Passkey");
      }
    } finally {
      setPasskeyLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-3xl bg-surface-1 p-6 ring-1 ring-border-subtle shadow-2xl">
      <div className="mb-6 flex flex-col items-center text-center">
        <Image
          src="/logo-mark.svg"
          alt="Finanzas Personales"
          width={56}
          height={56}
          priority
          className="mb-3 h-14 w-14 rounded-2xl ring-1 ring-border-subtle"
        />
        <h1 className="text-xl font-bold tracking-tight text-text-primary">
          Finanzas Personales
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {passkeyOnly
            ? "Protegido con Face ID / Passkey"
            : "Acceso privado a tu flujo de caja"}
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-2xl border border-semantic-expense/30 bg-semantic-expense/10 px-3.5 py-2.5 text-sm text-semantic-expense">
          {error}
        </div>
      )}

      {!passkeyOnly && (
        <>
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-secondary"
              >
                Contraseña maestra
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="h-12 w-full rounded-2xl bg-surface-2 pl-10 pr-4 text-sm text-text-primary placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-accent-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="h-12 w-full rounded-2xl bg-accent-primary text-sm font-bold text-black transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50 touch-manipulation"
            >
              {loading ? "Verificando..." : "Entrar"}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-border-subtle" />
            <span className="text-xs text-text-secondary">o</span>
            <div className="h-px flex-1 bg-border-subtle" />
          </div>
        </>
      )}

      <button
        type="button"
        onClick={handlePasskeyLogin}
        disabled={passkeyLoading}
        className={`flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold transition active:scale-[0.98] disabled:opacity-50 touch-manipulation ${
          passkeyOnly
            ? "bg-accent-primary text-black hover:brightness-110"
            : "bg-surface-2 text-text-primary hover:bg-white/10"
        }`}
      >
        <Fingerprint
          className={`h-4 w-4 ${
            passkeyOnly ? "text-black" : "text-accent-primary"
          }`}
        />
        {passkeyLoading
          ? "Esperando biometría..."
          : "Desbloquear con Face ID / Passkey"}
      </button>
    </div>
  );
}

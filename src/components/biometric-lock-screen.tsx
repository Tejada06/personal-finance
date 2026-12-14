"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { startAuthentication } from "@simplewebauthn/browser";
import { Fingerprint } from "lucide-react";

interface BiometricLockScreenProps {
  hasPasskeys: boolean;
  initialUnlocked: boolean;
}

const BACKGROUND_GRACE_MS = 5000;

export function BiometricLockScreen({
  hasPasskeys,
  initialUnlocked,
}: BiometricLockScreenProps) {
  const [locked, setLocked] = useState<boolean>(
    hasPasskeys && !initialUnlocked
  );
  const [unlocking, setUnlocking] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hiddenAtRef = useRef<number | null>(null);
  const unlockingRef = useRef(false);
  const autoTriggeredRef = useRef(false);

  const triggerUnlock = useCallback(async () => {
    if (unlockingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setOffline(true);
      setError("Sin conexión a internet. Conéctate para verificar Face ID.");
      return;
    }

    unlockingRef.current = true;
    setUnlocking(true);
    setOffline(false);
    setError(null);

    try {
      const optRes = await fetch("/api/auth/passkey/login-options", {
        method: "POST",
      });
      const options = await optRes.json();
      if (!optRes.ok) {
        setError(options.error ?? "No se pudo iniciar Face ID");
        return;
      }

      const authResponse = await startAuthentication({ optionsJSON: options });
      const verifyRes = await fetch("/api/auth/passkey/verify-lock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authResponse),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.unlocked) {
        setError(verifyData.error ?? "Verificación biométrica fallida");
        return;
      }

      setLocked(false);
      setOffline(false);
      setError(null);
    } catch (err) {
      if (err instanceof TypeError || (typeof navigator !== "undefined" && !navigator.onLine)) {
        setOffline(true);
        setError("Sin conexión a internet. Toca para reintentar.");
      } else if (err instanceof Error && err.name === "NotAllowedError") {
        setError("Autenticación cancelada. Toca el botón para reintentar.");
      } else {
        setError("No se pudo validar con Face ID. Intenta de nuevo.");
      }
    } finally {
      unlockingRef.current = false;
      setUnlocking(false);
    }
  }, []);

  useEffect(() => {
    if (!hasPasskeys) return;

    if (!initialUnlocked && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      void triggerUnlock();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === "visible") {
        const hiddenAt = hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (hiddenAt !== null && Date.now() - hiddenAt > BACKGROUND_GRACE_MS) {
          setLocked(true);
          setError(null);
          void triggerUnlock();
        }
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [hasPasskeys, initialUnlocked, triggerUnlock]);

  if (!hasPasskeys || !locked) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Finanzas Bloqueadas"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-bg-canvas px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex w-full max-w-xs flex-col items-center text-center">
        <Image
          src="/logo-mark.svg"
          alt="Finanzas Personales"
          width={72}
          height={72}
          priority
          className="mb-5 h-18 w-18 rounded-2xl ring-1 ring-border-subtle"
        />
        <h2 className="text-xl font-bold tracking-tight text-text-primary">
          Finanzas Bloqueadas
        </h2>
        <p className="mt-1.5 text-sm text-text-secondary">
          Verifica tu identidad con Face ID para ver tus saldos y movimientos.
        </p>

        {error && (
          <div className="mt-4 w-full rounded-2xl border border-semantic-expense/30 bg-semantic-expense/10 px-3.5 py-2.5 text-xs text-semantic-expense">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={unlocking}
          onClick={() => void triggerUnlock()}
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent-primary text-sm font-bold text-black transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50 touch-manipulation"
        >
          <Fingerprint className="h-5 w-5" />
          {unlocking
            ? "Verificando Face ID..."
            : offline
              ? "Sin conexión — Reintentar"
              : "Desbloquear con Face ID"}
        </button>
      </div>
    </div>
  );
}

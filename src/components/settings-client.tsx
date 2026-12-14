"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import {
  Download,
  Fingerprint,
  LogOut,
  Plus,
  RefreshCw,
  Smartphone,
  Tag,
  Trash2,
} from "lucide-react";
import {
  createCategoryAction,
  createRecurringTemplateAction,
  deleteCategoryAction,
  deletePasskeyAction,
  deleteRecurringTemplateAction,
  toggleRecurringTemplateAction,
} from "@/app/actions/settings";
import type { Account, Category, RecurringTemplate } from "@/db/schema";
import { formatCentsMxn } from "@/lib/finance/money";

interface SettingsClientProps {
  categories: Category[];
  recurringTemplates: RecurringTemplate[];
  passkeys: Array<{ id: string; deviceName: string; createdAt: Date }>;
  accounts: Account[];
  todayStr: string;
}

const FREQ_LABELS: Record<RecurringTemplate["frequency"], string> = {
  weekly: "Semanal",
  biweekly: "Quincenal",
  monthly: "Mensual",
  yearly: "Anual",
};

export function SettingsClient({
  categories,
  recurringTemplates,
  passkeys,
  accounts,
  todayStr,
}: SettingsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [deviceName, setDeviceName] = useState("Mi iPhone");
  const [registeringPasskey, setRegisteringPasskey] = useState(false);

  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<"expense" | "income">("expense");
  const [catColor, setCatColor] = useState("#10b981");
  const [catBudget, setCatBudget] = useState("");
  const lastBackupIso = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("storage", onStoreChange);
      window.addEventListener("fp-backup-updated", onStoreChange);
      return () => {
        window.removeEventListener("storage", onStoreChange);
        window.removeEventListener("fp-backup-updated", onStoreChange);
      };
    },
    () => window.localStorage.getItem("fp_last_backup_at"),
    () => null
  );

  const lastBackupLabel = (() => {
    if (!lastBackupIso) return "Sin respaldos registrados";
    const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();
    const backupMs = new Date(
      `${lastBackupIso.slice(0, 10)}T00:00:00Z`
    ).getTime();
    const days = Math.max(
      0,
      Math.floor((todayMs - backupMs) / (1000 * 60 * 60 * 24))
    );
    return days === 0
      ? "Último respaldo: hoy"
      : `Último respaldo: hace ${days} día(s)`;
  })();

  function recordBackupDownload() {
    try {
      window.localStorage.setItem("fp_last_backup_at", new Date().toISOString());
      window.dispatchEvent(new Event("fp-backup-updated"));
    } catch {
      // ignorar
    }
  }

  const [recDesc, setRecDesc] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recType, setRecType] = useState<"expense" | "income">("expense");
  const [recFreq, setRecFreq] =
    useState<RecurringTemplate["frequency"]>("monthly");
  const [recNextDate, setRecNextDate] = useState(todayStr);
  const [recAccountId, setRecAccountId] = useState(accounts[0]?.id ?? "");
  const [recCategoryId, setRecCategoryId] = useState(
    categories.find((c) => c.type === "expense")?.id ?? ""
  );

  async function handleRegisterPasskey() {
    setErrorMsg(null);
    setStatusMsg(null);
    setRegisteringPasskey(true);
    try {
      const optRes = await fetch("/api/auth/passkey/register-options", {
        method: "POST",
      });
      const options = await optRes.json();
      if (!optRes.ok) {
        throw new Error(options.error ?? "No se pudieron generar opciones");
      }

      const attResp = await startRegistration({ optionsJSON: options });
      const verifyRes = await fetch("/api/auth/passkey/register-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceName, response: attResp }),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) {
        throw new Error(verifyData.error ?? "Falló el registro de Passkey");
      }

      setStatusMsg("Passkey registrada correctamente.");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error registrando Passkey"
      );
    } finally {
      setRegisteringPasskey(false);
    }
  }

  function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      try {
        await createCategoryAction({
          name: catName,
          type: catType,
          color: catColor,
          monthlyBudget: catBudget || null,
        });
        setCatName("");
        setCatBudget("");
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Error al crear categoría"
        );
      }
    });
  }

  function handleAddRecurring(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const fallbackCat =
      categories.find((c) => c.id === recCategoryId && c.type === recType)
        ?.id ?? categories.find((c) => c.type === recType)?.id;

    if (!recAccountId || !fallbackCat) {
      setErrorMsg("Selecciona una cuenta y una categoría válidas.");
      return;
    }

    startTransition(async () => {
      try {
        await createRecurringTemplateAction({
          accountId: recAccountId,
          categoryId: fallbackCat,
          type: recType,
          description: recDesc,
          estimatedAmount: recAmount,
          frequency: recFreq,
          nextDueDate: recNextDate,
        });
        setRecDesc("");
        setRecAmount("");
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Error al crear recurrente"
        );
      }
    });
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-2xl border border-semantic-income/30 bg-semantic-income/10 px-4 py-3 text-sm text-semantic-income">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-2xl border border-semantic-expense/30 bg-semantic-expense/10 px-4 py-3 text-sm text-semantic-expense">
          {errorMsg}
        </div>
      )}

      {/* Respaldos manuales */}
      <section className="rounded-2xl bg-surface-1 p-5 ring-1 ring-border-subtle">
        <h2 className="flex items-center gap-2 text-base font-semibold text-text-primary">
          <Download className="h-4 w-4 text-accent-primary" />
          Respaldos y exportación
        </h2>
        <p className="mt-1 text-xs text-text-secondary">
          Descarga tus movimientos en CSV para hojas de cálculo o un respaldo
          íntegro en JSON de todas tus tablas.{" "}
          <span className="font-medium text-text-primary">
            ({lastBackupLabel})
          </span>
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href="/api/export?format=csv"
            onClick={recordBackupDownload}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent-primary px-4 text-xs font-bold text-black transition hover:brightness-110 touch-manipulation"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </a>
          <a
            href="/api/export?format=json"
            onClick={recordBackupDownload}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-surface-2 px-4 text-xs font-semibold text-text-primary transition hover:bg-white/10 touch-manipulation"
          >
            <Download className="h-3.5 w-3.5" />
            Respaldo JSON completo
          </a>
        </div>
      </section>

      {/* Seguridad: Passkeys */}
      <section className="rounded-2xl bg-surface-1 p-5 ring-1 ring-border-subtle">
        <h2 className="flex items-center gap-2 text-base font-semibold text-text-primary">
          <Fingerprint className="h-4 w-4 text-accent-primary" />
          Passkeys (Face ID / Touch ID)
        </h2>
        <p className="mt-1 text-xs text-text-secondary">
          Registra este dispositivo para desbloquear la app sin escribir tu
          contraseña maestra.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            placeholder="Nombre del dispositivo"
            className="h-11 rounded-xl bg-surface-2 px-3 text-xs text-text-primary"
          />
          <button
            type="button"
            disabled={registeringPasskey}
            onClick={handleRegisterPasskey}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-bold text-black hover:bg-white/90 disabled:opacity-50 touch-manipulation"
          >
            <Plus className="h-3.5 w-3.5" />
            {registeringPasskey ? "Registrando..." : "Registrar Passkey"}
          </button>
        </div>

        {passkeys.length > 0 && (
          <div className="mt-4 divide-y divide-border-subtle rounded-xl bg-surface-2">
            {passkeys.map((pk) => (
              <div
                key={pk.id}
                className="flex items-center justify-between px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-text-primary">
                    {pk.deviceName}
                  </div>
                  <div className="text-[11px] text-text-secondary">
                    Registrada el{" "}
                    {new Date(pk.createdAt).toLocaleDateString("es-MX")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    startTransition(() => deletePasskeyAction(pk.id))
                  }
                  className="flex h-11 w-11 items-center justify-center text-text-secondary hover:text-semantic-expense"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Atajo de iOS */}
      <section className="rounded-2xl bg-surface-1 p-5 ring-1 ring-border-subtle">
        <h2 className="flex items-center gap-2 text-base font-semibold text-text-primary">
          <Smartphone className="h-4 w-4 text-accent-primary" />
          Integración Atajo de iOS (Apple Pay)
        </h2>
        <p className="mt-1 text-xs text-text-secondary">
          Configura una automatización en la app Atajos de iOS al pagar con
          Apple Pay o Botón de Acción enviando un <code>POST</code> JSON:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-surface-2 p-3 text-[11px] text-text-primary">
{`POST https://TU-DOMINIO/api/webhooks/ios-shortcut
Authorization: Bearer <IOS_SHORTCUT_TOKEN>
Content-Type: application/json

{
  "amount": 145.50,
  "merchant": "OXXO 50291",
  "cardAlias": "BBVA Azul"
}`}
        </pre>
      </section>

      {/* Plantillas recurrentes */}
      <section className="rounded-2xl bg-surface-1 p-5 ring-1 ring-border-subtle">
        <h2 className="flex items-center gap-2 text-base font-semibold text-text-primary">
          <RefreshCw className="h-4 w-4 text-accent-primary" />
          Movimientos recurrentes
        </h2>
        <form
          onSubmit={handleAddRecurring}
          className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
        >
          <input
            type="text"
            required
            value={recDesc}
            onChange={(e) => setRecDesc(e.target.value)}
            placeholder="Descripción (ej. Renta, Spotify)"
            className="h-11 rounded-xl bg-surface-2 px-3 text-xs text-text-primary placeholder:text-zinc-600"
          />
          <input
            type="text"
            inputMode="decimal"
            required
            value={recAmount}
            onChange={(e) => setRecAmount(e.target.value)}
            placeholder="Monto estimado (MXN)"
            className="tabular-nums h-11 rounded-xl bg-surface-2 px-3 text-xs text-text-primary placeholder:text-zinc-600"
          />
          <select
            value={recType}
            onChange={(e) =>
              setRecType(e.target.value as "expense" | "income")
            }
            className="h-11 rounded-xl bg-surface-2 px-3 text-xs text-text-primary"
          >
            <option value="expense">Gasto</option>
            <option value="income">Ingreso</option>
          </select>
          <select
            value={recAccountId}
            onChange={(e) => setRecAccountId(e.target.value)}
            className="h-11 rounded-xl bg-surface-2 px-3 text-xs text-text-primary"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            value={recCategoryId}
            onChange={(e) => setRecCategoryId(e.target.value)}
            className="h-11 rounded-xl bg-surface-2 px-3 text-xs text-text-primary"
          >
            {categories
              .filter((c) => c.type === recType)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
          <select
            value={recFreq}
            onChange={(e) =>
              setRecFreq(e.target.value as RecurringTemplate["frequency"])
            }
            className="h-11 rounded-xl bg-surface-2 px-3 text-xs text-text-primary"
          >
            <option value="weekly">Semanal</option>
            <option value="biweekly">Quincenal</option>
            <option value="monthly">Mensual</option>
            <option value="yearly">Anual</option>
          </select>
          <input
            type="date"
            required
            value={recNextDate}
            onChange={(e) => setRecNextDate(e.target.value)}
            className="h-11 rounded-xl bg-surface-2 px-3 text-xs text-text-primary"
          />
          <button
            type="submit"
            disabled={isPending || accounts.length === 0}
            className="min-h-[44px] rounded-xl bg-accent-primary px-4 text-xs font-bold text-black hover:brightness-110 disabled:opacity-50 sm:col-span-2 touch-manipulation"
          >
            Agregar plantilla recurrente
          </button>
        </form>

        {recurringTemplates.length > 0 && (
          <div className="mt-4 divide-y divide-border-subtle rounded-xl bg-surface-2">
            {recurringTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-text-primary">
                    {tpl.description} ·{" "}
                    <span className="tabular-nums">
                      {formatCentsMxn(tpl.estimatedAmountCents)}
                    </span>
                  </div>
                  <div className="text-[11px] text-text-secondary">
                    {FREQ_LABELS[tpl.frequency]} · Próxima: {tpl.nextDueDate}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      startTransition(() =>
                        toggleRecurringTemplateAction(tpl.id, !tpl.isActive)
                      )
                    }
                    className={`min-h-[36px] rounded-lg px-2.5 text-[11px] font-semibold ${
                      tpl.isActive
                        ? "bg-accent-primary/15 text-accent-primary"
                        : "bg-black/40 text-text-secondary"
                    }`}
                  >
                    {tpl.isActive ? "Activa" : "Pausada"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      startTransition(() =>
                        deleteRecurringTemplateAction(tpl.id)
                      )
                    }
                    className="flex h-11 w-11 items-center justify-center text-text-secondary hover:text-semantic-expense"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Categorías */}
      <section className="rounded-2xl bg-surface-1 p-5 ring-1 ring-border-subtle">
        <h2 className="flex items-center gap-2 text-base font-semibold text-text-primary">
          <Tag className="h-4 w-4 text-accent-primary" />
          Categorías
        </h2>

        <form
          onSubmit={handleAddCategory}
          className="mt-4 flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Nueva categoría"
            className="h-11 flex-1 min-w-[150px] rounded-xl bg-surface-2 px-3 text-xs text-text-primary placeholder:text-zinc-600"
          />
          <select
            value={catType}
            onChange={(e) =>
              setCatType(e.target.value as "expense" | "income")
            }
            className="h-11 rounded-xl bg-surface-2 px-3 text-xs text-text-primary"
          >
            <option value="expense">Gasto</option>
            <option value="income">Ingreso</option>
          </select>
          <input
            type="text"
            inputMode="decimal"
            value={catBudget}
            onChange={(e) => setCatBudget(e.target.value)}
            placeholder="Presupuesto MXN (opc.)"
            className="tabular-nums h-11 w-36 rounded-xl bg-surface-2 px-3 text-xs text-text-primary placeholder:text-zinc-600"
          />
          <input
            type="color"
            value={catColor}
            onChange={(e) => setCatColor(e.target.value)}
            className="h-11 w-11 cursor-pointer rounded-xl bg-surface-2 p-1"
          />
          <button
            type="submit"
            disabled={isPending}
            className="min-h-[44px] rounded-xl bg-white px-4 text-xs font-bold text-black hover:bg-white/90"
          >
            Agregar
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((c) => (
            <div
              key={c.id}
              className="flex min-h-[36px] items-center gap-2 rounded-full bg-surface-2 px-3 text-xs"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: c.color }}
              />
              <span className="text-text-primary">{c.name}</span>
              <span className="text-[10px] text-text-secondary">
                {c.type === "income" ? "Ing" : "Gas"}
              </span>
              <button
                type="button"
                onClick={() =>
                  startTransition(() => deleteCategoryAction(c.id))
                }
                aria-label={`Eliminar ${c.name}`}
                className="ml-0.5 text-text-secondary hover:text-semantic-expense"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Cerrar sesión en móvil */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={handleLogout}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-surface-1 text-xs font-semibold text-text-secondary ring-1 ring-border-subtle hover:text-text-primary touch-manipulation"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}

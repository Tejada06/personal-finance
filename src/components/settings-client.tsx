"use client";

import { useState, useTransition } from "react";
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

  // Passkey
  const [deviceName, setDeviceName] = useState("Mi iPhone");
  const [registeringPasskey, setRegisteringPasskey] = useState(false);

  // Nueva categoría
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<"expense" | "income">("expense");
  const [catColor, setCatColor] = useState("#10b981");

  // Nueva plantilla recurrente
  const [recDesc, setRecDesc] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recType, setRecType] = useState<"expense" | "income">("expense");
  const [recFreq, setRecFreq] = useState<RecurringTemplate["frequency"]>("monthly");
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
        });
        setCatName("");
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
      categories.find((c) => c.id === recCategoryId && c.type === recType)?.id ??
      categories.find((c) => c.type === recType)?.id;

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
    <div className="space-y-8">
      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Respaldos manuales */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
          <Download className="h-4 w-4 text-emerald-400" />
          Respaldos y exportación
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Descarga tus movimientos en CSV para hojas de cálculo o un respaldo
          íntegro en JSON de todas tus tablas.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href="/api/export?format=csv"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </a>
          <a
            href="/api/export?format=json"
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-100 transition hover:bg-zinc-700"
          >
            <Download className="h-3.5 w-3.5" />
            Respaldo JSON completo
          </a>
        </div>
      </section>

      {/* Seguridad: Passkeys (Face ID / Touch ID) */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
          <Fingerprint className="h-4 w-4 text-emerald-400" />
          Passkeys (Face ID / Touch ID)
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Registra este dispositivo para desbloquear la app sin escribir tu
          contraseña maestra.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            placeholder="Nombre del dispositivo"
            className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
          />
          <button
            type="button"
            disabled={registeringPasskey}
            onClick={handleRegisterPasskey}
            className="flex items-center gap-1.5 rounded-xl bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {registeringPasskey ? "Registrando..." : "Registrar Passkey"}
          </button>
        </div>

        {passkeys.length > 0 && (
          <div className="mt-4 divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-950/60">
            {passkeys.map((pk) => (
              <div
                key={pk.id}
                className="flex items-center justify-between px-3 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-zinc-200">
                    {pk.deviceName}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Registrada el{" "}
                    {new Date(pk.createdAt).toLocaleDateString("es-MX")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    startTransition(() => deletePasskeyAction(pk.id))
                  }
                  className="text-zinc-500 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Atajo de iOS */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
          <Smartphone className="h-4 w-4 text-emerald-400" />
          Integración Atajo de iOS (Apple Pay)
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Configura una automatización en la app Atajos de iOS al pagar con
          Apple Pay o Botón de Acción enviando un <code>POST</code> JSON:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-[11px] text-zinc-300">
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
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
          <RefreshCw className="h-4 w-4 text-emerald-400" />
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
            className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
          />
          <input
            type="text"
            inputMode="decimal"
            required
            value={recAmount}
            onChange={(e) => setRecAmount(e.target.value)}
            placeholder="Monto estimado (MXN)"
            className="tabular-nums rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
          />
          <select
            value={recType}
            onChange={(e) =>
              setRecType(e.target.value as "expense" | "income")
            }
            className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
          >
            <option value="expense">Gasto</option>
            <option value="income">Ingreso</option>
          </select>
          <select
            value={recAccountId}
            onChange={(e) => setRecAccountId(e.target.value)}
            className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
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
            className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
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
            className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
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
            className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
          />
          <button
            type="submit"
            disabled={isPending || accounts.length === 0}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 sm:col-span-2"
          >
            Agregar plantilla recurrente
          </button>
        </form>

        {recurringTemplates.length > 0 && (
          <div className="mt-4 divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-950/60">
            {recurringTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-zinc-200">
                    {tpl.description} ·{" "}
                    <span className="tabular-nums">
                      {formatCentsMxn(tpl.estimatedAmountCents)}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500">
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
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                      tpl.isActive
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {tpl.isActive ? "Activa" : "Pausada"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      startTransition(() => deleteRecurringTemplateAction(tpl.id))
                    }
                    className="text-zinc-500 hover:text-rose-400"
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
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
          <Tag className="h-4 w-4 text-emerald-400" />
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
            className="flex-1 min-w-[150px] rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
          />
          <select
            value={catType}
            onChange={(e) =>
              setCatType(e.target.value as "expense" | "income")
            }
            className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
          >
            <option value="expense">Gasto</option>
            <option value="income">Ingreso</option>
          </select>
          <input
            type="color"
            value={catColor}
            onChange={(e) => setCatColor(e.target.value)}
            className="h-8 w-10 cursor-pointer rounded-lg border border-zinc-800 bg-zinc-950 p-0.5"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-xl bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            Agregar
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((c) => (
            <div
              key={c.id}
              className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1 text-xs"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: c.color }}
              />
              <span className="text-zinc-200">{c.name}</span>
              <span className="text-[10px] text-zinc-500">
                {c.type === "income" ? "Ing" : "Gas"}
              </span>
              <button
                type="button"
                onClick={() =>
                  startTransition(() => deleteCategoryAction(c.id))
                }
                className="text-zinc-500 hover:text-rose-400"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Cerrar sesión (útil en móvil) */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 py-3 text-xs font-medium text-zinc-400"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}

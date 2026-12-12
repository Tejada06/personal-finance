"use client";

import { useState, useTransition } from "react";
import { ChevronDown, ChevronUp, CreditCard, Plus, X } from "lucide-react";
import { createTransactionAction } from "@/app/actions/transactions";
import type { Category } from "@/db/schema";
import type { AccountWithBalance } from "@/lib/finance/queries";
import { formatCentsMxn } from "@/lib/finance/money";

interface QuickCaptureDrawerProps {
  accounts: AccountWithBalance[];
  categories: Category[];
  todayStr: string;
  open: boolean;
  onClose: () => void;
}

const MSI_OPTIONS = [3, 6, 9, 12, 18, 24] as const;

export function QuickCaptureDrawer({
  accounts,
  categories,
  todayStr,
  open,
  onClose,
}: QuickCaptureDrawerProps) {
  const [isPending, startTransition] = useTransition();
  const [type, setType] = useState<"expense" | "income" | "transfer">("expense");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? "");
  const [transferAccountId, setTransferAccountId] = useState<string>(
    accounts[1]?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState<string>("");
  const [showMore, setShowMore] = useState(false);
  const [merchantName, setMerchantName] = useState("");
  const [description, setDescription] = useState("");
  const [transactionDate, setTransactionDate] = useState(todayStr);
  const [installments, setInstallments] = useState<number | null>(null);
  const [tagsRaw, setTagsRaw] = useState("");
  const [foreignAmount, setForeignAmount] = useState("");
  const [foreignCurrency, setForeignCurrency] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const selectedAccount = accounts.find((a) => a.id === accountId) ?? accounts[0];
  const filteredCategories = categories.filter((c) =>
    type === "income" ? c.type === "income" : c.type === "expense"
  );
  const activeCategoryId =
    filteredCategories.some((c) => c.id === categoryId)
      ? categoryId
      : (filteredCategories[0]?.id ?? "");

  const isCreditCardExpense =
    type === "expense" && selectedAccount?.type === "credit_card";

  function resetAndClose() {
    setAmount("");
    setMerchantName("");
    setDescription("");
    setInstallments(null);
    setTagsRaw("");
    setForeignAmount("");
    setForeignCurrency("");
    setShowMore(false);
    setError(null);
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!selectedAccount) {
      setError("Primero crea una cuenta en la sección Cuentas.");
      return;
    }

    const effectiveType =
      type === "transfer" &&
      accounts.find((a) => a.id === transferAccountId)?.type === "credit_card"
        ? "cc_payment"
        : type;

    const tagNames = tagsRaw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    startTransition(async () => {
      try {
        await createTransactionAction({
          accountId: selectedAccount.id,
          transferAccountId:
            type === "transfer" ? transferAccountId || null : null,
          categoryId: type === "transfer" ? null : activeCategoryId || null,
          type: effectiveType,
          amount,
          transactionDate,
          merchantName: merchantName || null,
          description: description || null,
          installments: isCreditCardExpense ? installments : null,
          originalAmount: foreignAmount || null,
          originalCurrency: foreignCurrency || null,
          tagNames,
        });
        resetAndClose();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Error al guardar movimiento"
        );
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 pb-8 shadow-2xl sm:rounded-3xl sm:pb-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex rounded-xl bg-zinc-950 p-1 ring-1 ring-zinc-800">
            {(
              [
                { key: "expense", label: "Gasto" },
                { key: "income", label: "Ingreso" },
                { key: "transfer", label: "Transf." },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setType(tab.key);
                  if (tab.key !== "expense") setInstallments(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  type === tab.key
                    ? tab.key === "income"
                      ? "bg-emerald-500 text-zinc-950"
                      : tab.key === "transfer"
                        ? "bg-sky-500 text-zinc-950"
                        : "bg-zinc-100 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-full p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Toque 1: Monto grande */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-medium text-zinc-500">$</span>
              <input
                type="text"
                inputMode="decimal"
                autoFocus
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="tabular-nums w-full bg-transparent text-3xl font-bold tracking-tight text-zinc-100 placeholder:text-zinc-700 focus:outline-none"
              />
              <span className="text-xs font-semibold text-zinc-500">MXN</span>
            </div>
          </div>

          {/* Toque 2: Selector rápido de cuenta */}
          <div>
            <p className="mb-1.5 text-xs font-medium text-zinc-400">
              {type === "transfer" ? "Desde cuenta" : "Cuenta"}
            </p>
            {accounts.length === 0 ? (
              <p className="text-xs text-amber-400">
                No hay cuentas activas. Crea una en la pestaña Cuentas.
              </p>
            ) : (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {accounts.map((acc) => {
                  const selected = acc.id === selectedAccount?.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setAccountId(acc.id);
                        if (acc.type !== "credit_card") setInstallments(null);
                      }}
                      className={`shrink-0 rounded-xl border px-3 py-2 text-left text-xs transition ${
                        selected
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                      }`}
                    >
                      <div className="font-medium">{acc.name}</div>
                      <div className="tabular-nums text-[11px] text-zinc-400">
                        {formatCentsMxn(acc.balanceCents)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {type === "transfer" ? (
            <div>
              <p className="mb-1.5 text-xs font-medium text-zinc-400">
                Hacia cuenta / tarjeta
              </p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {accounts
                  .filter((a) => a.id !== selectedAccount?.id)
                  .map((acc) => {
                    const selected = acc.id === transferAccountId;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setTransferAccountId(acc.id)}
                        className={`shrink-0 rounded-xl border px-3 py-2 text-left text-xs transition ${
                          selected
                            ? "border-sky-500 bg-sky-500/15 text-sky-300"
                            : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                        }`}
                      >
                        <div className="font-medium">{acc.name}</div>
                        <div className="text-[11px] text-zinc-400">
                          {acc.type === "credit_card" ? "Pago TDC" : "Destino"}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          ) : (
            <div>
              <p className="mb-1.5 text-xs font-medium text-zinc-400">
                Categoría
              </p>
              <div className="flex flex-wrap gap-1.5">
                {filteredCategories.map((cat) => {
                  const selected = cat.id === activeCategoryId;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        selected
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selector rápido MSI cuando es gasto en tarjeta de crédito */}
          {isCreditCardExpense && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                  <CreditCard className="h-3.5 w-3.5 text-emerald-400" />
                  ¿Compra a Meses Sin Intereses?
                </span>
                {installments && (
                  <button
                    type="button"
                    onClick={() => setInstallments(null)}
                    className="text-[11px] text-zinc-400 hover:text-zinc-200"
                  >
                    Contado
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MSI_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      setInstallments(installments === m ? null : m)
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      installments === m
                        ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                        : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
                    }`}
                  >
                    {m} MSI
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Opciones adicionales */}
          <div>
            <button
              type="button"
              onClick={() => setShowMore((prev) => !prev)}
              className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-200"
            >
              {showMore ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              {showMore ? "Ocultar detalles" : "Nota, comercio, etiquetas o fecha"}
            </button>

            {showMore && (
              <div className="mt-3 space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    placeholder="Comercio (ej. OXXO, Amazon)"
                    className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descripción o nota opcional"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="Etiquetas separadas por coma (ej. viaje, trabajo)"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={foreignAmount}
                    onChange={(e) => setForeignAmount(e.target.value)}
                    placeholder="Monto original (ej. 14.99)"
                    className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={3}
                    value={foreignCurrency}
                    onChange={(e) => setForeignCurrency(e.target.value.toUpperCase())}
                    placeholder="Moneda ref. (USD)"
                    className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs uppercase text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Toque 3: Guardar */}
          <button
            type="submit"
            disabled={isPending || accounts.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {isPending
              ? "Guardando..."
              : installments
                ? `Guardar en ${installments} MSI`
                : "Guardar movimiento"}
          </button>
        </form>
      </div>
    </div>
  );
}

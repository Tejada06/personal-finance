"use client";

import { useState, useTransition } from "react";
import { ChevronDown, ChevronUp, CreditCard, Globe, X } from "lucide-react";
import { createTransactionAction } from "@/app/actions/transactions";
import type { Category } from "@/db/schema";
import { formatCentsMxn } from "@/lib/finance/money";
import type { AccountWithBalance } from "@/lib/finance/queries";
import { NumericKeypad } from "./numeric-keypad";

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
  const defaultAccount =
    accounts.find((a) => a.isDefaultShortcut) ?? accounts[0];
  const [isPending, startTransition] = useTransition();
  const [type, setType] = useState<"expense" | "income" | "transfer">(
    "expense"
  );
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState<string>(defaultAccount?.id ?? "");
  const [transferAccountId, setTransferAccountId] = useState<string>(
    accounts.find((a) => a.id !== defaultAccount?.id)?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState<string>("");
  const [showMore, setShowMore] = useState(false);
  const [showForeign, setShowForeign] = useState(false);
  const [merchantName, setMerchantName] = useState("");
  const [description, setDescription] = useState("");
  const [transactionDate, setTransactionDate] = useState(todayStr);
  const [installments, setInstallments] = useState<number | null>(null);
  const [tagsRaw, setTagsRaw] = useState("");
  const [foreignAmount, setForeignAmount] = useState("");
  const [foreignCurrency, setForeignCurrency] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const selectedAccount =
    accounts.find((a) => a.id === accountId) ?? defaultAccount;
  const filteredCategories = categories.filter((c) =>
    type === "income" ? c.type === "income" : c.type === "expense"
  );
  const activeCategoryId = filteredCategories.some((c) => c.id === categoryId)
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
    setShowForeign(false);
    setError(null);
    onClose();
  }

  function submitTransaction() {
    setError(null);

    if (!selectedAccount) {
      setError("Primero crea una cuenta en la sección Cuentas.");
      return;
    }

    const numericAmount = Number(amount);
    if (!amount || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Ingresa un monto mayor a $0.00.");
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitTransaction();
  }

  const ctaLabel = isPending
    ? "Guardando..."
    : installments
      ? `Guardar en ${installments} MSI`
      : type === "income"
        ? "Guardar ingreso"
        : type === "transfer"
          ? "Guardar transferencia"
          : "Guardar gasto";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-3xl border border-border-subtle bg-surface-1 px-4 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:pb-5"
      >
        {/* Cabecera compacta */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex rounded-xl bg-surface-2 p-1">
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
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition touch-manipulation ${
                  type === tab.key
                    ? tab.key === "income"
                      ? "bg-semantic-income text-black"
                      : tab.key === "transfer"
                        ? "bg-white text-black"
                        : "bg-accent-primary text-black"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowForeign((prev) => !prev)}
              aria-label="Referencia moneda extranjera"
              className={`flex h-11 w-11 items-center justify-center rounded-full transition touch-manipulation ${
                showForeign
                  ? "bg-accent-primary/20 text-accent-primary"
                  : "text-text-secondary hover:bg-surface-2 hover:text-text-primary"
              }`}
            >
              <Globe className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={resetAndClose}
              aria-label="Cerrar"
              className="flex h-11 w-11 items-center justify-center rounded-full text-text-secondary transition hover:bg-surface-2 hover:text-text-primary touch-manipulation"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Display protagonista del monto */}
        <div className="my-2 flex flex-col items-center justify-center py-1">
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-medium text-text-secondary">$</span>
            <span
              className={`tabular-nums text-5xl font-bold tracking-tight ${
                amount ? "text-text-primary" : "text-zinc-600"
              }`}
            >
              {amount || "0.00"}
            </span>
            <span className="text-xs font-semibold text-text-secondary">
              MXN
            </span>
          </div>
        </div>

        {error && (
          <div className="mb-2 rounded-xl border border-semantic-expense/30 bg-semantic-expense/10 px-3 py-2 text-center text-xs text-semantic-expense">
            {error}
          </div>
        )}

        {/* Zona de selectores para el pulgar */}
        <div className="no-scrollbar flex-1 space-y-2.5 overflow-y-auto pb-3">
          {/* Fila 1: Cuentas */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto py-0.5">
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
                  className={`flex min-h-[44px] shrink-0 flex-col justify-center rounded-xl px-3.5 py-1.5 text-left text-xs transition touch-manipulation ${
                    selected
                      ? "bg-accent-primary text-black"
                      : "bg-surface-2 text-text-primary hover:bg-white/10"
                  }`}
                >
                  <div className="font-semibold leading-tight">{acc.name}</div>
                  <div
                    className={`tabular-nums text-[10px] ${
                      selected ? "text-black/75" : "text-text-secondary"
                    }`}
                  >
                    {formatCentsMxn(acc.balanceCents)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Fila 2: Categorías o Cuenta destino */}
          {type === "transfer" ? (
            <div className="no-scrollbar flex gap-2 overflow-x-auto py-0.5">
              {accounts
                .filter((a) => a.id !== selectedAccount?.id)
                .map((acc) => {
                  const selected = acc.id === transferAccountId;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setTransferAccountId(acc.id)}
                      className={`flex min-h-[44px] shrink-0 flex-col justify-center rounded-xl px-3.5 py-1.5 text-left text-xs transition touch-manipulation ${
                        selected
                          ? "bg-white text-black"
                          : "bg-surface-2 text-text-primary hover:bg-white/10"
                      }`}
                    >
                      <div className="font-semibold leading-tight">
                        → {acc.name}
                      </div>
                      <div
                        className={`text-[10px] ${
                          selected ? "text-black/70" : "text-text-secondary"
                        }`}
                      >
                        {acc.type === "credit_card" ? "Pago TDC" : "Destino"}
                      </div>
                    </button>
                  );
                })}
            </div>
          ) : (
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto py-0.5">
              {filteredCategories.map((cat) => {
                const selected = cat.id === activeCategoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-3.5 text-xs font-medium transition touch-manipulation ${
                      selected
                        ? "bg-white text-black"
                        : "bg-surface-2 text-text-primary hover:bg-white/10"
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
          )}

          {/* Selector rápido MSI cuando aplica */}
          {isCreditCardExpense && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5">
              <span className="flex shrink-0 items-center gap-1 pr-1 text-[11px] font-medium text-text-secondary">
                <CreditCard className="h-3.5 w-3.5 text-accent-primary" />
                MSI:
              </span>
              {MSI_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setInstallments(installments === m ? null : m)}
                  className={`min-h-[36px] shrink-0 rounded-lg px-2.5 text-xs font-semibold transition touch-manipulation ${
                    installments === m
                      ? "bg-accent-primary text-black"
                      : "bg-surface-2 text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          )}

          {/* Referencia divisa extranjera */}
          {showForeign && (
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-2.5">
              <input
                type="text"
                inputMode="decimal"
                value={foreignAmount}
                onChange={(e) => setForeignAmount(e.target.value)}
                placeholder="Monto orig. (14.99)"
                className="rounded-xl bg-black/50 px-3 py-2 text-xs text-text-primary placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-accent-primary"
              />
              <input
                type="text"
                maxLength={3}
                value={foreignCurrency}
                onChange={(e) =>
                  setForeignCurrency(e.target.value.toUpperCase())
                }
                placeholder="Divisa (USD)"
                className="rounded-xl bg-black/50 px-3 py-2 text-xs uppercase text-text-primary placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-accent-primary"
              />
            </div>
          )}

          {/* Toggle de nota, comercio, fecha y etiquetas */}
          <div>
            <button
              type="button"
              onClick={() => setShowMore((prev) => !prev)}
              className="flex min-h-[36px] items-center gap-1 text-xs font-medium text-text-secondary hover:text-text-primary"
            >
              {showMore ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              {showMore
                ? "Ocultar detalles"
                : "Agregar comercio, nota, fecha o etiquetas"}
            </button>

            {showMore && (
              <div className="mt-2 space-y-2 rounded-2xl bg-surface-2 p-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    placeholder="Comercio (ej. OXXO)"
                    className="rounded-xl bg-black/50 px-3 py-2 text-xs text-text-primary placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-accent-primary"
                  />
                  <input
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="rounded-xl bg-black/50 px-3 py-2 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                  />
                </div>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Nota opcional"
                  className="w-full rounded-xl bg-black/50 px-3 py-2 text-xs text-text-primary placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-accent-primary"
                />
                <input
                  type="text"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="Etiquetas separadas por coma"
                  className="w-full rounded-xl bg-black/50 px-3 py-2 text-xs text-text-primary placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-accent-primary"
                />
              </div>
            )}
          </div>
        </div>

        {/* Teclado numérico propio + CTA */}
        <div className="space-y-3 border-t border-border-subtle pt-3">
          <NumericKeypad
            value={amount}
            onChange={setAmount}
            onSubmit={submitTransaction}
            disabled={isPending}
          />

          <button
            type="submit"
            disabled={isPending || accounts.length === 0}
            className="h-12 w-full rounded-2xl bg-accent-primary text-sm font-bold text-black transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50 touch-manipulation"
          >
            {ctaLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

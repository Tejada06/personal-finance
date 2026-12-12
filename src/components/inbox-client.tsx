"use client";

import { useState, useTransition } from "react";
import { Check, CreditCard, RefreshCw, Trash2 } from "lucide-react";
import {
  approveReviewTransactionAction,
  confirmRecurringTransactionAction,
  convertTransactionToMsiAction,
  deleteTransactionAction,
} from "@/app/actions/transactions";
import type { Category } from "@/db/schema";
import { centsToDecimalString, formatCentsMxn } from "@/lib/finance/money";
import type { TransactionView } from "@/lib/finance/queries";

interface InboxClientProps {
  needsReview: TransactionView[];
  pendingConfirmation: TransactionView[];
  categories: Category[];
}

const MSI_CHOICES = [3, 6, 9, 12, 18, 24] as const;

export function InboxClient({
  needsReview,
  pendingConfirmation,
  categories,
}: InboxClientProps) {
  const [isPending, startTransition] = useTransition();
  const [selectedCategories, setSelectedCategories] = useState<
    Record<string, string>
  >({});
  const [msiOpenId, setMsiOpenId] = useState<string | null>(null);
  const [recurringAmounts, setRecurringAmounts] = useState<
    Record<string, string>
  >({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const expenseCategories = categories.filter((c) => c.type === "expense");

  function getCategoryForTx(tx: TransactionView): string {
    return (
      selectedCategories[tx.id] ??
      tx.categoryId ??
      expenseCategories[0]?.id ??
      ""
    );
  }

  function handleApprove(tx: TransactionView) {
    setFeedback(null);
    startTransition(async () => {
      await approveReviewTransactionAction({
        id: tx.id,
        categoryId: getCategoryForTx(tx) || null,
      });
    });
  }

  function handleConvertMsi(tx: TransactionView, months: number) {
    setFeedback(null);
    startTransition(async () => {
      try {
        await convertTransactionToMsiAction({
          transactionId: tx.id,
          installments: months,
          categoryId: getCategoryForTx(tx) || null,
        });
        setMsiOpenId(null);
      } catch (err) {
        setFeedback(
          err instanceof Error ? err.message : "No se pudo convertir a MSI"
        );
      }
    });
  }

  function handleConfirmRecurring(tx: TransactionView) {
    setFeedback(null);
    const amount =
      recurringAmounts[tx.id] ?? centsToDecimalString(tx.amountCents);
    startTransition(async () => {
      try {
        await confirmRecurringTransactionAction({ id: tx.id, amount });
      } catch (err) {
        setFeedback(
          err instanceof Error ? err.message : "Monto inválido al confirmar"
        );
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteTransactionAction(id);
    });
  }

  return (
    <div className="space-y-8">
      {feedback && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {feedback}
        </div>
      )}

      {/* Sección 1: Por revisar (Atajo de iOS) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Por revisar ({needsReview.length})
          </h2>
        </div>

        {needsReview.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">
            No hay movimientos capturados por revisar.
          </div>
        ) : (
          <div className="space-y-3">
            {needsReview.map((tx) => {
              const isCreditCard = tx.accountType === "credit_card";
              const msiExpanded = msiOpenId === tx.id;
              return (
                <div
                  key={tx.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-zinc-100">
                        {tx.merchantName || tx.description || "Gasto sin nombre"}
                      </div>
                      <div className="mt-0.5 text-xs text-zinc-400">
                        {tx.transactionDate} · {tx.accountName}
                      </div>
                    </div>
                    <div className="tabular-nums text-lg font-bold text-zinc-100">
                      {formatCentsMxn(tx.amountCents)}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <select
                      value={getCategoryForTx(tx)}
                      onChange={(e) =>
                        setSelectedCategories((prev) => ({
                          ...prev,
                          [tx.id]: e.target.value,
                        }))
                      }
                      className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="">Sin categoría</option>
                      {expenseCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleApprove(tx)}
                      className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Aprobar
                    </button>

                    {isCreditCard && !tx.installmentPlanId && (
                      <button
                        type="button"
                        onClick={() =>
                          setMsiOpenId(msiExpanded ? null : tx.id)
                        }
                        className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                      >
                        <CreditCard className="h-3.5 w-3.5 text-emerald-400" />
                        Convertir a MSI
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(tx.id)}
                      aria-label="Eliminar"
                      className="rounded-xl border border-zinc-800 p-2 text-zinc-500 hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {msiExpanded && (
                    <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                      <p className="mb-2 text-xs text-zinc-400">
                        Selecciona el plazo a Meses Sin Intereses:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {MSI_CHOICES.map((m) => (
                          <button
                            key={m}
                            type="button"
                            disabled={isPending}
                            onClick={() => handleConvertMsi(tx, m)}
                            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950"
                          >
                            {m} MSI
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Sección 2: Recurrentes por confirmar */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Recurrentes por confirmar ({pendingConfirmation.length})
        </h2>

        {pendingConfirmation.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">
            No hay cobros o ingresos recurrentes pendientes.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingConfirmation.map((tx) => {
              const amountVal =
                recurringAmounts[tx.id] ?? centsToDecimalString(tx.amountCents);
              return (
                <div
                  key={tx.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
                        <RefreshCw className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-zinc-100">
                          {tx.description || tx.merchantName || "Recurrente"}
                        </div>
                        <div className="text-xs text-zinc-400">
                          Vence: {tx.transactionDate} · {tx.accountName} ·{" "}
                          {tx.type === "income" ? "Ingreso" : "Gasto"}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[140px]">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500">
                        $
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={amountVal}
                        onChange={(e) =>
                          setRecurringAmounts((prev) => ({
                            ...prev,
                            [tx.id]: e.target.value,
                          }))
                        }
                        className="tabular-nums w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2 pl-7 pr-3 text-sm font-semibold text-zinc-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleConfirmRecurring(tx)}
                      className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Confirmar
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(tx.id)}
                      aria-label="Omitir"
                      className="rounded-xl border border-zinc-800 p-2 text-zinc-500 hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

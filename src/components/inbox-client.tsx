"use client";

import { useState, useTransition } from "react";
import {
  Check,
  CreditCard,
  Pencil,
  RefreshCw,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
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
  const [msiOpenId, setMsiOpenId] = useState<string | null>(null);
  const [editingTx, setEditingTx] = useState<TransactionView | null>(null);
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const expenseCategories = categories.filter((c) => c.type === "expense");

  function openEditModal(tx: TransactionView) {
    setEditingTx(tx);
    setEditCategoryId(tx.categoryId ?? expenseCategories[0]?.id ?? "");
    setEditDescription(tx.description ?? tx.merchantName ?? "");
    setEditAmount(centsToDecimalString(tx.amountCents));
    setFeedback(null);
  }

  function handleQuickApprove(tx: TransactionView) {
    setFeedback(null);
    startTransition(async () => {
      await approveReviewTransactionAction({
        id: tx.id,
        categoryId: tx.categoryId ?? expenseCategories[0]?.id ?? null,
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
          categoryId: tx.categoryId ?? expenseCategories[0]?.id ?? null,
        });
        setMsiOpenId(null);
      } catch (err) {
        setFeedback(
          err instanceof Error ? err.message : "No se pudo convertir a MSI"
        );
      }
    });
  }

  function handleQuickConfirmRecurring(tx: TransactionView) {
    setFeedback(null);
    startTransition(async () => {
      try {
        await confirmRecurringTransactionAction({
          id: tx.id,
          amount: centsToDecimalString(tx.amountCents),
        });
      } catch (err) {
        setFeedback(
          err instanceof Error ? err.message : "Error al confirmar movimiento"
        );
      }
    });
  }

  function handleSaveModal(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTx) return;
    setFeedback(null);

    startTransition(async () => {
      try {
        if (editingTx.status === "pending_confirmation") {
          await confirmRecurringTransactionAction({
            id: editingTx.id,
            amount: editAmount,
          });
        } else {
          await approveReviewTransactionAction({
            id: editingTx.id,
            categoryId: editCategoryId || null,
            description: editDescription || null,
          });
        }
        setEditingTx(null);
      } catch (err) {
        setFeedback(
          err instanceof Error ? err.message : "No se pudo guardar cambios"
        );
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteTransactionAction(id);
      if (editingTx?.id === id) setEditingTx(null);
    });
  }

  return (
    <div className="space-y-8">
      {feedback && (
        <div className="rounded-2xl border border-semantic-expense/30 bg-semantic-expense/10 px-4 py-3 text-sm text-semantic-expense">
          {feedback}
        </div>
      )}

      {/* Sección 1: Por revisar (Apple Pay / Atajo iOS) */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Por revisar ({needsReview.length})
        </h2>

        {needsReview.length === 0 ? (
          <div className="rounded-2xl bg-surface-1 p-6 text-center text-sm text-text-secondary ring-1 ring-border-subtle">
            No hay movimientos pendientes por revisar.
          </div>
        ) : (
          <div className="space-y-3">
            {needsReview.map((tx) => {
              const isCreditCard = tx.accountType === "credit_card";
              const msiExpanded = msiOpenId === tx.id;
              return (
                <div
                  key={tx.id}
                  className="rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle"
                >
                  {/* Cabecera y cuerpo tocables para edición completa */}
                  <button
                    type="button"
                    onClick={() => openEditModal(tx)}
                    className="w-full text-left touch-manipulation"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-semibold text-text-primary">
                            {tx.merchantName ||
                              tx.description ||
                              "Gasto sin nombre"}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-semantic-warning/15 px-2 py-0.5 text-[10px] font-semibold text-semantic-warning">
                            <Smartphone className="h-2.5 w-2.5" />
                            Apple Pay / Atajo
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-text-secondary">
                          {tx.accountName} ·{" "}
                          {tx.categoryName ?? "Sin categoría"} ·{" "}
                          {tx.transactionDate}
                        </div>
                      </div>

                      <div className="tabular-nums shrink-0 text-lg font-bold text-text-primary">
                        {formatCentsMxn(tx.amountCents)}
                      </div>
                    </div>
                  </button>

                  {/* Barra de acciones directas de 1 toque */}
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleQuickApprove(tx)}
                      className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent-primary px-3 text-xs font-bold text-black transition active:scale-[0.98] disabled:opacity-50 touch-manipulation"
                    >
                      <Check className="h-4 w-4 stroke-[2.5]" />
                      Aprobar
                    </button>

                    {isCreditCard && !tx.installmentPlanId && (
                      <button
                        type="button"
                        onClick={() =>
                          setMsiOpenId(msiExpanded ? null : tx.id)
                        }
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-3.5 text-xs font-semibold text-text-primary transition active:scale-[0.98] touch-manipulation"
                      >
                        <CreditCard className="h-4 w-4 text-accent-primary" />
                        MSI
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditModal(tx)}
                      aria-label="Editar movimiento"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text-secondary transition hover:text-text-primary touch-manipulation"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(tx.id)}
                      aria-label="Eliminar movimiento"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text-secondary transition hover:text-semantic-expense touch-manipulation"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {msiExpanded && (
                    <div className="mt-3 rounded-xl bg-surface-2 p-3">
                      <p className="mb-2 text-xs text-text-secondary">
                        Convertir a Meses Sin Intereses:
                      </p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {MSI_CHOICES.map((m) => (
                          <button
                            key={m}
                            type="button"
                            disabled={isPending}
                            onClick={() => handleConvertMsi(tx, m)}
                            className="min-h-[44px] rounded-xl bg-accent-primary/15 text-xs font-bold text-accent-primary transition hover:bg-accent-primary hover:text-black touch-manipulation"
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
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Recurrentes por confirmar ({pendingConfirmation.length})
        </h2>

        {pendingConfirmation.length === 0 ? (
          <div className="rounded-2xl bg-surface-1 p-6 text-center text-sm text-text-secondary ring-1 ring-border-subtle">
            No hay cobros o ingresos recurrentes pendientes.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingConfirmation.map((tx) => (
              <div
                key={tx.id}
                className="rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle"
              >
                <button
                  type="button"
                  onClick={() => openEditModal(tx)}
                  className="w-full text-left touch-manipulation"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-semibold text-text-primary">
                          {tx.description || tx.merchantName || "Recurrente"}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
                          <RefreshCw className="h-2.5 w-2.5" />
                          Recurrente
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-text-secondary">
                        Vence {tx.transactionDate} · {tx.accountName} ·{" "}
                        {tx.type === "income" ? "Ingreso" : "Gasto"}
                      </div>
                    </div>

                    <div className="tabular-nums shrink-0 text-lg font-bold text-text-primary">
                      {formatCentsMxn(tx.amountCents)}
                    </div>
                  </div>
                </button>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleQuickConfirmRecurring(tx)}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent-primary px-4 text-xs font-bold text-black transition active:scale-[0.98] disabled:opacity-50 touch-manipulation"
                  >
                    <Check className="h-4 w-4 stroke-[2.5]" />
                    Confirmar
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(tx)}
                    aria-label="Editar monto antes de confirmar"
                    className="flex h-11 items-center gap-1.5 rounded-xl bg-surface-2 px-3 text-xs font-medium text-text-secondary hover:text-text-primary touch-manipulation"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Ajustar
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDelete(tx.id)}
                    aria-label="Omitir recurrente"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text-secondary transition hover:text-semantic-expense touch-manipulation"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modal de edición completa */}
      {editingTx && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingTx(null);
          }}
        >
          <form
            onSubmit={handleSaveModal}
            className="w-full max-w-md space-y-4 rounded-t-3xl border border-border-subtle bg-surface-1 p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:rounded-3xl sm:pb-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-text-primary">
                {editingTx.status === "pending_confirmation"
                  ? "Ajustar monto y confirmar"
                  : "Editar y aprobar"}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="flex h-11 w-11 items-center justify-center rounded-full text-text-secondary hover:bg-surface-2"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editingTx.status === "pending_confirmation" ? (
              <div>
                <label className="mb-1.5 block text-xs text-text-secondary">
                  Monto real (MXN)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="tabular-nums h-12 w-full rounded-xl bg-surface-2 px-3.5 text-lg font-bold text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-xs text-text-secondary">
                    Categoría
                  </label>
                  <select
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(e.target.value)}
                    className="h-11 w-full rounded-xl bg-surface-2 px-3 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                  >
                    <option value="">Sin categoría</option>
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-text-secondary">
                    Descripción / comercio
                  </label>
                  <input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="h-11 w-full rounded-xl bg-surface-2 px-3 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="h-12 w-full rounded-2xl bg-accent-primary text-sm font-bold text-black transition hover:brightness-110 disabled:opacity-50"
            >
              {isPending
                ? "Guardando..."
                : editingTx.status === "pending_confirmation"
                  ? "Confirmar movimiento"
                  : "Guardar y aprobar"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

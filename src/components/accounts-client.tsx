"use client";

import { useState, useTransition } from "react";
import {
  Archive,
  CreditCard,
  Plus,
  Scale,
  Search,
  Star,
  Wallet,
} from "lucide-react";
import {
  createAccountAction,
  toggleArchiveAccountAction,
  updateAccountAction,
} from "@/app/actions/accounts";
import {
  adjustAccountBalanceAction,
  createTransactionAction,
  settleInstallmentPlanEarlyAction,
} from "@/app/actions/transactions";
import { centsToDecimalString, formatCentsMxn } from "@/lib/finance/money";
import type {
  AccountWithBalance,
  ActiveInstallmentPlanView,
  TransactionView,
} from "@/lib/finance/queries";

interface AccountsClientProps {
  accounts: AccountWithBalance[];
  installmentPlans: ActiveInstallmentPlanView[];
  historyTransactions: TransactionView[];
  allTags: Array<{ id: string; name: string }>;
  todayStr: string;
}

const TYPE_LABELS: Record<AccountWithBalance["type"], string> = {
  debit: "Débito",
  cash: "Efectivo",
  savings: "Ahorro",
  credit_card: "Tarjeta de crédito",
};

export function AccountsClient({
  accounts,
  installmentPlans,
  historyTransactions,
  allTags,
  todayStr,
}: AccountsClientProps) {
  const [isPending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AccountWithBalance | null>(null);
  const [payingCard, setPayingCard] = useState<AccountWithBalance | null>(null);
  const [adjustingAcc, setAdjustingAcc] = useState<AccountWithBalance | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  // Ajuste de saldo real
  const [realBalance, setRealBalance] = useState("");
  const [adjustNote, setAdjustNote] = useState("");

  // Filtros de historial
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedTagId, setSelectedTagId] = useState("");

  const [name, setName] = useState("");
  const [type, setType] = useState<AccountWithBalance["type"]>("debit");
  const [initialBalance, setInitialBalance] = useState("0");
  const [creditLimit, setCreditLimit] = useState("");
  const [cutoffDay, setCutoffDay] = useState("15");
  const [paymentDueDay, setPaymentDueDay] = useState("5");
  const [shortcutAlias, setShortcutAlias] = useState("");
  const [isDefaultShortcut, setIsDefaultShortcut] = useState(false);

  const [payFromAccountId, setPayFromAccountId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(todayStr);

  const activeAccounts = accounts.filter((a) => !a.isArchived);
  const archivedAccounts = accounts.filter((a) => a.isArchived);
  const liquidAccounts = activeAccounts.filter((a) => a.type !== "credit_card");

  const filteredHistory = historyTransactions.filter((tx) => {
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = [
        tx.merchantName,
        tx.description,
        tx.accountName,
        tx.categoryName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (dateFrom && tx.transactionDate < dateFrom) return false;
    if (dateTo && tx.transactionDate > dateTo) return false;
    if (selectedTagId && !tx.tags.some((t) => t.id === selectedTagId)) {
      return false;
    }
    return true;
  });

  function openAdjustModal(acc: AccountWithBalance) {
    setAdjustingAcc(acc);
    setRealBalance(centsToDecimalString(acc.balanceCents));
    setAdjustNote("");
    setError(null);
  }

  function handleSaveAdjustment(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustingAcc) return;
    setError(null);

    startTransition(async () => {
      try {
        await adjustAccountBalanceAction({
          accountId: adjustingAcc.id,
          currentDisplayedBalanceCents: adjustingAcc.balanceCents,
          realBalance,
          note: adjustNote || null,
        });
        setAdjustingAcc(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Error al ajustar saldo"
        );
      }
    });
  }

  function openNewForm() {
    setEditing(null);
    setName("");
    setType("debit");
    setInitialBalance("0");
    setCreditLimit("");
    setCutoffDay("15");
    setPaymentDueDay("5");
    setShortcutAlias("");
    setIsDefaultShortcut(false);
    setError(null);
    setShowForm(true);
  }

  function openEditForm(acc: AccountWithBalance) {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setInitialBalance(centsToDecimalString(acc.initialBalanceCents));
    setCreditLimit(
      acc.creditLimitCents !== null
        ? centsToDecimalString(acc.creditLimitCents)
        : ""
    );
    setCutoffDay(String(acc.cutoffDay ?? 15));
    setPaymentDueDay(String(acc.paymentDueDay ?? 5));
    setShortcutAlias(acc.shortcutAlias ?? "");
    setIsDefaultShortcut(acc.isDefaultShortcut);
    setError(null);
    setShowForm(true);
  }

  function openPayModal(card: AccountWithBalance) {
    setPayingCard(card);
    setPayFromAccountId(liquidAccounts[0]?.id ?? "");
    setPayAmount(
      card.paymentDueCents && card.paymentDueCents > 0
        ? centsToDecimalString(card.paymentDueCents)
        : centsToDecimalString(Math.max(0, card.balanceCents))
    );
    setPayDate(todayStr);
    setError(null);
  }

  function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      name,
      type,
      initialBalance,
      creditLimit: type === "credit_card" ? creditLimit : undefined,
      cutoffDay: type === "credit_card" ? Number(cutoffDay) : null,
      paymentDueDay: type === "credit_card" ? Number(paymentDueDay) : null,
      shortcutAlias: shortcutAlias || null,
      isDefaultShortcut,
    };

    startTransition(async () => {
      try {
        if (editing) {
          await updateAccountAction(editing.id, payload);
        } else {
          await createAccountAction(payload);
        }
        setShowForm(false);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Error al guardar cuenta"
        );
      }
    });
  }

  function handlePayCard(e: React.FormEvent) {
    e.preventDefault();
    if (!payingCard) return;
    setError(null);

    startTransition(async () => {
      try {
        await createTransactionAction({
          accountId: payFromAccountId,
          transferAccountId: payingCard.id,
          type: "cc_payment",
          amount: payAmount,
          transactionDate: payDate,
          description: `Pago ${payingCard.name}`,
        });
        setPayingCard(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Error al registrar pago"
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          Cuentas activas ({activeAccounts.length})
        </h2>
        <button
          type="button"
          onClick={openNewForm}
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-accent-primary px-3.5 text-xs font-bold text-black transition hover:brightness-110 active:scale-[0.98] touch-manipulation"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          Nueva cuenta
        </button>
      </div>

      {activeAccounts.length === 0 ? (
        <div className="rounded-2xl bg-surface-1 p-8 text-center text-sm text-text-secondary ring-1 ring-border-subtle">
          No hay cuentas activas. Crea tu primera cuenta de débito, efectivo o
          tarjeta de crédito.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {activeAccounts.map((acc) => {
            const isCard = acc.type === "credit_card";
            return (
              <div
                key={acc.id}
                className="flex flex-col justify-between rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isCard
                            ? "bg-semantic-expense/15 text-semantic-expense"
                            : "bg-accent-primary/15 text-accent-primary"
                        }`}
                      >
                        {isCard ? (
                          <CreditCard className="h-4 w-4" />
                        ) : (
                          <Wallet className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-semibold text-text-primary">
                          <span className="truncate">{acc.name}</span>
                          {acc.isDefaultShortcut && (
                            <span
                              title="Cuenta por defecto para Atajos iOS"
                              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-semantic-warning/15 px-2 py-0.5 text-[10px] font-semibold text-semantic-warning"
                            >
                              <Star className="h-2.5 w-2.5" /> iOS
                            </span>
                          )}
                        </div>
                        <div className="truncate text-xs text-text-secondary">
                          {TYPE_LABELS[acc.type]}
                          {acc.shortcutAlias
                            ? ` · "${acc.shortcutAlias}"`
                            : ""}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-[11px] text-text-secondary">
                        {isCard ? "Deuda total" : "Saldo"}
                      </div>
                      <div className="tabular-nums text-lg font-bold text-text-primary">
                        {formatCentsMxn(acc.balanceCents)}
                      </div>
                    </div>
                  </div>

                  {isCard && (
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-surface-2 p-3 text-xs">
                      <div>
                        <span className="text-text-secondary">
                          Para no gen. intereses
                        </span>
                        <div className="tabular-nums font-semibold text-semantic-warning">
                          {formatCentsMxn(acc.paymentDueCents ?? 0)}
                        </div>
                      </div>
                      <div>
                        <span className="text-text-secondary">Corte / Pago</span>
                        <div className="font-medium text-text-primary">
                          Día {acc.cutoffDay} / Día {acc.paymentDueDay}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-2">
                  {isCard && liquidAccounts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openPayModal(acc)}
                      className="min-h-[44px] flex-1 rounded-xl bg-accent-primary/15 px-3 text-xs font-semibold text-accent-primary hover:bg-accent-primary/25 touch-manipulation"
                    >
                      Pagar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openAdjustModal(acc)}
                    className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-surface-2 px-3 text-xs font-medium text-text-primary hover:bg-white/10 touch-manipulation ${
                      isCard && liquidAccounts.length > 0 ? "" : "flex-1"
                    }`}
                  >
                    <Scale className="h-3.5 w-3.5 text-text-secondary" />
                    Ajustar
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(acc)}
                    className="min-h-[44px] rounded-xl bg-surface-2 px-3 text-xs font-medium text-text-primary hover:bg-white/10 touch-manipulation"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(() =>
                        toggleArchiveAccountAction(acc.id, true)
                      )
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text-secondary hover:text-text-primary touch-manipulation"
                    title="Archivar cuenta"
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Planes MSI activos */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Meses Sin Intereses activos ({installmentPlans.length})
        </h2>
        {installmentPlans.length === 0 ? (
          <div className="rounded-2xl bg-surface-1 p-6 text-center text-sm text-text-secondary ring-1 ring-border-subtle">
            No tienes compras a MSI registradas.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-surface-1 ring-1 ring-border-subtle">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-subtle text-text-secondary">
                <tr>
                  <th className="px-4 py-3 font-medium">Descripción</th>
                  <th className="px-4 py-3 font-medium">Tarjeta</th>
                  <th className="px-4 py-3 font-medium">Avance</th>
                  <th className="px-4 py-3 font-medium text-right">
                    Mensualidad
                  </th>
                  <th className="px-4 py-3 font-medium text-right">Restante</th>
                  <th className="px-4 py-3 font-medium text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {installmentPlans.map((plan) => (
                  <tr key={plan.id} className="text-text-primary">
                    <td className="px-4 py-3">
                      <div className="font-medium">{plan.description}</div>
                      <div className="text-[11px] text-text-secondary">
                        {plan.categoryName} · Total{" "}
                        {formatCentsMxn(plan.totalAmountCents)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {plan.accountName}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {plan.paidInstallments}/{plan.totalInstallments}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatCentsMxn(plan.monthlyAmountCents)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-semantic-warning">
                      {formatCentsMxn(plan.remainingAmountCents)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(() =>
                            settleInstallmentPlanEarlyAction(plan.id)
                          )
                        }
                        className="min-h-[36px] rounded-lg bg-surface-2 px-2.5 text-[11px] font-semibold text-text-primary hover:bg-semantic-warning/20 hover:text-semantic-warning touch-manipulation"
                      >
                        Liquidar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Historial de movimientos con buscador y filtros */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Historial de movimientos ({filteredHistory.length})
        </h2>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar comercio, nota o cuenta..."
              className="h-11 w-full rounded-xl bg-surface-1 pl-9 pr-3 text-xs text-text-primary ring-1 ring-border-subtle placeholder:text-zinc-600 focus:outline-none focus:ring-accent-primary"
            />
          </div>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Desde"
            className="h-11 rounded-xl bg-surface-1 px-3 text-xs text-text-primary ring-1 ring-border-subtle focus:outline-none focus:ring-accent-primary"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Hasta"
            className="h-11 rounded-xl bg-surface-1 px-3 text-xs text-text-primary ring-1 ring-border-subtle focus:outline-none focus:ring-accent-primary"
          />
        </div>

        {allTags.length > 0 && (
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto py-0.5">
            <button
              type="button"
              onClick={() => setSelectedTagId("")}
              className={`min-h-[36px] shrink-0 rounded-full px-3 text-xs font-medium transition ${
                selectedTagId === ""
                  ? "bg-accent-primary text-black"
                  : "bg-surface-1 text-text-secondary ring-1 ring-border-subtle"
              }`}
            >
              Todas
            </button>
            {allTags.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  setSelectedTagId(selectedTagId === t.id ? "" : t.id)
                }
                className={`min-h-[36px] shrink-0 rounded-full px-3 text-xs font-medium transition ${
                  selectedTagId === t.id
                    ? "bg-accent-primary text-black"
                    : "bg-surface-1 text-text-secondary ring-1 ring-border-subtle"
                }`}
              >
                #{t.name}
              </button>
            ))}
          </div>
        )}

        {filteredHistory.length === 0 ? (
          <div className="rounded-2xl bg-surface-1 p-6 text-center text-sm text-text-secondary ring-1 ring-border-subtle">
            Sin movimientos que coincidan con los filtros.
          </div>
        ) : (
          <div className="divide-y divide-border-subtle rounded-2xl bg-surface-1 ring-1 ring-border-subtle">
            {filteredHistory.slice(0, 40).map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-text-primary">
                    {tx.merchantName ||
                      tx.description ||
                      tx.categoryName ||
                      "Movimiento"}
                  </div>
                  <div className="truncate text-xs text-text-secondary">
                    {tx.transactionDate} · {tx.accountName}
                    {tx.categoryName ? ` · ${tx.categoryName}` : ""}
                    {tx.type === "adjustment" ? " · Ajuste" : ""}
                  </div>
                </div>
                <div
                  className={`tabular-nums shrink-0 font-semibold ${
                    tx.type === "income"
                      ? "text-semantic-income"
                      : tx.type === "adjustment"
                        ? "text-semantic-warning"
                        : "text-text-primary"
                  }`}
                >
                  {tx.type === "income"
                    ? "+"
                    : tx.type === "expense"
                      ? "-"
                      : ""}
                  {formatCentsMxn(tx.amountCents)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {archivedAccounts.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Cuentas archivadas ({archivedAccounts.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {archivedAccounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(() =>
                    toggleArchiveAccountAction(acc.id, false)
                  )
                }
                className="min-h-[44px] rounded-xl bg-surface-1 px-3.5 text-xs text-text-secondary ring-1 ring-border-subtle hover:text-text-primary touch-manipulation"
              >
                Restaurar {acc.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Modal crear / editar cuenta */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowForm(false);
          }}
        >
          <form
            onSubmit={handleSaveAccount}
            className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-3xl border border-border-subtle bg-surface-1 p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:rounded-3xl sm:pb-5"
          >
            <h3 className="text-base font-bold text-text-primary">
              {editing ? "Editar cuenta" : "Nueva cuenta"}
            </h3>

            {error && (
              <div className="rounded-xl border border-semantic-expense/30 bg-semantic-expense/10 p-2.5 text-xs text-semantic-expense">
                {error}
              </div>
            )}

            <div className="space-y-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nombre (ej. BBVA Azul, Efectivo)"
                className="h-11 w-full rounded-xl bg-surface-2 px-3.5 text-sm text-text-primary placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-accent-primary"
              />

              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value as AccountWithBalance["type"])
                }
                className="h-11 w-full rounded-xl bg-surface-2 px-3.5 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
              >
                <option value="debit">Débito</option>
                <option value="cash">Efectivo</option>
                <option value="savings">Ahorro</option>
                <option value="credit_card">Tarjeta de crédito</option>
              </select>

              <div>
                <label className="mb-1 block text-xs text-text-secondary">
                  {type === "credit_card"
                    ? "Saldo deudor inicial (MXN)"
                    : "Saldo inicial (MXN)"}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  className="tabular-nums h-11 w-full rounded-xl bg-surface-2 px-3.5 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                />
              </div>

              {type === "credit_card" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs text-text-secondary">
                      Límite de crédito (MXN)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={creditLimit}
                      onChange={(e) => setCreditLimit(e.target.value)}
                      placeholder="30000"
                      className="tabular-nums h-11 w-full rounded-xl bg-surface-2 px-3.5 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-text-secondary">
                        Día de corte (1-31)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={31}
                        required
                        value={cutoffDay}
                        onChange={(e) => setCutoffDay(e.target.value)}
                        className="tabular-nums h-11 w-full rounded-xl bg-surface-2 px-3.5 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-text-secondary">
                        Día límite pago (1-31)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={31}
                        required
                        value={paymentDueDay}
                        onChange={(e) => setPaymentDueDay(e.target.value)}
                        className="tabular-nums h-11 w-full rounded-xl bg-surface-2 px-3.5 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs text-text-secondary">
                  Alias para Atajo iOS (opcional)
                </label>
                <input
                  type="text"
                  value={shortcutAlias}
                  onChange={(e) => setShortcutAlias(e.target.value)}
                  placeholder="ej. BBVA Azul"
                  className="h-11 w-full rounded-xl bg-surface-2 px-3.5 text-sm text-text-primary placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-accent-primary"
                />
              </div>

              <label className="flex min-h-[44px] items-center gap-2.5 text-xs text-text-primary">
                <input
                  type="checkbox"
                  checked={isDefaultShortcut}
                  onChange={(e) => setIsDefaultShortcut(e.target.checked)}
                  className="h-4 w-4 rounded accent-accent-primary"
                />
                Usar como cuenta por defecto para Atajo iOS
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[44px] rounded-xl bg-surface-2 px-4 text-xs font-medium text-text-secondary"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="min-h-[44px] rounded-xl bg-accent-primary px-5 text-xs font-bold text-black hover:brightness-110 disabled:opacity-50"
              >
                {isPending ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal pago de tarjeta */}
      {payingCard && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPayingCard(null);
          }}
        >
          <form
            onSubmit={handlePayCard}
            className="w-full max-w-sm space-y-4 rounded-t-3xl border border-border-subtle bg-surface-1 p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:rounded-3xl sm:pb-5"
          >
            <h3 className="text-base font-bold text-text-primary">
              Pagar {payingCard.name}
            </h3>
            {error && (
              <div className="rounded-xl border border-semantic-expense/30 bg-semantic-expense/10 p-2.5 text-xs text-semantic-expense">
                {error}
              </div>
            )}
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-text-secondary">
                  Desde cuenta
                </label>
                <select
                  value={payFromAccountId}
                  onChange={(e) => setPayFromAccountId(e.target.value)}
                  className="h-11 w-full rounded-xl bg-surface-2 px-3 text-sm text-text-primary"
                >
                  {liquidAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatCentsMxn(a.balanceCents)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-text-secondary">
                  Monto a pagar (MXN)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="tabular-nums h-11 w-full rounded-xl bg-surface-2 px-3 text-sm font-bold text-text-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-text-secondary">
                  Fecha
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="h-11 w-full rounded-xl bg-surface-2 px-3 text-sm text-text-primary"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayingCard(null)}
                className="min-h-[44px] rounded-xl bg-surface-2 px-4 text-xs text-text-secondary"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="min-h-[44px] rounded-xl bg-accent-primary px-5 text-xs font-bold text-black"
              >
                {isPending ? "Registrando..." : "Registrar pago"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal ajustar saldo real */}
      {adjustingAcc && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAdjustingAcc(null);
          }}
        >
          <form
            onSubmit={handleSaveAdjustment}
            className="w-full max-w-sm space-y-4 rounded-t-3xl border border-border-subtle bg-surface-1 p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:rounded-3xl sm:pb-5"
          >
            <div>
              <h3 className="text-base font-bold text-text-primary">
                Ajustar saldo real · {adjustingAcc.name}
              </h3>
              <p className="mt-0.5 text-xs text-text-secondary">
                Saldo actual en app: {formatCentsMxn(adjustingAcc.balanceCents)}
                . Este ajuste no afecta tus reportes de ingresos/gastos.
              </p>
            </div>
            {error && (
              <div className="rounded-xl border border-semantic-expense/30 bg-semantic-expense/10 p-2.5 text-xs text-semantic-expense">
                {error}
              </div>
            )}
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-text-secondary">
                  {adjustingAcc.type === "credit_card"
                    ? "Deuda real actual (MXN)"
                    : "Saldo real actual (MXN)"}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={realBalance}
                  onChange={(e) => setRealBalance(e.target.value)}
                  className="tabular-nums h-11 w-full rounded-xl bg-surface-2 px-3 text-sm font-bold text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-text-secondary">
                  Nota opcional
                </label>
                <input
                  type="text"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="Conciliación con app del banco"
                  className="h-11 w-full rounded-xl bg-surface-2 px-3 text-xs text-text-primary placeholder:text-zinc-600"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjustingAcc(null)}
                className="min-h-[44px] rounded-xl bg-surface-2 px-4 text-xs text-text-secondary"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="min-h-[44px] rounded-xl bg-accent-primary px-5 text-xs font-bold text-black"
              >
                {isPending ? "Guardando..." : "Aplicar ajuste"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

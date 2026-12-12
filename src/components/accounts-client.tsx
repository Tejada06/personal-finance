"use client";

import { useState, useTransition } from "react";
import { Archive, CreditCard, Plus, Star, Wallet } from "lucide-react";
import {
  createAccountAction,
  toggleArchiveAccountAction,
  updateAccountAction,
} from "@/app/actions/accounts";
import { createTransactionAction } from "@/app/actions/transactions";
import { centsToDecimalString, formatCentsMxn } from "@/lib/finance/money";
import type {
  AccountWithBalance,
  ActiveInstallmentPlanView,
} from "@/lib/finance/queries";

interface AccountsClientProps {
  accounts: AccountWithBalance[];
  installmentPlans: ActiveInstallmentPlanView[];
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
  todayStr,
}: AccountsClientProps) {
  const [isPending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AccountWithBalance | null>(null);
  const [payingCard, setPayingCard] = useState<AccountWithBalance | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Campos de formulario de cuenta
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountWithBalance["type"]>("debit");
  const [initialBalance, setInitialBalance] = useState("0");
  const [creditLimit, setCreditLimit] = useState("");
  const [cutoffDay, setCutoffDay] = useState("15");
  const [paymentDueDay, setPaymentDueDay] = useState("5");
  const [shortcutAlias, setShortcutAlias] = useState("");
  const [isDefaultShortcut, setIsDefaultShortcut] = useState(false);

  // Campos de pago de tarjeta
  const [payFromAccountId, setPayFromAccountId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(todayStr);

  const activeAccounts = accounts.filter((a) => !a.isArchived);
  const archivedAccounts = accounts.filter((a) => a.isArchived);
  const liquidAccounts = activeAccounts.filter((a) => a.type !== "credit_card");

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
    <div className="space-y-8">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openNewForm}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          Nueva cuenta
        </button>
      </div>

      {/* Listado de cuentas activas */}
      {activeAccounts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
          No hay cuentas activas. Crea tu primera cuenta de débito, efectivo o
          tarjeta de crédito.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {activeAccounts.map((acc) => {
            const isCard = acc.type === "credit_card";
            return (
              <div
                key={acc.id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                          isCard
                            ? "bg-rose-500/15 text-rose-400"
                            : "bg-emerald-500/15 text-emerald-400"
                        }`}
                      >
                        {isCard ? (
                          <CreditCard className="h-4 w-4" />
                        ) : (
                          <Wallet className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-zinc-100">
                          {acc.name}
                          {acc.isDefaultShortcut && (
                            <span
                              title="Cuenta por defecto para Atajos iOS"
                              className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300"
                            >
                              <Star className="h-2.5 w-2.5" /> iOS
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400">
                          {TYPE_LABELS[acc.type]}
                          {acc.shortcutAlias
                            ? ` · Alias: "${acc.shortcutAlias}"`
                            : ""}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-zinc-400">
                        {isCard ? "Deuda total" : "Saldo"}
                      </div>
                      <div className="tabular-nums text-lg font-bold text-zinc-100">
                        {formatCentsMxn(acc.balanceCents)}
                      </div>
                    </div>
                  </div>

                  {isCard && (
                    <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs">
                      <div>
                        <span className="text-zinc-500">Para no gen. intereses</span>
                        <div className="tabular-nums font-semibold text-amber-300">
                          {formatCentsMxn(acc.paymentDueCents ?? 0)}
                        </div>
                      </div>
                      <div>
                        <span className="text-zinc-500">Corte / Pago</span>
                        <div className="font-medium text-zinc-300">
                          Día {acc.cutoffDay} / Día {acc.paymentDueDay}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                  {isCard && liquidAccounts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openPayModal(acc)}
                      className="rounded-xl bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
                    >
                      Registrar pago
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditForm(acc)}
                    className="rounded-xl border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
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
                    className="rounded-xl border border-zinc-800 p-1.5 text-zinc-500 hover:text-zinc-200"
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
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Meses Sin Intereses activos ({installmentPlans.length})
        </h2>
        {installmentPlans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">
            No tienes compras a MSI registradas.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/50">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800 text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Descripción</th>
                  <th className="px-4 py-3 font-medium">Tarjeta</th>
                  <th className="px-4 py-3 font-medium">Avance</th>
                  <th className="px-4 py-3 font-medium text-right">Mensualidad</th>
                  <th className="px-4 py-3 font-medium text-right">Restante</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {installmentPlans.map((plan) => (
                  <tr key={plan.id} className="text-zinc-200">
                    <td className="px-4 py-3">
                      <div className="font-medium">{plan.description}</div>
                      <div className="text-[11px] text-zinc-500">
                        {plan.categoryName} · Total{" "}
                        {formatCentsMxn(plan.totalAmountCents)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      {plan.accountName}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {plan.paidInstallments}/{plan.totalInstallments}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatCentsMxn(plan.monthlyAmountCents)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-amber-300">
                      {formatCentsMxn(plan.remainingAmountCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {archivedAccounts.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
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
                className="rounded-xl border border-zinc-800 bg-zinc-900/40 px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
              >
                Restaurar {acc.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Modal crear / editar cuenta */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveAccount}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-5"
          >
            <h3 className="text-base font-semibold text-zinc-100">
              {editing ? "Editar cuenta" : "Nueva cuenta"}
            </h3>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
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
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />

              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value as AccountWithBalance["type"])
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="debit">Débito</option>
                <option value="cash">Efectivo</option>
                <option value="savings">Ahorro</option>
                <option value="credit_card">Tarjeta de crédito</option>
              </select>

              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  {type === "credit_card"
                    ? "Saldo deudor inicial (MXN)"
                    : "Saldo inicial (MXN)"}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  className="tabular-nums w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {type === "credit_card" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">
                      Límite de crédito (MXN)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={creditLimit}
                      onChange={(e) => setCreditLimit(e.target.value)}
                      placeholder="30000"
                      className="tabular-nums w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-400">
                        Día de corte (1-31)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={31}
                        required
                        value={cutoffDay}
                        onChange={(e) => setCutoffDay(e.target.value)}
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-400">
                        Día límite pago (1-31)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={31}
                        required
                        value={paymentDueDay}
                        onChange={(e) => setPaymentDueDay(e.target.value)}
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  Alias para Atajo iOS (opcional)
                </label>
                <input
                  type="text"
                  value={shortcutAlias}
                  onChange={(e) => setShortcutAlias(e.target.value)}
                  placeholder="ej. BBVA Azul"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={isDefaultShortcut}
                  onChange={(e) => setIsDefaultShortcut(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950 accent-emerald-500"
                />
                Usar como cuenta por defecto para Atajo iOS
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {isPending ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal pago de tarjeta */}
      {payingCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handlePayCard}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-5"
          >
            <h3 className="text-base font-semibold text-zinc-100">
              Pagar {payingCard.name}
            </h3>
            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  Desde cuenta
                </label>
                <select
                  value={payFromAccountId}
                  onChange={(e) => setPayFromAccountId(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                >
                  {liquidAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatCentsMxn(a.balanceCents)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  Monto a pagar (MXN)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="tabular-nums w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-semibold text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Fecha</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayingCard(null)}
                className="rounded-xl border border-zinc-700 px-4 py-2 text-xs text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950"
              >
                {isPending ? "Registrando..." : "Registrar pago"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

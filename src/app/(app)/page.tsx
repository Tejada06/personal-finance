import Link from "next/link";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  CreditCard,
  Inbox,
  Wallet,
} from "lucide-react";
import { formatCentsMxn } from "@/lib/finance/money";
import { getDashboardData } from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const data = await getDashboardData();
  const totalInbox = data.needsReviewCount + data.pendingConfirmationCount;

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
            Resumen
          </h1>
          <p className="text-sm text-zinc-400">
            Flujo de caja real y tarjetas de crédito
          </p>
        </div>
        {totalInbox > 0 && (
          <Link
            href="/inbox"
            className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
          >
            <Inbox className="h-4 w-4" />
            <span>{totalInbox} por atender</span>
          </Link>
        )}
      </header>

      {/* KPIs principales */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-zinc-400">
            <span>Disponible total</span>
            <Wallet className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="tabular-nums mt-2 text-3xl font-bold tracking-tight text-zinc-100">
            {formatCentsMxn(data.totalLiquidCents)}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            {data.liquidAccounts.length} cuenta(s) de débito, efectivo y ahorro
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-zinc-400">
            <span>Deuda total en tarjetas</span>
            <CreditCard className="h-4 w-4 text-rose-400" />
          </div>
          <div className="tabular-nums mt-2 text-3xl font-bold tracking-tight text-zinc-100">
            {formatCentsMxn(data.totalCreditDebtCents)}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Incluye saldo del ciclo actual + MSI futuros
          </p>
        </div>
      </section>

      {/* Alerta de bandeja si hay pendientes */}
      {totalInbox > 0 && (
        <Link
          href="/inbox"
          className="flex items-center justify-between rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 transition hover:bg-amber-500/15"
        >
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <div className="text-sm font-semibold text-amber-200">
                Tienes movimientos pendientes en tu bandeja
              </div>
              <div className="text-xs text-amber-300/80">
                {data.needsReviewCount} por revisar (Atajo iOS) ·{" "}
                {data.pendingConfirmationCount} recurrentes por confirmar
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-amber-300">Ir →</span>
        </Link>
      )}

      {/* Tarjetas de crédito */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Tarjetas de crédito
          </h2>
          <Link
            href="/accounts"
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            Administrar
          </Link>
        </div>

        {data.creditCards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">
            No tienes tarjetas de crédito registradas.{" "}
            <Link href="/accounts" className="text-emerald-400 underline">
              Agregar una
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.creditCards.map((card) => {
              const limit = card.creditLimitCents ?? 0;
              const usagePct =
                limit > 0
                  ? Math.min(100, Math.round((card.balanceCents / limit) * 100))
                  : 0;

              return (
                <div
                  key={card.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold text-zinc-100">
                        {card.name}
                      </div>
                      <div className="text-xs text-zinc-400">
                        Corte: {card.currentCycleDate ?? "—"} · Límite pago:{" "}
                        {card.paymentDueDate ?? "—"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-zinc-400">
                        Para no generar intereses
                      </div>
                      <div className="tabular-nums text-base font-bold text-amber-300">
                        {formatCentsMxn(card.paymentDueCents ?? 0)}
                      </div>
                    </div>
                  </div>

                  {limit > 0 && (
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-[11px] text-zinc-400">
                        <span className="tabular-nums">
                          Deuda: {formatCentsMxn(card.balanceCents)}
                        </span>
                        <span className="tabular-nums">
                          Disp: {formatCentsMxn(card.availableCreditCents ?? 0)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className={`h-full rounded-full ${
                            usagePct > 80
                              ? "bg-rose-500"
                              : usagePct > 50
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                          }`}
                          style={{ width: `${usagePct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Cuentas líquidas */}
      {data.liquidAccounts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Cuentas líquidas
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {data.liquidAccounts.map((acc) => (
              <div
                key={acc.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4"
              >
                <div className="text-xs text-zinc-400">{acc.name}</div>
                <div className="tabular-nums mt-1 text-lg font-bold text-zinc-100">
                  {formatCentsMxn(acc.balanceCents)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Últimos movimientos */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Últimos movimientos
        </h2>
        {data.recentTransactions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
            Aún no hay movimientos. Toca el botón <strong>+</strong> para
            capturar el primero.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/50">
            {data.recentTransactions.map((tx) => {
              const isIncome = tx.type === "income";
              const isTransfer =
                tx.type === "transfer" || tx.type === "cc_payment";
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isIncome
                          ? "bg-emerald-500/15 text-emerald-400"
                          : isTransfer
                            ? "bg-sky-500/15 text-sky-400"
                            : "bg-zinc-800 text-zinc-300"
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : isTransfer ? (
                        <ArrowRightLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 truncate text-sm font-medium text-zinc-100">
                        <span className="truncate">
                          {tx.merchantName ||
                            tx.description ||
                            tx.categoryName ||
                            "Movimiento"}
                        </span>
                        {tx.status === "needs_review" && (
                          <span className="shrink-0 rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                            Revisar
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-zinc-400">
                        {tx.transactionDate} · {tx.accountName}
                        {tx.transferAccountName
                          ? ` → ${tx.transferAccountName}`
                          : tx.categoryName
                            ? ` · ${tx.categoryName}`
                            : ""}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`tabular-nums text-sm font-semibold ${
                        isIncome
                          ? "text-emerald-400"
                          : isTransfer
                            ? "text-sky-400"
                            : "text-zinc-100"
                      }`}
                    >
                      {isIncome ? "+" : isTransfer ? "" : "-"}
                      {formatCentsMxn(tx.amountCents)}
                    </div>
                    {tx.originalAmount && tx.originalCurrency && (
                      <div className="tabular-nums text-[11px] text-zinc-500">
                        {tx.originalAmount} {tx.originalCurrency}
                      </div>
                    )}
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

import Link from "next/link";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  ChevronRight,
} from "lucide-react";
import { IosHeader } from "@/components/ios-header";
import { formatCentsMxn } from "@/lib/finance/money";
import { getDashboardData } from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const data = await getDashboardData();
  const totalInbox = data.needsReviewCount + data.pendingConfirmationCount;
  const totalPaymentDueCents = data.creditCards.reduce(
    (sum, card) => sum + (card.paymentDueCents ?? 0),
    0
  );

  return (
    <div className="space-y-6">
      <IosHeader title="Resumen" />

      {/* Hero limpio: Disponible real */}
      <section className="pt-1">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-text-secondary">
          Disponible real
        </p>
        <div className="tabular-nums mt-1 text-4xl font-bold tracking-tight text-text-primary sm:text-5xl">
          {formatCentsMxn(data.totalLiquidCents)}
        </div>
        <p className="mt-1.5 text-xs text-text-secondary">
          {data.liquidAccounts.length} cuenta(s) activas de débito, efectivo y
          ahorro
        </p>
      </section>

      {/* Fila compacta de métricas de crédito */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle">
          <div className="text-[11px] font-medium text-text-secondary">
            Pago próximo
          </div>
          <div
            className={`tabular-nums mt-1 text-xl font-bold tracking-tight ${
              totalPaymentDueCents > 0
                ? "text-semantic-warning"
                : "text-text-primary"
            }`}
          >
            {formatCentsMxn(totalPaymentDueCents)}
          </div>
          <div className="mt-0.5 text-[11px] text-text-secondary">
            Para no gen. intereses
          </div>
        </div>

        <div className="rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle">
          <div className="text-[11px] font-medium text-text-secondary">
            Deuda total
          </div>
          <div className="tabular-nums mt-1 text-xl font-bold tracking-tight text-text-primary">
            {formatCentsMxn(data.totalCreditDebtCents)}
          </div>
          <div className="mt-0.5 text-[11px] text-text-secondary">
            Ciclo actual + MSI
          </div>
        </div>
      </section>

      {/* Banner condicional de pendientes */}
      {totalInbox > 0 && (
        <Link
          href="/inbox"
          className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-semantic-warning/25 bg-semantic-warning/10 px-4 py-3 transition active:scale-[0.99] touch-manipulation"
        >
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-semantic-warning" />
            <div>
              <div className="text-sm font-semibold text-text-primary">
                {totalInbox}{" "}
                {totalInbox === 1
                  ? "movimiento pendiente"
                  : "movimientos pendientes"}
              </div>
              <div className="text-xs text-text-secondary">
                {data.needsReviewCount} por revisar ·{" "}
                {data.pendingConfirmationCount} recurrentes
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-semantic-warning" />
        </Link>
      )}

      {/* Tarjetas de crédito */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Tarjetas de crédito
          </h2>
          <Link
            href="/accounts"
            className="flex min-h-[44px] items-center text-xs font-medium text-accent-primary"
          >
            Ver todas
          </Link>
        </div>

        {data.creditCards.length === 0 ? (
          <div className="rounded-2xl bg-surface-1 p-5 text-center text-sm text-text-secondary ring-1 ring-border-subtle">
            Sin tarjetas registradas.{" "}
            <Link href="/accounts" className="text-accent-primary underline">
              Agregar tarjeta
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
                  className="rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-text-primary">
                        {card.name}
                      </div>
                      <div className="mt-0.5 text-xs text-text-secondary">
                        Corte {card.currentCycleDate ?? "—"} · Pago{" "}
                        {card.paymentDueDate ?? "—"}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-text-secondary">
                        Ciclo
                      </div>
                      <div className="tabular-nums text-base font-bold text-semantic-warning">
                        {formatCentsMxn(card.paymentDueCents ?? 0)}
                      </div>
                    </div>
                  </div>

                  {limit > 0 && (
                    <div className="mt-3">
                      <div className="mb-1.5 flex justify-between text-[11px] text-text-secondary">
                        <span className="tabular-nums">
                          Deuda: {formatCentsMxn(card.balanceCents)}
                        </span>
                        <span className="tabular-nums">
                          Disp: {formatCentsMxn(card.availableCreditCents ?? 0)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                        <div
                          className={`h-full rounded-full ${
                            usagePct > 80
                              ? "bg-semantic-expense"
                              : usagePct > 50
                                ? "bg-semantic-warning"
                                : "bg-accent-primary"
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
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Cuentas líquidas
          </h2>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3">
            {data.liquidAccounts.map((acc) => (
              <div
                key={acc.id}
                className="min-w-[160px] shrink-0 rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle"
              >
                <div className="truncate text-xs text-text-secondary">
                  {acc.name}
                </div>
                <div className="tabular-nums mt-1 text-lg font-bold text-text-primary">
                  {formatCentsMxn(acc.balanceCents)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Últimos movimientos */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Últimos movimientos
        </h2>
        {data.recentTransactions.length === 0 ? (
          <div className="rounded-2xl bg-surface-1 p-8 text-center text-sm text-text-secondary ring-1 ring-border-subtle">
            Aún no hay movimientos. Toca <strong>+</strong> abajo para capturar
            el primero.
          </div>
        ) : (
          <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl bg-surface-1 ring-1 ring-border-subtle">
            {data.recentTransactions.map((tx) => {
              const isIncome = tx.type === "income";
              const isTransfer =
                tx.type === "transfer" || tx.type === "cc_payment";
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isIncome
                          ? "bg-semantic-income/15 text-semantic-income"
                          : isTransfer
                            ? "bg-white/10 text-text-primary"
                            : "bg-surface-2 text-text-secondary"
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
                      <div className="flex items-center gap-2 truncate text-sm font-medium text-text-primary">
                        <span className="truncate">
                          {tx.merchantName ||
                            tx.description ||
                            tx.categoryName ||
                            "Movimiento"}
                        </span>
                        {tx.status === "needs_review" && (
                          <span className="shrink-0 rounded-md bg-semantic-warning/20 px-1.5 py-0.5 text-[10px] font-semibold text-semantic-warning">
                            Revisar
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-text-secondary">
                        {tx.transactionDate} · {tx.accountName}
                        {tx.transferAccountName
                          ? ` → ${tx.transferAccountName}`
                          : tx.categoryName
                            ? ` · ${tx.categoryName}`
                            : ""}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div
                      className={`tabular-nums text-sm font-semibold ${
                        isIncome
                          ? "text-semantic-income"
                          : isTransfer
                            ? "text-text-secondary"
                            : "text-text-primary"
                      }`}
                    >
                      {isIncome ? "+" : isTransfer ? "" : "-"}
                      {formatCentsMxn(tx.amountCents)}
                    </div>
                    {tx.originalAmount && tx.originalCurrency && (
                      <div className="tabular-nums text-[11px] text-text-secondary">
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

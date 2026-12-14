"use client";

import { useRouter } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCentsMxn } from "@/lib/finance/money";
import type { TransactionView } from "@/lib/finance/queries";

interface ReportsClientProps {
  yearMonth: string;
  selectedTags: string[];
  totalIncomeCents: number;
  totalExpenseCents: number;
  netCents: number;
  expenseBreakdown: Array<{
    categoryId: string;
    name: string;
    color: string;
    amountCents: number;
    monthlyBudgetCents: number | null;
  }>;
  monthlyTrend: Array<{
    month: string;
    income: number;
    expense: number;
  }>;
  transactions: TransactionView[];
  allTags: Array<{ id: string; name: string }>;
}

export function ReportsClient({
  yearMonth,
  selectedTags,
  totalIncomeCents,
  totalExpenseCents,
  netCents,
  expenseBreakdown,
  monthlyTrend,
  transactions,
  allTags,
}: ReportsClientProps) {
  const router = useRouter();

  function navigateWithParams(nextMonth: string, nextTags: string[]) {
    const params = new URLSearchParams();
    params.set("month", nextMonth);
    if (nextTags.length > 0) {
      params.set("tags", nextTags.join(","));
    }
    router.push(`/reports?${params.toString()}`);
  }

  function toggleTag(tagId: string) {
    const exists = selectedTags.includes(tagId);
    const next = exists
      ? selectedTags.filter((id) => id !== tagId)
      : [...selectedTags, tagId];
    navigateWithParams(yearMonth, next);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="month"
          value={yearMonth}
          onChange={(e) => {
            if (e.target.value) {
              navigateWithParams(e.target.value, selectedTags);
            }
          }}
          className="h-11 rounded-xl bg-surface-1 px-3.5 text-sm text-text-primary ring-1 ring-border-subtle focus:outline-none focus:ring-accent-primary"
        />

        {allTags.length > 0 && (
          <div className="no-scrollbar flex flex-wrap items-center gap-1.5">
            {allTags.map((tag) => {
              const active = selectedTags.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  className={`min-h-[44px] rounded-full px-3.5 text-xs font-medium transition touch-manipulation ${
                    active
                      ? "bg-accent-primary text-black"
                      : "bg-surface-1 text-text-secondary ring-1 ring-border-subtle hover:text-text-primary"
                  }`}
                >
                  #{tag.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* KPIs mensuales */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle">
          <div className="text-xs text-text-secondary">Ingresos del mes</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-semantic-income">
            {formatCentsMxn(totalIncomeCents)}
          </div>
        </div>
        <div className="rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle">
          <div className="text-xs text-text-secondary">Gastos del mes</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-semantic-expense">
            {formatCentsMxn(totalExpenseCents)}
          </div>
        </div>
        <div className="rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle">
          <div className="text-xs text-text-secondary">Flujo neto</div>
          <div
            className={`tabular-nums mt-1 text-2xl font-bold ${
              netCents >= 0 ? "text-text-primary" : "text-semantic-expense"
            }`}
          >
            {formatCentsMxn(netCents)}
          </div>
        </div>
      </section>

      {/* Gráfica comparativa 6 meses */}
      <section className="rounded-2xl bg-surface-1 p-4 ring-1 ring-border-subtle">
        <h2 className="mb-4 text-sm font-semibold text-text-primary">
          Ingresos vs. Gastos (últimos 6 meses)
        </h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="month" stroke="#a1a1aa" fontSize={12} />
              <YAxis stroke="#a1a1aa" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#121214",
                  borderColor: "rgba(255,255,255,0.08)",
                  borderRadius: "12px",
                  color: "#ffffff",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="income"
                name="Ingresos"
                fill="#34d399"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="expense"
                name="Gastos"
                fill="#f87171"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Desglose por categoría */}
      <section className="rounded-2xl bg-surface-1 p-5 ring-1 ring-border-subtle">
        <h2 className="mb-4 text-sm font-semibold text-text-primary">
          Gastos por categoría
        </h2>
        {expenseBreakdown.length === 0 ? (
          <p className="text-sm text-text-secondary">
            No hay gastos registrados en este periodo.
          </p>
        ) : (
          <div className="space-y-3">
            {expenseBreakdown.map((item) => {
              const pct =
                totalExpenseCents > 0
                  ? Math.round((item.amountCents / totalExpenseCents) * 100)
                  : 0;
              const budget = item.monthlyBudgetCents;
              const budgetPct =
                budget && budget > 0
                  ? Math.min(100, Math.round((item.amountCents / budget) * 100))
                  : null;
              const overBudget =
                budget && budget > 0 && item.amountCents > budget;

              return (
                <div key={item.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-text-primary">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="tabular-nums text-text-secondary">
                      {formatCentsMxn(item.amountCents)} ({pct}%)
                      {budget ? ` / ${formatCentsMxn(budget)}` : ""}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${budgetPct ?? pct}%`,
                        backgroundColor: overBudget ? "#f87171" : item.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Movimientos del periodo */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Movimientos del periodo ({transactions.length})
        </h2>
        {transactions.length === 0 ? (
          <div className="rounded-2xl bg-surface-1 p-6 text-center text-sm text-text-secondary ring-1 ring-border-subtle">
            Sin movimientos para los filtros seleccionados.
          </div>
        ) : (
          <div className="divide-y divide-border-subtle rounded-2xl bg-surface-1 ring-1 ring-border-subtle">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-text-primary">
                    {tx.merchantName ||
                      tx.description ||
                      tx.categoryName ||
                      "Movimiento"}
                  </div>
                  <div className="text-xs text-text-secondary">
                    {tx.transactionDate} · {tx.accountName}
                    {tx.categoryName ? ` · ${tx.categoryName}` : ""}
                  </div>
                </div>
                <div
                  className={`tabular-nums shrink-0 font-semibold ${
                    tx.type === "income"
                      ? "text-semantic-income"
                      : tx.type === "expense"
                        ? "text-text-primary"
                        : "text-text-secondary"
                  }`}
                >
                  {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : ""}
                  {formatCentsMxn(tx.amountCents)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

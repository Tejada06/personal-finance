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
      {/* Controles de mes y etiquetas */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="month"
          value={yearMonth}
          onChange={(e) => {
            if (e.target.value) {
              navigateWithParams(e.target.value, selectedTags);
            }
          }}
          className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
        />

        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {allTags.map((tag) => {
              const active = selectedTags.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                      : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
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
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="text-xs text-zinc-400">Ingresos del mes</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-emerald-400">
            {formatCentsMxn(totalIncomeCents)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="text-xs text-zinc-400">Gastos del mes</div>
          <div className="tabular-nums mt-1 text-2xl font-bold text-rose-400">
            {formatCentsMxn(totalExpenseCents)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="text-xs text-zinc-400">Flujo neto</div>
          <div
            className={`tabular-nums mt-1 text-2xl font-bold ${
              netCents >= 0 ? "text-zinc-100" : "text-rose-400"
            }`}
          >
            {formatCentsMxn(netCents)}
          </div>
        </div>
      </section>

      {/* Gráfica comparativa 6 meses */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
        <h2 className="mb-4 text-sm font-semibold text-zinc-200">
          Ingresos vs. Gastos (últimos 6 meses)
        </h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="month" stroke="#71717a" fontSize={12} />
              <YAxis stroke="#71717a" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#18181b",
                  borderColor: "#27272a",
                  borderRadius: "12px",
                  color: "#f4f4f5",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="income" name="Ingresos" fill="#10b981" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expense" name="Gastos" fill="#f43f5e" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Desglose por categoría */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
        <h2 className="mb-4 text-sm font-semibold text-zinc-200">
          Gastos por categoría
        </h2>
        {expenseBreakdown.length === 0 ? (
          <p className="text-sm text-zinc-500">
            No hay gastos registrados en este periodo.
          </p>
        ) : (
          <div className="space-y-3">
            {expenseBreakdown.map((item) => {
              const pct =
                totalExpenseCents > 0
                  ? Math.round((item.amountCents / totalExpenseCents) * 100)
                  : 0;
              return (
                <div key={item.categoryId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-zinc-200">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="tabular-nums text-zinc-300">
                      {formatCentsMxn(item.amountCents)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: item.color,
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
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Movimientos del periodo ({transactions.length})
        </h2>
        {transactions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">
            Sin movimientos para los filtros seleccionados.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/70 rounded-2xl border border-zinc-800 bg-zinc-900/50">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-zinc-100">
                    {tx.merchantName || tx.description || tx.categoryName || "Movimiento"}
                  </div>
                  <div className="text-xs text-zinc-400">
                    {tx.transactionDate} · {tx.accountName}
                    {tx.categoryName ? ` · ${tx.categoryName}` : ""}
                  </div>
                </div>
                <div
                  className={`tabular-nums shrink-0 font-semibold ${
                    tx.type === "income"
                      ? "text-emerald-400"
                      : tx.type === "expense"
                        ? "text-zinc-100"
                        : "text-sky-400"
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

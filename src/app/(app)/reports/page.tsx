import { ReportsClient } from "@/components/reports-client";
import { getTodayMexicoCity } from "@/lib/finance/credit-card";
import { getMonthlyReportData } from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; tags?: string }>;
}) {
  const params = await searchParams;
  const defaultMonth = getTodayMexicoCity().slice(0, 7);
  const yearMonth =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : defaultMonth;

  const selectedTags = params.tags
    ? params.tags.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const data = await getMonthlyReportData(yearMonth, selectedTags);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
          Reportes
        </h1>
        <p className="text-sm text-zinc-400">
          Ingresos vs. gastos reales, categorías y etiquetas (excluye transferencias)
        </p>
      </header>

      <ReportsClient
        yearMonth={data.yearMonth}
        selectedTags={selectedTags}
        totalIncomeCents={data.totalIncomeCents}
        totalExpenseCents={data.totalExpenseCents}
        netCents={data.netCents}
        expenseBreakdown={data.expenseBreakdown}
        monthlyTrend={data.monthlyTrend}
        transactions={data.transactions}
        allTags={data.allTags}
      />
    </div>
  );
}

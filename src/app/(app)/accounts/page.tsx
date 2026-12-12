import { AccountsClient } from "@/components/accounts-client";
import { getTodayMexicoCity } from "@/lib/finance/credit-card";
import {
  getAccountsWithBalances,
  getActiveInstallmentPlans,
} from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const [accounts, installmentPlans] = await Promise.all([
    getAccountsWithBalances(true),
    getActiveInstallmentPlans(),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
          Cuentas y tarjetas
        </h1>
        <p className="text-sm text-zinc-400">
          Saldos dinámicos, ciclos de corte, pagos y MSI activos
        </p>
      </header>

      <AccountsClient
        accounts={accounts}
        installmentPlans={installmentPlans}
        todayStr={getTodayMexicoCity()}
      />
    </div>
  );
}

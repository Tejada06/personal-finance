import { AccountsClient } from "@/components/accounts-client";
import { IosHeader } from "@/components/ios-header";
import { getTodayMexicoCity } from "@/lib/finance/credit-card";
import {
  getAccountHistoryData,
  getAccountsWithBalances,
  getActiveInstallmentPlans,
} from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const [accounts, installmentPlans, history] = await Promise.all([
    getAccountsWithBalances(true),
    getActiveInstallmentPlans(),
    getAccountHistoryData(),
  ]);

  return (
    <div className="space-y-6">
      <IosHeader
        title="Cuentas"
        subtitle="Saldos, ajustes, MSI activos e historial"
      />

      <AccountsClient
        accounts={accounts}
        installmentPlans={installmentPlans}
        historyTransactions={history.transactions}
        allTags={history.tags}
        todayStr={getTodayMexicoCity()}
      />
    </div>
  );
}

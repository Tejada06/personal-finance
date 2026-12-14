import { IosHeader } from "@/components/ios-header";
import { SettingsClient } from "@/components/settings-client";
import { getTodayMexicoCity } from "@/lib/finance/credit-card";
import { getSettingsData } from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const data = await getSettingsData();

  return (
    <div className="space-y-6">
      <IosHeader
        title="Ajustes"
        subtitle="Categorías, recurrentes, Passkeys, Atajo iOS y respaldos"
        hideSettingsButton
      />

      <SettingsClient
        categories={data.categories}
        recurringTemplates={data.recurringTemplates}
        passkeys={data.passkeys}
        accounts={data.accounts}
        todayStr={getTodayMexicoCity()}
      />
    </div>
  );
}

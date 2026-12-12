import { SettingsClient } from "@/components/settings-client";
import { getTodayMexicoCity } from "@/lib/finance/credit-card";
import { getSettingsData } from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const data = await getSettingsData();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
          Ajustes
        </h1>
        <p className="text-sm text-zinc-400">
          Categorías, plantillas recurrentes, Passkeys, Atajo iOS y respaldos
        </p>
      </header>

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

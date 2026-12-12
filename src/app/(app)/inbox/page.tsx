import { InboxClient } from "@/components/inbox-client";
import { getInboxData } from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const data = await getInboxData();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
          Bandeja de entrada
        </h1>
        <p className="text-sm text-zinc-400">
          Revisa compras de Atajos iOS, convierte a MSI o confirma recurrentes
        </p>
      </header>

      <InboxClient
        needsReview={data.needsReview}
        pendingConfirmation={data.pendingConfirmation}
        categories={data.categories}
      />
    </div>
  );
}

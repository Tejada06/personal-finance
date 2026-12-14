import { IosHeader } from "@/components/ios-header";
import { InboxClient } from "@/components/inbox-client";
import { getInboxData } from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const data = await getInboxData();

  return (
    <div className="space-y-6">
      <IosHeader
        title="Bandeja"
        subtitle="Aprueba compras de Apple Pay o confirma recurrentes"
      />

      <InboxClient
        needsReview={data.needsReview}
        pendingConfirmation={data.pendingConfirmation}
        categories={data.categories}
      />
    </div>
  );
}

import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { isAuthenticated } from "@/lib/auth/require-session";
import { getTodayMexicoCity } from "@/lib/finance/credit-card";
import { getQuickCaptureMetadata } from "@/lib/finance/queries";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isAuthenticated())) {
    redirect("/login");
  }

  const meta = await getQuickCaptureMetadata();
  const todayStr = getTodayMexicoCity();

  return (
    <AppShell
      accounts={meta.accounts}
      categories={meta.categories}
      inboxCount={meta.inboxCount}
      todayStr={todayStr}
    >
      {children}
    </AppShell>
  );
}

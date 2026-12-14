import { redirect } from "next/navigation";
import { count } from "drizzle-orm";
import { AppShell } from "@/components/app-shell";
import { getDb } from "@/db";
import { passkeys } from "@/db/schema";
import { hasValidBiometricUnlockCookie } from "@/lib/auth/biometric-lock";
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

  const db = getDb();
  const [meta, [{ total: passkeyCount }], initialBiometricUnlocked] =
    await Promise.all([
      getQuickCaptureMetadata(),
      db.select({ total: count() }).from(passkeys),
      hasValidBiometricUnlockCookie(),
    ]);

  const todayStr = getTodayMexicoCity();

  return (
    <AppShell
      accounts={meta.accounts}
      categories={meta.categories}
      inboxCount={meta.inboxCount}
      todayStr={todayStr}
      hasPasskeys={passkeyCount > 0}
      initialBiometricUnlocked={initialBiometricUnlocked}
    >
      {children}
    </AppShell>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  CreditCard,
  Home,
  Inbox,
  LogOut,
  Plus,
  Settings,
  Wallet,
} from "lucide-react";
import type { Category } from "@/db/schema";
import type { AccountWithBalance } from "@/lib/finance/queries";
import { BiometricLockScreen } from "./biometric-lock-screen";
import { BottomNav } from "./bottom-nav";
import { QuickCaptureDrawer } from "./quick-capture-drawer";

interface AppShellProps {
  children: React.ReactNode;
  accounts: AccountWithBalance[];
  categories: Category[];
  inboxCount: number;
  todayStr: string;
  hasPasskeys: boolean;
  initialBiometricUnlocked: boolean;
}

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/inbox", label: "Bandeja", icon: Inbox },
  { href: "/accounts", label: "Cuentas", icon: CreditCard },
  { href: "/reports", label: "Reportes", icon: BarChart3 },
  { href: "/settings", label: "Ajustes", icon: Settings },
] as const;

export function AppShell({
  children,
  accounts,
  categories,
  inboxCount,
  todayStr,
  hasPasskeys,
  initialBiometricUnlocked,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-dvh bg-bg-canvas text-text-primary lg:flex">
      {/* Sidebar escritorio */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-border-subtle bg-bg-canvas p-5 lg:flex">
        <div>
          <div className="mb-8 flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-primary/15 text-accent-primary ring-1 ring-accent-primary/30">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight">Finanzas</div>
              <div className="text-[11px] text-text-secondary">
                Flujo de caja MXN
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="mb-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent-primary text-sm font-semibold text-black transition hover:brightness-110 active:scale-[0.98] touch-manipulation"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Nuevo movimiento
          </button>

          <nav className="space-y-1">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-surface-1 text-accent-primary ring-1 ring-border-subtle"
                      : "text-text-secondary hover:bg-surface-1/60 hover:text-text-primary"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.href === "/inbox" && inboxCount > 0 && (
                    <span className="tabular-nums rounded-full bg-semantic-warning/20 px-2 py-0.5 text-xs font-semibold text-semantic-warning">
                      {inboxCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-text-secondary transition hover:bg-surface-1 hover:text-text-primary"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </aside>

      {/* Contenido principal con margen inferior seguro para Tab Bar */}
      <main className="flex-1 pb-[calc(80px+env(safe-area-inset-bottom))] lg:pb-8">
        <div className="mx-auto max-w-5xl px-4 pb-4 sm:px-6 lg:py-8">
          {children}
        </div>
      </main>

      {/* Tab Bar móvil de 5 slots sin FAB superpuesto */}
      <BottomNav
        inboxCount={inboxCount}
        onQuickAdd={() => setDrawerOpen(true)}
      />

      <QuickCaptureDrawer
        accounts={accounts}
        categories={categories}
        todayStr={todayStr}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />

      <BiometricLockScreen
        hasPasskeys={hasPasskeys}
        initialUnlocked={initialBiometricUnlocked}
      />
    </div>
  );
}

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
import { QuickCaptureDrawer } from "./quick-capture-drawer";

interface AppShellProps {
  children: React.ReactNode;
  accounts: AccountWithBalance[];
  categories: Category[];
  inboxCount: number;
  todayStr: string;
}

const NAV_ITEMS = [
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
    <div className="min-h-dvh bg-zinc-950 text-zinc-100 md:flex">
      {/* Sidebar escritorio */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-zinc-800/80 bg-zinc-950 p-5 md:flex">
        <div>
          <div className="mb-8 flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight">Finanzas</div>
              <div className="text-[11px] text-zinc-500">Flujo de caja MXN</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Nuevo movimiento
          </button>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-zinc-900 text-emerald-400 ring-1 ring-zinc-800"
                      : "text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-100"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.href === "/inbox" && inboxCount > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-300">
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
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-500 transition hover:bg-zinc-900 hover:text-zinc-200"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </aside>

      {/* Contenido principal */}
      <main className="flex-1 pb-24 md:pb-8">
        <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 md:py-8">
          {children}
        </div>
      </main>

      {/* Botón flotante móvil */}
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        aria-label="Nuevo movimiento"
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/25 transition active:scale-95 md:hidden"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </button>

      {/* Navegación inferior móvil */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800/90 bg-zinc-950/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium ${
                  active ? "text-emerald-400" : "text-zinc-500"
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {item.href === "/inbox" && inboxCount > 0 && (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-zinc-950">
                      {inboxCount}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <QuickCaptureDrawer
        accounts={accounts}
        categories={categories}
        todayStr={todayStr}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}

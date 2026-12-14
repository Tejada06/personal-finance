"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CreditCard, Home, Inbox, Plus } from "lucide-react";

interface BottomNavProps {
  inboxCount: number;
  onQuickAdd: () => void;
}

export function BottomNav({ inboxCount, onQuickAdd }: BottomNavProps) {
  const pathname = usePathname();

  const leftItems = [
    { href: "/", label: "Inicio", icon: Home },
    { href: "/inbox", label: "Bandeja", icon: Inbox },
  ] as const;

  const rightItems = [
    { href: "/accounts", label: "Cuentas", icon: CreditCard },
    { href: "/reports", label: "Reportes", icon: BarChart3 },
  ] as const;

  const renderItem = (item: {
    href: string;
    label: string;
    icon: typeof Home;
  }) => {
    const active =
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition touch-manipulation select-none ${
          active ? "text-accent-primary" : "text-text-secondary"
        }`}
      >
        <div className="relative">
          <Icon className="h-5 w-5" />
          {item.href === "/inbox" && inboxCount > 0 && (
            <span className="tabular-nums absolute -right-2.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-semantic-warning px-1 text-[10px] font-bold text-black">
              {inboxCount > 99 ? "99+" : inboxCount}
            </span>
          )}
        </div>
        <span>{item.label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-black/85 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="grid h-16 grid-cols-5 items-center px-1">
        {leftItems.map(renderItem)}

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label="Nuevo movimiento"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-primary text-black shadow-lg shadow-emerald-500/20 transition active:scale-95 touch-manipulation select-none"
          >
            <Plus className="h-6 w-6 stroke-[2.5]" />
          </button>
        </div>

        {rightItems.map(renderItem)}
      </div>
    </nav>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Settings } from "lucide-react";

interface IosHeaderProps {
  title: string;
  subtitle?: string;
  hideSettingsButton?: boolean;
  rightSlot?: React.ReactNode;
}

export function IosHeader({
  title,
  subtitle,
  hideSettingsButton = false,
  rightSlot,
}: IosHeaderProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      {/* Header móvil iOS nativo colapsable — siempre legible sobre el contenido */}
      <header
        className={`sticky top-0 z-30 -mx-4 px-4 pt-[calc(env(safe-area-inset-top)+14px)] transition-all duration-200 sm:-mx-6 sm:px-6 lg:hidden ${
          scrolled
            ? "border-b border-border-subtle bg-black/85 pb-2.5 backdrop-blur-xl"
            : "bg-bg-canvas/95 pb-3 backdrop-blur-md"
        }`}
      >
        <div className="flex min-h-[44px] items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1
              className={`truncate font-bold tracking-tight text-text-primary transition-all duration-200 ${
                scrolled ? "text-[18px] leading-snug" : "text-[28px] leading-tight"
              }`}
            >
              {title}
            </h1>
            {!scrolled && subtitle && (
              <p className="mt-0.5 truncate text-xs text-text-secondary">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {rightSlot}
            {!hideSettingsButton && (
              <Link
                href="/settings"
                aria-label="Ajustes"
                className="flex h-11 w-11 items-center justify-center rounded-full text-text-secondary transition hover:bg-surface-2 hover:text-text-primary active:scale-95 touch-manipulation"
              >
                <Settings className="h-5 w-5" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Header escritorio */}
      <header className="hidden items-center justify-between gap-4 lg:flex">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-sm text-text-secondary">{subtitle}</p>
          )}
        </div>
        {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
      </header>
    </>
  );
}

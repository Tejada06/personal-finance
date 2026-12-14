"use client";

import { useEffect } from "react";
import { Delete } from "lucide-react";

interface NumericKeypadProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit?: () => void;
  disabled?: boolean;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "DEL"] as const;

export function applyKeypadKey(current: string, key: string): string {
  if (key === "DEL") {
    return current.slice(0, -1);
  }

  if (key === ".") {
    if (current.includes(".")) return current;
    return current === "" ? "0." : `${current}.`;
  }

  if (/^\d$/.test(key)) {
    const [, decimals] = current.split(".");
    if (decimals !== undefined && decimals.length >= 2) {
      return current;
    }
    if (current === "0") {
      return key === "0" ? "0" : key;
    }
    if (current.length >= 10) {
      return current;
    }
    return `${current}${key}`;
  }

  return current;
}

export function NumericKeypad({
  value,
  onChange,
  onSubmit,
  disabled = false,
}: NumericKeypadProps) {
  useEffect(() => {
    if (disabled) return;

    function handleKeyDown(e: KeyboardEvent) {
      const activeTag = document.activeElement?.tagName;
      if (
        activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        activeTag === "SELECT"
      ) {
        return;
      }

      if (/^\d$/.test(e.key) || e.key === ".") {
        e.preventDefault();
        onChange(applyKeypadKey(value, e.key));
      } else if (e.key === "Backspace") {
        e.preventDefault();
        onChange(applyKeypadKey(value, "DEL"));
      } else if (e.key === "Enter" && onSubmit) {
        e.preventDefault();
        onSubmit();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [value, onChange, onSubmit, disabled]);

  return (
    <div
      className="grid grid-cols-3 gap-2 select-none touch-manipulation"
      role="group"
      aria-label="Teclado numérico"
    >
      {KEYS.map((key) => {
        const isDelete = key === "DEL";
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onChange(applyKeypadKey(value, key))}
            aria-label={isDelete ? "Borrar dígito" : `Dígito ${key}`}
            className="flex min-h-[52px] items-center justify-center rounded-2xl bg-surface-2 text-xl font-semibold text-text-primary transition active:scale-95 active:bg-white/15 disabled:opacity-40 touch-manipulation select-none"
          >
            {isDelete ? <Delete className="h-5 w-5 text-text-secondary" /> : key}
          </button>
        );
      })}
    </div>
  );
}

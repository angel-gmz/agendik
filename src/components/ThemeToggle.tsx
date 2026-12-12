"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { getThemeStorageKey } from "@/lib/theme";

export function ThemeToggle({
  variant = "pill",
  className = "",
}: {
  variant?: "pill" | "icon";
  className?: string;
}) {
  const pathname = usePathname() || "/";
  const storageKey = getThemeStorageKey(pathname);
  const [mounted, setMounted] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sync = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    sync();
    setMounted(true);

    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey) {
        const nextDark = e.newValue === "dark";
        document.documentElement.classList.toggle("dark", nextDark);
        setIsDark(nextDark);
      }
    };

    window.addEventListener("atendik-theme-change", sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("atendik-theme-change", sync);
      window.removeEventListener("storage", onStorage);
    };
  }, [storageKey]);

  function toggleTheme() {
    const nextDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem(storageKey, nextDark ? "dark" : "light");
    } catch {
      // Ignore storage errors in private browsing
    }
    setIsDark(nextDark);
    window.dispatchEvent(new Event("atendik-theme-change"));
  }

  const label = isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro";

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        title={mounted ? label : "Cambiar tema"}
        aria-label={mounted ? label : "Cambiar tema"}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-app-border bg-app-card text-app-secondary transition-colors hover:bg-app-raised hover:text-app-ink ${className}`}
      >
        {mounted ? (
          isDark ? (
            <Sun strokeWidth={1.75} className="h-4 w-4" />
          ) : (
            <Moon strokeWidth={1.75} className="h-4 w-4" />
          )
        ) : (
          <Moon strokeWidth={1.75} className="h-4 w-4 opacity-0" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={mounted ? label : "Cambiar tema"}
      aria-label={mounted ? label : "Cambiar tema"}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full border border-app-border bg-app-card px-3 text-[13px] font-medium text-app-ink transition-colors hover:bg-app-raised ${className}`}
    >
      {mounted ? (
        <>
          {isDark ? (
            <Sun strokeWidth={1.75} className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon strokeWidth={1.75} className="h-4 w-4 text-app-secondary" />
          )}
          <span className="hidden sm:inline">{isDark ? "Claro" : "Oscuro"}</span>
        </>
      ) : (
        <>
          <Moon strokeWidth={1.75} className="h-4 w-4 opacity-0" />
          <span className="hidden sm:inline opacity-0">Oscuro</span>
        </>
      )}
    </button>
  );
}

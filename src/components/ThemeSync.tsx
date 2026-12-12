"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { applyThemeForPath } from "@/lib/theme";

export function ThemeSync() {
  const pathname = usePathname() || "/";

  useEffect(() => {
    applyThemeForPath(pathname);
    window.dispatchEvent(new Event("atendik-theme-change"));
  }, [pathname]);

  return null;
}

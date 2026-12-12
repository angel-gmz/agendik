export const ADMIN_THEME_KEY = "atendik-theme";
export const PUBLIC_THEME_KEY = "atendik-public-theme";

export function isAdminPath(pathname: string): boolean {
  return (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/superadmin" ||
    pathname.startsWith("/superadmin/")
  );
}

export function getThemeStorageKey(pathname: string): string {
  return isAdminPath(pathname) ? ADMIN_THEME_KEY : PUBLIC_THEME_KEY;
}

export function resolveIsDarkForPath(pathname: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const stored = localStorage.getItem(getThemeStorageKey(pathname));
    if (isAdminPath(pathname)) {
      return (
        stored === "dark" ||
        (!stored && window.matchMedia("(prefers-color-scheme: dark)").matches)
      );
    }
    return stored === "dark";
  } catch {
    return false;
  }
}

export function applyThemeForPath(pathname: string): boolean {
  const isDark = resolveIsDarkForPath(pathname);
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", isDark);
  }
  return isDark;
}

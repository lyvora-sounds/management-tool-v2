import { APPEARANCE_COOKIE, THEME_MODES, type ThemeMode } from "@/lib/appearance";
import { isFunctionalStorageAllowed } from "@/lib/cookieConsent";

// The public pages follow the same day/night choice as the app. They read the same cookie the app writes
// (`kiki_appearance`), and with no choice made they follow the system.

function readCookieObject(): Record<string, unknown> {
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${APPEARANCE_COOKIE}=([^;]+)`));
    if (!match) return {};
    const parsed: unknown = JSON.parse(decodeURIComponent(match[1]));
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function readStoredMode(): ThemeMode {
  const mode = readCookieObject().mode;
  return typeof mode === "string" && (THEME_MODES as readonly string[]).includes(mode) ? (mode as ThemeMode) : "system";
}

export function resolveDark(mode: ThemeMode, systemDark: boolean) {
  return mode === "dark" || (mode === "system" && systemDark);
}

/** Remembers the choice in the app's own cookie (merged into what is there), only when functional storage is allowed. */
export function storeMode(mode: ThemeMode) {
  if (!isFunctionalStorageAllowed()) return;
  try {
    const next = { ...readCookieObject(), mode };
    document.cookie = `${APPEARANCE_COOKIE}=${encodeURIComponent(JSON.stringify(next))}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // Without the cookie the choice only lasts until the page is reloaded.
  }
}

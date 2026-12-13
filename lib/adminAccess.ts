/**
 * Who may open Settings → Admin, and what `/dashboard/admin` should do.
 * The tab is for a board admin or a platform admin, and never while either
 * impersonation mode is active.
 */

export const SETTINGS_BASE_TABS = [
  "account",
  "appearance",
  "kiki",
  "custom-fields",
  "availability",
] as const;

export type SettingsBaseTab = (typeof SETTINGS_BASE_TABS)[number];
export type SettingsTab = SettingsBaseTab | "admin";

export const ADMIN_SETTINGS_HREF = "/dashboard/settings?tab=admin";

export function canShowAdminTab(options: {
  isPlatformAdmin: boolean;
  isBoardAdmin: boolean;
  isPlatformImpersonating: boolean;
  isBoardImpersonating: boolean;
}): boolean {
  if (options.isPlatformImpersonating || options.isBoardImpersonating) return false;
  return options.isPlatformAdmin || options.isBoardAdmin;
}

export function visibleSettingsTabs(showAdmin: boolean): SettingsTab[] {
  return showAdmin ? [...SETTINGS_BASE_TABS, "admin"] : [...SETTINGS_BASE_TABS];
}

/**
 * `tab=admin` falls back to Account when the person cannot see Admin.
 * While access is still loading, keep `admin` so the page can show a spinner
 * instead of flashing Account.
 */
export function resolveSettingsTab(
  requested: string | null,
  options: { showAdmin: boolean; accessLoaded: boolean },
): SettingsTab {
  if (requested === "admin") {
    if (!options.accessLoaded) return "admin";
    return options.showAdmin ? "admin" : "account";
  }
  // AI and MCP were two tabs; both live in Kiki now, and old links, guides and bookmarks still land there.
  if (requested === "ai" || requested === "mcp") return "kiki";
  if (requested && (SETTINGS_BASE_TABS as readonly string[]).includes(requested)) {
    return requested as SettingsBaseTab;
  }
  return "account";
}

/**
 * `/dashboard/admin` bookmarks. Platform impersonation is visible on the server
 * (Clerk actor). Board impersonation is not (the token is not a cookie), so the
 * client guard sends that session back to its board after this redirect.
 */
export function adminPageDecision(options: {
  isPlatformAdmin: boolean;
  isBoardAdmin: boolean;
  isPlatformImpersonating: boolean;
}): "not-found" | "redirect" {
  if (options.isPlatformImpersonating) return "not-found";
  if (options.isPlatformAdmin || options.isBoardAdmin) return "redirect";
  return "not-found";
}

/** Cmd/Ctrl+K entry. Empty query shows it; otherwise every word must match. */
export function adminCommandMatches(query: string, label: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = `${label} settings admin impersonation`.toLowerCase();
  return q.split(/\s+/).every((part) => haystack.includes(part));
}

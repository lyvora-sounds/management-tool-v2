/** Production host that publishes the signed-in cost analysis. */
export const COST_PRODUCTION_HOST = "cost.kikiboard.xyz";

const DEFAULT_COST_ORIGINS = [`https://${COST_PRODUCTION_HOST}`] as const;

function normalizeHost(hostHeader: string | null | undefined): string {
  return (hostHeader ?? "").split(",")[0]?.trim().split(":")[0]?.toLowerCase() ?? "";
}

function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Extra cost-analysis origins from `NEXT_PUBLIC_COST_URL` (preview or staging).
 */
export function costAnalysisOrigins(
  env: Record<string, string | undefined> = process.env,
): string[] {
  const origins = new Set<string>(DEFAULT_COST_ORIGINS);
  const extra = env.NEXT_PUBLIC_COST_URL?.trim();
  if (extra) {
    const origin = normalizeOrigin(extra);
    if (origin) origins.add(origin);
  }
  return [...origins];
}

export function isCostAnalysisOrigin(origin: string | null | undefined): boolean {
  if (!origin) return false;
  return costAnalysisOrigins().includes(origin);
}

export function isCostHost(hostHeader: string | null | undefined): boolean {
  const host = normalizeHost(hostHeader);
  if (!host) return false;
  if (host === COST_PRODUCTION_HOST) return true;
  return costAnalysisOrigins().some((origin) => {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  });
}

/**
 * Paths Clerk and Next must keep on the satellite host (no rewrite to /cost).
 */
export function shouldRewriteCostPath(pathname: string): boolean {
  if (pathname === "/cost" || pathname.startsWith("/cost/")) return false;
  if (pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up")) return false;
  if (pathname.startsWith("/sso-callback")) return false;
  if (pathname.startsWith("/.well-known")) return false;
  return true;
}

export function primaryAppUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const raw = env.NEXT_PUBLIC_APP_URL?.trim() || "https://kikiboard.xyz";
  return raw.replace(/\/+$/, "");
}

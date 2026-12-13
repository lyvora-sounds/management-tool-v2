import { costAnalysisOrigins, isCostAnalysisOrigin } from "./costHost";

/** Default destination after Clerk sign-in / sign-up when no safe redirect is present. */
export const DEFAULT_POST_AUTH_REDIRECT = "/dashboard";

const REDIRECT_BASE = "https://kikiboard.invalid";
const FALLBACK_APP_ORIGIN = "https://kikiboard.xyz";

export type SanitizeRedirectOptions = {
  /**
   * Origins treated as same-site for absolute `redirect_url` values
   * (e.g. the current request origin and `NEXT_PUBLIC_APP_URL`).
   */
  allowedOrigins?: readonly string[];
};

function firstParam(
  value: string | string[] | null | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value ?? undefined;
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
 * Builds the allowlist used when converting absolute Clerk `redirect_url`
 * values into relative paths. Always includes the configured app URL (or the
 * production canonical host) and any extra request/preview origins provided.
 */
export function resolveAllowedRedirectOrigins(
  extraOrigins: readonly string[] = [],
): string[] {
  const origins = new Set<string>();

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim() || FALLBACK_APP_ORIGIN;
  const configuredOrigin = normalizeOrigin(configured);
  if (configuredOrigin) origins.add(configuredOrigin);
  else origins.add(FALLBACK_APP_ORIGIN);

  for (const origin of costAnalysisOrigins()) origins.add(origin);

  for (const extra of extraOrigins) {
    const origin = normalizeOrigin(extra);
    if (origin) origins.add(origin);
  }

  return [...origins];
}

/**
 * Derives the browser/request origin from Host / X-Forwarded-* headers so
 * absolute Clerk protect redirects on preview hosts stay same-origin.
 */
export function originFromHostHeaders(input: {
  host?: string | null;
  forwardedHost?: string | null;
  forwardedProto?: string | null;
}): string | undefined {
  const host = (input.forwardedHost ?? input.host ?? "")
    .split(",")[0]
    ?.trim();
  if (!host) return undefined;
  const proto =
    (input.forwardedProto ?? "https").split(",")[0]?.trim() || "https";
  return normalizeOrigin(`${proto}://${host}`) ?? undefined;
}

function toSafeRelativePath(url: URL): string | null {
  if (url.username || url.password) return null;
  if (!url.pathname.startsWith("/") || url.pathname.startsWith("//")) return null;
  if (url.pathname.includes("\\") || url.search.includes("\\") || url.hash.includes("\\")) {
    return null;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Returns a same-origin relative path (+ query/hash) or null when the value is
 * missing or unsafe (open-redirect).
 *
 * Accepts:
 * - relative paths that start with a single `/`
 * - absolute `http(s)` URLs whose origin is in the allowlist — converted to
 *   path + search + hash on the primary app, kept absolute on
 *   cost.kikiboard.xyz so sign-in on kikiboard.xyz can return to the satellite
 *
 * Rejects `//…`, backslash tricks, credentials in the URL, and off-origin
 * absolute targets.
 */
export function sanitizeRedirectUrl(
  raw: string | null | undefined,
  options?: SanitizeRedirectOptions,
): string | null {
  if (raw == null) return null;

  let candidate = raw.trim();
  if (!candidate) return null;

  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    return null;
  }

  if (candidate.includes("\\")) return null;

  if (/^https?:\/\//i.test(candidate)) {
    try {
      const url = new URL(candidate);
      const allowed = new Set(
        (options?.allowedOrigins ?? resolveAllowedRedirectOrigins()).flatMap(
          (origin) => {
            const normalized = normalizeOrigin(origin);
            return normalized ? [normalized] : [];
          },
        ),
      );
      if (!allowed.has(url.origin)) return null;
      const relative = toSafeRelativePath(url);
      if (!relative) return null;
      if (isCostAnalysisOrigin(url.origin)) return `${url.origin}${relative}`;
      return relative;
    } catch {
      return null;
    }
  }

  if (!candidate.startsWith("/") || candidate.startsWith("//")) return null;

  try {
    const url = new URL(candidate, REDIRECT_BASE);
    if (url.origin !== REDIRECT_BASE) return null;
    return toSafeRelativePath(url);
  } catch {
    return null;
  }
}

export type PostAuthRedirectParams = {
  redirect_url?: string | string[] | null | undefined;
  returnUrl?: string | string[] | null | undefined;
};

/**
 * Resolves Clerk `forceRedirectUrl` / `fallbackRedirectUrl` from auth-page
 * search params. Prefers `redirect_url` (invite deep links / Clerk protect),
 * then `returnUrl`, then `/dashboard`.
 */
export function resolvePostAuthRedirect(
  input: PostAuthRedirectParams,
  options?: SanitizeRedirectOptions,
): string {
  const raw =
    firstParam(input.redirect_url) ?? firstParam(input.returnUrl) ?? null;
  return sanitizeRedirectUrl(raw, options) ?? DEFAULT_POST_AUTH_REDIRECT;
}

/** Default destination after Clerk sign-in / sign-up when no safe redirect is present. */
export const DEFAULT_POST_AUTH_REDIRECT = "/dashboard";

const REDIRECT_BASE = "https://kikiboard.invalid";

function firstParam(
  value: string | string[] | null | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value ?? undefined;
}

/**
 * Returns a same-origin relative path (+ query/hash) or null when the value is
 * missing or unsafe (open-redirect). Only values that start with a single `/`
 * are considered; `//…`, absolute URLs, and backslash tricks are rejected.
 */
export function sanitizeRedirectUrl(
  raw: string | null | undefined,
): string | null {
  if (raw == null) return null;

  let candidate = raw.trim();
  if (!candidate) return null;

  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    return null;
  }

  if (!candidate.startsWith("/") || candidate.startsWith("//")) return null;
  if (candidate.includes("\\")) return null;

  try {
    const url = new URL(candidate, REDIRECT_BASE);
    if (url.origin !== REDIRECT_BASE) return null;
    if (!url.pathname.startsWith("/")) return null;
    return `${url.pathname}${url.search}${url.hash}`;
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
 * search params. Prefers `redirect_url` (invite deep links), then `returnUrl`,
 * then `/dashboard`.
 */
export function resolvePostAuthRedirect(
  input: PostAuthRedirectParams,
): string {
  const raw =
    firstParam(input.redirect_url) ?? firstParam(input.returnUrl) ?? null;
  return sanitizeRedirectUrl(raw) ?? DEFAULT_POST_AUTH_REDIRECT;
}

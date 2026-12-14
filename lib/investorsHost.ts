export const INVESTORS_PRODUCTION_HOST = "investors.kikiboard.xyz";
const PRODUCTION_APP_URL = "https://kikiboard.xyz";

const HOST_HEADER_RE = /^[a-z0-9.-]+(?::\d{1,5})?$/i;

function parseOriginUrl(raw: string | undefined): URL | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (
    (/^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(trimmed) &&
      !/^https?:\/\//i.test(trimmed)) ||
    /^(javascript|data|vbscript|file|blob):/i.test(trimmed)
  ) {
    return null;
  }
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    if (url.hostname !== "localhost" && !url.hostname.includes(".")) return null;
    return url;
  } catch {
    return null;
  }
}

function parseHostHeader(
  hostHeader: string | null | undefined,
): { hostname: string; port: string } | null {
  const trimmed = hostHeader?.trim();
  if (!trimmed || !HOST_HEADER_RE.test(trimmed)) return null;
  try {
    const url = new URL(`https://${trimmed}`);
    if (
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    const colonIdx = trimmed.lastIndexOf(":");
    const explicitPort = colonIdx !== -1 ? trimmed.slice(colonIdx + 1) : "";
    if (explicitPort) {
      const portNum = Number(explicitPort);
      if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
        return null;
      }
    }
    return {
      hostname: url.hostname.toLowerCase(),
      port: explicitPort,
    };
  } catch {
    return null;
  }
}

export function resolveRequestHost(headersLike: {
  get(name: string): string | null;
}): string | null {
  const host = headersLike.get("host")?.trim();
  if (host) return host;
  const forwarded = headersLike.get("x-forwarded-host");
  if (!forwarded) return null;
  const parts = forwarded
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1]! : null;
}

export function investorsOrigins(): string[] {
  const origins = new Set<string>([`https://${INVESTORS_PRODUCTION_HOST}`]);
  const extraUrl = parseOriginUrl(
    process.env.NEXT_PUBLIC_INVESTORS_URL || process.env.NEXT_PUBLIC_COST_URL,
  );
  if (extraUrl) origins.add(extraUrl.origin);
  return [...origins];
}

export function isInvestorsOrigin(origin: string): boolean {
  const parsed = parseOriginUrl(origin);
  if (!parsed) return false;
  return investorsOrigins().includes(parsed.origin);
}

export function canonicalInvestorsOrigin(
  hostHeader: string | null | undefined,
): string | null {
  const parsed = parseHostHeader(hostHeader);
  if (!parsed) return null;

  if (
    parsed.hostname === INVESTORS_PRODUCTION_HOST &&
    (parsed.port === "" || parsed.port === "443")
  ) {
    return `https://${INVESTORS_PRODUCTION_HOST}`;
  }

  const extraUrl = parseOriginUrl(
    process.env.NEXT_PUBLIC_INVESTORS_URL || process.env.NEXT_PUBLIC_COST_URL,
  );
  if (!extraUrl) return null;

  if (parsed.hostname !== extraUrl.hostname.toLowerCase()) return null;

  if (extraUrl.port) {
    return parsed.port === extraUrl.port ? extraUrl.origin : null;
  }

  const defaultPort = extraUrl.protocol === "http:" ? "80" : "443";
  if (parsed.port === "" || parsed.port === defaultPort) {
    return extraUrl.origin;
  }
  return null;
}

export function isInvestorsHost(hostHeader: string | null | undefined): boolean {
  return canonicalInvestorsOrigin(hostHeader) !== null;
}

export function shouldRewriteInvestorsPath(pathname: string): boolean {
  return pathname === "/";
}

export function primaryAppUrl(): string {
  const configured = parseOriginUrl(process.env.NEXT_PUBLIC_APP_URL);
  return configured ? configured.origin : PRODUCTION_APP_URL;
}

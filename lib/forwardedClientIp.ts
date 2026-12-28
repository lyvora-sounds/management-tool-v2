/**
 * Signs the address of the client this app forwards to kiki-api, so the API's audit log and rate limits see that
 * client instead of this app's server. Server only: the secret is `FORWARDED_CLIENT_IP_SECRET`.
 */
export const FORWARDED_CLIENT_IP_HEADER = "x-kiki-client-ip";
export const FORWARDED_CLIENT_IP_SIGNATURE_HEADER = "x-kiki-client-ip-signature";

type HeaderSource = { get(name: string): string | null };

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

function isIpAddress(value: string): boolean {
  if (IPV4.test(value)) return true;
  if (!value.includes(":") || !/^[0-9a-fA-F:.]+$/.test(value)) return false;
  try {
    return new URL(`http://[${value}]`).hostname.startsWith("[");
  } catch {
    return false;
  }
}

/** The shared secret, or null when signing is off. A value shorter than the API accepts is ignored. */
export function forwardedClientIpSecret(env: Readonly<Record<string, string | undefined>> = process.env): string | null {
  const secret = env.FORWARDED_CLIENT_IP_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

/**
 * The client address Vercel reports. `cf-connecting-ip` and `x-forwarded-for` are not read: a client can send them.
 */
export function vercelClientIp(headers: HeaderSource): string | null {
  for (const name of ["x-vercel-forwarded-for", "x-real-ip"]) {
    const value = headers.get(name)?.split(",")[0]?.trim();
    if (value && isIpAddress(value)) return value;
  }
  return null;
}

/** `v1.<unix seconds>.<hex HMAC-SHA256 of "v1\n<seconds>\n<ip>">`. */
export async function signForwardedClientIp(secret: string, ip: string, now: number = Date.now()): Promise<string> {
  const encoder = new TextEncoder();
  const timestamp = String(Math.floor(now / 1000));
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(`v1\n${timestamp}\n${ip}`));
  const hex = Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, "0")).join("");
  return `v1.${timestamp}.${hex}`;
}

/** The signed header pair for the client of `incoming`, or nothing when signing is off or there is no address. */
export async function forwardedClientIpHeaders(
  incoming: HeaderSource | null | undefined,
  secret: string | null = forwardedClientIpSecret(),
): Promise<Record<string, string>> {
  if (!secret || !incoming) return {};
  const ip = vercelClientIp(incoming);
  if (!ip) return {};
  return {
    [FORWARDED_CLIENT_IP_HEADER]: ip,
    [FORWARDED_CLIENT_IP_SIGNATURE_HEADER]: await signForwardedClientIp(secret, ip),
  };
}

/** A copy of `incoming` without any client-supplied forwarding headers, plus the signed pair. */
export async function withForwardedClientIp(incoming: Headers, secret: string): Promise<Headers> {
  const headers = new Headers(incoming);
  headers.delete(FORWARDED_CLIENT_IP_HEADER);
  headers.delete(FORWARDED_CLIENT_IP_SIGNATURE_HEADER);
  for (const [name, value] of Object.entries(await forwardedClientIpHeaders(incoming, secret))) headers.set(name, value);
  return headers;
}

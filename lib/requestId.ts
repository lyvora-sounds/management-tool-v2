/** The header that ties a call from this app to the API's logs, transitions and audit entries. */
export const REQUEST_ID_HEADER = "x-request-id";

/** A random UUID (v4). `crypto.randomUUID` only exists in secure contexts, so plain-http pages build one. */
export function newRequestId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const ids = new WeakMap<object, string>();

/** Remembers the request ID of a response or of the error a call threw. */
export function rememberRequestId(target: unknown, requestId: string) {
  if (target && typeof target === "object") ids.set(target, requestId);
}

/** The request ID of a response from `apiFetch` or of the error it threw. */
export function requestIdOf(target: unknown): string | null {
  if (!target || typeof target !== "object") return null;
  const known = ids.get(target);
  if (known) return known;
  return target instanceof Response ? target.headers.get(REQUEST_ID_HEADER) : null;
}

/** How long after a failed call an error message still counts as being about that call. */
export const FAILED_REQUEST_WINDOW_MS = 2000;

let lastFailure: { requestId: string; at: number } | null = null;

export function noteFailedRequest(requestId: string, now = Date.now()) {
  lastFailure = { requestId, at: now };
}

/** The request ID of the call that just failed, once. */
export function takeFailedRequestId(now = Date.now()): string | null {
  const failure = lastFailure;
  lastFailure = null;
  return failure && now - failure.at <= FAILED_REQUEST_WINDOW_MS ? failure.requestId : null;
}

/**
 * Board-admin impersonation (kiki-api board impersonation contract).
 *
 * The admin keeps their Clerk session. The API scopes requests with
 * `X-Kiki-Board-Impersonation`. The secret lives in memory and sessionStorage
 * only — never localStorage, never a cookie — and is cleared on exit,
 * sign-out, expiry, or revocation.
 */

export const BOARD_IMPERSONATION_HEADER = "X-Kiki-Board-Impersonation";

export const BOARD_IMPERSONATION_STORAGE_KEY = "kiki.boardImpersonation";

/** API copy when admin access or the member's membership changed. */
export const BOARD_IMPERSONATION_REVOKED_MESSAGE =
  "Board impersonation ended because board admin access or membership changed";

/** API copy when a call leaves the session's board. The session stays valid. */
export const BOARD_IMPERSONATION_OUTSIDE_MESSAGE =
  "This action is outside the board of this impersonation session";

export const BOARD_AUDIT_ACTIONS = ["IMPERSONATION_STARTED", "IMPERSONATION_ENDED"] as const;

export const PLATFORM_AUDIT_ACTIONS = [
  "IMPERSONATION_STARTED",
  "IMPERSONATION_ENDED",
  "IMPERSONATION_GAP_PASSWORD_REMOVED",
  "IMPERSONATION_GAP_EMAIL_VERIFIED",
  "IMPERSONATION_GAP_EMAIL_OTP",
] as const;

/** How often the impersonated board view is refetched with the header. */
export const SCOPED_BOARD_VIEW_POLL_MS = 25_000;

export function scopedBoardViewRequest(boardId: string): { path: string; init: RequestInit } {
  return { path: `/api/boards/${boardId}/view`, init: { cache: "no-store" } };
}

const viewRefreshListeners = new Set<() => void>();

/** The impersonated board view refetches itself. SSE must not `router.refresh()` (that redraws as the admin). */
export function subscribeBoardViewRefresh(listener: () => void): () => void {
  viewRefreshListeners.add(listener);
  return () => viewRefreshListeners.delete(listener);
}

export function requestBoardViewRefresh() {
  viewRefreshListeners.forEach((listener) => listener());
}

export const AUDIT_LIMIT_DEFAULT = 100;
export const AUDIT_LIMIT_MAX = 500;

export type BoardImpersonationSession = {
  sessionToken: string;
  expiresAt: string;
  board: { id: string; title: string; organizationId: string };
  target: { id: string; email: string; name: string | null };
};

export type BoardImpersonationEndReason = "invalid" | "revoked";

type Listener = () => void;

let memory: BoardImpersonationSession | null = null;
let hydrated = false;
const listeners = new Set<Listener>();
let revokedHandler: ((reason: BoardImpersonationEndReason) => void) | null = null;

function storage(): Storage | null {
  if (typeof sessionStorage === "undefined") return null;
  return sessionStorage;
}

function isSession(value: unknown): value is BoardImpersonationSession {
  if (!value || typeof value !== "object") return false;
  const row = value as BoardImpersonationSession;
  return (
    typeof row.sessionToken === "string" &&
    row.sessionToken.length > 0 &&
    typeof row.expiresAt === "string" &&
    typeof row.board?.id === "string" &&
    typeof row.board?.title === "string" &&
    typeof row.board?.organizationId === "string" &&
    typeof row.target?.id === "string" &&
    typeof row.target?.email === "string"
  );
}

function expired(session: BoardImpersonationSession, now = Date.now()): boolean {
  const at = Date.parse(session.expiresAt);
  return Number.isNaN(at) || at <= now;
}

function readStored(): BoardImpersonationSession | null {
  const raw = storage()?.getItem(BOARD_IMPERSONATION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isSession(parsed) || expired(parsed)) {
      storage()?.removeItem(BOARD_IMPERSONATION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    storage()?.removeItem(BOARD_IMPERSONATION_STORAGE_KEY);
    return null;
  }
}

function hydrate() {
  if (hydrated) return;
  hydrated = true;
  memory = readStored();
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeBoardImpersonation(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Client snapshot. Stays the in-memory session after `expiresAt` until
 * `clearBoardImpersonation()`, so the header is still sent (the API then 401s)
 * and the expiry tick can see the session and clear it. A cold load of
 * sessionStorage still drops a session that was already expired.
 */
export function getBoardImpersonationSnapshot(): BoardImpersonationSession | null {
  hydrate();
  return memory;
}

export function getBoardImpersonationServerSnapshot(): BoardImpersonationSession | null {
  return null;
}

export function getBoardImpersonationToken(): string | null {
  return getBoardImpersonationSnapshot()?.sessionToken ?? null;
}

/** Drop the IndexedDB copy of this board so a member's lists are not kept as the admin's cache. */
function forgetBoardCache(boardId: string | null | undefined) {
  if (!boardId || typeof window === "undefined") return;
  void import("@/lib/local-first/boardCache")
    .then(({ deleteBoardCache }) => deleteBoardCache(boardId))
    .catch(() => undefined);
}

export function saveBoardImpersonation(session: BoardImpersonationSession) {
  if (!isSession(session) || expired(session)) return;
  hydrated = true;
  memory = session;
  storage()?.setItem(BOARD_IMPERSONATION_STORAGE_KEY, JSON.stringify(session));
  forgetBoardCache(session.board.id);
  emit();
}

export function clearBoardImpersonation() {
  const boardId = memory?.board.id;
  hydrated = true;
  memory = null;
  storage()?.removeItem(BOARD_IMPERSONATION_STORAGE_KEY);
  forgetBoardCache(boardId);
  emit();
}

export function setBoardImpersonationRevokedHandler(
  handler: ((reason: BoardImpersonationEndReason) => void) | null,
) {
  revokedHandler = handler;
}

export function notifyBoardImpersonationEnded(reason: BoardImpersonationEndReason) {
  clearBoardImpersonation();
  revokedHandler?.(reason);
}

/**
 * Start must not send the header (the API answers 403 if it is present).
 * Every other call, including end, sends it while a session is active.
 */
export function shouldAttachBoardImpersonationHeader(method: string, path: string): boolean {
  const route = (path.split("?")[0] ?? path).replace(/\/+$/, "") || "/";
  return !(method.toUpperCase() === "POST" && route === "/api/board-impersonation");
}

export function boardImpersonationFailure(
  status: number,
  message: string | null | undefined,
): BoardImpersonationEndReason | null {
  if (status === 401) return "invalid";
  if (status === 403 && (message ?? "").includes("Board impersonation ended")) return "revoked";
  return null;
}

export type AuditQuery = {
  action?: string;
  actorId?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
};

export function clampAuditLimit(limit: number | undefined): number {
  if (!limit || !Number.isFinite(limit)) return AUDIT_LIMIT_DEFAULT;
  return Math.min(AUDIT_LIMIT_MAX, Math.max(1, Math.floor(limit)));
}

/** Query string for both impersonation audit endpoints (no cursor; limit only). */
export function auditQueryString(query: AuditQuery = {}): string {
  const params = new URLSearchParams();
  if (query.action) params.set("action", query.action);
  const actor = query.actorId?.trim();
  if (actor) params.set("actorId", actor);
  if (query.startDate) params.set("startDate", query.startDate);
  if (query.endDate) params.set("endDate", query.endDate);
  params.set("limit", String(clampAuditLimit(query.limit)));
  return `?${params.toString()}`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

export type ImpersonationAuditRow = {
  id: string;
  action: string;
  actorEmail: string | null;
  actorId: string | null;
  entityId: string | null;
  ipAddress: string | null;
  createdAt: string;
  beforeState: unknown;
  afterState: unknown;
};

/** Who was impersonated, from the audit payload (email, else the user id). */
export function impersonationAuditTarget(row: ImpersonationAuditRow): string {
  const after = asRecord(row.afterState);
  const before = asRecord(row.beforeState);
  return (
    asString(after?.targetEmail) ||
    asString(before?.targetEmail) ||
    row.entityId ||
    "—"
  );
}

/** `mode` on start, `endReason` on end. */
export function impersonationAuditDetail(row: ImpersonationAuditRow): string {
  const after = asRecord(row.afterState);
  const before = asRecord(row.beforeState);
  return asString(before?.endReason) || asString(after?.mode) || "—";
}

/** Drop a half-read module cache between unit tests. */
export function resetBoardImpersonationStateForTests() {
  memory = null;
  hydrated = false;
  listeners.clear();
  viewRefreshListeners.clear();
  revokedHandler = null;
}

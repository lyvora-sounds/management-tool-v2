/**
 * Support impersonation helpers (KQ-00005).
 * Clerk stores the actor as `session.actor.sub` (JWT `act.sub`).
 */

export type SessionActor = { sub?: string } | null | undefined;

/** True when the active Clerk session is an actor (impersonation) session. */
export function isImpersonatingSession(actor: SessionActor): boolean {
  return typeof actor?.sub === "string" && actor.sub.trim().length > 0;
}

/** Minimum characters before platform-admin user search is allowed in the UI. */
export const ADMIN_USER_SEARCH_MIN_QUERY = 3;

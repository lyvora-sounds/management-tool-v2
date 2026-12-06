/**
 * Support impersonation helpers (KQ-00005).
 * Clerk stores the actor as `session.actor.sub` (JWT `act.sub`).
 *
 * Product rule (Daniel): while impersonating, the UI must match the **target** user
 * exactly — same nav, pages, data, permissions. Zero platform-admin leakage.
 * The only extras are the impersonation banner and the return-to-admin control.
 */

export type SessionActor = { sub?: string } | null | undefined;

/** True when the active Clerk session is an actor (impersonation) session. */
export function isImpersonatingSession(actor: SessionActor): boolean {
  return typeof actor?.sub === "string" && actor.sub.trim().length > 0;
}

/**
 * Platform-admin chrome (sidebar Admin link, `/dashboard/admin`) is only for the
 * admin's own session — never while acting as a target user.
 */
export function canShowPlatformAdminUi(options: {
  isPlatformAdmin: boolean;
  isImpersonating: boolean;
}): boolean {
  return options.isPlatformAdmin && !options.isImpersonating;
}

/** Server/client gate: admin page must 404 for non-admins and for any impersonation session. */
export function shouldHideAdminPage(options: {
  isPlatformAdmin: boolean;
  isImpersonating: boolean;
}): boolean {
  return !canShowPlatformAdminUi(options);
}

/** Minimum characters before platform-admin user search is allowed in the UI. */
export const ADMIN_USER_SEARCH_MIN_QUERY = 3;

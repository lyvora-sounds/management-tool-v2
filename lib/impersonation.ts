/**
 * Support impersonation helpers (KQ-00005).
 * Clerk stores the actor as `session.actor.sub` (JWT `act.sub`).
 *
 * Product rule (Daniel): while impersonating, the UI must match the **target** user
 * exactly — same nav, pages, data, permissions. Zero platform-admin leakage.
 * Extras allowed:
 * - impersonation banner + return-to-admin
 * - account-security UI locks (password, email, 2FA/MFA, connected accounts /
 *   passkeys, account deletion). FE hide/disable is defense-in-depth only:
 *   kiki-api refuses MFA `POST /v1/settings/security` under `act.sub`; Clerk
 *   Frontend mutations need separate Clerk server-side enforcement.
 */

export type SessionActor = { sub?: string } | null | undefined;

/** True when the active Clerk session is an actor (impersonation) session. */
export function isImpersonatingSession(actor: SessionActor): boolean {
  return typeof actor?.sub === "string" && actor.sub.trim().length > 0;
}

/**
 * Platform-admin chrome is only for the admin's own session — never while
 * acting as a target user. Admin is not a sidebar item; it lives on
 * Settings → Admin and in the command palette.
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

/**
 * Account-security controls the FE hides/disables while impersonating.
 * MFA mutations are also refused by kiki-api (`POST /v1/settings/security`).
 * Password / email / connected accounts / passkeys / deletion are Clerk
 * Frontend controls — FE hide does not replace Clerk server-side enforcement.
 */
export const ACCOUNT_SECURITY_LOCKS = [
  "password",
  "email",
  "mfa",
  "connectedAccounts",
  "passkeys",
  "accountDeletion",
] as const;

export type AccountSecurityLock = (typeof ACCOUNT_SECURITY_LOCKS)[number];

/** True when Settings must hide/disable the account-security controls above. */
export function areAccountSecurityControlsLocked(isImpersonating: boolean): boolean {
  return isImpersonating;
}

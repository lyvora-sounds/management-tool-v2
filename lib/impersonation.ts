/**
 * Support impersonation helpers (KQ-00005).
 * Clerk stores the actor as `session.actor.sub` (JWT `act.sub`).
 *
 * Product rule (Daniel): while impersonating, the UI must match the **target** user
 * exactly — same nav, pages, data, permissions. Zero platform-admin leakage.
 * Extras allowed:
 * - impersonation banner + return-to-admin
 * - account-security locks that mirror the API (password, email, 2FA/MFA,
 *   connected accounts / passkeys, account deletion)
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

/**
 * Account-security controls the API refuses while `act.sub` is present.
 * Keep this list in sync with kiki-api impersonation policy and Help copy.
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

/**
 * Clerk `<UserProfile />` appearance overrides that hide the blocked account-security
 * sections while still leaving profile details (name/avatar) usable.
 */
export function clerkUserProfileLockElements(): Record<string, { display: "none" }> {
  return {
    // Account page — identity / credentials
    emailAddressesSection: { display: "none" },
    phoneNumbersSection: { display: "none" },
    // Security page sections (also hide the nav entry)
    navbarButton__security: { display: "none" },
    passwordSection: { display: "none" },
    mfaSection: { display: "none" },
    connectedAccountsSection: { display: "none" },
    enterpriseAccountsSection: { display: "none" },
    passkeySection: { display: "none" },
    passkeysSection: { display: "none" },
    web3WalletsSection: { display: "none" },
    dangerSection: { display: "none" },
  };
}

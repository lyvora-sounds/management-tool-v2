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

/**
 * The parts of Clerk's `<UserProfile />` that Settings now draws itself (profile, email addresses, connected
 * accounts), so the widget only keeps what is still Clerk's: password, active sessions and account deletion.
 * The widget opens on Security. Its Account page is hidden too: what is left there (phone numbers, web3 wallets,
 * enterprise accounts) is not enabled on our Clerk instance.
 */
export function clerkUserProfileOwnedElements(): Record<string, { display: "none" }> {
  return {
    profileSection: { display: "none" },
    emailAddressesSection: { display: "none" },
    connectedAccountsSection: { display: "none" },
    navbarButton__account: { display: "none" },
  };
}

/**
 * Clerk `<UserProfile />` appearance overrides that hide the blocked account-security
 * sections while still leaving profile details (name/avatar) usable.
 * CSS `display: none` only — defense-in-depth, not enforcement.
 * Extra adjacent identity sections (phone / enterprise / web3) are hidden
 * intentionally as belt-and-suspenders beyond the brief's named list.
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

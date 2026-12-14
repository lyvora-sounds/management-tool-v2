# Auth and identity

Identity has two stores: **Clerk** (session, OAuth, password) and **Neon `User`** (app data). They stay in sync on first use and via webhooks.

![Sign-in session](./diagrams/auth.svg)

## Sign-in

1. Public pages (`/`, marketing, share links) skip `auth.protect()`.
2. Any other route — including `/dashboard` and `/api/*` — requires a Clerk session. Unauthenticated users are sent to `/sign-in`.
3. Supported methods: email/password and Google OAuth (Clerk).
4. Two-factor sign-in is optional and handled by Clerk. Authenticator app (TOTP) and backup codes are enabled on the development instance. A user turns them on from Settings → Account → Security; sign-in asks for a code only after that enrollment. SMS stays off until phone numbers are enabled in Clerk. The two-factor card stores its own email, phone, and QR codes and does not change sign-in.
5. The first request to kiki-api for a signed-in person calls `getOrCreateUser(clerkId)` (`src/lib/getOrCreateUser.ts`):

   - User already has this `clerkId` → reuse.
   - Same **email** exists (password account later used Google, or the reverse) → attach `clerkId` to that row instead of duplicating.
   - Otherwise insert `User { clerkId, email, name }`.

`/sign-in` and `/sign-up` live under `app/(auth)/` and use Clerk's catch-all components.

The investors portal (architecture diagrams, infrastructure cost analysis, and SaaS P&L simulator) is a Clerk-protected page at `/investors` (`noindex`, optionally gated by verified email via `INVESTORS_ALLOWED_EMAILS`). Production also serves it on `investors.kikiboard.xyz` (same Vercel project): because both hosts share the root domain `kikiboard.xyz`, Clerk shares sessions natively via root-domain cookies (`authorizedParties` includes both origins — no satellite mode required), and unauthenticated visitors are redirected to `https://kikiboard.xyz/sign-in?redirect_url=https://investors.kikiboard.xyz/...`. Add `investors.kikiboard.xyz` as a domain on Vercel and under Clerk Dashboard → Allowed subdomains (not a satellite domain). Locally, open `/investors` while signed in.

## Public vs protected

Defined in `middleware.ts`:

MCP routes `/api/mcp(.*)` and the two OAuth well-known discovery endpoints are
public to Clerk. MCP enforces bearer authentication itself. OAuth authorization
redirects to `/dashboard/mcp-authorize`, which requires a Clerk session; kiki-api
checks current board/organization admin access when the consent is sent. Token exchanges
require user-created or legacy predefined confidential client credentials and S256 PKCE for codes.
See `mcp/README.md` for configuration and token lifetimes.

| Public | Protected |
|---|---|
| `/`, `/functions`, `/stats`, `/privacy` | `/dashboard/*`, `/board/*`, `/investors` |
| `/sign-in`, `/sign-up` | `/invite/[token]` (not public — Clerk forces sign-in first) |
| `/share/task/*` | All `/api/*` except the MCP paths (forwarded to kiki-api) and the GitHub setup callback |
| `/api/mcp/*`, `/.well-known/oauth-*` | |
| `/api/integrations/github/setup` | |

`/api/integrations/github/setup` is public because GitHub sends the browser there. A missing Clerk session is sent to sign-in. A signed-in manager can complete the redirect only with the single-use `state` minted for them, and only after their GitHub user token lists that installation. The callback checks the manager role again before saving. `installation_id` alone is not accepted. The organizations page shows a result only from the httpOnly `github_setup_result` cookie stored for that user. `POST /api/webhooks/github` is covered by `/api/webhooks/*`. A missing app configuration and an invalid `X-Hub-Signature-256` both return 401. Payloads over 1 MB are rejected.

## Clerk → Neon webhook

![Clerk to Neon identity sync](./diagrams/clerk-webhook.svg)

`POST /v1/webhooks/clerk` on kiki-api is public but **Svix-signed** (see its `docs/clerk-webhook.md`). Clerk's endpoint URL, one per Clerk instance, is `https://api-staging.kikiboard.xyz/v1/webhooks/clerk` for development and `https://api.kikiboard.xyz/v1/webhooks/clerk` for production; it is changed by hand in the Clerk dashboard, and changing only the URL keeps the signing secret. Missing headers or a bad signature → 400.

This app has no webhook handler any more (removed in KI-00059): `CLERK_WEBHOOK_SECRET` is only needed by kiki-api.

| Event | Effect |
|---|---|
| `user.updated` | `updateMany` name + email on the row with that `clerkId` |
| `user.deleted` | `deleteMany` by `clerkId`. The database's `onDelete: Cascade` removes owned boards |

This is how a Clerk account deletion wipes the corresponding Kikiboard user.

## Impersonation

KQ-00005 / SEC-13. There are two impersonation modes. Both live on **Settings → Admin** (`/dashboard/settings?tab=admin`), not in the main sidebar. Cmd/Ctrl+K → **Admin** opens the same tab. The tab is hidden while either mode is active.

**Board impersonation.** A board admin (no `PLATFORM_ADMIN_EMAILS` required) picks a board they administer and a member of that board. `POST /v1/board-impersonation` returns a one-time `sessionToken`. The browser stores it in memory and `sessionStorage` (never `localStorage`, never a cookie) and sends `X-Kiki-Board-Impersonation` on later `apiFetch` calls. `POST /v1/board-impersonation` itself does not send the header. The session lasts 30 minutes, stays on that board, and does not sign the admin out of Clerk. Exit calls `POST /v1/board-impersonation/end`, clears the token, and returns to the admin's own view. A 401 (invalid or expired token) or a 403 whose message says the session ended because access changed clears the token the same way. A 403 for leaving the board does not.

**Platform support impersonation.** Emails listed in kiki-api `PLATFORM_ADMIN_EMAILS` see a separate section on the same tab. They search users and start a Clerk actor-token session as that user.

- Start: `POST /v1/admin/impersonation` → one-time ticket → Clerk v7 `signIn.ticket({ ticket })` then `signIn.finalize()`. Session is time-bounded (default 30 minutes). The UI uses only the ticket token (never a ticket-bearing URL).
- While impersonating: **exact target-user parity** — same nav, pages, Settings and permissions as the target (`sub`). Zero platform-admin chrome. Extras: sticky amber banner, **Return to admin** (END → audit → `signOut` → `/sign-in`), and Settings account-security UI locks (password, email, 2FA/MFA, connected accounts / passkeys, account deletion — FE hide/disable with a short explanation). Best-effort END on `pagehide`.
- Account-security enforcement split: **FE** hides/disables those controls while `session.actor` is set (defense-in-depth; Clerk section hide is CSS appearance, not a hard revoke). **kiki-api** refuses MFA mutations (`POST /v1/settings/security`) under `act.sub`. Password / email / connected accounts / passkeys / account deletion are Clerk Frontend controls — **Clerk server-side** enforcement is a separate follow-up and is **not** satisfied by FE CSS hide.
- On start, the **target** is emailed (who signed in as them and when; no internal ids); the notification is also recorded on the impersonation audit.
- Admin UI is suppressed when `session.actor` / Clerk `auth().actor` is present, and while a board-impersonation token is stored. `/dashboard/admin` → `notFound` for non-admins and for any Clerk actor session; an eligible admin is redirected to Settings → Admin.
- Platform audit: `GET /v1/admin/impersonation/audit` (`SecurityAuditLog` `IMPERSONATION_STARTED` / `IMPERSONATION_ENDED`, plus the gap actions). Board audit: `GET /v1/boards/:boardId/impersonation/audit` (start/end for that board only; 404 unless the caller administers it). Both are limit/filter lists (no cursor). API authorization while impersonating uses the target user's permissions.

UI: there is no Admin item in the sidebar. Settings → Admin and Cmd/Ctrl+K are the only entries. In-app Help: `/help/support-impersonation` (board-admin flow). The browser calls kiki-api directly (`lib/apiRoutes.ts` + `apiFetch`); that client attaches and forwards `X-Kiki-Board-Impersonation`. There is no Next.js `/api` hop for these routes.

## Code

- `middleware.ts` — route matcher
- kiki-api `src/lib/getOrCreateUser.ts` — first-touch sync + email linking; `src/routes/clerkWebhook.ts` — the signed webhook
- kiki-api `src/routes/adminImpersonation.ts` — platform admin allowlist + actor tokens
- `components/Shared/ImpersonationBanner`, `components/Shared/BoardImpersonationRuntime`, `app/(routes)/(dashboard)/dashboard/settings` (Admin tab), `app/(routes)/(dashboard)/dashboard/admin` (redirect)

Users generate account-owned ChatGPT client credentials in Settings → Kiki.
The callback is allowlisted exactly, the secret is shown once and stored only
as a hash, and client revocation invalidates its grants. The legacy deployment
client remains optional. See `mcp/README.md` for provider-specific guides.

### MCP task writes and history

MCP read/write credentials support task creation, edits, moves, completion and
archiving within their organization/board scope. The creator must still have
board edit permission. Read-only credentials remain unchanged. OAuth write
access is approved explicitly during consent. Each operation stores before/after
state in `McpChange` and board activity in the same serializable transaction;
completion sends the existing board webhooks after commit. Settings → Kiki
provides administrator-only history preview and confirmed revert, independently
of whether the original credential remains active. Reverts reject later edits
and missing original lists, and undo creation by archiving. Sent integration
messages are not recalled. See `mcp/README.md` for scope and supported fields.

## Account screens in Settings

Settings > Account is made of our own components; Clerk's `<UserProfile />` widget is no longer used (on our instance its Security page had nothing enabled, so it rendered empty):

| Part | Whose | Notes |
|---|---|---|
| Name and photo | Ours (`AccountProfileSettings`) | `user.update` and `user.setProfileImage`. The name reaches the Kikiboard `User` row through the Clerk webhook, as before. |
| Email addresses | Ours (`AccountEmailsSettings`) | Add, verify with the emailed code, make primary, remove. Clerk keeps the rules (an address another account uses, the primary one cannot be removed, expired codes); the card only says them in the app's words (`accountSettings.error*`). |
| Connected accounts | Ours (`AccountConnectedSettings`) | Google and GitHub: connect sends the person to the provider and back, disconnect asks first. Clerk refuses to remove the only way to sign in. |
| Two-factor | Ours (`TwoFactorSettings`) | Unchanged. |

Password, active sessions and account deletion are not offered in Settings: password sign-in, passkeys and self-service deletion are not enabled on the Clerk instance. If any is enabled later, it needs its own card (or the widget back, limited to that section).

Changes that Clerk considers sensitive (adding or removing an address, making one primary, connecting or disconnecting an account) go through `useReverification`: Clerk asks the person to confirm who they are, and closing that window is not an error. While impersonating, the three cards render disabled (`accountSecurityLocked`), the same lock as the rest of the account security controls; the enforcement is Clerk's, not ours.

Component tests mock Clerk's `useUser` and `useReverification` (`tests/e2e/clerk-mock.tsx`); the flows still need a manual run on a Clerk development instance: add an email, verify it, change the primary one, connect and disconnect Google.

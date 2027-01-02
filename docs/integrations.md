# Integrations

Boards can fan out to chat. An organization can link a GitHub account, repository, and branch. Anyone with a share token can read a task without signing in. Agents can drive the HTTP API through MCP.

![Outbound integrations](./diagrams/integrations.svg)

## Slack and Discord

Stored on the board (`slackWebhookUrl`, `discordWebhookUrl`) plus three flags:

| Flag | Default | Event |
|---|---|---|
| `notifyOnTaskCreated` | true | `task_created` |
| `notifyOnTaskCompleted` | true | `task_completed` |
| `notifyOnTaskMoved` | false | `task_moved` |

`sendBoardWebhookNotification` in kiki-api's `src/lib/boardWebhooks.ts` loads those fields, bails if the flag is off, then POSTs Slack `blocks` and/or a Discord embed.

The server makes that request, so the address is limited: `https` only, no credentials in it, and the host must be `hooks.slack.com` for Slack or `discord.com`, `discordapp.com`, `canary.discord.com` or `ptb.discord.com` for Discord (`isSlackWebhookUrl`, `isDiscordWebhookUrl`). `PATCH /api/boards/[boardId]/integrations` answers 400 for any other address, and the dispatcher skips (and logs) one that was stored before the check. Redirects are refused, so a Slack or Discord host cannot bounce the request to an internal address.

**When they are sent:** a ticket created (app, Brain Dump, Claude proposals, MCP), moved to another column or completed, each behind its switch. Several tickets created at once send one message.

Admins configure URLs at `/api/boards/[boardId]/integrations`.

## Google Calendar

Each person can connect their own Google account in **Settings → Account → Google Calendar**. Kikiboard then keeps an all-day event in a secondary Google calendar called **Kikiboard** for every ticket assigned to them that has a due date and is not completed or archived. The event holds the ticket key, the title and a link back; never the description or the comments. The only permission requested is `calendar.app.created` (a non-sensitive scope: Kikiboard can create its own calendar and manage the events in it, and cannot see or change any other calendar of the person), plus `openid email` to show which Google account is connected.

**Where it runs.** The OAuth flow, the encrypted tokens (`UserCalendarSync`), the sync and its retries are in kiki-api (`docs/google-calendar.md` in that repository). This app has only the card: it reads `GET /v1/integrations/google-calendar` (`configured`, `connected`, `needsReconnect`, `email`), starts a connection with `POST .../connect` (the API returns the Google address and the browser leaves for it), repeats the sync with `POST .../sync`, and disconnects with `DELETE`. Google sends the browser back to the API, which redirects to `/dashboard/settings?google_calendar=connected|denied|permission|invalid|failed`; the page shows that once and clears it from the address. The card is hidden when the API reports `configured: false`, and its buttons are off while impersonating (the API refuses connect and disconnect then too).

**Seeing their own Google events (opt-in, read-only).** A switch under the connection, "Show my Google Calendar in Kikiboard", off by default. Turning it on calls `POST .../connect?readEvents=true`, which sends the browser to Google for two more read-only permissions (`calendar.events.readonly`, `calendar.calendarlist.readonly`; sensitive scopes, see `kiki-api`'s `docs/google-calendar.md`); `GET /v1/integrations/google-calendar` then reports `readEvents`. With it on, the card lists their Google calendars (`GET .../calendars`, the primary one when nothing was chosen) and saves the choice (`PUT .../calendars`); turning it off calls `DELETE .../read-events`. Turning it off only stops Kikiboard from reading: Google cannot take back one permission, so it stays until they disconnect, and the card says so. The calendar page asks `GET .../events?from&to` on its own (after the tickets, so a slow Google never holds them back) and only when `configured`, `connected` and `readEvents` are all true. Each event becomes a read-only `CalendarEventItem` with `source: "google"` (no owner, no guests; `isGoogleItem`), drawn like any event, with a "Google Calendar" badge and a link to open it in Google. All-day events follow the calendar's own convention (local midnight to 23:59 of the last day; Google's end day is exclusive). The Kikiboard calendar itself is never read, so a ticket does not show twice. Nothing about the events is stored here or in the API.

The in-app `/dashboard/calendar` shows Neon due dates and busy blocks, read from `GET /v1/calendar`, plus their Google events when they opted in (above).

## GitHub


**Where it runs.** The organization's GitHub routes, the ticket development panel and the webhook are served by kiki-api (`/v1/organizations/{id}/github*`, `/v1/tasks/{id}/development`, `POST /v1/webhooks/github`), which holds the seven `GITHUB_APP_*` secrets and the library (`src/lib/github/`); this app has none of them. The webhook URL registered in each GitHub App points at the API (`https://api.kikiboard.xyz/v1/webhooks/github` for the production app, `https://api-staging.kikiboard.xyz/v1/webhooks/github` for the dev app): GitHub allows one URL per app, so it is changed by hand when a route moves. Callback and Setup URLs keep pointing at this app: `/api/integrations/github/setup` is a redirect of the browser that needs the Clerk cookie, so it only relays its query to `POST /v1/integrations/github/setup` with the person's token and sets the result cookie, and `/api/integrations/github/result` relays the token to `POST /v1/integrations/github/result`. If the API does not answer, the person lands on the organizations page without a result; nothing is retried.
One GitHub App, owned by Kikiboard, serves every organization. Registering it, installing it, and calling the API are free on GitHub Free. Do not list the app on GitHub Marketplace. A Marketplace paid plan is what makes GitHub charge the installer.

The app id, slug, private key, webhook secret, OAuth state secret, OAuth client id, and OAuth client secret are deployment secrets (`GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_WEBHOOK_SECRET`, `GITHUB_APP_STATE_SECRET`, `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`). The webhook secret, state secret, and client secret must each be at least 16 characters, and the state secret must be different from the webhook secret. The private key may be a PEM with newlines written as `\n`, or a base64-encoded PEM. Installation access tokens last one hour and are minted when listing repositories or branches. They are not stored. User access tokens from the install check are not stored either.

Register the app under the Kikiboard GitHub account (Settings → Developer settings → GitHub Apps → New GitHub App):

- Homepage URL: `NEXT_PUBLIC_APP_URL`.
- Callback URL: `{APP_URL}/api/integrations/github/setup`. Leave **Request user authorization (OAuth) during installation** off. That option removes the Setup URL. Kikiboard starts the user-authorization flow itself after the install redirect.
- Setup URL: `{APP_URL}/api/integrations/github/setup`. Enable redirect on update.
- Webhook URL: kiki-api's `POST /v1/webhooks/github` (`https://api-staging.kikiboard.xyz/v1/webhooks/github` for the dev app, `https://api.kikiboard.xyz/v1/webhooks/github` for the production one). Secret: `GITHUB_APP_WEBHOOK_SECRET`, held by kiki-api.
- Repository permissions: Contents and Pull requests, Read and write (the Claude agent pushes and opens pull requests). Metadata is granted automatically.
- Subscribe to Installation, Installation repositories and Pull request (a merged pull request advances its ticket).
- Installation visibility: Any account. `GITHUB_APP_SLUG` is the slug in `https://github.com/apps/{slug}`.

`OrganizationGithubConnection` stores one installation per Kikiboard organization: GitHub account login and type (`Organization` or `User`), the selected `owner/name` repository, and the selected branch. Organization owners and admins connect and change it. Other members can see the saved account, repository, and branch. The GitHub settings link, which contains the installation id, is returned only to owners and admins.

1. `POST /api/organizations/{organizationId}/github/install` (owner or admin) stores a single-use attempt and returns the GitHub install URL with a signed `state` that expires after 10 minutes. The browser then navigates there. A cross-site GET cannot start this, because the route does not accept GET.
2. GitHub redirects to `/api/integrations/github/setup` (a route of this app, public in the Clerk matcher so the browser can land there), which relays to kiki-api. The API requires the Clerk session to be the manager who started the attempt. It does not trust `installation_id`. It redirects that same user through GitHub's OAuth flow (PKCE, verifier stored on the attempt) and accepts the installation only when `GET /user/installations` for that user token includes it. An installation already linked to another Kikiboard organization, or one that was retired when a previous installation was replaced, is rejected. The previous installation id is retired in the database before GitHub is asked to uninstall it.
3. If GitHub sends `setup_action=request`, no installation is stored. The organizations page shows that an owner still has to approve the app. `POST /api/organizations/{organizationId}/github/finish` (owner or admin) returns a GitHub authorize URL. When the approving user's token can see exactly one claimable installation, it is saved. When it can see several, the user picks one; the choices are the installations that token returned, not ids from the query string. `installation.created` webhooks are ignored, because they do not identify the Kikiboard organization.
4. `setup_action=update` refreshes the account on an installation this signed-in manager already owns. It never creates a row for an installation id that is not already stored.
5. The organizations page lists repositories and branches for that installation, following GitHub's `Link` header until it ends, with a safety cap of 100 pages. `PATCH` then checks the chosen repository with `GET /repositories/{id}` and the branch with `GET /repos/{owner}/{repo}/branches/{branch}`, so a repository past the page cap can still be saved.
6. `DELETE` uninstalls the GitHub App installation, retires that installation id, and deletes the row. If the server secrets are missing, it leaves the row in place.
7. Successful and failed setup redirects set an httpOnly `github_setup_result` cookie bound to the signed-in user. The organizations page reads that cookie and the browser consumes it with `POST /api/integrations/github/result`, which clears the cookie. The token is not placed in the query string. The callback also checks again that the session user is still an owner or admin before it stores an installation.
8. `POST /v1/webhooks/github` (kiki-api) checks `X-Hub-Signature-256`. A missing configuration and a bad signature both return 401, and a body over 1 MB is rejected. `installation` `deleted` removes the row. `installation_repositories` `removed` clears the repository and branch when the saved repository was removed. Deletes and repository clears are safe to retry.

Each board has a two-letter key, unique in its organization, taken from the board title (`Lyvora sounds` becomes `LS`). The board owner can change that key until the first ticket on the board is numbered. After that, the key stays so existing ticket keys do not change. Each ticket receives the next number on its board, in creation order, and keeps it. The visible key is `{key}-{number}` with the number padded to five digits, for example `LY-00042`.

Opening a ticket always shows a checkout command for `{key}-{slug of the title}`. The explanation of that command sits in the info control beside it, not as extra copy on the ticket. The command does not depend on a GitHub connection. When the organization has a saved base branch, the command includes it:

`git checkout -b LY-00042-ca-cd-cost-optimisation`

`git checkout -b LY-00042-ca-cd-cost-optimisation origin/dev`

`GET /api/tasks/{taskId}/development` requires a signed-in reader of the board. When the organization has a saved repository, it asks GitHub for `GET /repos/{owner}/{repo}/git/matching-refs/heads/{key}` and lists the branches that are the key, or that start with the key followed by `-` or `/`. Those links open `https://github.com/{owner}/{repo}/tree/{branch}`. Nothing is stored. A missing GitHub App configuration looks the same as an organization with no repository: the ticket still shows the checkout command, and it shows no branch links. Creating the branch and the pull request stays outside Kikiboard. MCP `development` includes `githubAssignees` (from Assignee) and `githubReviewers` (from Code Reviewer); GitHub logins resolve from Clerk `oauth_github` when linked — see kiki-api `docs/github.md` (User has no `githubUsername` column). When a merged `pull_request` webhook arrives for the saved repository, and the head branch carries a ticket key (`KI-00068` or `KI-00068-slug`), Kikiboard moves that ticket to the next list by column order. The last column, or a column whose title means done, marks the ticket completed. The same delivery is applied once.

## Sharing a ticket

The share dialog offers two links.

The private link is `/board/{boardId}?taskId={taskId}`. It is the normal ticket URL, so nothing is created or stored. Only someone who can read the board can open it. A signed-in person who cannot read that board is sent to `/dashboard?access=denied`, and the dashboard says they do not have access. A missing board uses the same redirect, so the warning does not reveal whether the board exists.

The public link is separate and still has to be created:

`POST /api/tasks/[taskId]/share` — mint or reuse a UUID `shareToken`. Needs edit access to the board; someone who cannot reach the board gets 404, as if the ticket did not exist.

URL: `{APP_URL}/share/task/{token}` — listed as public in middleware. The page loads the task by token (labels, subtasks, epic, attachments, comments) and renders a read-only view.

`DELETE` sets `shareToken` to null and kills the link (edit access to the board).

`GET` returns the current token/url for the share UI (read access to the board).

## Email

Invites are the Resend integration (kiki-api `src/routes/invitations.ts`). See [Invitations](./invitations.md).

## MCP

See [AI](./ai.md#mcp) and `mcp/README.md`. The MCP server is the Streamable HTTP
route `/api/mcp`. Authentication does not use a browser session. Organization
owners and admins issue a credential for one organization. Board owners and
admins issue a credential for one board inside that organization. Tickets are
not filtered by environment. The same token cannot read a second organization.
A second organization or board is another connection: `/api/mcp/org/{organizationId}`
or `/api/mcp/board/{boardId}`, each with its own token. `POST /api/mcp` remains
valid for an existing single connection. OAuth grants are bound to the URL the
client opened, and consent for a scoped URL can approve only that scope.
Settings → Kiki → Use Kiki from other apps (`/dashboard/settings?tab=kiki`) creates either token and shows
it once in a selectable field. The board Integrations dialog creates the board
token. The route is public in Clerk middleware only because it performs this
machine authentication itself.

ChatGPT connects through the OAuth flow described in `mcp/README.md`. Settings
→ MCP includes ChatGPT instructions alongside the bearer configuration for other
clients. OAuth-created ChatGPT credentials appear in the same scope's token
list and use the existing revocation endpoints.

Settings → Kiki (*Use Kiki from other apps*) offers ChatGPT, Claude, Grok Build and Other guides (Grok CLI and Gemini CLI are examples under Other). The default is a personal read-only token; scope, write access and the name are under Advanced, and the page shows *Connected* once the token's first call arrives.
The guide pairs expandable numbered instructions with a connection panel, keeps
access guidance and troubleshooting available on demand, and collapses existing
ChatGPT setups beneath the credential form.
ChatGPT clients are created per account in the app with an exact callback URL
and a one-time secret, eliminating deployment-secret setup for end users.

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

### Expanded MCP ticket contract

MCP reads now include assignee/QA identities, collaborators, checklist,
comments, attachment metadata, sharing and all custom-field definitions and
values. Project metadata supplies accessible people and field options. Ticket
listing supports assignee name/email, assignee/QA IDs and cursor pagination.
Writable credentials can edit every user-editable ticket field, including QA,
custom values, labels, epic, quarter, collaborators, checklist, comments,
private attachments and sharing. Assignment honors `memberCanAssign`; comment
edits require authorship or admin permission. Parent/child synchronization is
journaled across all affected tickets; reverts check nested state for later
edits. System IDs/timestamps and calendar integration IDs remain read-only.
See `mcp/README.md` for request shapes, upload limits, retained blobs and client
tool refresh after deployment.

## Brand logos on the public site

The integrations section of the home page (`IntegrationsSection`) names Slack, Discord, Google Calendar, GitHub, ChatGPT, Claude and Grok Build and draws a generic icon for each. A real logo is shown instead when `lib/brandLogos.ts` has an entry for it, pointing to a file in `public/brands/`; with no entries the icons are used. Six entries are set (Slack, Discord, Google Calendar, GitHub, ChatGPT and Claude) using the Simple Icons set (CC0) drawn as a mask in the owner's colour from `BRAND_COLORS` (the text colour for GitHub and ChatGPT, so they read in dark mode); Grok Build uses its generic icon until an approved brand-kit file is added. They are not the owners' own brand-kit files, so swap them for those before anything beyond a small marketing mention, and drop the entry for ChatGPT, Claude or Grok Build if the owner objects. A line under the section says the names are the owners' trademarks and that Kikiboard is not affiliated with them.

Rules to follow when adding one (they differ by owner, and none of this is legal advice):

- Take the file from the owner's own brand kit, unaltered (no recolouring, cropping, effects or redrawing), and keep it smaller and less prominent than Kikiboard's own mark. Several owners say so explicitly.
- Show it only to say that Kikiboard works with the tool, never as if the owner sponsored, partnered with or endorsed Kikiboard.
- Do not put two owners' logos together as a lockup, and do not use a logo in the name of a product, a button that looks like the owner's, or anything sold.
- Check each owner's page first: Slack (`slack.com/brand-guidelines` and its media kit; asks for its own files and no co-branding), Discord (`discord.com/branding`), GitHub (its logos and usage page), Google (product icon guidelines in the brand resource center; use approved artwork only), OpenAI (`openai.com/brand`; use as provided, no more prominent than your own marks, and permission for the logo on request), Anthropic (trademark guidelines; use of its marks in partner material needs written approval) and xAI / Grok Build (`grok.com/product/build`).
- For ChatGPT, Claude and Grok Build, which Kikiboard only reaches through MCP and is not partnered with, the safest choice is to keep the generic icon unless the owner has agreed.

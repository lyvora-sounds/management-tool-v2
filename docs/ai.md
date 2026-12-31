# AI

AI is **bring your own key**. Credentials live on `UserSettings` (provider, encrypted API key, optional model and base URL, voice language). Nothing is billed through Kikiboard.

![AI brain dump to tasks](./diagrams/ai-brain-dump.svg)

## Credentials

`/dashboard/settings` → `/api/settings/ai`.

The key is stored AES-256-GCM (kiki-api `src/lib/secretCipher.ts`) and decrypted for the three AI routes (`src/routes/ai.ts`). Missing key → 400 telling the user to open Settings.

Providers in `UserSettings.aiProvider`: `openai`, `claude`, `gemini`, `grok`, `deepseek`, `kimi`, `custom`.

kiki-api's AI engine routes:

- Claude → Anthropic messages API
- Gemini → `generateContent` with JSON mime type
- Everyone else → OpenAI-compatible `/v1/chat/completions` (OpenAI, xAI, DeepSeek, Kimi, custom base URL)

## Turning Kiki on from where you are

A feature that needs the person's AI key (Brain Dump, Improve with AI, Suggest dependencies) no longer sends them to Settings. It shows one sentence and **Turn on Kiki**, which opens `ActivateKikiDialog` (`components/Kiki/`): provider (Claude, OpenAI and Gemini first, the others under "More providers"), a link to where that provider hands out keys, and the key. **Test and save** calls `POST /api/settings/ai/test` (kiki-api: a real tiny request, nothing saved), explains a refusal in the app's own words (invalid key, no access, model not found, quota, bad address, provider unavailable) and only then saves with `PUT /api/settings/ai`. Quota and "provider unavailable" offer **Save anyway**, since the key may be fine. The save keeps the voice language Settings already had (read at that moment) and sets no model or address, so the provider's defaults apply; the full form (model, address, voice) stays in Settings > AI. After saving, the feature carries on by itself (`onActivated`: the Brain Dump extracts, Improve runs, the summary loads, the dependencies are asked for).

## The Kiki menus

What Kiki can do is in one menu where the person is working, instead of separate buttons:

- **Board header, `Kiki`** (editors): *AI Brain Dump* and *Suggest dependencies*. The second shows the roadmap, where the suggestions are drawn, and asks (the roadmap keeps its own button too).
- **Ticket, `Kiki`** (editors): *Improve with AI* (opens the suggestions on the ticket), *Summarize*, *Suggest subtasks* and *Suggest priority* (each writes the matching request in the comment box), and *Ask Kiki* (opens the comment box with `@Kiki`).

The menus are far from the code that does the work, so they ask with window events (`lib/kikiEvents.ts`, like `ASK_KIKI_EVENT`): `IMPROVE_TICKET_EVENT` is heard by `TaskAiImprove`, `SUGGEST_DEPENDENCIES_EVENT` by `SuggestDependenciesOnRequest` in `BoardContent`. Each feature still opens the turn-on dialog when there is no key. The comment box keeps its own sparkle menu, and Cmd/Ctrl+K keeps *Ask Kiki*.

`@Kiki` in a comment needs no notice: without a key Kiki answers with a comment that says so.

## The Kiki tab in Settings

Settings has one tab for everything about Kiki (`?tab=kiki`; the old `?tab=ai` and `?tab=mcp` still open it). Top to bottom: the **status** (ready or not on, the provider and this month's tokens from `GET /api/settings/ai/usage`; without a key, a *Turn on Kiki* button that opens the same dialog as above), the provider and key, **Advanced** folded (model, custom address, voice language; it opens by itself for the custom provider), the ticket-summary switch, and **Use Kiki from other apps** (MCP, described below). The organization key, cap and usage view (KI-00110) will go in the same tab.

## Transcribe

`POST /api/ai/transcribe` (multipart `file` + `language`)

- OpenAI / custom → Whisper `whisper-1`
- Gemini → multimodal `gemini-1.5-flash`
- Returns `{ text }`

The UI `VoiceInput` component records in the browser and posts here.

## Parse (brain dump)

`POST /api/ai/parse` `{ text }`

`parseBrainDump` asks the model (see kiki-api's `src/routes/ai.ts`) for a JSON list of tasks: title, description, priority, dates, subtasks, target list.

Before insert, the review step can create a board epic and choose which detected tickets join it. All of them start selected. Saving the epic refreshes the board epic list. The client then sends that list to `POST /api/boards/[boardId]/batchTasks`, which inserts cards and logs `activity.brainDump`.

## Improve a card

`POST /api/ai/improve` `{ title, description, descriptionLanguage? }`

A compact selector beside Improve with AI chooses English (`en`), Spanish (`es`),
or Tagalog (`tl`) for the description and suggested subtasks, initially matching the UI locale. The
server rejects unsupported languages. Without a selection (older clients), the
description and suggested subtasks follow the original task language. Title behavior is unchanged.

`improveTask` rewrites copy; the client patches the task if the user accepts.

## Kiki's summary of a ticket (removed)

The one-sentence summary card under the properties of an open ticket was removed in December 2026: it took room and its suggestions repeated what the Kiki menu already offers. `GET /v1/tasks/:taskId/summary` still exists in `kiki-api`, unused by the app.

## Kiki's suggested dependencies

`POST /api/boards/:boardId/relation-suggestions` (served by `kiki-api`, `POST /v1/boards/:boardId/relation-suggestions`) asks Kiki for `blocks` relations between the open tickets of a board that nobody has written down. The model call, the checks on its answer, the cache, the per-person limit and the dismissals live in the API (`kiki-api` `docs/ai.md`).

- **Only on request.** The roadmap's "Suggest dependencies" button (editors of the board only) is the only thing that calls it: never on opening the board, never in the background. The button's tooltip says what is sent: the key, title and start of the description of the open tickets, with the person's own AI key, and that nothing is created until someone accepts. Without a key the status line says to add one in Settings.
- **Where they show.** `BoardRelationsProvider` keeps the last answer in memory (it is not stored: asking again is a button press, and cached on the API side). The roadmap lists them in a panel with Kiki's one-sentence reason and draws each as a **dotted line** from the blocker to the blocked ticket; they are never part of the conflict or critical-path checks. The ticket's Relations section lists the ones that involve it ("Would block X", "Would be blocked by X") so they can be handled from there too.
- **Accept** is the ordinary `POST /api/tasks/:taskId/relations` (`blocks`, or `depends_on` from the blocked ticket's side), so it gets the same history entry and the same refusals. If the API refuses (400/409: a relation or a loop made meanwhile) its message is shown and the suggestion is dropped. **Dismiss** is `POST /api/boards/:boardId/relation-suggestions/dismiss { fromTaskId, toTaskId }`: it goes at once and comes back with a message if it fails. The pair is not offered again unless the text of the tickets changes by more than half.

## Decision: who pays for Kiki's AI use (KI-00107)

Decided 2026-12-04: **both**. Whoever starts something a person is waiting for pays with their own key; work that runs without a person watching uses an organization key with a cap.

| What runs | Whose key | Why |
|---|---|---|
| Chat with Kiki, ticket summary, suggested dependencies, improve, brain dump, @Kiki replies | The person's own key (as today) | A person pressed a button or wrote a message and sees the cost of what they ask |
| Delegated runs and Loops (scheduled or event-driven) | The organization's key, set by an organization owner or admin | Nobody is watching: it must not drain the key of whoever created the Loop, and a cap must exist |

Rules that follow from it:

- **Organization key:** stored like the personal one (AES-256-GCM with the same secret), set in Settings by an organization owner or admin, never shown again after saving. Delegation and Loops are off for a board until an admin switches Kiki's automations on **for that board** and an organization key exists.
- **Cap:** a monthly limit per organization, counted in tokens (not money: prices change per provider). At 80% the admins are notified; at 100% automations stop and say why in the ticket or the Loop's run history. Chat with a personal key is never affected by the cap.
- **Usage:** every model call records who triggered it, board, feature (chat, summary, suggestions, delegation, Loop), provider, model and tokens in and out, never the text. Settings > AI shows the person's own usage this month; admins see the organization's by feature and board.
- **No key, no run:** an automation without an organization key does not fall back to someone's personal key.
- **Out of scope for now:** billing through Kikiboard (the product stays bring-your-own-key), per-person caps and per-board caps.

Work this decision creates (do these before KI-00099, KI-00100 and KI-00108):

- `[kiki-api]` Usage counters for every model call, an organization key with a monthly cap and a per-board switch for Kiki's automations (KI-00109).
- `[management-tool-v2]` Settings > AI usage view, organization key and cap, and the board switch (KI-00110).

## MCP

`POST /api/mcp` is a stateless Streamable HTTP MCP endpoint for ChatGPT,
Claude, and other MCP-capable clients. An organization owner or admin creates
an organization credential at
`POST /api/organizations/{organizationId}/external-access`. A board owner or
admin, including an organization owner or admin, creates a board credential at
`POST /api/boards/{boardId}/external-access`. A user who can open at least one
board can create a **personal** (full-access) credential at
`POST /api/settings/mcp/tokens` (`fullAccess: true`, no organization or board).
The body is a name and an optional expiration. Environment fields are ignored.

Organization credentials belong to one organization. A null `boardId` reads every
board in that organization. A set `boardId` reads only that board, and
authentication rejects the credential if the board no longer belongs to the
same organization. Personal credentials follow the creator’s current board
membership across organizations — never more rights than the app — and only work
on `POST /api/mcp` (not scoped org/board URLs). Organization tokens use
`POST /api/mcp/org/{organizationId}` and board tokens use
`POST /api/mcp/board/{boardId}`. Those routes reject a token for a different
scope. `POST /api/mcp` remains valid for an existing single connection.
`get_project` and `get_ticket` derive scope from the credential (personal
`get_project` lists every readable board with `role`, `canEdit`, `canAssign`,
and `canManage`). `list_tickets` accepts an optional `boardId` from
`get_project` (recommended for personal tokens). `create_epic` on an
organization or personal token requires `boardId`. Ticket writes require
`canEditBoard`; history and revert on personal tokens require board admin.
Tickets are not filtered by environment.

Credentials always expose `tickets:read`; Settings can opt into `tickets:write`. Plaintext tokens are returned
once, while only their SHA-256 hashes are stored. They can expire and can be
revoked. A successful MCP call records `lastUsedAt`; authentication itself does
not write.

See `mcp/README.md` for provisioning and connection examples.

**Where the endpoint runs.** kiki-api serves the MCP endpoint and the OAuth server (`/v1/mcp…`,
`/.well-known/oauth-…`; see its `docs/mcp.md`). The public address stays this app's, so connectors
already authorised keep working. With `NEXT_PUBLIC_API_URL` set **at build time**, `next.config.ts`
forwards `/api/mcp`, `/api/mcp/org/:id`, `/api/mcp/board/:id`, `/api/mcp/oauth/authorize`,
`/api/mcp/oauth/token` and the `/.well-known/oauth-*` documents to the API (`lib/mcpApiRewrites.ts`). The
consent routes are not forwarded: the browser calls the API for them. There is no handler of these paths in
this app any more: without the variable at build time they answer 404. A response carrying `x-request-id`
came from the API.

ChatGPT uses OAuth rather than pasted bearer-header JSON. Public discovery at
`/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`
advertises a user-created or legacy predefined confidential client, PKCE S256, and read/optional write scopes.
`/api/mcp/oauth/authorize` validates the request and redirects to the protected
`/dashboard/mcp-authorize` consent page. The user selects an organization or
board they may administer. A connector opened at a scoped URL can approve only
that organization or board. The consent page
is a client component that asks kiki-api what the person may connect
(`GET /v1/mcp/oauth/consent`) and sends the answer to `POST /v1/mcp/oauth/consent`,
which issues the code and returns the address to send the person back to; the page
has no database access and needs `NEXT_PUBLIC_API_URL`. Consent creates a revocable external-access
credential and a hashed, five-minute authorization code. `/api/mcp/oauth/token`
exchanges it once for a resource-bound one-hour access token and a rotating
refresh token. The access token works only on the resource URL it was issued
for. The connection expires after 30 days. Revocation and board
transfers invalidate access and refresh. Required deployment configuration and
the manual ChatGPT linking check are documented in `mcp/README.md`.

`/dashboard/settings?tab=kiki` creates either credential and shows it once in a
field that can be selected or copied. The same page lists tokens the current user
created (name, prefix, last use) and can revoke them; the secret is never shown
again. The board Integrations dialog creates the board credential.

Users generate account-owned ChatGPT client credentials in Settings → Kiki.
The callback is allowlisted exactly, the secret is shown once and stored only
as a hash, and client revocation invalidates its grants. The legacy deployment
client remains optional. See `mcp/README.md` for provider-specific guides.

Writable MCP connections add task creation, epic creation, and batches of up to 50 task updates
on one board, plus conflict-safe revert of ticket writes. Each ticket write checks the creator's current
board edit permission and saves task state, a `McpChange` journal and board
activity atomically. Epic creation checks the same permission and records board
activity only; it is not in change history. Read-only tokens do not expose mutation tools. OAuth write
access requires a write-enabled client and explicit consent. See `mcp/README.md`
for supported fields, history access and rollback limitations.

### Expanded MCP ticket contract

MCP reads now include assignee/QA identities, collaborators, checklist,
comments, attachment metadata, sharing and all custom-field definitions and
values. Project metadata supplies accessible people and field options. Ticket
listing supports assignee name/email, assignee/QA IDs and cursor pagination.
Writable credentials can create epics, and can edit every user-editable ticket field, including QA,
custom values, labels, epic, quarter, collaborators, checklist, comments,
private attachments and sharing. Assignment honors `memberCanAssign`; comment
edits require authorship or admin permission. Parent/child synchronization is
journaled across all affected tickets; reverts check nested state for later
edits. System IDs/timestamps and calendar integration IDs remain read-only.
See `mcp/README.md` for request shapes, upload limits, retained blobs and client
tool refresh after deployment.

MCP information tools default to Markdown with colored emoji status/priority
labels, canonical ticket links, and full data in `structuredContent.data`.
`list_tickets` returns newest-created first and includes `createdAt` on each
summary so agents can track creation time when batching updates.
`get_ticket` and `list_tickets` include `development` (`ticketKey`,
`suggestedBranch`, checkout `command`, `prDescriptionTemplate`). Server
instructions require agents to use `suggestedBranch` as the git branch and PR
head when implementing a ticket; PR title defaults to the ticket title. When
opening a PR after solving a ticket, the body must follow the ISO
change-management template in `prDescriptionTemplate` (every section filled, or
ask the user first). Agents must move the ticket between the board's existing
lists as work progresses (in progress, review, done). List titles are not
fixed; match them by meaning from `get_project`, and ask the user if none match.
After the pull request is created, the next chat message must include its URL.
A merged pull request on the linked repository moves the ticket to the next
list by column order; agents do not move it again on merge.
Clients can explicitly request `presentation.format: "svg"` for SVG resources
with JSON text fallback, or `"text"` for legacy JSON text. SVG capabilities never
override the Markdown default; link capabilities apply on each stateless call.
Clients supporting SVG links can navigate tickets and boards in the authenticated
app. Unknown clients receive Markdown; files, mutations and errors keep their
existing formats. See `mcp/README.md#svg-information-responses` for the contract.
Ticket-list SVGs present a table grouped by board, list and completion, with
priority, people, dates and supported ticket links. Tables respect the filters
and cursor pagination of the request; original fields remain in the text block.

## The Claude agent (KI-00198)

Claude works on a ticket on Anthropic's platform (Managed Agents); `kiki-api` runs it (see its `docs/ai.md`). This app only draws it:

- **Organization tab "Claude"** (`organizations/ClaudeAgentSettings.tsx`): owners and admins turn it on, choose who pays (one organization key, or each person's own), the model and the most a run may cost, and save the organization key (tried against Anthropic first, stored encrypted, never shown again: only its last four characters). Members see a summary and, when each person pays, save their own key there too.
- **Who can use it (KI-00204).** The owner, and only the owner, sees a list of the members in that tab (`ClaudeAccessList`, shown when the settings answer `canManageAccess`) and switches Claude on for each. The API enforces it (`kiki-api` KI-00203): without access, availability is `not_allowed`, the thread says so and no steps or code are returned.
- **Proposals in the ticket (KI-00220).** `ClaudeProposal` under Claude's answer lists each change with a checkbox and **Apply** / **Dismiss**; applying announces `kiki:claude-applied` so the description, checklist and board refresh.
- **Epic and dependencies (KI-00222).** The card also lists them with checkboxes; a dependency of an unchecked new ticket is disabled.
- **Documents (KI-00208).** The files a run delivered (`files`) show under the answer that made them and open through the ticket's attachment download; the attachment list reads itself again when new ones arrive. Each run is a conversation of its own, so the first answer of every run after the first says why the earlier one did not go on (`threadTurns`). Board admins who may use Claude edit the board's instructions from the board menu (`BoardClaudeInstructionsModal`, KI-00218). Claude can be used without a connected repository, and the composer says so.
- **Assignee picker**: Claude is offered only when `GET /boards/:boardId/claude-agent` says the person can use it (`claudeUser`). If the API refuses the assignment (agent off, no key, no repository), the previous assignee is put back and the API's reason is shown.
- **The thread**: see "Claude in the ticket's thread" below.

### Claude in the ticket's thread (KI-00199, KI-00202)

- **One place to write.** The comment box is the only one: `@Claude` puts it to work and the API decides whether that goes on with the last run or starts one. While `@Claude` is in the text, a line under the box says what will happen (repository and budget), that it is already working, or why it cannot be used. The logo button only writes the mention.
- **One entry per answer** (`TaskComments/ClaudeEntry.tsx`), in time order with the comments: `runTurns` (`lib/claudeAgent.ts`) splits a run at the messages Claude was given (never shown: the first is our own prompt, the rest are comments). `withoutReports` leaves out the comment Claude posts with the same answer, which exists for notifications.
- **What it did stays closed** (`ClaudeTrace.tsx`, on AI Elements' chain of thought), live and afterwards. While it works the closed line says the current step; opening shows every step, and each step opens to show its output.
- **Code changes**: one closed line (files, `+A −D`) with the newest answer; opening shows each file's diff with line numbers, removed lines in red and added lines in green (`ClaudeRunChanges.tsx`, `lib/diffPatch.ts`). They come from the pull request, so they stay after it is merged.
- `hooks/useClaudeRuns.ts` reads the runs every 3 s while one is going (that is what moves it forward) and for a minute after something asks for Claude.
- Claude's mark is orange (`components/Shared/ClaudeLogo.tsx`); Kiki stays violet. `components/ai-elements/` is vendored from shadcn AI Elements (chain-of-thought, message, shimmer) and excluded from eslint. Its open/closed styles are written for Radix (`data-[state=open]`); our collapsible is Base UI (`data-panel-open`), so do not rely on them.

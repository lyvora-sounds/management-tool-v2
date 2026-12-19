# Collaboration

People on a card (assignee, QA, code reviewer, collaborators) plus comments drive the in-app inbox. Board-wide history is a separate activity log.

![People, comments, notifications](./diagrams/collaboration.svg)

## Assign

`POST /api/tasks/[taskId]/assignee` `{ assigneeId }`

- Admins/owners can always assign.
- Members only if `board.memberCanAssign`.
- Clicking the current assignee **clears** them (toggle).
- The new assignee must be able to open the board, or the answer is 400. Taking someone off never needs the check. The same applies to QA, code reviewer and collaborators, and to `assigneeId`, `qaId`, `codeReviewerId` and `epicId` in `PATCH /api/tasks/updateTask/[taskId]` (the epic must belong to the ticket's board). A label from another board is refused with 404.
- If the new assignee is not the actor → `Notification { type: "assigned" }`.
- Activity `task_assigned` or `task_unassigned`.

QA (`/qa`), code reviewer (`/codeReviewer`) and collaborators (`/collaborators`) follow the same notify-if-not-self pattern.

## Comments

`POST /api/tasks/[taskId]/comments`

1. Board access required.
2. Collect unique ids: assignee, QA, code reviewer, each collaborator, minus the commenter.
3. Transaction: insert `Comment` + `notification.createMany` with `type: "comment"`.
4. Messages are i18n keys encoded by `encodeLogMessage` (same helper as activity).

GET returns the thread with author name/email, oldest first.

## One stream in the ticket

The side column of the ticket shows the comments and the history of that ticket in time order. The history is
`GET /v1/tasks/:taskId/activity` (kiki-api), the board activity entries that refer to the ticket, read 50 at a time
with `nextCursor`; "Show earlier history" asks for the next page. The filters All, Comments and History only choose
what is drawn, they do not change what is fetched. The order and the filters live in `lib/ticketActivityStream.ts`. A
ticket with no history shows no filters.

The fourth view, **Transitions** (KI-00169), lists only the moves between lists, oldest first: from and to, who moved
it, when, and how long it had been in the list it left (`durationMs`), with a line at the end for how long it has been
in its current list. It reads `GET /v1/tasks/:taskId/state-history`, and only when the person opens the view. All does
not repeat the moves, because the history already says "moved from A to B". `formatTimeInState` writes the durations. Entries older than the ticket references (plain-text messages) are not in
this stream; they remain in the board activity.

## Kiki (AI agent in comments)

Mentioning `@Kiki` in a comment makes Kiki reply on the ticket and, when asked, edit it.

- `POST /api/tasks/[taskId]/comments` saves the comment, then runs `runKiki` after the response (`after()`, `maxDuration` 60). The UI polls the thread until Kiki's comment arrives.
- Kiki is a system `User` (`isAgent`, clerkId `agent_kiki`). It is not a board member and cannot sign in. Its comments carry the agent badge.
- **Whose key**: `Board.kikiMode` — `owner` (board owner's BYOK key, default), `member` (the person who mentioned it), or `off`. Board admins change it in Board permissions (`PATCH /api/boards/[boardId]/permissions`). No key → Kiki replies asking for one.
- **Permissions**: Kiki acts as the person who mentioned it. Writes go through `updateMcpTickets(..., sessionActorId)`, so `canEditBoard` and relation checks apply to that person.
- **Scope**: only the mentioned ticket. Allowed fields: title, description, priority, dates, list, completed, assignee, labels, new subtasks (`buildPatch` in kiki-api's `src/lib/kiki.ts`). No archive, share, delete or attachments. Ticket text is passed as data, not instructions.
- **Limit**: at most 8 Kiki replies per ticket per 10 minutes.
- **Undo**: each edit is an `McpChange` (no token). The reply comment stores `Comment.agentChangeId`; `POST /api/tasks/[taskId]/agent-undo` reverts it through `revertMcpChange`. Kiki's reply is posted before the edit so it is part of both snapshots; `agentChangeId` is set with raw SQL so `updatedAt` does not move. Undo fails with a conflict if the ticket changed afterwards.

### Kiki triage (opt-in)

`Board.kikiTriage` (off by default; switch in Board permissions, hidden when Kiki is off). When on, `POST /api/tasks/createTask` runs `runTriage` after responding. It uses the same key rule as mentions (`kikiMode`; owner key, or the creator's) and does nothing without a key.

Kiki only **suggests**. If it has something useful, it posts a comment and stores `{ changes, duplicates, applied }` in `Comment.agentSuggestion`. Allowed suggestions: priority (only if empty), up to 3 labels, assignee (only if empty), possible duplicates among the 40 latest tickets (mentioned in the comment text). `POST /api/tasks/[taskId]/agent-apply` applies them as the person who clicks Apply (their permissions, `updateMcpTickets`), links the `McpChange` to the comment, and Undo works as for mentions. The claim and the link are raw SQL so `updatedAt` does not move. Brain-dump batch creation does not trigger triage yet.

## Agents: the person's own AI as a teammate (KI-00100)

The backend is `kiki-api` (`docs/ai.md`, "Agents"); this is what the app shows.

- **Adding one.** Board menu (⋯) → **Agents**, for owners and admins (`BoardAgentsModal`, `POST /v1/boards/:boardId/agents`): a name, which AI (Claude, Cursor, ChatGPT, Codex, other) and the access (can change tickets, or read only). The credential is shown **once**, with the board's MCP address (`{origin}/api/mcp/board/{boardId}`, `lib/agents.ts` `agentEndpoint`) and the sentence to tell the AI (`QUEUE_PROMPT`); the list can rename, change the access and remove (after a confirmation that says what happens). Everyone who can read the board sees the list, without controls.
- **Who knows the agents.** `BoardAgentsProvider` (around the board header and content, in `BoardImpersonationFrame`) reads `GET /v1/boards/:boardId/agents` once and gives the agents and the ids of their bot users (`useBoardAgents`). The board's `people` also contain those bot users, so `BoardContentForPeople` takes them out of the people every picker uses; they are listed apart.
- **Assignee picker** (`TaskAssignee`): an **Agents** group below the people, with a robot and an "Agent" badge. Choosing one is the same `POST /api/tasks/:id/assignee` with the bot user's id, which starts the run. Cards show a robot in place of the initials. Agents are also offered in the `@` of comments (`TaskModal` adds them to `members`), and a comment that mentions one starts its run.
- **The run in the ticket** (`TaskAgentRuns`, between the description and the checklist; nothing is drawn if no agent has worked on the ticket): the status of the run to show (the newest still open, else the newest) with its text ("Claude is working", "…is waiting for your answer", "…has not answered for 5 minutes"), the steps it reported (the prompt it started with is left out; thoughts and actions are muted, questions and answers are not), **Stop** for editors, and for a question a box to answer (`POST /v1/runs/:id/reply`; the answer is also a comment). A run nobody has taken shows the sentence to tell the AI. While a run is not over the section reads `GET /v1/tasks/:id/runs` every 5 seconds; when it is over it stops. It reads again when the assignee changes (the run is created by the assignment), and when what the agent did changes it fires `AGENT_RUN_CHANGED_EVENT` so the comments and history next to it are read again. A viewer sees the run but has no controls.
- **History and notifications.** `activity.agentRunStarted`, `agentRunCompleted` and `agentRunFailed`, and `notifications.agentAwaiting`, `agentCompleted` and `agentFailed`, have their texts in the three locales.
- **Not here yet.** Showing agents in the board's other pickers (QA, reviewer, collaborators), waking an agent by webhook (KI-00181), and Kiki with the organization key.

## Notifications

`GET /api/notifications` — unread, newest first, max 50.

`PATCH /api/notifications` — mark all read.

`PATCH /api/notifications/[id]` — mark one read.

The bell polls about every **30 seconds** (skips a hidden tab) and again on focus. The board page separately polls with `useBoardPolling` (~25s) via `router.refresh`.

| `Notification.type` | Created when |
|---|---|
| `assigned` | Assignee set (not self) |
| `qa_assigned` | QA set (not self) |
| `collaborator_added` | Collaborator added (not self) |
| `comment` | Comment, to assignee / QA / collaborators |

Rows store `boardId` and `taskId` so the UI can deep-link.

## Activity log

`createActivity` (kiki-api `src/lib/createActivity.ts`) writes `ActivityLog { type, message, boardId, userId }`, encoding `{ k, p, r? }` where `r` holds lightweight referenced ticket stubs (`taskId`, optional `ticketKey` and `title`). Single-ticket mutations, AI Brain Dump batches, and MCP ticket operations attach `r`; deleted tickets omit references so dead links are not emitted.

Both `GET /v1/boards/[boardId]/activity` (`kiki-api`, and the fallback `/api/boards/[boardId]/activity`) and Dashboard `RecentActivity` resolve `references: [{ taskId, ticketKey, title, url }]` against live board/task rows — including backwards-compatible resolution for historical entries (unique title match on `p.ticket` / `p.newTitle`, or matching legacy `mcp_change` logs to `McpChange.after` by actor and timestamp). Activity DTOs should always include `references` as an array (`[]` when none); the UI treats omit as a transitional fallback to embedded `r`, and `[]` as “no links”. Client-safe helpers live in `lib/activityReferencesClient.ts`; server resolution (`resolveBoardActivityReferences`) stays in `lib/activityReferences.ts` and must not be imported from `"use client"` modules. Ship/deploy `kiki-api` activity `references` before regenerating OpenAPI types here. `ActivityReferences` renders those resolved items as clickable, human-readable `/board/[boardId]?taskId=[taskId]` links in `BoardActivity` and `RecentActivity` (capped at 5 rows per entry with a toggle). The board activity panel loads capped at 100 entries. Types include created, moved, completed, reopened, renamed, assigned, deleted, list changes, brain dump, and MCP changes.

Activity is a board timeline. Notifications are personal.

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

## Following a ticket

The header of the open ticket has a **Follow** button with the number of followers (`TaskFollow`, `GET/PUT/DELETE /api/tasks/:id/follow`). Anyone who can read the board may follow, a viewer included; the button answers at once and goes back if the API refuses. A follower gets the ticket's comment notifications while they can still open the board, and being @mentioned in a comment follows the ticket. The list of tickets a person follows is not built yet.

## Worklogs

The comments panel of the ticket has a **Worklogs** view next to All, Comments, History and Transitions (`TaskWorklogs`, `GET/POST /api/tasks/:id/worklogs`, `PATCH/DELETE /api/worklogs/:id`). It shows the total and the entries, and a form logs time: what the person types is read by `parseDuration` (`90`, `45m`, `1.5h`, `1h 30m`, `1:30`; 1 minute to 24 hours), the day starts as today on their own clock and the note is optional. Editors change their own entries and a board administrator anyone's (the API enforces it; the buttons only follow it); a viewer sees the entries and no form. Each write appears in the board's activity (`activity.worklog*`). Not built yet: the total among the ticket's properties, a timer, and totals per person in board metrics.

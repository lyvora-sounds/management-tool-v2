# Tasks

A task lives on a list. Members with board access can create, edit, move, comment, and attach files. Completing and archiving are first-class states.

![Task lifecycle](./diagrams/task-lifecycle.svg)

## Create

`POST /api/tasks/createTask` `{ title, listId, startDate?, dueDate?, quarter?, deadlineKind?, timeZone? }`

1. List must exist and the caller must have access to its board (`hasBoardAccess`, kiki-api `src/lib/boardAccess.ts`).
2. `order = lastTask.order + 1` (or 0).
3. Activity `task_created`.
4. **Timeline (CAL-E01):** a deadline is required — `deadlineKind: "date"` (default) needs `dueDate`, or `deadlineKind: "eoq"` needs `quarter` + `timeZone` (IANA). The API materialises EoQ as `dueDate` = board quarter `endDate` calendar day at local end-of-day. Missing timeline → 400. The UI **fail-closes**: create always sends timeline fields; it never creates title-only then PATCH. Brain Dump blocks insert unless every item has a due date or a quarter (EoQ).

Bulk (AI brain dump, MCP): `POST /api/boards/[boardId]/batchTasks` creates many cards with description, priority, dates, quarter, `deadlineKind`, epic, and nested subtasks, then logs `activity.brainDump`. Same deadline rules apply per item.

## Update

`PATCH /api/tasks/updateTask/[taskId]`

Writable fields: title, description, completed, startDate, dueDate, deadlineKind, priority, epicId, quarter, archived, assigneeId, qaId, listId. Clearing the deadline (no `dueDate` and no EoQ) is refused.

This route (`PATCH /v1/tasks/:taskId`) does **not** re-check `memberCanAssign` when `assigneeId` / `qaId` are sent here. The dedicated assign/QA routes do.

**Done-list shortcut:** if the card is moved to a list whose stage is `done` and `completed` was not sent, the API sets `completed`, `completedAt`, and `completedById`. Moving out of a done list reopens it. A list's stage (`backlog`, `active`, `done`) is the one a board admin set, otherwise it is inferred from the title (`done` / `hecho` / `completad` / `finaliz` are done). The UI reads it with `listStageOf` in `lib/statusTheme.ts`.

Activity types from this route: `task_moved`, `task_completed` / `task_reopened`, `task_renamed`. Completing also calls `sendBoardWebhookNotification({ eventType: "task_completed" })`.

## Reorder (Kanban)

`PATCH /api/tasks/updateOrder`

Body: `{ items: [{ id, order, listId }], movedTaskId, fromListId, toListId }`.

All tasks and lists must belong to **one** board (cross-board updates 400). On a list change it logs `task_moved`. This path applies the same done-list rule as `updateTask`, and the optimistic `moveTask` in `useBoardStore` updates `completed` to match.

Only `movedTaskId` may change list. Other items whose list differs from the stored one are skipped, so a stale board cannot pull tickets back; those stale positions stay on screen until the board refreshes. `lib/taskOrder.ts` builds the body with `movedTaskId` and sends updates one at a time, in the order they were made.

## Delete

`DELETE /api/tasks/deleteTask/[taskId]` — access + activity.

## Enrichment APIs

| Concern | Route |
|---|---|
| Assignee | `POST /api/tasks/[taskId]/assignee` (and `assignees`) |
| QA | `POST /api/tasks/[taskId]/qa` |
| Code Reviewer | `POST /api/tasks/[taskId]/codeReviewer` (GitHub PR reviewers via MCP `development.githubReviewers`) |
| Collaborators | `/api/tasks/[taskId]/collaborators` |
| Labels | `/api/tasks/[taskId]/labels` |
| Subtasks | `/api/tasks/[taskId]/subtasks` |
| Comments | `/api/tasks/[taskId]/comments` |
| Custom field values | `/api/tasks/[taskId]/custom-values` |
| Attachments | `POST /api/tasks/[taskId]/attachments` → Vercel Blob `attachments/{taskId}/{name}`, up to 25 MB on the API |
| Private link | `/board/{boardId}?taskId={taskId}` — always available; no access redirects to `/dashboard?access=denied` |
| Public share link | `/api/tasks/[taskId]/share` (session required; reading needs read access to the board, switching the link on or off needs edit access; anyone else gets 404) |

Priority values used in the UI: Urgent, High, Medium, Low.

### Ticket timeline

Every ticket sheet shows a **Timeline**: `createdAt`, the planned window (start/due or EoQ), and status/list moves from `GET /v1/tasks/:taskId/state-history` (same `TaskStateTransition` rows as board Observability). Creation is recorded as a transition row too, but this route returns moves only.

### Personal calendar

`/dashboard/calendar` supports day / week / month views via `GET /v1/calendar` (`view`+`anchor`+`timeZone` or `from`/`to`, optional `kinds=tickets,events,other`). Until booking lands, non-ticket kinds are empty; busy blocks (when present) render discrete “Busy” only.

Subtasks are a checklist (`completed` + `order`). The card shows `completed/total`.

Attachments are private blobs. Download goes through `/api/tasks/[taskId]/attachments/[attachmentId]/download`. The file type is the one its uploader chose, so only plain images, PDFs and text open in the tab; anything else (HTML, SVG, scripts) is served as a download, with `nosniff` and a sandboxing CSP, so an uploaded page cannot run on the app's origin (`lib/attachmentHeaders.ts`).

## Archive and epics

`archived` / `archivedAt` hide work from the active board. `/api/boards/[boardId]/archive` lists archived cards. Epics group tasks (`Epic.status` open/completed, optional `quarter` like `2026-Q1`). Tasks can also store their own `quarter`.

## Parent and child diagram

The **Parent ticket** and **Child ticket** custom fields define the task dependency graph (both fields support one or multiple tickets). Saving either field keeps the other side in sync.

Every origin of the linked tickets is a path origin (`ORIGEN`), including an archived ancestor. Origins that do not share a parent stay in the same path. Their direct children are step `01`, in the stored child list order. Parallel tasks on the same step appear side-by-side in a two-column layout, and a downstream ticket that is blocked by multiple parents is placed on the step after all of its blocking parents complete, including parents that belong to another origin. Archived tickets stay in the path and are drawn in muted type. A ticket with no parent and no children draws nothing. A cycle stops at the repeated ticket. Separate paths that never meet keep their own step counts.

## Relations

### Property groups, time in status and branch name

The open ticket's properties sit in three groups (Placement, Details, People). Each heading is a button that closes and opens its group; the choice is remembered on that device (`localStorage` key `kiki:ticket-field-groups`), groups start open, and a one-letter shortcut or the "Add property" menu opens them all so the control it aims at can take focus. Next to the status, `TaskStateAge` shows how long the ticket has been in its current list (since its last move in `GET /v1/tasks/:id/state-history`; nothing for a ticket that never moved). The branch menu in the header (`TaskDevelopment`) copies the branch name on its own, taken from the command `GET /v1/tasks/:id/development` returns.

A ticket can be linked to other tickets of its board (`kiki-api` `docs/relations.md`): **blocks**, **depends on** (the same link seen from the other end), **relates to** and **duplicates**. `TaskRelations` draws them in the open ticket as one more property, between the property groups and the "Add property" button.

- **Add property:** Relations is offered while the ticket has none; once it has some, the group is always drawn. A viewer sees the chips and no controls, and an empty Relations is never drawn for them.
- **Chips:** grouped as Blocks, Blocked by, Related and Duplicates, each with the other ticket's key and title, a state dot (also said in words for a screen reader), an "Archived" note when it is, and an X that takes the relation off. A chip opens that ticket.
- **Adding:** the picker has the type (Blocks, Depends on, Relates to, Duplicates) and a search over the board's tickets by key or title; Enter picks the first match. When the API refuses (a loop in blocks, a relation that already exists, a ticket of another board) its message is shown as a toast and nothing changes.
- **Blocked mark:** a ticket that is not done and has a blocker that is not done shows "Blocked" at the top of its relations and a small lock on its board card. `BoardRelationsProvider` reads `GET /api/boards/:id/relations` once the board is drawn and again when a relation changes, and works out who is blocked from what the board shows now, so completing a blocker frees the tickets it held at once. An archived blocker holds nobody.
- The Parent ticket and Child ticket custom fields work as before and are not migrated.
- The history entries (`activity.relationAdded` / `activity.relationRemoved`) are translated in en, es and tl.

## Observability view

The Observability view (`BoardObservability`, loaded on demand; pure logic in `lib/metrics/observabilityDashboard.ts`) has a Delivery section and an Audit section. Filters live in `obs*` query parameters. Each section loads on its own, cancels stale calls and keeps the previous data while refreshing. Delivery reads `GET /v1/boards/:boardId/metrics`; drill-downs page through `GET /v1/boards/:boardId/metrics/tickets` with the same filters. Audit pages through `state-history` and, for board admins only, `audit-logs`, which loads when its tab opens. The epic filter applies to both sections. Exports come from `POST /v1/boards/:boardId/observability/export` and show the filters the manifest applied to each dataset, and admins set column stages with `PUT /v1/lists/:listId/stage`.

## Roadmap view

The board has a fourth view next to Kanban, List and Observability: the roadmap (`BoardRoadmap`, pure logic in `lib/roadmap.ts`). It uses what the board already loaded (the lists with their tickets, the epics, the quarters) and `BoardRelationsProvider`'s relations, so it makes **no per-ticket requests** and no new API.

- **Where a ticket sits:** from its start to its due date; a ticket with only one of them is a single day; a ticket with neither takes the range of its quarter (drawn dashed and not draggable); a ticket with nothing is listed under "Without dates". Days are whole calendar days, so the time of day never moves a bar.
- **Lines:** only `blocks` relations are drawn, from the end of the blocker to the start of the blocked ticket, in right angles with rounded corners (`edgePath`). Related and duplicates say nothing about order and are not drawn. Hovering or focusing a ticket lights its whole chain and dims the rest.
- **Conflicts:** a blocked ticket that starts before its blocker ends is flagged with a red dashed line, a red ring on the bar and an entry in the list on top ("N conflicts"). A blocker that is done, a ticket that is done and two tickets that only share a quarter are not conflicts. Starting the day the blocker ends is accepted.
- **Critical path:** among the tickets that are not done and sit in a chain, the one that ends last, followed back through the blocker that ends last each time. It is drawn in amber and its length (tickets and days) is shown on top. It is not a full critical-path calculation (no durations or slack), only the chain that sets the last date.
- **Dragging:** a bar with dates can be dragged by whole days (only by someone who can edit). It saves start and due date through `PATCH /api/tasks/updateTask/:id`, the same route as the date picker, after the quarter check `assignmentMismatch` (a move out of the ticket's quarter is refused with the same message and nothing is sent). A failed save puts the dates back.
- **Keyboard and screen readers:** every bar is a button (Enter opens the ticket); the right arrow goes to a ticket it blocks and the left arrow to one that blocks it. The lines are also written out as a list ("KI-00001 blocks KI-00002") and each bar's label says its dates, whether it is done, in conflict or on the critical path.
- **Phone:** below 768 px the view is a list by week with each ticket's dependencies written out, not a squeezed canvas.
- **Known limits:** relations stay inside one board; there is no zoom below "Month" or above "Quarter"; dragging moves a ticket as a whole (no resizing of one end); lines can cross the bars of rows between two tickets.

## Description as blocks

The description editor (`TaskDescriptionEditor`, Tiptap) has a slash menu: typing `/` at the start of a line or after a space lists heading, subheading, bulleted, numbered and task lists, quote, code block and divider. It filters as you type, moves with the arrow keys, inserts with Enter or Tab (or a tap) and closes with Escape. A `/` inside a word, an address or a code block is just a character. The menu is a labelled `listbox`; the field points at the highlighted option with `aria-activedescendant` and a polite live region announces it.

- **Task lists** are stored as the editor writes them (`<ul data-type="taskList"><li data-type="taskItem" data-checked="…">`), in the same `description` field: no new column and no change to what the API or MCP store. `sanitizeTicketHtml` keeps the task list type and each item's checked state, and lets a checkbox, its label and its wrapper through **only inside a task item**, so every other description renders exactly as before.
- In the read view (`TaskDescriptionView`) a checkbox is ticked in place: `toggleTaskItem` rewrites only that item in the stored HTML and the ticket saves it like any edit, without opening the editor. People who cannot edit see the boxes but cannot tick them; the public share page shows them read-only.
- An MCP or API write that normalizes the description with `kiki-api`'s sanitizer may flatten a task list to a plain list, because that sanitizer does not know the task markup yet.
- **Ticket links:** `#KI-00057` written in a description is shown as a chip that opens that ticket, but only when the API says the person can read it. The read view collects the keys in the text (not those inside a link, a code span or a code block) and asks `GET /api/tasks/resolve?keys=…&taskId=…` (kiki-api `GET /v1/tasks/resolve`), which answers only readable tickets and scopes the lookup to the organization of the ticket the text is in. Any key that is not in the answer, or if the call fails, stays as the plain text it was: nothing about an unreadable ticket reaches the page. The stored description does not change; the chip is drawn when it is read. The public share page does not resolve keys.
- **Pickers:** `#` lists the board's other tickets (by key or title) and inserts `#KI-00057 `; `@` lists the board's people and inserts `@Name `; the `/` menu has "Link to a ticket" and "Mention a person", which open those lists. They open only at the start of a line or after a space, so `C#` or an e-mail never does, and a key typed out in full leaves Enter as a new line. A mention here is text: nobody is notified from a description (comments do that).

## Keyboard

All client-side; nothing here reaches the API beyond the calls the controls already make.

- **Ticket shortcuts** (`lib/shortcuts.ts`): with a ticket open, `A` assignee, `P` priority, `S` status, `L` labels,
  `D` dates open the same picker their control opens (a property not on the ticket yet is added first), `C` toggles
  the comments column, `Z` focus mode (hides the properties and the comments), `?` lists them. Keys are matched by
  the character typed (`event.key`), so es and tl layouts work. They do nothing with Cmd/Ctrl/Alt held, while a
  text field, editor, menu or open select has the key, or while another dialog is on top of the ticket. Viewers only
  get `C`, `Z` and `?`. Turned off per device in Settings > Appearance (`kiki.shortcuts.off`, kept only if functional
  storage is allowed).
- **Command palette** (`GlobalSearch`, Cmd/Ctrl+K): the open ticket registers its actions in
  `store/useTicketCommands.ts` (assign to me, move to a list, set priority, copy branch command, copy link, ask
  Kiki); the palette shows them above the search results. The saving is the ticket's own, not the palette's.
- **Quick look** (`TaskCard/TaskPeek.tsx`): Space (or the eye button) on a focused board card shows a read-only
  preview: title, status, chips, the start of the description and the last comment (fetched on demand). Enter opens
  the ticket, Escape closes it and returns focus to the card. Enter on a focused card opens the ticket.

## Dashboard and calendar reads

- Dashboard aggregates pending, overdue, completed-this-week, assigned-to-me.
- `/api/calendar` feeds the month view with due-dated tasks. When the API returns event rows, non-owners see discrete **Busy** only (no titles). Work / Fun toggles filter personal booking layers; manage slots under **Settings → Availability**.
- Public booking uses `/book/[token]` (share token from availability settings) → `/v1/shared/availability/...`.
- Cmd+K hits `/api/search`.

### MCP task writes and history

MCP read/write credentials support task creation, epic creation, edits, moves, completion and
archiving within their organization/board scope. The creator must still have
board edit permission. Read-only credentials remain unchanged. OAuth write
access is approved explicitly during consent. Ticket writes store before/after
state in `McpChange` and board activity in the same serializable transaction;
completion sends the existing board webhooks after commit. Epic creation records
board activity only and cannot be reverted through MCP. Settings → Kiki
provides administrator-only history preview and confirmed revert, independently
of whether the original credential remains active. Reverts reject later edits
and missing original lists, and undo ticket creation by archiving. Sent integration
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

## Import from CSV

Board menu → Import tickets (editors). The browser reads the file (`lib/importCsv.ts`), the person matches columns, and the rows go to `POST /v1/boards/:boardId/tasks/import`: up to 500 per import, missing columns and labels are created, assignees are matched by email. There is no duplicate detection.

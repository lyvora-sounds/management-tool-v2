/**
 * The kiki-api route behind each call the components make. They name their calls by the app's old `/api/...`
 * paths; `to` gives the `/v1/...` path (the query string is added by apiFetch). A route is matched by method and
 * path. The API uses REST names, so the older action-style paths are mapped one by one.
 */
type Route = { method: string; pattern: RegExp; to: (path: string) => string };

const sameUnderV1 = (path: string) => path.replace(/^\/api\//, "/v1/");
const id = (path: string) => path.slice(path.lastIndexOf("/") + 1);

const MIGRATED: Route[] = [
  // Labels
  { method: "GET", pattern: /^\/api\/labels\/[^/]+$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/labels\/[^/]+$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/labels\/label\/[^/]+$/, to: (p) => `/v1/labels/${id(p)}` },
  { method: "DELETE", pattern: /^\/api\/labels\/label\/[^/]+$/, to: (p) => `/v1/labels/${id(p)}` },

  // Lists
  { method: "POST", pattern: /^\/api\/lists\/createList$/, to: () => "/v1/lists" },
  { method: "PATCH", pattern: /^\/api\/lists\/updateOrder$/, to: () => "/v1/lists/order" },
  { method: "PATCH", pattern: /^\/api\/lists\/updateList\/[^/]+$/, to: (p) => `/v1/lists/${id(p)}` },
  { method: "DELETE", pattern: /^\/api\/lists\/deleteList\/[^/]+$/, to: (p) => `/v1/lists/${id(p)}` },

  // The boards of the sidebar, asked for again while the app stays open
  { method: "GET", pattern: /^\/api\/me\/workspace$/, to: sameUnderV1 },

  // My tickets (one page at a time)
  { method: "GET", pattern: /^\/api\/me\/tasks$/, to: sameUnderV1 },

  // Notifications
  { method: "GET", pattern: /^\/api\/notifications$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/notifications$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/notifications\/[^/]+$/, to: sameUnderV1 },

  // Search
  { method: "GET", pattern: /^\/api\/search$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/calendar$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/calendar\/options$/, to: sameUnderV1 },
  ...["GET", "PUT"].map((method) => ({ method, pattern: /^\/api\/calendar\/colors$/, to: sameUnderV1 })),
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/calendar\/events$/, to: sameUnderV1 })),
  ...["PATCH", "DELETE"].map((method) => ({ method, pattern: /^\/api\/calendar\/events\/[^/]+$/, to: sameUnderV1 })),
  { method: "POST", pattern: /^\/api\/calendar\/check-working-hours$/, to: sameUnderV1 },

  // Boards
  { method: "GET", pattern: /^\/api\/boards\/getBoards$/, to: () => "/v1/boards" },
  { method: "POST", pattern: /^\/api\/boards\/createBoard$/, to: () => "/v1/boards" },
  { method: "PATCH", pattern: /^\/api\/boards\/updateBoard\/[^/]+$/, to: (p) => `/v1/boards/${id(p)}` },
  { method: "DELETE", pattern: /^\/api\/boards\/deleteBoard\/[^/]+$/, to: (p) => `/v1/boards/${id(p)}` },
  // The boards Library: a list per tab, stars and the last opened time.
  { method: "GET", pattern: /^\/api\/boards\/library$/, to: sameUnderV1 },
  ...["PUT", "DELETE"].map((method) => ({ method, pattern: /^\/api\/boards\/[^/]+\/favorite$/, to: sameUnderV1 })),
  { method: "POST", pattern: /^\/api\/boards\/[^/]+\/visit$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/activity$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/links$/, to: sameUnderV1 },
  { method: "PUT", pattern: /^\/api\/boards\/[^/]+\/links$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/boards\/[^/]+\/permissions$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/boards\/[^/]+\/organization$/, to: sameUnderV1 },

  // Board access, archive, epics and integrations
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/access$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/boards\/[^/]+\/access$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/archive$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/boards\/[^/]+\/archive$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/boards\/[^/]+\/archive$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/epics$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/boards\/[^/]+\/epics$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/boards\/[^/]+\/epics$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/boards\/[^/]+\/epics$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/quarters$/, to: sameUnderV1 },
  { method: "PUT", pattern: /^\/api\/boards\/[^/]+\/quarters$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/integrations$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/boards\/[^/]+\/integrations$/, to: sameUnderV1 },

  // Observability / ISO audit (Step 2–4)
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/metrics$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/metrics\/tickets$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/state-history$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/audit-logs$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/organizations\/[^/]+\/audit-logs$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/audit-events$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/boards\/[^/]+\/observability\/export$/, to: sameUnderV1 },
  { method: "PUT", pattern: /^\/api\/lists\/[^/]+\/stage$/, to: sameUnderV1 },

  // Board members, invitations and external access
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/invitations$/, to: (p) => p.replace(/^\/api\/boards\/([^/]+)\/invitations$/, "/v1/boards/$1/members") },
  { method: "POST", pattern: /^\/api\/boards\/[^/]+\/invitations$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/boards\/[^/]+\/invitations\/[^/]+$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/boards\/[^/]+\/members\/[^/]+$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/boards\/[^/]+\/members\/[^/]+$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/external-access$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/boards\/[^/]+\/external-access$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/boards\/[^/]+\/external-access\/[^/]+$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/organizations\/[^/]+\/external-access$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/organizations\/[^/]+\/external-access$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/organizations\/[^/]+\/external-access\/[^/]+$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/invite\/[^/]+$/, to: (p) => `/v1/invitations/${id(p)}` },
  { method: "POST", pattern: /^\/api\/invite\/[^/]+$/, to: (p) => `/v1/invitations/${id(p)}/accept` },

  // Organizations, their members and teams
  { method: "GET", pattern: /^\/api\/organizations$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/organizations$/, to: sameUnderV1 },
  ...["GET", "POST", "PATCH", "DELETE"].map((method) => ({ method, pattern: /^\/api\/organizations\/[^/]+\/members$/, to: sameUnderV1 })),
  { method: "POST", pattern: /^\/api\/organizations\/[^/]+\/members\/batch$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/organizations\/[^/]+\/available-members$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/organizations\/[^/]+\/invitations$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/organizations\/[^/]+\/invitations$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/organizations\/[^/]+\/invitations\/batch$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/organizations\/[^/]+\/invitations\/[^/]+$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/organizations\/[^/]+\/teams$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/organizations\/[^/]+\/teams$/, to: sameUnderV1 },
  ...["POST", "DELETE"].flatMap((method) => [
    { method, pattern: /^\/api\/organizations\/[^/]+\/teams\/[^/]+\/members$/, to: sameUnderV1 },
    { method, pattern: /^\/api\/organizations\/[^/]+\/teams\/[^/]+\/boards$/, to: sameUnderV1 },
  ]),

  // Tickets, and what Kiki does on them: creating one (alone or a batch), adding a comment (a mention makes Kiki
  // answer) and applying or undoing Kiki's suggestions.
  { method: "POST", pattern: /^\/api\/tasks\/createTask$/, to: () => "/v1/tasks" },
  { method: "POST", pattern: /^\/api\/boards\/[^/]+\/batchTasks$/, to: (p) => p.replace(/^\/api\/boards\/([^/]+)\/batchTasks$/, "/v1/boards/$1/tasks/batch") },
  { method: "POST", pattern: /^\/api\/boards\/[^/]+\/importTasks$/, to: (p) => p.replace(/^\/api\/boards\/([^/]+)\/importTasks$/, "/v1/boards/$1/tasks/import") },
  { method: "POST", pattern: /^\/api\/tasks\/[^/]+\/comments$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/tasks\/[^/]+\/agent-apply$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/tasks\/[^/]+\/agent-undo$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/tasks\/updateTask\/[^/]+$/, to: (p) => `/v1/tasks/${id(p)}` },
  { method: "PATCH", pattern: /^\/api\/tasks\/updateOrder$/, to: () => "/v1/tasks/order" },
  { method: "DELETE", pattern: /^\/api\/tasks\/deleteTask\/[^/]+$/, to: (p) => `/v1/tasks/${id(p)}` },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/tasks$/, to: sameUnderV1 },
  ...["labels", "assignee", "qa", "reporter", "codeReviewer", "collaborators"].map((part) => ({ method: "POST", pattern: new RegExp(`^/api/tasks/[^/]+/${part}$`), to: sameUnderV1 })),
  { method: "GET", pattern: /^\/api\/tasks\/[^/]+\/subtasks$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/tasks\/[^/]+\/subtasks$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/tasks\/[^/]+\/subtasks\/[^/]+$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/tasks\/[^/]+\/subtasks\/[^/]+$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/tasks\/[^/]+\/custom-values$/, to: sameUnderV1 },
  { method: "PATCH", pattern: /^\/api\/tasks\/[^/]+\/custom-values$/, to: sameUnderV1 },
  ...["GET", "POST", "DELETE"].map((method) => ({ method, pattern: /^\/api\/tasks\/[^/]+\/share$/, to: sameUnderV1 })),
  { method: "GET", pattern: /^\/api\/tasks\/[^/]+\/comments$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/tasks\/[^/]+\/activity$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/tasks\/[^/]+\/state-history$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/tasks\/resolve$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/tasks\/[^/]+\/relations$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/tasks\/[^/]+\/relations$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/tasks\/[^/]+\/relations\/[^/]+$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/relations$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/boards\/[^/]+\/relation-suggestions$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/boards\/[^/]+\/relation-suggestions\/dismiss$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/tasks\/[^/]+\/comments\/[^/]+$/, to: sameUnderV1 },

  // Attachments: the file itself is read through the API (it holds the storage token), so a link cannot be used
  { method: "GET", pattern: /^\/api\/tasks\/[^/]+\/attachments$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/tasks\/[^/]+\/attachments$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/tasks\/[^/]+\/attachments\/[^/]+\/download$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/tasks\/[^/]+\/attachments\/[^/]+$/, to: sameUnderV1 },

  // Onboarding
  { method: "PATCH", pattern: /^\/api\/onboarding$/, to: sameUnderV1 },

  // Legal consent proof (KQ-00010) — API lives in kiki-api; UI uses the old /api path name
  { method: "POST", pattern: /^\/api\/legal\/consents$/, to: sameUnderV1 },
  // Legal / DSAR (KQ-00021) — API lives in kiki-api; UI uses the old /api path name
  { method: "GET", pattern: /^\/api\/legal\/export$/, to: sameUnderV1 },

  // Platform support impersonation (KQ-00005). The browser calls kiki-api directly;
  // these rows are the proxy. `apiFetch` forwards `X-Kiki-Board-Impersonation`.
  { method: "GET", pattern: /^\/api\/admin\/me$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/admin\/users$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/admin\/impersonation\/audit$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/admin\/impersonation$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/admin\/impersonation\/end$/, to: sameUnderV1 },

  // Board-admin impersonation. Start must not send the board header (apiFetch omits it).
  { method: "GET", pattern: /^\/api\/board-impersonation\/boards$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/board-impersonation$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/board-impersonation\/end$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/impersonation\/audit$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/view$/, to: sameUnderV1 },

  // GitHub: the organization's link and the install flow. The setup page GitHub redirects the browser to is not
  // here: it is a route of this app (the Clerk cookie lives here) that relays to the API itself.
  ...["GET", "PATCH", "DELETE"].map((method) => ({ method, pattern: /^\/api\/organizations\/[^/]+\/github$/, to: sameUnderV1 })),
  ...["repositories", "branches"].map((part) => ({ method: "GET", pattern: new RegExp(`^/api/organizations/[^/]+/github/${part}$`), to: sameUnderV1 })),
  ...["install", "finish", "choose"].map((part) => ({ method: "POST", pattern: new RegExp(`^/api/organizations/[^/]+/github/${part}$`), to: sameUnderV1 })),
  { method: "GET", pattern: /^\/api\/tasks\/[^/]+\/development$/, to: sameUnderV1 },
  // Time logged on a ticket.
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/tasks\/[^/]+\/worklogs$/, to: sameUnderV1 })),
  ...["PATCH", "DELETE"].map((method) => ({ method, pattern: /^\/api\/worklogs\/[^/]+$/, to: sameUnderV1 })),
  // Following a ticket: anyone who can read its board.
  ...["GET", "PUT", "DELETE"].map((method) => ({ method, pattern: /^\/api\/tasks\/[^/]+\/follow$/, to: sameUnderV1 })),

  // Google Calendar: the caller's own connection. The browser goes to Google and comes back to the API's callback,
  // which sends it to Settings, so that step is not called from here.
  { method: "GET", pattern: /^\/api\/integrations\/google-calendar$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/integrations\/google-calendar$/, to: sameUnderV1 },
  ...["connect", "sync"].map((part) => ({ method: "POST", pattern: new RegExp(`^/api/integrations/google-calendar/${part}$`), to: sameUnderV1 })),
  // Their own Google events, read-only, once they opted in: the events, the calendars to show, and turning it off.
  { method: "GET", pattern: /^\/api\/integrations\/google-calendar\/events$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/integrations\/google-calendar\/calendars$/, to: sameUnderV1 },
  { method: "PUT", pattern: /^\/api\/integrations\/google-calendar\/calendars$/, to: sameUnderV1 },
  { method: "DELETE", pattern: /^\/api\/integrations\/google-calendar\/read-events$/, to: sameUnderV1 },

  ...["stop", "reply"].map((part) => ({ method: "POST", pattern: new RegExp(`^/api/runs/[^/]+/${part}$`), to: sameUnderV1 })),

  // Claude agent: keys and settings, availability on a board, runs on a ticket
  ...["GET", "PUT"].map((method) => ({ method, pattern: /^\/api\/organizations\/[^/]+\/claude-agent$/, to: sameUnderV1 })),
  { method: "DELETE", pattern: /^\/api\/organizations\/[^/]+\/claude-agent\/key$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/organizations\/[^/]+\/claude-agent\/access$/, to: sameUnderV1 },
  { method: "PUT", pattern: /^\/api\/organizations\/[^/]+\/claude-agent\/access\/[^/]+$/, to: sameUnderV1 },
  ...["GET", "PUT", "DELETE"].map((method) => ({ method, pattern: /^\/api\/me\/claude-key$/, to: sameUnderV1 })),
  { method: "GET", pattern: /^\/api\/boards\/[^/]+\/claude-agent$/, to: sameUnderV1 },
  ...["GET", "PUT"].map((method) => ({ method, pattern: /^\/api\/boards\/[^/]+\/claude-agent\/instructions$/, to: sameUnderV1 })),
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/tasks\/[^/]+\/claude-runs$/, to: sameUnderV1 })),
  ...["stop", "messages"].map((part) => ({ method: "POST", pattern: new RegExp(`^/api/claude-runs/[^/]+/${part}$`), to: sameUnderV1 })),
  { method: "GET", pattern: /^\/api\/claude-runs\/[^/]+\/diff$/, to: sameUnderV1 },
  ...["apply", "dismiss"].map((part) => ({ method: "POST", pattern: new RegExp(`^/api/claude-proposals/[^/]+/${part}$`), to: sameUnderV1 })),

  // AI (the caller's own key) and personal settings
  ...["parse", "improve", "transcribe"].map((part) => ({ method: "POST", pattern: new RegExp(`^/api/ai/${part}$`), to: sameUnderV1 })),
  { method: "POST", pattern: /^\/api\/settings\/ai\/test$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/settings\/ai\/usage$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/settings\/ai\/usage$/, to: sameUnderV1 },
  ...["GET", "PUT"].flatMap((method) => ["ai", "appearance"].map((part) => ({ method, pattern: new RegExp(`^/api/settings/${part}$`), to: sameUnderV1 }))),
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/settings\/security$/, to: sameUnderV1 })),
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/settings\/custom-fields$/, to: sameUnderV1 })),
  { method: "GET", pattern: /^\/api\/settings\/custom-fields\/boards$/, to: sameUnderV1 },
  ...["PATCH", "DELETE"].map((method) => ({ method, pattern: /^\/api\/settings\/custom-fields\/[^/]+$/, to: sameUnderV1 })),
  ...["GET", "POST", "DELETE"].map((method) => ({ method, pattern: /^\/api\/settings\/mcp\/tokens$/, to: sameUnderV1 })),
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/settings\/mcp\/history$/, to: sameUnderV1 })),
  ...["GET", "POST", "DELETE"].map((method) => ({ method, pattern: /^\/api\/settings\/mcp\/oauth-clients$/, to: sameUnderV1 })),
  // The consent screen of the MCP OAuth flow; the app has no route of its own for it.
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/mcp\/oauth\/consent$/, to: sameUnderV1 })),

  // CAL-E02 availability booking (personal calendar slots, visibility, busy blocks, bookings, share)
  ...["GET", "PATCH"].map((method) => ({ method, pattern: /^\/api\/availability\/settings$/, to: sameUnderV1 })),
  ...["POST", "DELETE"].map((method) => ({ method, pattern: /^\/api\/availability\/settings\/share$/, to: sameUnderV1 })),
  ...["GET", "PUT"].map((method) => ({ method, pattern: /^\/api\/availability\/working-hours$/, to: sameUnderV1 })),
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/availability\/visibility$/, to: sameUnderV1 })),
  { method: "DELETE", pattern: /^\/api\/availability\/visibility\/[^/]+$/, to: sameUnderV1 },
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/availability\/busy$/, to: sameUnderV1 })),
  { method: "DELETE", pattern: /^\/api\/availability\/busy\/[^/]+$/, to: sameUnderV1 },
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/availability\/slots$/, to: sameUnderV1 })),
  ...["PATCH", "DELETE"].map((method) => ({ method, pattern: /^\/api\/availability\/slots\/[^/]+$/, to: sameUnderV1 })),
  ...["GET", "POST"].map((method) => ({ method, pattern: /^\/api\/availability\/bookings$/, to: sameUnderV1 })),
  { method: "POST", pattern: /^\/api\/availability\/bookings\/[^/]+\/cancel$/, to: sameUnderV1 },
  { method: "POST", pattern: /^\/api\/availability\/bookings\/[^/]+\/reschedule$/, to: sameUnderV1 },
  { method: "GET", pattern: /^\/api\/shared\/availability\/[^/]+$/, to: sameUnderV1 },
];

/** The kiki-api path for a request, or null when there is no such route. */
export function apiPathFor(method: string, path: string): string | null {
  const route = MIGRATED.find((r) => r.method === method.toUpperCase() && r.pattern.test(path));
  return route ? route.to(path) : null;
}

export function mcpConnectionName(label: string) {
  const slug = label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `kikiboard-${slug || "connection"}`;
}

export function mcpScopeEndpoint(
  origin: string,
  scope: "organization" | "board" | "full",
  organizationId?: string,
  boardId?: string,
) {
  if (!origin) return "/api/mcp";
  if (scope === "full") return `${origin}/api/mcp`;
  if (scope === "board" && boardId) return `${origin}/api/mcp/board/${boardId}`;
  if (organizationId) return `${origin}/api/mcp/org/${organizationId}`;
  return `${origin}/api/mcp`;
}

export type McpSnippetKind = "grok" | "grok-build" | "gemini" | "header";

/**
 * What a client that sends a bearer header is configured with. `token` is the one just created (shown once in the
 * settings); without it the snippet keeps a placeholder to fill in.
 */
export function mcpConnectionSnippet(kind: McpSnippetKind, endpoint: string, connectionName: string, token?: string) {
  const bearer = token || "kiki_YOUR_TOKEN";
  if (kind === "grok") {
    return `grok mcp add --transport http ${connectionName} ${endpoint} --header "Authorization: Bearer ${token ? bearer : "\${KIKIBOARD_TOKEN}"}"`;
  }
  if (kind === "grok-build") {
    return `grok mcp add --transport http ${connectionName} ${endpoint} --header "Authorization: Bearer ${bearer}"`;
  }
  if (kind === "gemini") {
    return JSON.stringify({ mcpServers: { [connectionName]: { url: endpoint, headers: { Authorization: `Bearer ${bearer}` } } } }, null, 2);
  }
  return `Authorization: Bearer ${bearer}`;
}

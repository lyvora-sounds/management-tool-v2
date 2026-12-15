"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import Link from "next/link";
import { Bot, Check, Copy, Loader2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { copyToClipboard } from "@/lib/copyText";
import { mcpConnectionName, mcpScopeEndpoint } from "@/lib/mcp/connectionName";
import { McpConnectionGuide, MCP_PROVIDER_NAMES, type McpProvider } from "./McpConnectionGuide";
import { McpChangeHistory } from "./McpChangeHistory";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ChoiceCheckbox } from "@/components/ui/choice-checkbox";

type McpScope = "organization" | "board" | "full";

type BoardSummary = {
  id: string;
  title: string;
  canIssueToken: boolean;
};

type OrganizationSummary = {
  id: string;
  name: string;
  role: string;
  boards: BoardSummary[];
};

type AccessTokenSummary = {
  id: string;
  name: string;
  tokenPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
  scopes: string[];
  fullAccess?: boolean;
  organization: { id: string; name: string } | null;
  board: { id: string; title: string } | null;
};

// Three distinct MCP scopes, narrow → broad: one board, one organization, or every board you can open.
const SCOPES: { id: McpScope; labelKey: "mcpScopeOrganization" | "mcpScopeBoard" | "mcpScopeFull" }[] = [
  { id: "board", labelKey: "mcpScopeBoard" },
  { id: "organization", labelKey: "mcpScopeOrganization" },
  { id: "full", labelKey: "mcpScopeFull" },
];

function canManage(role: string) {
  return role === "owner" || role === "admin";
}

export function McpSettings() {
  const t = useTranslations("settings");
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<McpProvider>("chatgpt");
  // Personal and read-only is the way in; one organization, one board and write access are under Advanced.
  const [scope, setScope] = useState<McpScope>("organization");
  const [organizationId, setOrganizationId] = useState("");
  const [boardId, setBoardId] = useState("");
  const [origin, setOrigin] = useState("");
  const [tokenCopied, setTokenCopied] = useState(false);
  const [tokenName, setTokenName] = useState("");
  const [access, setAccess] = useState<"read" | "write">("read");
  const [createdToken, setCreatedToken] = useState("");
  const [creating, setCreating] = useState(false);
  const [tokens, setTokens] = useState<AccessTokenSummary[]>([]);
  const [tokensLoading, setTokensLoading] = useState(true);
  const [canCreateFull, setCanCreateFull] = useState(false);
  const [createdTokenId, setCreatedTokenId] = useState("");

  useEffect(() => {
    const configured = process.env.NEXT_PUBLIC_APP_URL;
    setOrigin(configured ? new URL(configured).origin : window.location.origin);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [orgRes, boardsRes] = await Promise.all([
          apiFetch("/api/organizations"),
          apiFetch("/api/boards/getBoards"),
        ]);
        if (!orgRes.ok) throw new Error("load");
        const data = (await orgRes.json()) as OrganizationSummary[];
        // Same predicate as personal token mint: at least one board the user can open.
        const readableBoards = boardsRes.ok ? ((await boardsRes.json()) as unknown) : [];
        if (cancelled) return;
        setOrganizations(data);
        setOrganizationId(data[0]?.id ?? "");
        setBoardId(data[0]?.boards[0]?.id ?? "");
        const canFull = Array.isArray(readableBoards) && readableBoards.length > 0;
        setCanCreateFull(canFull);
        if (canFull) setScope("full");
      } catch {
        if (!cancelled) toast.error(t("mcpLoadError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  const organization = organizations.find((item) => item.id === organizationId) ?? null;
  const board = organization?.boards.find((item) => item.id === boardId) ?? organization?.boards[0] ?? null;
  const allowed = scope === "full"
    ? canCreateFull
    : scope === "organization"
      ? !!organization && canManage(organization.role)
      : !!board?.canIssueToken;
  const canCreate = allowed;
  const connectionLabel = tokenName.trim() || (provider === "other" ? t("mcpOtherTokenName") : MCP_PROVIDER_NAMES[provider]);
  const endpoint = mcpScopeEndpoint(origin, scope, organization?.id, scope === "board" ? board?.id : undefined);
  const connectionName = mcpConnectionName(
    scope === "full"
      ? "my-boards"
      : scope === "board" && board
        ? board.title
        : organization?.name ?? "",
  );

  const loadMyTokens = async () => {
    const res = await apiFetch("/api/settings/mcp/tokens");
    if (!res.ok) throw new Error("load");
    setTokens(await res.json());
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/api/settings/mcp/tokens");
        if (!res.ok) throw new Error("load");
        const data = (await res.json()) as AccessTokenSummary[];
        if (!cancelled) setTokens(data);
      } catch {
        if (!cancelled) toast.error(t("mcpTokensLoadError"));
      } finally {
        if (!cancelled) setTokensLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  // Once a token is made, look for its first use so the page can say the app is connected. It stops at the first call
  // or after ten minutes; the list is the same one that shows "last used" below.
  const watched = tokens.find((item) => item.id === createdTokenId);
  const connected = !!watched?.lastUsedAt;
  useEffect(() => {
    if (!createdTokenId || connected) return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - startedAt > 10 * 60_000) {
        window.clearInterval(timer);
        return;
      }
      loadMyTokens().catch(() => {});
    }, 4000);
    return () => window.clearInterval(timer);
    // loadMyTokens only sets state from the same endpoint every time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createdTokenId, connected]);

  const selectOrganization = (nextId: string) => {
    const next = organizations.find((item) => item.id === nextId);
    setOrganizationId(nextId);
    setBoardId(next?.boards[0]?.id ?? "");
    setCreatedToken("");
  };

  const selectScope = (next: McpScope) => {
    if (next === scope) return;
    setScope(next);
    setCreatedToken("");
  };

  const selectBoard = (nextId: string) => {
    setBoardId(nextId);
    setCreatedToken("");
  };

  const copyToken = async () => {
    const ok = await copyToClipboard(createdToken);
    if (!ok) {
      toast.error(t("mcpCopyError"));
      return;
    }
    setTokenCopied(true);
    toast.success(t("mcpTokenCopied"));
    window.setTimeout(() => setTokenCopied(false), 1500);
  };

  const createToken = async () => {
    if (!canCreate) return;
    if (scope !== "full" && !organization) return;
    if (scope === "board" && !board) return;
    setCreating(true);
    try {
      const url = scope === "full"
        ? "/api/settings/mcp/tokens"
        : scope === "organization"
          ? `/api/organizations/${organization!.id}/external-access`
          : `/api/boards/${board!.id}/external-access`;
      const res = await apiFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: connectionLabel, access }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(typeof data?.message === "string" ? data.message : typeof data?.error === "string" ? data.error : t("mcpTokenCreateError"));
      setCreatedToken(data.token);
      setCreatedTokenId(typeof data.id === "string" ? data.id : "");
      setTokenName("");
      toast.success(t("mcpTokenCreated"));
      try {
        await loadMyTokens();
      } catch {
        toast.error(t("mcpTokensLoadError"));
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("mcpTokenCreateError"));
    } finally {
      setCreating(false);
    }
  };

  const confirm = useConfirm();
  const revokeToken = async (token: AccessTokenSummary) => {
    if (!(await confirm({ message: t("mcpRevokeConfirm", { name: token.name }) }))) return;
    const res = await apiFetch("/api/settings/mcp/tokens", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: token.id }),
    });
    if (res.ok) {
      setTokens((current) => current.filter((item) => item.id !== token.id));
      toast.success(t("mcpTokenRevoked"));
    } else {
      toast.error(t("mcpTokenRevokeError"));
    }
  };

  const itemHint = (itemScope: McpScope) => {
    if (itemScope === "full") return t("mcpScopeFullHint");
    if (!organization) return "";
    if (itemScope === "board") {
      return board
        ? t("mcpScopeBoardHint", { board: board.title, name: organization.name })
        : t("mcpNoBoards");
    }
    return t("mcpScopeOrganizationHint", { name: organization.name });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="animate-spin text-muted-foreground" size={28} />
      </div>
    );
  }

  const noOrganizations = organizations.length === 0 && !canCreateFull;

  // Scope, the connection name and write access are the "Advanced" part; personal, read-only is the default.
  const advancedSlot = noOrganizations ? null : (
    <details data-testid="mcp-advanced" className="overflow-hidden rounded-xl border bg-card" open={scope !== "full"}>
      <summary className="cursor-pointer px-3.5 py-2.5 text-xs font-semibold">{t("mcpAdvanced")}</summary>
      <div className="space-y-3 border-t">
          <fieldset aria-label={t("mcpScopeTitle")} className="m-0 min-w-0 divide-y border-0 p-0">
        {SCOPES.map((item) => {
          const selected = scope === item.id;
          const needsOrg = item.id !== "full";
          if (needsOrg && !organization) return null;
          return (
            <div key={item.id} className={selected ? "bg-primary/5" : undefined}>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectScope(item.id)}
                  className="flex flex-1 items-center gap-2.5 text-left"
                >
                  <span
                    aria-hidden="true"
                    className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
                      selected ? "border-primary" : "border-muted-foreground/50"
                    }`}
                  >
                    {selected && <span className="size-2 rounded-full bg-primary" />}
                  </span>
                  <span className={`text-xs font-semibold ${selected ? "text-primary" : "text-foreground"}`}>
                    {t(item.labelKey)}
                  </span>
                </button>
                <InfoBubble text={itemHint(item.id)} align="end" />
              </div>
              {selected && item.id !== "full" && organization && (
                <div className="grid gap-3 px-3.5 pb-3.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">{t("mcpChooseOrganization")}</Label>
                    <Select
                      value={organization.id}
                      onValueChange={(value) => {
                        if (typeof value === "string") selectOrganization(value);
                      }}
                    >
                      <SelectTrigger className="h-8 w-full rounded-lg bg-background px-2.5 text-sm">
                        <SelectValue>{organization.name}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {organizations.map((org) => (
                          <SelectItem key={org.id} value={org.id}>
                            {org.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {item.id === "board" && board && (
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{t("mcpChooseBoard")}</Label>
                      <Select
                        value={board.id}
                        onValueChange={(value) => {
                          if (typeof value === "string") selectBoard(value);
                        }}
                      >
                        <SelectTrigger className="h-8 w-full rounded-lg bg-background px-2.5 text-sm">
                          <SelectValue>{board.title}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {organization.boards.map((boardOption) => (
                            <SelectItem key={boardOption.id} value={boardOption.id}>
                              {boardOption.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Link href={`/board/${board.id}`} className="inline-block text-xs font-medium text-primary hover:underline">
                        {t("mcpOpenBoard")}
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </fieldset>
        <div className="grid items-start gap-3 px-3.5 pb-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="mcp-token-name" className="text-xs text-muted-foreground">{t("mcpTokenName")}</Label>
            <Input
              id="mcp-token-name"
              value={tokenName}
              onChange={(event) => setTokenName(event.target.value)}
              placeholder={connectionLabel}
              maxLength={80}
              className="h-8 rounded-lg px-2.5 text-sm"
            />
          </div>
          <label className="flex min-w-0 items-start gap-2 pt-5 text-xs leading-snug">
            <ChoiceCheckbox className="mt-0.5 shrink-0"
              checked={access === "write"}
              onChange={(event) => setAccess(event.target.checked ? "write" : "read")}
            />
            <span className="min-w-0">{t("mcpWriteAccess")}</span>
          </label>
        </div>
      </div>
    </details>
  );

  const tokenSlot = noOrganizations ? null : (
    <div className="space-y-2.5">
      {createdToken && (
              <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:bg-amber-950/20">
                <Label htmlFor="mcp-token" className="text-xs">{t("mcpTokenLabel")}</Label>
                <p className="text-xs text-amber-800 dark:text-amber-200">{t("mcpCopyTokenNow")}</p>
                <div className="flex gap-1.5">
                  <Input
                    id="mcp-token"
                    readOnly
                    value={createdToken}
                    spellCheck={false}
                    onFocus={(event) => event.currentTarget.select()}
                    className="h-8 rounded-lg px-2.5 font-mono text-xs select-text"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0 gap-1.5 rounded-lg text-xs"
                    onClick={() => void copyToken()}
                  >
                    {tokenCopied ? <Check size={14} /> : <Copy size={14} />}
                    {t("mcpCopyToken")}
                  </Button>
                </div>
              </div>
            )}
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void createToken();
        }}
      >
        <Button type="submit" size="sm" className="rounded-lg text-xs" disabled={!canCreate || creating}>
          {creating && <Loader2 size={14} className="animate-spin" />}
          {t("mcpCreateToken")}
        </Button>
        <InfoBubble text={t(scope === "full" ? "mcpPersonalHint" : "mcpAdminHint")} align="start" />
      </form>
      {createdTokenId && (
        <p role="status" aria-live="polite" data-testid="mcp-connection-status" className={`text-xs ${connected ? "font-medium text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>
          {connected && watched?.lastUsedAt
            ? t("mcpConnected", { time: new Date(watched.lastUsedAt).toLocaleString() })
            : t("mcpWaitingFirstCall")}
        </p>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <section className="rounded-xl border bg-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
          <div className="flex items-center gap-2">
            <div className="rounded-md bg-primary/10 p-1.5 text-primary">
              <Bot size={15} />
            </div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold">{t("mcpTitle")}</h2>
              <InfoBubble
                text={`${t("mcpIntro")} ${scope === "full" ? t("mcpFullAccessRule") : t("mcpOneOrgRule")}`}
                align="start"
                contentClassName="w-76"
              />
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <h3 className="text-xs font-semibold text-muted-foreground">{t("mcpYourTokens")}</h3>
            <InfoBubble text={t("mcpYourTokensHint")} align="start" />
          </div>
        </div>

        {tokensLoading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="animate-spin text-muted-foreground" size={18} />
          </div>
        ) : tokens.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("mcpNoTokens")}</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {tokens.map((token) => (
              <li key={token.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/80 px-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{token.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {token.fullAccess
                      ? t("mcpTokenFullScope")
                      : token.board && token.organization
                        ? t("mcpTokenBoardScope", { title: token.board.title, name: token.organization.name })
                        : token.organization
                          ? t("mcpTokenOrgScope", { name: token.organization.name })
                          : token.tokenPrefix}
                    {" · "}
                    {t(token.scopes.includes("tickets:write") ? "mcpReadWrite" : "mcpReadOnly")}
                  </p>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {token.tokenPrefix}…
                    {" · "}
                    {token.lastUsedAt
                      ? `${t("mcpLastUsed")} ${new Date(token.lastUsedAt).toLocaleString()}`
                      : t("mcpNeverUsed")}
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  className="shrink-0 rounded-lg text-muted-foreground hover:text-destructive"
                  onClick={() => void revokeToken(token)}
                  aria-label={t("mcpRevoke")}
                >
                  <Trash2 size={13} />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {noOrganizations && (
        <div className="rounded-xl border bg-card p-4 space-y-2">
          <p className="text-sm font-medium">{t("mcpNoOrganizations")}</p>
          <p className="text-xs text-muted-foreground">{t("mcpNoOrganizationsHint")}</p>
          <Button render={<Link href="/dashboard/organizations" />} nativeButton={false} variant="outline" size="sm" className="rounded-lg text-xs">
            {t("mcpOpenOrganizations")}
          </Button>
        </div>
      )}

      <McpConnectionGuide
        endpoint={endpoint}
        connectionName={connectionName}
        provider={provider}
        onProviderChange={setProvider}
        token={createdToken}
        tokenSlot={tokenSlot}
        advancedSlot={advancedSlot}
      />
      {scope !== "full" && organization && allowed && (
        <McpChangeHistory key={`${organization.id}:${scope}:${board?.id ?? ""}`} organizationId={organization.id} boardId={scope === "board" ? board?.id ?? null : null} />
      )}
    </div>
  );
}

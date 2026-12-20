"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Copy, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ChoiceSelect } from "@/components/ui/choice-select";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/apiClient";
import { copyToClipboard } from "@/lib/copyText";
import { AGENT_KINDS, QUEUE_PROMPT, agentEndpoint, type AgentKind, type AgentRole, type ApiAgent } from "@/lib/agents";
import { useBoardAgents } from "./BoardAgentsProvider";
import { useBoardsStore } from "@/store/useBoardsStore";

const KIND_KEYS = { claude: "kindClaude", cursor: "kindCursor", chatgpt: "kindChatgpt", codex: "kindCodex", other: "kindOther" } as const;

type Created = { name: string; token: string };

/**
 * Where a board's owner or admin adds the AI they use as an agent (KI-00100): a name, which AI, and whether it can
 * change tickets. The credential is shown once, with the address to connect to and what to tell the AI. Renaming,
 * changing the access and removing an agent are here too.
 */
export function BoardAgentsModal({ boardId, canManage, open, onClose }: { boardId: string; canManage: boolean; open: boolean; onClose: () => void }) {
  const t = useTranslations("agents");
  const tCommon = useTranslations("common");
  const confirm = useConfirm();
  const { agents, refresh } = useBoardAgents();
  const [loaded, setLoaded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AgentKind>("claude");
  const [role, setRole] = useState<AgentRole>("member");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [origin, setOrigin] = useState("");
  const [addingOwn, setAddingOwn] = useState(false);
  const [ownName, setOwnName] = useState("Claude");
  const ownUserId = useBoardsStore((state) => state.ownUserId);

  useEffect(() => {
    if (!open) return;
    const configured = process.env.NEXT_PUBLIC_APP_URL;
    setOrigin(configured ? new URL(configured).origin : window.location.origin);
    void refresh().finally(() => setLoaded(true));
  }, [open, refresh]);

  const reasonText = async (res: Response) => {
    const body = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
    if (res.status === 403) return t("onlyAdmins");
    if (res.status === 409) return body?.message?.includes("most agents") ? t("tooMany") : body?.message?.includes("own AI") ? t("ownExists") : t("nameTaken");
    if (res.status === 400) return t("nameInvalid");
    return t("saveFailed");
  };

  async function add() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/boards/${boardId}/agents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), kind, role }),
      });
      if (!res.ok) {
        toast.error(await reasonText(res));
        return;
      }
      const body = (await res.json()) as { agent: ApiAgent; token: string };
      setCreated({ name: body.agent.name, token: body.token });
      setAdding(false);
      setName("");
      setRole("member");
      await refresh();
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  // The person's own AI: no credential to copy, their MCP connection is the agent's.
  async function addOwn() {
    if (!ownName.trim()) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/boards/${boardId}/agents/own`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: ownName.trim() }),
      });
      if (!res.ok) {
        toast.error(await reasonText(res));
        return;
      }
      toast.success(t("ownAdded"));
      setAddingOwn(false);
      await refresh();
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function patch(agent: ApiAgent, change: { name?: string; role?: AgentRole }, done: string) {
    setBusy(true);
    try {
      const res = await apiFetch(`/api/agents/${agent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      if (!res.ok) {
        toast.error(await reasonText(res));
        return;
      }
      toast.success(done);
      setRenaming(null);
      await refresh();
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function remove(agent: ApiAgent) {
    if (!(await confirm({ message: t("removeConfirm", { name: agent.name }), confirmLabel: t("removeAgent") }))) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/agents/${agent.id}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error(await reasonText(res));
        return;
      }
      toast.success(t("removed"));
      await refresh();
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function copy(value: string) {
    if (await copyToClipboard(value)) toast.success(t("copied"));
    else toast.error(t("copyFailed"));
  }

  if (!open) return null;

  const endpoint = agentEndpoint(origin, boardId);
  const isMine = (agent: ApiAgent) => agent.own && agent.ownerId === ownUserId;
  const hasMine = agents.some(isMine);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-lg" data-testid="board-agents">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot size={16} className="text-violet-600 dark:text-violet-300" aria-hidden />
            {t("title")}
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">{t("intro")}</p>

        {created ? (
          <div className="space-y-2 rounded-lg border border-emerald-600/40 bg-emerald-500/5 p-3" data-testid="agent-created">
            <p className="text-sm font-semibold">{t("createdTitle", { name: created.name })}</p>
            <p className="text-xs text-muted-foreground">{t("createdHint")}</p>
            {[
              [t("endpointLabel"), endpoint, "agent-endpoint"],
              [t("credentialLabel"), created.token, "agent-token"],
              [t("promptLabel"), QUEUE_PROMPT, "agent-prompt"],
            ].map(([label, value, id]) => (
              <div key={id} className="space-y-1">
                <p className="text-xs font-medium">{label}</p>
                <div className="flex items-start gap-2">
                  <code className="min-w-0 flex-1 break-all rounded-md bg-muted px-2 py-1.5 text-xs leading-snug" data-testid={id}>
                    {value}
                  </code>
                  <Button type="button" variant="ghost" size="icon-xs" aria-label={`${t("copy")}: ${label}`} onClick={() => void copy(value as string)}>
                    <Copy size={12} />
                  </Button>
                </div>
              </div>
            ))}
            <Button type="button" size="sm" onClick={() => setCreated(null)}>
              {t("done")}
            </Button>
          </div>
        ) : null}

        <div className="max-h-72 space-y-1.5 overflow-y-auto" data-testid="agent-list">
          {!loaded ? (
            <Loader2 size={16} className="animate-spin text-muted-foreground" />
          ) : agents.length === 0 ? (
            <p className="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">{t("empty")}</p>
          ) : (
            agents.map((agent) => (
              <div key={agent.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5" data-testid="agent-row">
                <div className="min-w-0">
                  {renaming?.id === agent.id ? (
                    <div className="flex items-center gap-1.5">
                      <Input value={renaming.name} onChange={(event) => setRenaming({ id: agent.id, name: event.target.value })} aria-label={t("nameLabel")} className="h-7 w-40 text-sm" maxLength={60} />
                      <Button type="button" size="xs" disabled={busy || !renaming.name.trim()} onClick={() => void patch(agent, { name: renaming.name }, t("renamed"))}>
                        {t("save")}
                      </Button>
                      <Button type="button" size="xs" variant="ghost" onClick={() => setRenaming(null)}>
                        {t("cancel")}
                      </Button>
                    </div>
                  ) : (
                    <p className="flex items-center gap-1.5 text-sm font-medium">
                      {agent.name}
                      <span className="rounded bg-violet-500/15 px-1 text-xs font-semibold text-violet-700 dark:text-violet-300">{t("badge")}</span>
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {t(KIND_KEYS[agent.kind as AgentKind] ?? "kindOther")} · {agent.activeRuns > 0 ? t("activeRuns", { count: agent.activeRuns }) : t("noRuns")}
                  </p>
                  {agent.own ? (
                    <p className="text-xs text-muted-foreground" data-testid="agent-own">
                      {isMine(agent) ? t("ownMine") : t("ownOther")}{" "}
                      {isMine(agent) ? (
                        <Link href="/dashboard/settings?tab=kiki#start-my-claude" className="text-primary underline underline-offset-2">
                          {t("ownSettings")}
                        </Link>
                      ) : null}
                    </p>
                  ) : null}
                </div>
                {canManage ? (
                  <div className="flex items-center gap-1.5">
                    <ChoiceSelect
                      value={agent.role}
                      disabled={busy}
                      aria-label={t("roleLabel")}
                      className="h-7 rounded-md border bg-background px-2 text-xs"
                      onChange={(event) => void patch(agent, { role: event.target.value as AgentRole }, t("roleChanged"))}
                    >
                      <option value="member">{t("roleMember")}</option>
                      <option value="viewer">{t("roleViewer")}</option>
                    </ChoiceSelect>
                    <Button type="button" variant="ghost" size="icon-xs" aria-label={t("rename")} disabled={busy} onClick={() => setRenaming({ id: agent.id, name: agent.name })}>
                      <Pencil size={12} />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-xs" aria-label={`${t("removeAgent")}: ${agent.name}`} disabled={busy} className="text-muted-foreground hover:text-destructive" onClick={() => void remove(agent)}>
                      <Trash2 size={12} />
                    </Button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>

        {canManage && loaded && !hasMine && !adding ? (
          addingOwn ? (
            <form
              className="space-y-2 rounded-lg border border-violet-500/40 p-3"
              onSubmit={(event) => {
                event.preventDefault();
                void addOwn();
              }}
            >
              <p className="text-xs text-muted-foreground">{t("ownHint")}</p>
              <label className="block text-xs font-medium">
                {t("nameLabel")}
                <Input value={ownName} onChange={(event) => setOwnName(event.target.value)} maxLength={60} className="mt-1 h-8 text-sm" autoFocus />
              </label>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={busy || !ownName.trim()}>
                  {busy ? t("creating") : t("addOwnConfirm")}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setAddingOwn(false)}>
                  {tCommon("cancel")}
                </Button>
              </div>
            </form>
          ) : (
            <Button type="button" size="sm" className="w-fit gap-1.5" onClick={() => setAddingOwn(true)}>
              <Bot size={14} />
              {t("addOwn")}
            </Button>
          )
        ) : null}

        {canManage && !addingOwn ? (
          adding ? (
            <form
              className="space-y-2 rounded-lg border p-3"
              onSubmit={(event) => {
                event.preventDefault();
                void add();
              }}
            >
              <label className="block text-xs font-medium">
                {t("nameLabel")}
                <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("namePlaceholder")} maxLength={60} className="mt-1 h-8 text-sm" autoFocus />
              </label>
              <p className="text-xs text-muted-foreground">{t("nameHint")}</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-xs font-medium">
                  {t("kindLabel")}
                  <ChoiceSelect value={kind} onChange={(event) => setKind(event.target.value as AgentKind)} className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm">
                    {AGENT_KINDS.map((option) => (
                      <option key={option} value={option}>
                        {t(KIND_KEYS[option])}
                      </option>
                    ))}
                  </ChoiceSelect>
                </label>
                <label className="block text-xs font-medium">
                  {t("roleLabel")}
                  <ChoiceSelect value={role} onChange={(event) => setRole(event.target.value as AgentRole)} className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm">
                    <option value="member">{t("roleMember")}</option>
                    <option value="viewer">{t("roleViewer")}</option>
                  </ChoiceSelect>
                </label>
              </div>
              {role === "viewer" ? <p className="text-xs text-muted-foreground">{t("roleViewerHint")}</p> : null}
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={busy || !name.trim()}>
                  {busy ? t("creating") : t("create")}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
                  {tCommon("cancel")}
                </Button>
              </div>
            </form>
          ) : (
            <Button type="button" variant="outline" size="sm" className="w-fit gap-1.5" onClick={() => setAdding(true)}>
              <Plus size={14} />
              {t("add")}
            </Button>
          )
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/apiClient";
import { CLOUD_TASKS_URL, CLOUD_TASK_PROMPT } from "@/lib/agents";
import type { paths } from "@/lib/api/schema";
import { copyToClipboard } from "@/lib/copyText";

type Trigger = paths["/v1/me/agent-trigger"]["get"]["responses"][200]["content"]["application/json"];

/**
 * How Kikiboard starts the person's own Claude: the fire URL and token of a Claude Code cloud task they make. The token
 * is sent once and never comes back; only its last characters are shown.
 */
export function AgentTriggerSettings() {
  const t = useTranslations("agentTrigger");
  const locale = useLocale();
  const [trigger, setTrigger] = useState<Trigger | null>(null);
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/me/agent-trigger")
      .then(async (response) => (response.ok ? ((await response.json()) as Trigger) : null))
      .then((body) => {
        if (cancelled || !body) return;
        setTrigger(body);
        setUrl(body.url ?? "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const send = async (method: "PUT" | "DELETE", body?: { url: string; token: string }) => {
    setBusy(true);
    setProblem(null);
    try {
      const response = await apiFetch("/api/me/agent-trigger", {
        method,
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      if (!response.ok) {
        setProblem(response.status === 400 ? t("invalid") : t("saveFailed"));
        return;
      }
      const next = (await response.json()) as Trigger;
      setTrigger(next);
      setUrl(next.url ?? "");
      setToken("");
      toast.success(method === "PUT" ? t("saved") : t("removed"));
    } catch {
      setProblem(t("saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (await copyToClipboard(CLOUD_TASK_PROMPT)) toast.success(t("copied"));
    else toast.error(t("copyFailed"));
  };

  return (
    <div className="flex flex-col gap-3 text-sm" data-testid="agent-trigger">
      <ol className="list-decimal space-y-1.5 pl-5 text-muted-foreground">
        <li>{t("stepConnector")}</li>
        <li>
          {t("stepTask")}{" "}
          <a href={CLOUD_TASKS_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline underline-offset-2">
            {t("openTasks")}
            <ExternalLink size={12} aria-hidden />
          </a>
        </li>
        <li>{t("stepPaste")}</li>
      </ol>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium">{t("promptLabel")}</p>
          <Button type="button" variant="ghost" size="xs" className="gap-1" onClick={() => void copy()}>
            <Copy size={12} aria-hidden />
            {t("copyPrompt")}
          </Button>
        </div>
        <pre className="max-h-32 overflow-auto whitespace-pre-wrap rounded-md bg-muted px-2 py-1.5 text-xs leading-snug">{CLOUD_TASK_PROMPT}</pre>
      </div>

      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send("PUT", { url: url.trim(), token: token.trim() });
        }}
      >
        <label className="text-xs font-medium">
          {t("urlLabel")}
          <Input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://api.anthropic.com/v1/claude_code/routines/trig_…/fire" className="mt-1 text-sm" />
        </label>
        <label className="text-xs font-medium">
          {t("tokenLabel")}
          <Input
            type="password"
            autoComplete="off"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder={trigger?.configured ? t("tokenSaved", { hint: trigger.tokenHint ?? "" }) : ""}
            className="mt-1 text-sm"
          />
        </label>
        {problem && (
          <p role="alert" className="text-xs text-destructive">
            {problem}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" disabled={busy || !url.trim() || !token.trim()}>
            {t("save")}
          </Button>
          {trigger?.configured && (
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void send("DELETE")}>
              {t("remove")}
            </Button>
          )}
        </div>
      </form>

      {trigger?.lastError ? (
        <p role="status" className="text-xs text-destructive">{t("lastError", { error: trigger.lastError })}</p>
      ) : trigger?.lastFiredAt ? (
        <p role="status" className="text-xs text-muted-foreground">{t("lastFired", { date: new Date(trigger.lastFiredAt).toLocaleString(locale) })}</p>
      ) : null}
      <p className="text-xs text-muted-foreground">{t("caution")}</p>
    </div>
  );
}

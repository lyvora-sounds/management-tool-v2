"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, ChevronDown, ChevronRight, Copy, Loader2, Send, Square, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/apiClient";
import { copyToClipboard } from "@/lib/copyText";
import { AGENT_RUN_CHANGED_EVENT } from "../TaskComments/TaskComments.constants";
import { cn } from "@/lib/utils";
import {
  QUEUE_PROMPT,
  RUN_POLL_MS,
  canAnswerRun,
  canStopRun,
  hasOpenRun,
  isRunOver,
  reportedSteps,
  runToShow,
  runTone,
  type ApiAgentRun,
  type RunTone,
} from "@/lib/agents";

const TONE_CLASS: Record<RunTone, string> = {
  working: "border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-200",
  waiting: "border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200",
  done: "border-emerald-600/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200",
  stopped: "border-border bg-muted text-muted-foreground",
  failed: "border-destructive/40 bg-destructive/10 text-destructive",
  quiet: "border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200",
};

const STATUS_KEYS = {
  created: "statusCreated",
  in_progress: "statusInProgress",
  awaiting: "statusAwaiting",
  completed: "statusCompleted",
  stopping: "statusStopping",
  stopped: "statusStopped",
  failed: "statusFailed",
  stale: "statusStale",
} as const;
const STEP_KEYS = {
  thought: "stepThought",
  action: "stepAction",
  response: "stepResponse",
  elicitation: "stepElicitation",
  error: "stepError",
  prompt: "stepPrompt",
} as const;

/**
 * What the AI connected as an agent is doing on this ticket (KI-00100): its status, the steps it reported, a Stop
 * button, and a box to answer when it asks something. Nothing is drawn for a ticket no agent has worked on. While a
 * run is not over the screen looks at it again every few seconds; once it is over, it stops. `reloadKey` is whatever
 * can start or end a run from this very screen (the assignee): when it changes, the runs are read again.
 */
export function TaskAgentRuns({ taskId, canEdit, reloadKey = null }: { taskId: string; canEdit: boolean; reloadKey?: string | null }) {
  const t = useTranslations("agents");
  const [runs, setRuns] = useState<ApiAgentRun[]>([]);
  const [showSteps, setShowSteps] = useState<boolean | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const stamp = (latest.current += 1);
    try {
      const res = await apiFetch(`/api/tasks/${taskId}/runs`, { cache: "no-store" });
      if (!res.ok || stamp !== latest.current) return;
      const data = (await res.json()) as unknown;
      if (Array.isArray(data)) setRuns(data as ApiAgentRun[]);
    } catch {
      // The ticket works without it.
    }
  }, [taskId]);

  useEffect(() => {
    setRuns([]);
    setShowSteps(null);
    setAnswer("");
  }, [taskId]);

  // The assignee is changed first on screen and then saved, so the run may not exist yet: look again a moment later.
  useEffect(() => {
    const now = setTimeout(() => void load(), 0);
    const later = setTimeout(() => void load(), 1500);
    return () => {
      clearTimeout(now);
      clearTimeout(later);
    };
  }, [taskId, reloadKey, load]);

  const open = hasOpenRun(runs);
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => void load(), RUN_POLL_MS);
    return () => clearInterval(timer);
  }, [open, load]);

  const run = runToShow(runs);
  // Tell the stream next to it when what the agent did changed, but not for the first thing we read.
  const signature = run ? `${run.id}:${run.status}:${run.activities.length}` : "";
  const seen = useRef<string | null>(null);
  useEffect(() => {
    seen.current = null;
  }, [taskId]);
  useEffect(() => {
    if (!signature) return;
    if (seen.current !== null && seen.current !== signature) window.dispatchEvent(new Event(AGENT_RUN_CHANGED_EVENT));
    seen.current = signature;
  }, [signature]);
  if (!run) return null;

  const status = run.status;
  const tone = runTone(status);
  const steps = reportedSteps(run);
  const stepsShown = showSteps ?? !isRunOver(status);
  const agent = run.agent.name;

  async function stop() {
    if (!run) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/runs/${run.id}/stop`, { method: "POST" });
      if (!res.ok && res.status !== 409) throw new Error("stop");
      toast.success(t("stopped"));
      await load();
    } catch {
      toast.error(t("stopFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (!run || !answer.trim()) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/runs/${run.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: answer.trim() }),
      });
      if (!res.ok) throw new Error("reply");
      setAnswer("");
      toast.success(t("sent"));
      await load();
    } catch {
      toast.error(t("sendFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function copyPrompt() {
    if (await copyToClipboard(QUEUE_PROMPT)) toast.success(t("copied"));
    else toast.error(t("copyFailed"));
  }

  return (
    <section aria-labelledby="task-agent-runs" className="flex flex-col gap-2 rounded-xl border bg-card p-3" data-testid="task-agent-runs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Bot size={14} className="text-violet-600 dark:text-violet-300" aria-hidden />
          <h3 id="task-agent-runs" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("runsTitle")}
          </h3>
        </div>
        {canEdit && canStopRun(status) ? (
          <Button type="button" variant="outline" size="xs" className="rounded-lg" disabled={busy} onClick={() => void stop()}>
            {busy ? <Loader2 size={12} className="animate-spin" /> : <Square size={12} />}
            {t("stop")}
          </Button>
        ) : null}
      </div>

      <p className={cn("w-fit rounded-md border px-2 py-1 text-xs font-medium", TONE_CLASS[tone])} data-testid="agent-run-status" data-status={status}>
        {t(STATUS_KEYS[status as keyof typeof STATUS_KEYS] ?? "statusInProgress", { agent })}
      </p>

      {run.wakeError ? (
        <p role="alert" className="text-xs text-destructive" data-testid="agent-run-wake-error">
          {t("wakeFailed", { error: run.wakeError })}
        </p>
      ) : null}
      {run.sessionUrl ? (
        <a href={run.sessionUrl} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-xs font-medium text-primary underline underline-offset-2">
          {t("openSession")}
          <ExternalLink size={12} aria-hidden />
        </a>
      ) : null}

      {status === "created" && !run.sessionUrl ? (
        <div className="space-y-1 text-xs text-muted-foreground" data-testid="agent-run-start-hint">
          <p>{t("startHint")}</p>
          <div className="flex items-start gap-2">
            <code className="min-w-0 flex-1 rounded-md bg-muted px-2 py-1.5 text-xs leading-snug text-foreground">{QUEUE_PROMPT}</code>
            <Button type="button" variant="ghost" size="icon-xs" aria-label={t("copy")} onClick={() => void copyPrompt()}>
              <Copy size={12} />
            </Button>
          </div>
        </div>
      ) : null}
      {status === "stale" ? <p className="text-xs text-muted-foreground">{t("staleHint")}</p> : null}

      {steps.length > 0 ? (
        <div>
          <button
            type="button"
            onClick={() => setShowSteps(!stepsShown)}
            aria-expanded={stepsShown}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            {stepsShown ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            {stepsShown ? t("hideSteps") : t("showSteps")} · {t("steps", { count: steps.length })}
          </button>
          {stepsShown ? (
            <ol className="mt-1.5 space-y-1.5" data-testid="agent-run-steps">
              {steps.map((step) => (
                <li key={step.id} className="flex gap-2 text-xs">
                  <span className="w-20 shrink-0 font-medium text-muted-foreground">{t(STEP_KEYS[step.type as keyof typeof STEP_KEYS] ?? "stepAction")}</span>
                  <span className={cn("min-w-0 whitespace-pre-wrap wrap-break-word", step.type === "thought" || step.type === "action" ? "text-muted-foreground" : "text-foreground")}>
                    {step.text}
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}

      {canEdit && canAnswerRun(status) ? (
        <div className="flex flex-col gap-1.5" data-testid="agent-run-reply">
          <label htmlFor="agent-run-answer" className="text-xs font-medium">
            {t("replyLabel", { agent })}
          </label>
          <Textarea id="agent-run-answer" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder={t("replyPlaceholder")} rows={2} className="text-sm" />
          <Button type="button" size="sm" className="w-fit gap-1.5" disabled={busy || !answer.trim()} onClick={() => void send()}>
            <Send size={13} />
            {t("send")}
          </Button>
        </div>
      ) : null}

      {!canEdit && !isRunOver(status) ? <p className="text-xs text-muted-foreground">{t("viewOnly")}</p> : null}
    </section>
  );
}

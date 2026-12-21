"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, CheckCircle2, CircleAlert, ExternalLink, Loader2, Square, Terminal, Wrench } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/apiClient";
import { CLAUDE_RUN_EVENT, centsToDollars, isRunActive, type ClaudeRun, type ClaudeRunStep } from "@/lib/claudeAgent";
import { useClaudeAvailability } from "@/hooks/useClaudeAvailability";
import { cn } from "@/lib/utils";

const POLL_ACTIVE_MS = 3_000;
const POLL_WATCH_MS = 4_000;
/** After something outside the card starts a run (assigning, an @Claude comment) the card looks for it for this long. */
const WATCH_FOR_MS = 90_000;

async function failure(response: Response, fallback: string) {
  try {
    const data = (await response.json()) as { message?: unknown };
    return typeof data.message === "string" ? data.message : fallback;
  } catch {
    return fallback;
  }
}

function Step({ step }: { step: ClaudeRunStep }) {
  if (step.kind === "message") return <p className="whitespace-pre-wrap break-words text-sm">{step.title}</p>;
  if (step.kind === "user") return <p className="whitespace-pre-wrap break-words text-xs italic text-muted-foreground">{step.title}</p>;
  if (step.kind === "command") {
    return (
      <p className="flex items-start gap-1.5 rounded-md bg-muted px-2 py-1 font-mono text-xs">
        <Terminal size={12} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 break-all">{step.title}</span>
      </p>
    );
  }
  if (step.kind === "tool") {
    return (
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Wrench size={12} className="mt-0.5 shrink-0" aria-hidden />
        <span className="min-w-0 break-all font-mono">{step.title}</span>
      </p>
    );
  }
  const body = step.detail && step.detail !== step.title ? step.detail : null;
  return (
    <details className={cn("text-xs", step.isError ? "text-destructive" : "text-muted-foreground")}>
      <summary className={cn("truncate font-mono", body ? "cursor-pointer" : "list-none")}>{step.title}</summary>
      {body ? <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-2 font-mono">{body}</pre> : null}
    </details>
  );
}

/**
 * Claude working on the ticket, inside its thread: start a run, watch the steps arrive, stop it, and see where it ended
 * (with the pull request). The card asks for the run every few seconds while it is going; that is what moves it forward.
 */
export function TaskClaudeRuns({ taskId, boardId, canEdit }: { taskId: string; boardId: string; canEdit: boolean }) {
  const t = useTranslations("claude");
  const availability = useClaudeAvailability(boardId);
  const [runs, setRuns] = useState<ClaudeRun[] | null>(null);
  const [instruction, setInstruction] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [busy, setBusy] = useState(false);
  const [watchUntil, setWatchUntil] = useState(0);
  const [, setTick] = useState(0);
  const stepsRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const response = await apiFetch(`/api/tasks/${taskId}/claude-runs`, { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { runs: ClaudeRun[] };
      setRuns(data.runs);
    } catch {
      /* the next tick asks again */
    }
  }, [taskId]);

  useEffect(() => {
    setRuns(null);
    void load();
  }, [load]);

  useEffect(() => {
    const onStarted = () => {
      setWatchUntil(Date.now() + WATCH_FOR_MS);
      void load();
    };
    window.addEventListener(CLAUDE_RUN_EVENT, onStarted);
    return () => window.removeEventListener(CLAUDE_RUN_EVENT, onStarted);
  }, [load]);

  const latest = runs?.[0] ?? null;
  const active = latest ? isRunActive(latest.status) : false;
  const watching = watchUntil > Date.now();

  useEffect(() => {
    if (!active && !watching) return;
    const timer = setInterval(() => {
      void load();
      setTick((n) => n + 1);
    }, active ? POLL_ACTIVE_MS : POLL_WATCH_MS);
    return () => clearInterval(timer);
  }, [active, watching, load]);

  const stepCount = latest?.steps.length ?? 0;
  useEffect(() => {
    const el = stepsRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [stepCount]);

  const start = async () => {
    setBusy(true);
    try {
      const response = await apiFetch(`/api/tasks/${taskId}/claude-runs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction: instruction.trim() }),
      });
      if (!response.ok) {
        toast.error(await failure(response, t("startError")));
        return;
      }
      setInstruction("");
      await load();
    } catch {
      toast.error(t("startError"));
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    if (!latest) return;
    setBusy(true);
    try {
      const response = await apiFetch(`/api/claude-runs/${latest.id}/stop`, { method: "POST" });
      if (!response.ok) toast.error(await failure(response, t("stopError")));
      await load();
    } catch {
      toast.error(t("stopError"));
    } finally {
      setBusy(false);
    }
  };

  const sendFollowUp = async () => {
    if (!latest || !followUp.trim()) return;
    setBusy(true);
    try {
      const response = await apiFetch(`/api/claude-runs/${latest.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: followUp.trim() }),
      });
      if (!response.ok) {
        toast.error(await failure(response, t("followUpError")));
        return;
      }
      setFollowUp("");
      await load();
    } catch {
      toast.error(t("followUpError"));
    } finally {
      setBusy(false);
    }
  };

  const canStart = canEdit && availability?.available === true && !active;
  if (!latest && !canStart) return null;

  const Icon = !latest ? Bot : active ? Loader2 : latest.status === "completed" ? CheckCircle2 : CircleAlert;
  const older = (runs ?? []).slice(1);

  return (
    <section aria-label={t("cardLabel")} className="mb-2 space-y-2 rounded-xl border border-violet-400/30 bg-violet-500/5 p-3" data-testid="claude-card">
      <div className="flex items-center gap-2">
        <Icon size={15} className={cn("shrink-0 text-violet-600 dark:text-violet-300", active && "animate-spin")} aria-hidden />
        <span className="text-sm font-semibold">{t("name")}</span>
        {latest ? <span className="rounded-full bg-foreground/5 px-2 py-0.5 text-xs text-muted-foreground">{t(`status.${latest.status}`)}</span> : null}
        {latest ? (
          <span className="ml-auto text-xs tabular-nums text-muted-foreground" title={t("costHint")}>
            {centsToDollars(latest.costCents)} / {centsToDollars(latest.budgetCents)}
          </span>
        ) : null}
      </div>

      {latest ? (
        <>
          <div ref={stepsRef} className="max-h-72 space-y-1.5 overflow-y-auto pr-1" aria-live="polite">
            {latest.steps.length === 0 ? <p className="text-xs text-muted-foreground">{t("waiting")}</p> : null}
            {latest.steps.map((step) => (
              <Step key={step.id} step={step} />
            ))}
          </div>

          {latest.error ? <p className="text-xs text-destructive">{latest.error}</p> : null}
          {latest.prUrl ? (
            <a href={latest.prUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              <ExternalLink size={12} aria-hidden />
              {t("pullRequest")}
            </a>
          ) : latest.status === "completed" && latest.prError ? (
            <p className="text-xs text-muted-foreground">{t("noPullRequest", { reason: latest.prError })}</p>
          ) : null}

          {active && canEdit ? (
            <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5" disabled={busy} onClick={() => void stop()}>
              <Square size={12} aria-hidden />
              {t("stop")}
            </Button>
          ) : null}

          {latest.status === "completed" && canEdit ? (
            <div className="flex gap-2">
              <Textarea
                rows={1}
                className="min-h-8 flex-1 resize-none text-xs"
                placeholder={t("followUpPlaceholder")}
                aria-label={t("followUpPlaceholder")}
                value={followUp}
                disabled={busy}
                onChange={(event) => setFollowUp(event.target.value)}
              />
              <Button type="button" size="sm" className="h-8" disabled={busy || !followUp.trim()} onClick={() => void sendFollowUp()}>
                {t("send")}
              </Button>
            </div>
          ) : null}
        </>
      ) : null}

      {canStart ? (
        <div className="space-y-2">
          <Textarea
            rows={2}
            className="resize-none text-xs"
            placeholder={t("instructionPlaceholder")}
            aria-label={t("instructionPlaceholder")}
            maxLength={4000}
            value={instruction}
            disabled={busy}
            onChange={(event) => setInstruction(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" className="h-8" disabled={busy} onClick={() => void start()}>
              {busy ? <Loader2 className="animate-spin" size={14} /> : <Bot size={14} aria-hidden />}
              {latest ? t("runAgain") : t("run")}
            </Button>
            {availability?.repository ? <span className="text-xs text-muted-foreground">{t("works", { repository: availability.repository.name })}</span> : null}
          </div>
        </div>
      ) : null}

      {older.length > 0 ? (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">{t("previousRuns", { count: older.length })}</summary>
          <ul className="mt-1 space-y-1">
            {older.map((run) => (
              <li key={run.id} className="flex flex-wrap items-center gap-2">
                <span>{t(`status.${run.status}`)}</span>
                <span className="tabular-nums">{centsToDollars(run.costCents)}</span>
                {run.prUrl ? (
                  <a href={run.prUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                    {t("pullRequest")}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

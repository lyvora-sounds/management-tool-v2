"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { RefreshCw, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import { dismissSummary, isSummaryDismissed, readSummaryEnabled, subscribeSummary } from "@/lib/kikiSummary";
import { cn } from "@/lib/utils";
import { ActivateKikiDialog } from "@/components/Kiki/ActivateKikiDialog";

type Kind = "propose_subtasks" | "answer_comment" | "suggest_priority";
type Summary = { text: string; kinds: Kind[]; stale: boolean };
type State = { taskId: string; status: "loading" } | { taskId: string; status: "hidden" } | { taskId: string; status: "no_key" } | ({ taskId: string; status: "shown" } & Summary);

const KINDS: readonly string[] = ["propose_subtasks", "answer_comment", "suggest_priority"];

/**
 * Where the ticket stands, in a sentence from Kiki, with the next steps as chips. It is a help, not a feature people
 * depend on: it loads after the ticket is drawn, and no key, an error or an empty answer hides it without a message.
 * A chip only fills the comment box (`onAsk`); nothing changes the ticket from here.
 */
export function KikiSummaryCard({ taskId, canAsk, onAsk }: { taskId: string; canAsk: boolean; onAsk: (kind: Kind) => void }) {
  const t = useTranslations("task");
  const enabled = useSyncExternalStore(subscribeSummary, readSummaryEnabled, () => true);
  const dismissed = useSyncExternalStore(subscribeSummary, () => isSummaryDismissed(taskId), () => false);
  const [state, setState] = useState<State>({ taskId, status: "loading" });
  const [reload, setReload] = useState(0);
  const [activating, setActivating] = useState(false);

  // A different ticket starts from nothing, so the previous one's sentence is never shown under the new title.
  if (state.taskId !== taskId) setState({ taskId, status: "loading" });

  useEffect(() => {
    if (!enabled || dismissed) return;
    let cancelled = false;
    apiFetch(`/api/tasks/${taskId}/summary`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { text?: string | null; suggestions?: { kind: string }[]; stale?: boolean; reason?: string } | null) => {
        if (cancelled) return;
        if (data?.reason === "no_key") return setState({ taskId, status: "no_key" });
        if (!data || typeof data.text !== "string" || !data.text.trim()) return setState({ taskId, status: "hidden" });
        const kinds = (data.suggestions ?? []).map((s) => s.kind).filter((k): k is Kind => KINDS.includes(k));
        setState({ taskId, status: "shown", text: data.text, kinds: [...new Set(kinds)], stale: data.stale === true });
      })
      .catch(() => {
        if (!cancelled) setState({ taskId, status: "hidden" });
      });
    return () => {
      cancelled = true;
    };
  }, [taskId, enabled, dismissed, reload]);

  if (!enabled || dismissed || state.taskId !== taskId || state.status === "hidden") return null;

  const label = t("summaryLabel");
  if (state.status === "no_key") {
    // Only people who can use Kiki on this ticket are offered to turn it on; for everyone else it stays out of the way.
    if (!canAsk) return null;
    return (
      <section aria-label={label} className="flex items-center gap-2 rounded-lg border border-violet-500/20 bg-violet-500/5 px-3 py-2.5" data-testid="kiki-summary-no-key">
        <Sparkles size={14} className="shrink-0 text-violet-600 dark:text-violet-300" aria-hidden />
        <p className="min-w-0 flex-1 text-sm leading-snug text-muted-foreground">{t("summaryNoKey")}</p>
        <button
          type="button"
          onClick={() => setActivating(true)}
          className="shrink-0 rounded-full border border-violet-500/30 bg-background px-2.5 py-0.5 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-500/15 dark:text-violet-300"
        >
          {t("summaryTurnOn")}
        </button>
        <button
          type="button"
          onClick={() => dismissSummary(taskId)}
          title={t("summaryDismiss")}
          aria-label={t("summaryDismiss")}
          className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-violet-500/15 hover:text-foreground"
        >
          <X size={13} aria-hidden />
        </button>
        <ActivateKikiDialog
          open={activating}
          onOpenChange={setActivating}
          onActivated={() => {
            setState({ taskId, status: "loading" });
            setReload((n) => n + 1);
          }}
        />
      </section>
    );
  }
  if (state.status === "loading") {
    return (
      <div role="status" aria-label={label} className="flex items-center gap-2 rounded-lg border border-violet-500/15 bg-violet-500/5 px-3 py-2.5">
        <Sparkles size={14} className="shrink-0 text-violet-600 dark:text-violet-300" aria-hidden />
        <span className="h-3 w-2/3 animate-pulse rounded bg-violet-500/15" />
      </div>
    );
  }

  const chips: Record<Kind, string> = {
    propose_subtasks: t("kikiChipSubtasks"),
    answer_comment: t("kikiChipReply"),
    suggest_priority: t("kikiChipPriority"),
  };

  return (
    <section aria-label={label} className="flex flex-col gap-2 rounded-lg border border-violet-500/20 bg-violet-500/5 px-3 py-2.5">
      <div className="flex items-start gap-2">
        <Sparkles size={14} className="mt-0.5 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden />
        <p className={cn("min-w-0 flex-1 break-words text-sm leading-snug", state.stale && "text-muted-foreground")}>
          {state.text}
          {state.stale && <span className="sr-only"> {t("summaryStale")}</span>}
        </p>
        {state.stale && (
          <button
            type="button"
            onClick={() => {
              setState({ taskId, status: "loading" });
              setReload((n) => n + 1);
            }}
            title={t("summaryRefresh")}
            aria-label={t("summaryRefresh")}
            className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-violet-500/15 hover:text-foreground"
          >
            <RefreshCw size={13} aria-hidden />
          </button>
        )}
        <button
          type="button"
          onClick={() => dismissSummary(taskId)}
          title={t("summaryDismiss")}
          aria-label={t("summaryDismiss")}
          className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-violet-500/15 hover:text-foreground"
        >
          <X size={13} aria-hidden />
        </button>
      </div>
      {canAsk && state.kinds.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pl-6">
          {state.kinds.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => onAsk(kind)}
              className="rounded-full border border-violet-500/30 bg-background px-2.5 py-0.5 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-500/15 dark:text-violet-300"
            >
              {chips[kind]}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

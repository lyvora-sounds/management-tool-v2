"use client";

import { useState } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { RelationSuggestion, TicketRelation } from "@/lib/ticketRelations";
import { useBoardRelations } from "./BoardRelations";

type Props = {
  items: readonly RelationSuggestion[];
  /** The ticket being looked at: its rows read "would block X" or "would be blocked by X" instead of "A blocks B". */
  viewpoint?: string;
  onOpenTicket: (taskId: string) => void;
  /** The relation the API created, as the ticket in `viewpoint` reads it. */
  onAccepted?: (relation: TicketRelation) => void;
};

/** What Kiki proposes, each with its reason and two buttons: accept (it becomes a normal relation) or dismiss. */
export function RelationSuggestionList({ items, viewpoint, onOpenTicket, onAccepted }: Props) {
  const t = useTranslations("relationSuggestions");
  const { accept, dismiss } = useBoardRelations();
  const [busy, setBusy] = useState<RelationSuggestion | null>(null);

  const run = async (suggestion: RelationSuggestion, action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(suggestion);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  };

  const ticket = (task: RelationSuggestion["from"]) => (
    <button type="button" onClick={() => onOpenTicket(task.id)} title={task.title} className="inline-flex max-w-full cursor-pointer items-baseline gap-1 underline-offset-2 hover:underline">
      <span className="shrink-0 font-mono text-xs">{task.key}</span>
      <span className="min-w-0 max-w-56 truncate">{task.title}</span>
    </button>
  );

  return (
    <ul role="list" className="flex flex-col gap-1.5" data-testid="relation-suggestions">
      {items.map((suggestion) => {
        const { from, to, reason } = suggestion;
        const names = { from: from.key, to: to.key };
        return (
          <li key={`${from.id}>${to.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-dashed bg-muted/30 px-2.5 py-1.5 text-sm" data-testid="relation-suggestion">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-baseline gap-x-1.5">
                <Sparkles size={12} aria-hidden className="shrink-0 self-center text-primary" />
                {viewpoint === from.id ? (
                  <>
                    <span className="text-muted-foreground">{t("blocksLine")}</span>
                    {ticket(to)}
                  </>
                ) : viewpoint === to.id ? (
                  <>
                    <span className="text-muted-foreground">{t("blockedByLine")}</span>
                    {ticket(from)}
                  </>
                ) : (
                  <>
                    {ticket(from)}
                    <span className="text-muted-foreground">→</span>
                    {ticket(to)}
                    <span className="sr-only">{t("line", names)}</span>
                  </>
                )}
              </span>
              <span className="text-xs text-muted-foreground">{reason}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={busy !== null}
                aria-label={t("acceptLabel", names)}
                onClick={() => void run(suggestion, async () => {
                    const relation = await accept(suggestion, viewpoint);
                    if (relation) onAccepted?.(relation);
                  })}
                className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md border bg-card px-2 text-xs font-medium transition-colors hover:bg-muted disabled:opacity-60 pointer-coarse:min-h-11"
              >
                <Check size={12} aria-hidden />
                {t("accept")}
              </button>
              <button
                type="button"
                disabled={busy !== null}
                aria-label={t("dismissLabel", names)}
                onClick={() => void run(suggestion, () => dismiss(suggestion))}
                className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted disabled:opacity-60 pointer-coarse:min-h-11"
              >
                <X size={12} aria-hidden />
                {t("dismiss")}
              </button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

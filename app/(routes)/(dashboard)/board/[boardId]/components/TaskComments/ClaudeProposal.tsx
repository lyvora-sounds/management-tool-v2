"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { apiFetch } from "@/lib/apiClient";
import { CLAUDE_APPLIED_EVENT, type ClaudeAppliedDetail, type ClaudeProposal as Proposal } from "@/lib/claudeAgent";
import { formatTicketDescriptionHtml } from "@/lib/ticketDescriptionHtml";

function Row({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-2 py-1 text-sm">
      <Checkbox className="mt-0.5" checked={checked} disabled={disabled} onCheckedChange={(value) => onChange(value === true)} />
      <span className="min-w-0 break-words">{label}</span>
    </label>
  );
}

/** What Claude suggests changing. Nothing changes until a person applies it, with their own rights. */
export function ClaudeProposal({ taskId, proposal, canEdit, onDecided }: { taskId: string; proposal: Proposal; canEdit: boolean; onDecided: () => void }) {
  const t = useTranslations("claude.proposal");
  // What is left out: everything starts chosen.
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const pending = proposal.status === "pending";
  const locked = !canEdit || !pending || busy;

  const on = (key: string) => !skipped.has(key);
  const set = (key: string) => (checked: boolean) =>
    setSkipped((current) => {
      const next = new Set(current);
      if (checked) next.delete(key);
      else next.add(key);
      return next;
    });
  const chosen = (prefix: string, items: unknown[]) => items.flatMap((_, index) => (on(`${prefix}${index}`) ? [index] : []));
  const selection = { description: Boolean(proposal.description) && on("description"), subtasks: chosen("s", proposal.subtasks), tickets: chosen("t", proposal.tickets) };
  const empty = !selection.description && selection.subtasks.length === 0 && selection.tickets.length === 0;

  const decide = async (action: "apply" | "dismiss") => {
    setBusy(true);
    try {
      const response = await apiFetch(`/api/claude-proposals/${proposal.id}/${action}`, {
        method: "POST",
        ...(action === "apply" ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(selection) } : {}),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        toast.error(body?.error?.message ?? t("error"));
      } else if (action === "apply") {
        const detail: ClaudeAppliedDetail = {
          taskId,
          description: selection.description ? proposal.description : null,
          subtasks: selection.subtasks.length > 0,
          tickets: selection.tickets.length > 0,
        };
        window.dispatchEvent(new CustomEvent(CLAUDE_APPLIED_EVENT, { detail }));
        toast.success(t("applied"));
      }
    } catch {
      toast.error(t("error"));
    } finally {
      setBusy(false);
      onDecided();
    }
  };

  return (
    <section aria-label={t("title")} className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <p className="text-xs font-semibold">{t("title")}</p>

      {proposal.description ? (
        <div>
          <Row label={t("description")} checked={on("description")} disabled={locked} onChange={set("description")} />
          <div
            className="prose prose-sm dark:prose-invert mt-1 max-h-56 max-w-none overflow-y-auto rounded-md border bg-card px-3 py-2 text-sm"
            dangerouslySetInnerHTML={{ __html: formatTicketDescriptionHtml(proposal.description) }}
          />
        </div>
      ) : null}

      {proposal.subtasks.length > 0 ? (
        <fieldset>
          <legend className="text-xs text-muted-foreground">{t("subtasks")}</legend>
          {proposal.subtasks.map((title, index) => (
            <Row key={index} label={title} checked={on(`s${index}`)} disabled={locked} onChange={set(`s${index}`)} />
          ))}
        </fieldset>
      ) : null}

      {proposal.tickets.length > 0 ? (
        <fieldset>
          <legend className="text-xs text-muted-foreground">{t("tickets")}</legend>
          {proposal.tickets.map((ticket, index) => (
            <Row key={index} label={ticket.title} checked={on(`t${index}`)} disabled={locked} onChange={set(`t${index}`)} />
          ))}
        </fieldset>
      ) : null}

      {!pending ? <p className="text-xs text-muted-foreground">{t(proposal.status === "applied" ? "wasApplied" : "wasDismissed")}</p> : null}
      {pending && canEdit ? (
        <div className="flex gap-2">
          <Button size="sm" disabled={busy || empty} onClick={() => void decide("apply")}>
            {t("apply")}
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void decide("dismiss")}>
            {t("dismiss")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

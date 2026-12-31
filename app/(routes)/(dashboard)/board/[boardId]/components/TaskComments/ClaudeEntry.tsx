"use client";

import { useState } from "react";
import { FileText, GitPullRequest, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { MessageResponse } from "@/components/ai-elements/message";
import { apiFetch } from "@/lib/apiClient";
import { centsToDollars, type ClaudeRunFile, type ClaudeTurn, type NewConversation } from "@/lib/claudeAgent";
import { looksInline, showAttachment } from "@/lib/openAttachment";
import { ClaudeProposal } from "./ClaudeProposal";
import { ClaudeRunChanges } from "./ClaudeRunChanges";
import { ClaudeTrace } from "./ClaudeTrace";

/** Claude's text. Code blocks lose the second frame and the empty bar the library draws around them. */
export function ClaudeText({ children }: { children: string }) {
  return (
    <MessageResponse
      className="text-sm leading-relaxed [&_[data-streamdown=code-block]]:my-3 [&_[data-streamdown=code-block]]:gap-0 [&_[data-streamdown=code-block]]:rounded-lg [&_[data-streamdown=code-block]]:border [&_[data-streamdown=code-block]]:bg-muted/40 [&_[data-streamdown=code-block]]:p-0 [&_[data-streamdown=code-block-body]]:border-0 [&_[data-streamdown=code-block-body]]:bg-transparent [&_[data-streamdown=code-block-body]]:p-3 [&_[data-streamdown=code-block-header]]:hidden"
      controls={false}
      lineNumbers={false}
    >
      {children}
    </MessageResponse>
  );
}

/** The documents an answer delivered. One taken off the ticket is still named, but cannot be opened. */
function ClaudeFiles({ taskId, files }: { taskId: string; files: ClaudeRunFile[] }) {
  const t = useTranslations("claude");
  if (files.length === 0) return null;

  // Read through the API with the session token, as the ticket's attachments are; the tab is opened on the click.
  const open = async (file: ClaudeRunFile) => {
    const tab = looksInline(file.filename) ? window.open("", "_blank") : null;
    try {
      const response = await apiFetch(`/api/tasks/${taskId}/attachments/${file.attachmentId}/download`);
      if (!(await showAttachment(response, file.filename, tab))) throw new Error(String(response.status));
    } catch {
      tab?.close();
      toast.error(t("fileOpenError"));
    }
  };

  return (
    <ul className="flex flex-wrap gap-2" aria-label={t("filesLabel")}>
      {files.map((file) => (
        <li key={file.id} className="min-w-0">
          <button
            type="button"
            disabled={!file.attachmentId}
            onClick={() => void open(file)}
            title={file.attachmentId ? file.filename : t("fileRemoved")}
            className="inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors hover:bg-muted disabled:cursor-default disabled:text-muted-foreground disabled:line-through disabled:hover:bg-transparent pointer-coarse:h-11"
          >
            <FileText size={13} className="shrink-0" aria-hidden />
            <span className="truncate">{file.filename}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** One answer of Claude in the ticket's thread: what it did (closed), what it said, and what came out of it. */
export function ClaudeEntry({ turn, time, showChanges, canEdit, onStopped }: { turn: ClaudeTurn & { newConversation?: NewConversation | null }; time: string; showChanges: boolean; canEdit: boolean; onStopped: () => void }) {
  const t = useTranslations("claude");
  const [stopping, setStopping] = useState(false);
  const { run, active, last } = turn;

  const stop = async () => {
    setStopping(true);
    try {
      const response = await apiFetch(`/api/claude-runs/${run.id}/stop`, { method: "POST" });
      if (!response.ok) toast.error(t("stopError"));
    } catch {
      toast.error(t("stopError"));
    } finally {
      setStopping(false);
      onStopped();
    }
  };

  const problem = last && !active && run.status !== "completed" ? (run.error ?? t(`status.${run.status}`)) : null;
  const cost = run.costCents > 0 ? centsToDollars(run.costCents) : active ? null : t("costUnderCent");

  return (
    <article aria-label={t("cardLabel")} className="min-w-0 rounded-xl border bg-card px-4 py-3" data-testid="claude-entry" aria-busy={active}>
      <header className="mb-2 flex items-center gap-2 text-xs">
        <span className="text-sm font-semibold">{t("name")}</span>
        <span className="text-muted-foreground">{active ? t("status.running") : time}</span>
        <span className="ml-auto flex items-center gap-2 text-muted-foreground">
          {last && cost ? <span className="tabular-nums" title={t("costHint", { budget: centsToDollars(run.budgetCents) })}>{cost}</span> : null}
          {active && canEdit ? (
            <button
              type="button"
              disabled={stopping}
              onClick={() => void stop()}
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50 pointer-coarse:h-11"
            >
              <Square size={10} fill="currentColor" aria-hidden />
              {t("stop")}
            </button>
          ) : null}
        </span>
      </header>

      <div className="space-y-3">
        {turn.newConversation ? <p className="text-xs text-muted-foreground">{t(`newConversation.${turn.newConversation}`)}</p> : null}
        <ClaudeTrace rows={turn.trace} active={active} />
        {turn.answer ? <ClaudeText>{turn.answer}</ClaudeText> : null}
        <ClaudeFiles taskId={run.taskId} files={turn.files} />
        {last
          ? (run.proposals ?? []).map((proposal) => (
              <ClaudeProposal key={proposal.id} taskId={run.taskId} proposal={proposal} canEdit={canEdit} onDecided={onStopped} />
            ))
          : null}
        {problem ? <p className="text-sm text-destructive">{problem}</p> : null}
        {last && !active && run.prError ? <p className="text-xs text-muted-foreground">{t("noPullRequest", { reason: run.prError })}</p> : null}
        {last && !active && run.prUrl ? (
          <a
            href={run.prUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors hover:bg-muted pointer-coarse:h-11"
          >
            <GitPullRequest size={13} className="text-emerald-600 dark:text-emerald-400" aria-hidden />
            {t("pullRequestNumber", { number: run.prUrl.split("/").pop() ?? "" })}
          </a>
        ) : null}
        {showChanges ? <ClaudeRunChanges key={`${run.id}:${run.finishedAt}`} runId={run.id} /> : null}
      </div>
    </article>
  );
}

"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ExternalLink, FileCode2, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { apiFetch } from "@/lib/apiClient";
import { parseUnifiedPatch } from "@/lib/diffPatch";
import type { ClaudeRunDiff } from "@/lib/claudeAgent";
import { cn } from "@/lib/utils";

type ChangedFile = ClaudeRunDiff["files"][number];

const STATUS_STYLE: Record<string, string> = {
  added: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  removed: "bg-red-500/15 text-red-700 dark:text-red-300",
  renamed: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
};

const ROW_STYLE = {
  add: "bg-emerald-500/12 text-emerald-900 dark:text-emerald-200",
  del: "bg-red-500/12 text-red-900 dark:text-red-200",
  context: "text-muted-foreground",
  note: "italic text-muted-foreground",
} as const;
const SIGN = { add: "+", del: "-", context: " ", note: "" } as const;

/** One file's diff: line numbers, removed lines in red and added lines in green. */
export function FileDiff({ file, defaultOpen }: { file: ChangedFile; defaultOpen: boolean }) {
  const t = useTranslations("claude");
  const hunks = file.patch ? parseUnifiedPatch(file.patch) : [];
  return (
    <Collapsible defaultOpen={defaultOpen} className="overflow-hidden rounded-lg border bg-background" data-testid="file-diff">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-muted/50">
        <FileCode2 size={14} className="shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-mono font-medium">{file.path}</span>
        {STATUS_STYLE[file.status] ? <span className={cn("rounded px-1.5 py-0.5 text-xs font-semibold uppercase", STATUS_STYLE[file.status])}>{t(`fileStatus.${file.status}` as "fileStatus.added")}</span> : null}
        <span className="shrink-0 font-mono tabular-nums text-emerald-600 dark:text-emerald-400">+{file.additions}</span>
        <span className="shrink-0 font-mono tabular-nums text-red-600 dark:text-red-400">−{file.deletions}</span>
        <ChevronDown size={14} className="shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent>
        {hunks.length === 0 ? (
          <p className="border-t px-3 py-2 text-xs text-muted-foreground">{t("noPreview")}</p>
        ) : (
          <div className="overflow-x-auto border-t font-mono text-xs leading-5">
            {hunks.map((hunk, index) => (
              <div key={index}>
                <div className="bg-sky-500/10 px-3 py-0.5 text-sky-700 dark:text-sky-300">{hunk.header}</div>
                {hunk.lines.map((line, i) => (
                  <div key={i} className={cn("flex min-w-max", ROW_STYLE[line.type])} data-line={line.type}>
                    <span aria-hidden className="w-10 shrink-0 select-none pr-2 text-right opacity-60">{line.oldNumber ?? ""}</span>
                    <span aria-hidden className="w-10 shrink-0 select-none pr-2 text-right opacity-60">{line.newNumber ?? ""}</span>
                    <span aria-hidden className="w-4 shrink-0 select-none text-center">{SIGN[line.type]}</span>
                    <span className="whitespace-pre pr-3">{line.text}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

/** What a finished run changed in the code: the files and their diffs, read when the run ended. Mounted once per run (`key`). */
export function ClaudeRunChanges({ runId }: { runId: string }) {
  const t = useTranslations("claude");
  const [diff, setDiff] = useState<ClaudeRunDiff | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/claude-runs/${runId}/diff`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return (await response.json()) as ClaudeRunDiff;
      })
      .then((data) => {
        if (cancelled) return;
        setDiff(data);
        setState("ready");
      })
      .catch(() => {
        if (!cancelled) setState("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [runId]);

  if (state === "loading") {
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 size={12} className="animate-spin" aria-hidden />
        {t("changesLoading")}
      </p>
    );
  }
  if (state === "failed") return <p className="text-xs text-muted-foreground">{t("changesError")}</p>;
  if (!diff || !diff.available || diff.files.length === 0) return null;

  return (
    <section aria-label={t("changes")} className="space-y-2" data-testid="claude-changes">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{t("changesTitle", { count: diff.totalFiles })}</span>
        <span className="font-mono text-xs tabular-nums text-emerald-600 dark:text-emerald-400">+{diff.additions}</span>
        <span className="font-mono text-xs tabular-nums text-red-600 dark:text-red-400">−{diff.deletions}</span>
        {diff.compareUrl ? (
          <a href={diff.compareUrl} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs text-primary hover:underline">
            <ExternalLink size={12} aria-hidden />
            {t("viewOnGithub")}
          </a>
        ) : null}
      </div>
      <div className="space-y-2">
        {diff.files.map((file) => (
          <FileDiff key={file.path} file={file} defaultOpen={diff.files.length <= 3} />
        ))}
      </div>
      {diff.truncated ? <p className="text-xs text-muted-foreground">{t("changesTruncated")}</p> : null}
    </section>
  );
}

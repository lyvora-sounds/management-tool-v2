"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink, FileCode2 } from "lucide-react";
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
    <Collapsible defaultOpen={defaultOpen} data-testid="file-diff">
      <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/50 pointer-coarse:min-h-11">
        <ChevronRight size={13} className="shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-90" aria-hidden />
        <span className="min-w-0 flex-1 truncate [font-family:ui-monospace,SFMono-Regular,Menlo,monospace]" title={file.path}>{file.path}</span>
        {STATUS_STYLE[file.status] ? <span className={cn("rounded px-1.5 py-0.5 text-xs", STATUS_STYLE[file.status])}>{t(`fileStatus.${file.status}` as "fileStatus.added")}</span> : null}
        <Totals additions={file.additions} deletions={file.deletions} />
      </CollapsibleTrigger>
      <CollapsibleContent>
        {hunks.length === 0 ? (
          <p className="border-t px-3 py-2 text-xs text-muted-foreground">{t("noPreview")}</p>
        ) : (
          <div className="max-h-[32rem] overflow-auto border-t [scrollbar-width:thin]">
            {/* As wide as the longest line, so every row keeps its colour when the diff is scrolled sideways. */}
            <div className="w-max min-w-full [font-family:ui-monospace,SFMono-Regular,Menlo,monospace] text-xs leading-5">
              {hunks.map((hunk, index) => (
                <div key={index}>
                  <div className="bg-muted/60 px-3 py-0.5 text-muted-foreground">{hunk.header}</div>
                  {hunk.lines.map((line, i) => (
                    <div key={i} className={cn("flex", ROW_STYLE[line.type])} data-line={line.type}>
                      <span aria-hidden className="min-w-10 shrink-0 select-none pr-2 text-right opacity-50">{line.oldNumber ?? ""}</span>
                      <span aria-hidden className="min-w-10 shrink-0 select-none pr-2 text-right opacity-50">{line.newNumber ?? ""}</span>
                      <span aria-hidden className="w-4 shrink-0 select-none text-center">{SIGN[line.type]}</span>
                      {line.type === "add" || line.type === "del" ? <span className="sr-only">{t(line.type === "add" ? "lineAdded" : "lineRemoved")}</span> : null}
                      <span className="whitespace-pre pr-4">{line.text}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function Totals({ additions, deletions }: { additions: number; deletions: number }) {
  return (
    <span className="flex shrink-0 gap-1.5 [font-family:ui-monospace,SFMono-Regular,Menlo,monospace] text-xs tabular-nums">
      <span className="text-emerald-600 dark:text-emerald-400">+{additions}</span>
      <span className="text-red-600 dark:text-red-400">−{deletions}</span>
    </span>
  );
}

/** What a finished run changed in the code: one line with the totals; opening it shows the files and their diffs. */
export function ClaudeRunChanges({ runId }: { runId: string }) {
  const t = useTranslations("claude");
  const [diff, setDiff] = useState<ClaudeRunDiff | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/claude-runs/${runId}/diff`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return (await response.json()) as ClaudeRunDiff;
      })
      .then((data) => {
        if (!cancelled) setDiff(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [runId]);

  if (failed) return <p className="text-xs text-muted-foreground">{t("changesError")}</p>;
  if (!diff?.available || diff.files.length === 0) return null;

  return (
    <Collapsible className="overflow-hidden rounded-lg border" data-testid="claude-changes">
      <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/50 pointer-coarse:min-h-11">
        <FileCode2 size={14} className="shrink-0 text-muted-foreground" aria-hidden />
        <span className="font-medium">{t("changesTitle", { count: diff.totalFiles })}</span>
        <Totals additions={diff.additions} deletions={diff.deletions} />
        <ChevronDown size={14} className="ml-auto shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-180" aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="divide-y border-t">
          {diff.files.map((file) => (
            <FileDiff key={file.path} file={file} defaultOpen={diff.files.length === 1} />
          ))}
        </div>
        {diff.truncated || diff.compareUrl ? (
          <p className="flex flex-wrap items-center gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
            {diff.truncated ? t("changesTruncated") : null}
            {diff.compareUrl ? (
              <a href={diff.compareUrl} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 hover:text-foreground hover:underline">
                <ExternalLink size={12} aria-hidden />
                {t("viewOnGithub")}
              </a>
            ) : null}
          </p>
        ) : null}
      </CollapsibleContent>
    </Collapsible>
  );
}

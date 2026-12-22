"use client";

import { useState } from "react";
import { ChevronRight, MessageSquareText, Terminal, Wrench } from "lucide-react";
import { useTranslations } from "next-intl";
import { ChainOfThought, ChainOfThoughtContent, ChainOfThoughtHeader, ChainOfThoughtStep } from "@/components/ai-elements/chain-of-thought";
import { Shimmer } from "@/components/ai-elements/shimmer";
import type { TraceRow } from "@/lib/claudeAgent";
import { cn } from "@/lib/utils";

/** Paths like `cd /workspace/repo && git status` say more without the part every command repeats. */
const readable = (command: string) => command.replace(/^cd \/workspace\/\S+ && /, "").split("\n")[0]!;

function WorkRow({ row, running }: { row: Extract<TraceRow, { type: "work" }>; running: boolean }) {
  const t = useTranslations("claude");
  const [open, setOpen] = useState(false);
  const { call, result } = row;
  const failed = result?.isError ?? false;
  const input = call.kind === "tool" || call.detail ? (call.detail ?? "") : "";
  const output = result ? (result.detail ?? result.title) : "";
  const hasMore = Boolean(input || output);
  return (
    <ChainOfThoughtStep
      icon={call.kind === "command" ? Terminal : Wrench}
      status={running ? "active" : "complete"}
      data-testid="trace-step"
      label={
        <button
          type="button"
          disabled={!hasMore}
          aria-expanded={hasMore ? open : undefined}
          onClick={() => setOpen((value) => !value)}
          className="flex w-full min-w-0 items-center gap-2 text-left enabled:cursor-pointer enabled:hover:text-foreground"
        >
          <span className="min-w-0 truncate [font-family:ui-monospace,SFMono-Regular,Menlo,monospace] text-xs leading-5">{readable(call.title)}</span>
          {failed ? <span className="shrink-0 rounded bg-destructive/10 px-1.5 text-xs text-destructive">{t("stepFailed")}</span> : null}
          {hasMore ? <ChevronRight size={12} aria-hidden className={cn("ml-auto shrink-0 transition-transform", open && "rotate-90")} /> : null}
        </button>
      }
    >
      {open ? (
        <pre className={cn("max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/60 p-2.5 [font-family:ui-monospace,SFMono-Regular,Menlo,monospace] text-xs leading-5 [scrollbar-width:thin]", failed && "text-destructive")}>
          {[input, output].filter(Boolean).join("\n\n")}
        </pre>
      ) : null}
    </ChainOfThoughtStep>
  );
}

/**
 * What Claude did, closed until the person opens it, both while it works and afterwards. While it works the closed line says
 * what it is doing right now; each step opens on its own to show its output.
 */
export function ClaudeTrace({ rows, active }: { rows: TraceRow[]; active: boolean }) {
  const t = useTranslations("claude");
  const newest = rows[rows.length - 1];
  const now = newest ? (newest.type === "work" ? readable(newest.call.title) : newest.text.split("\n")[0]!) : null;
  if (rows.length === 0 && !active) return null;
  return (
    <ChainOfThought className="space-y-0" data-testid="claude-trace">
      <ChainOfThoughtHeader className="w-auto max-w-full cursor-pointer [&>svg:first-child]:hidden">
        {active ? (
          <span className="flex min-w-0 items-baseline gap-2">
            <Shimmer as="span" className="shrink-0 text-sm">{t("working")}</Shimmer>
            {now ? <span className="min-w-0 truncate [font-family:ui-monospace,SFMono-Regular,Menlo,monospace] text-xs">{now}</span> : null}
          </span>
        ) : (
          t("workDone", { count: rows.length })
        )}
      </ChainOfThoughtHeader>
      <ChainOfThoughtContent className="mt-3 space-y-2.5">
        {rows.map((row, index) =>
          row.type === "thought" ? (
            <ChainOfThoughtStep key={row.id} icon={MessageSquareText} label={<span className="whitespace-pre-wrap break-words">{row.text}</span>} data-testid="trace-step" />
          ) : (
            <WorkRow key={row.id} row={row} running={active && index === rows.length - 1 && !row.result} />
          ),
        )}
      </ChainOfThoughtContent>
    </ChainOfThought>
  );
}

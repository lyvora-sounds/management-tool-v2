"use client";

import { ChevronDown, User, Wrench } from "lucide-react";
import { useTranslations } from "next-intl";
import { ClaudeLogo } from "@/components/Shared/ClaudeLogo";
import { CodeBlock } from "@/components/ai-elements/code-block";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Task, TaskContent, TaskTrigger } from "@/components/ai-elements/task";
import { Tool, ToolContent, ToolHeader, ToolInput, ToolOutput } from "@/components/ai-elements/tool";
import { buildTimeline, type ClaudeRun, type TimelineBlock, type WorkItem } from "@/lib/claudeAgent";
import { cn } from "@/lib/utils";
import { ClaudeRunChanges } from "./ClaudeRunChanges";

const parseInput = (detail: string | null) => {
  if (!detail) return {};
  try {
    return JSON.parse(detail) as Record<string, unknown>;
  } catch {
    return { input: detail };
  }
};

/** One command or tool call of the agent, as the AI chats show it: a header with its state, and its output when opened. */
function WorkRow({ item, active }: { item: WorkItem; active: boolean }) {
  const { call, result } = item;
  const state = result ? (result.isError ? "output-error" : "output-available") : active ? "input-available" : "output-available";
  const output = result ? (result.detail ?? result.title) : "";
  return (
    <Tool className="mb-0">
      <ToolHeader type="dynamic-tool" toolName={call.title} title={call.title} state={state} className="p-2 [&_span]:truncate" />
      <ToolContent className="space-y-3 p-3">
        {call.kind === "tool" ? <ToolInput input={parseInput(call.detail)} /> : null}
        {result ? (
          <ToolOutput
            errorText={result.isError ? output : undefined}
            output={result.isError ? undefined : <CodeBlock code={output} language="bash" />}
          />
        ) : (
          <p className="text-xs text-muted-foreground">…</p>
        )}
      </ToolContent>
    </Tool>
  );
}

function Rail({ icon, tone = "muted", children }: { icon: React.ReactNode; tone?: "claude" | "muted"; children: React.ReactNode }) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className={cn(
          "absolute -left-7 top-0 grid size-5 place-items-center rounded-full ring-4 ring-background",
          tone === "claude" ? "bg-[#D97757] text-white" : "bg-muted text-muted-foreground",
        )}
      >
        {icon}
      </span>
      {children}
    </div>
  );
}

function Block({ block, live }: { block: TimelineBlock; live: boolean }) {
  const t = useTranslations("claude");
  if (block.type === "message") {
    return (
      <Rail icon={<ClaudeLogo size={11} />} tone="claude">
        <Message from="assistant" className="max-w-full">
          <MessageContent className="w-full">
            <MessageResponse isAnimating={live}>{block.step.title}</MessageResponse>
          </MessageContent>
        </Message>
      </Rail>
    );
  }
  if (block.type === "user") {
    return (
      <Rail icon={<User size={11} />}>
        <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{block.step.title}</p>
      </Rail>
    );
  }
  const count = block.items.length;
  return (
    <Rail icon={<Wrench size={11} />}>
      <Task defaultOpen={live}>
        <TaskTrigger title="">
          <div className="group flex w-full cursor-pointer items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
            {live ? <Shimmer className="text-sm">{t("workRunning", { count })}</Shimmer> : <span>{t("workDone", { count })}</span>}
            <ChevronDown size={14} className="transition-transform group-data-[state=open]:rotate-180" aria-hidden />
          </div>
        </TaskTrigger>
        <TaskContent className="mt-2 space-y-1.5">
          {block.items.map((item) => (
            <WorkRow key={item.call.id} item={item} active={live} />
          ))}
        </TaskContent>
      </Task>
    </Rail>
  );
}

/** The steps of a run as a live changelog, scrolling with the newest like an AI chat. */
export function ClaudeRunTimeline({ run, active }: { run: ClaudeRun; active: boolean }) {
  const t = useTranslations("claude");
  const timeline = buildTimeline(run.steps);
  return (
    <Conversation className="max-h-[28rem]">
      <ConversationContent className="gap-4 py-4 pl-10 pr-4" aria-live="polite">
        {timeline.length === 0 ? <Shimmer className="text-sm">{t("waiting")}</Shimmer> : null}
        <div className="relative flex flex-col gap-4 before:absolute before:-left-[1.125rem] before:top-2 before:bottom-2 before:w-px before:bg-border">
          {timeline.map((block, index) => (
            <Block key={block.type === "work" ? block.id : block.step.id} block={block} live={active && index === timeline.length - 1} />
          ))}
        </div>
        {active && timeline.length > 0 && timeline[timeline.length - 1]?.type !== "work" ? <Shimmer className="text-sm">{t("working")}</Shimmer> : null}
        {!active && run.branch && run.status !== "stopped" && run.steps.length > 0 ? <ClaudeRunChanges key={run.id} runId={run.id} /> : null}
      </ConversationContent>
      <ConversationScrollButton />
    </Conversation>
  );
}

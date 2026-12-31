import type { components } from "@/lib/api/schema";

export type ClaudeRun = components["schemas"]["ClaudeRun"];
export type ClaudeRunStep = ClaudeRun["steps"][number];
export type ClaudeRunFile = ClaudeRun["files"][number];
export type ClaudeProposal = ClaudeRun["proposals"][number];
export type ClaudeRunDiff = components["schemas"]["ClaudeRunDiff"];
export type ClaudeAvailability = components["schemas"]["ClaudeAgentAvailability"];
export type ClaudeAgentSettingsView = components["schemas"]["ClaudeAgentSettings"];
export type ClaudeAccess = components["schemas"]["ClaudeAgentAccess"];

/** A run that is still going: the card keeps asking for it. */
export const isRunActive = (status: ClaudeRun["status"]) => status === "starting" || status === "running";

/** Sent when something starts a run from outside the card (assigning Claude, an @Claude comment), so the card looks for it soon. */
export const CLAUDE_RUN_EVENT = "kiki:claude-run";
/** Sent when Claude attached files to the ticket, so its attachments are read again. */
export const CLAUDE_FILES_EVENT = "kiki:claude-files";
/** Sent when a person applied a proposal, so the open ticket and its board show the changes. */
export const CLAUDE_APPLIED_EVENT = "kiki:claude-applied";
export type ClaudeAppliedDetail = { taskId: string; description: string | null; subtasks: boolean; tickets: boolean };
export const announceClaudeRun = () => window.dispatchEvent(new Event(CLAUDE_RUN_EVENT));

/** Claude's bot user has this email; nothing else in a person's data marks it. */
export const isClaudeBot = (user: { email: string } | null | undefined) => user?.email === "claude@agent.kikiboard.local";

export const mentionsClaude = (text: string) => /(^|[\s(])@claude\b/i.test(text);

/** Cents as dollars: 1 -> "$0.01", 50 -> "$0.50". */
export const centsToDollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** One row of what Claude did: something it thought out loud, or a command or tool with what it printed back. */
export type TraceRow =
  | { type: "thought"; id: string; text: string }
  | { type: "work"; id: string; call: ClaudeRunStep; result: ClaudeRunStep | null };

/**
 * One answer of Claude: what it did (the trace) and what it said at the end. A run that was continued has several, one per
 * message it was given, so each sits in the thread after the comment that asked for it.
 */
export type ClaudeTurn = {
  key: string;
  run: ClaudeRun;
  trace: TraceRow[];
  answer: string | null;
  /** The documents this answer delivered, attached to the ticket. */
  files: ClaudeRunFile[];
  /** When it ended, or the start while it is still going. */
  at: string;
  active: boolean;
  /** The run's last turn: the cost, the error, the pull request and the code belong to it. */
  last: boolean;
};

function traceOf(steps: ClaudeRunStep[]): TraceRow[] {
  const rows: TraceRow[] = [];
  for (const step of steps) {
    if (step.kind === "message") rows.push({ type: "thought", id: step.id, text: step.title });
    else if (step.kind === "command" || step.kind === "tool") rows.push({ type: "work", id: step.id, call: step, result: null });
    else if (step.kind === "result") {
      // A result belongs to the oldest call that has none.
      const open = rows.find((row) => row.type === "work" && row.result === null);
      if (open?.type === "work") open.result = step;
    }
  }
  return rows;
}

/** Splits a run at the messages Claude was given. Those are not shown: the first is our own prompt, the rest are comments. */
export function runTurns(run: ClaudeRun): ClaudeTurn[] {
  const groups: ClaudeRunStep[][] = [[]];
  for (const step of run.steps) {
    if (step.kind === "user") groups.push([]);
    else groups[groups.length - 1]!.push(step);
  }
  const running = isRunActive(run.status);
  // Files are recorded after the turn that made them ends: each goes to the last turn that had started by then.
  const starts = [run.createdAt, ...run.steps.filter((step) => step.kind === "user").map((step) => step.createdAt)].map((value) => Date.parse(value));
  if (starts.length > 1) starts[1] = starts[0]!;
  const turnOf = (file: ClaudeRunFile) => Math.max(0, starts.findLastIndex((start) => start <= Date.parse(file.createdAt)));
  return groups.flatMap((steps, index) => {
    const last = index === groups.length - 1;
    if (steps.length === 0 && !last) return [];
    const active = last && running;
    const final = steps[steps.length - 1];
    const answer = !active && final?.kind === "message" ? final.title : null;
    return [{
      key: `${run.id}:${index}`,
      run,
      trace: traceOf(answer === null ? steps : steps.slice(0, -1)),
      answer,
      files: (run.files ?? []).filter((file) => turnOf(file) === index),
      at: active ? run.createdAt : ((last ? run.finishedAt : null) ?? final?.createdAt ?? run.createdAt),
      active,
      last,
    }];
  });
}

export type NewConversation = "budget_reached" | "failed" | "stopped" | "repository" | "other";

/** Every run is a conversation of its own, so each one after the first says why the earlier one did not go on. */
export function threadTurns(runs: ClaudeRun[]): (ClaudeTurn & { newConversation: NewConversation | null })[] {
  const oldestFirst = [...runs].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return oldestFirst.flatMap((run, index) => {
    const before = oldestFirst[index - 1];
    const why = !before
      ? null
      : before.status === "budget_reached" || before.status === "failed" || before.status === "stopped"
        ? before.status
        : Boolean(before.branch) !== Boolean(run.branch) ? "repository" : "other";
    return runTurns(run).map((turn, position) => ({ ...turn, newConversation: position === 0 ? why : null }));
  });
}

const REPORT_WITHIN_MS = 2 * 60_000;

/**
 * Claude also reports each answer as a comment (for notifications and for people outside this view). Where the thread shows
 * the answer itself, that comment would say it twice: this leaves it out. Any other comment of Claude stays.
 */
export function withoutReports<C extends { content: string; createdAt: string; user: { email: string } }>(comments: C[], turns: ClaudeTurn[]): C[] {
  return comments.filter((comment) => {
    if (!isClaudeBot(comment.user)) return true;
    // A file that could not be attached is only told in the comment.
    if (comment.content.includes("I could not attach:")) return true;
    const at = Date.parse(comment.createdAt);
    return !turns.some((turn) => {
      if (turn.active) return false;
      const near = Math.abs(at - Date.parse(turn.at)) <= REPORT_WITHIN_MS;
      return near && (turn.answer ? comment.content.startsWith(turn.answer) : turn.last && turn.run.status !== "stopped");
    });
  });
}

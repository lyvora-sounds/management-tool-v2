import type { components } from "@/lib/api/schema";

export type ClaudeRun = components["schemas"]["ClaudeRun"];
export type ClaudeRunStep = ClaudeRun["steps"][number];
export type ClaudeRunDiff = components["schemas"]["ClaudeRunDiff"];
export type ClaudeAvailability = components["schemas"]["ClaudeAgentAvailability"];
export type ClaudeAgentSettingsView = components["schemas"]["ClaudeAgentSettings"];

/** A run that is still going: the card keeps asking for it. */
export const isRunActive = (status: ClaudeRun["status"]) => status === "starting" || status === "running";

/** Sent when something starts a run from outside the card (assigning Claude, an @Claude comment), so the card looks for it soon. */
export const CLAUDE_RUN_EVENT = "kiki:claude-run";
export const announceClaudeRun = () => window.dispatchEvent(new Event(CLAUDE_RUN_EVENT));

/** Claude's bot user has this email; nothing else in a person's data marks it. */
export const isClaudeBot = (user: { email: string } | null | undefined) => user?.email === "claude@agent.kikiboard.local";

export const mentionsClaude = (text: string) => /(^|[\s(])@claude\b/i.test(text);

/** Cents as dollars: 1 -> "$0.01", 50 -> "$0.50". */
export const centsToDollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** One tool call of the agent and what it printed back (null while it is still running). */
export type WorkItem = { call: ClaudeRunStep; result: ClaudeRunStep | null };

/** A run read as a changelog: what the agent said, and the stretches of work between its messages. */
export type WorkBlock = { type: "work"; id: string; items: WorkItem[] };
export type TimelineBlock = { type: "message"; step: ClaudeRunStep } | { type: "user"; step: ClaudeRunStep } | WorkBlock;

/**
 * Turns the steps of a run into blocks. A tool call and its result are one item (a result belongs to the oldest call that
 * has none), and consecutive items are one block of work, so a long run reads as a few messages with the work folded in.
 */
export function buildTimeline(steps: ClaudeRunStep[]): TimelineBlock[] {
  const blocks: TimelineBlock[] = [];
  let work = null as WorkBlock | null;
  // A result that arrives after the agent started a message still belongs to the last block of work.
  let lastWork = null as WorkBlock | null;
  for (const step of steps) {
    if (step.kind === "message" || step.kind === "user") {
      work = null;
      blocks.push(step.kind === "message" ? { type: "message", step } : { type: "user", step });
    } else if (step.kind === "command" || step.kind === "tool") {
      if (!work) {
        work = { type: "work", id: step.id, items: [] };
        blocks.push(work);
        lastWork = work;
      }
      work.items.push({ call: step, result: null });
    } else if (step.kind === "result") {
      const open = lastWork?.items.find((item) => item.result === null);
      if (open) open.result = step;
    }
  }
  return blocks;
}

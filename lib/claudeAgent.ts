import type { components } from "@/lib/api/schema";

export type ClaudeRun = components["schemas"]["ClaudeRun"];
export type ClaudeRunStep = ClaudeRun["steps"][number];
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

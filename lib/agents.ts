import type { ApiSchemas } from "@/lib/api/types";

/** The AIs people connect to a board as teammates (KI-00099), and the runs they were given. */
export type ApiAgent = ApiSchemas["Agent"];
export type ApiAgentRun = ApiSchemas["AgentRun"];
export type AgentRole = ApiAgent["role"];

export const AGENT_KINDS = ["claude", "cursor", "chatgpt", "codex", "other"] as const;
export type AgentKind = (typeof AGENT_KINDS)[number];

/** How often a run on screen is looked at again while it is not over. */
export const RUN_POLL_MS = 5000;

/** `stale` is the API's name for a created or in-progress run nobody has touched for 5 minutes. */
const ENDED = ["completed", "stopped", "failed"];
export const isRunOver = (status: string) => ENDED.includes(status);
/** A person can stop it: the agent has not taken it, it works, it waits for an answer, or it went quiet. */
export const canStopRun = (status: string) => ["created", "in_progress", "awaiting", "stale"].includes(status);
export const canAnswerRun = (status: string) => status === "awaiting";

export type RunTone = "working" | "waiting" | "done" | "stopped" | "failed" | "quiet";
export function runTone(status: string): RunTone {
  switch (status) {
    case "completed": return "done";
    case "failed": return "failed";
    case "stopped": case "stopping": return "stopped";
    case "awaiting": return "waiting";
    case "stale": return "quiet";
    default: return "working";
  }
}

/** The run to show for a ticket: the newest that is still open, else the newest. The API sends them newest first. */
export function runToShow(runs: ApiAgentRun[]): ApiAgentRun | null {
  return runs.find((run) => !isRunOver(run.status)) ?? runs[0] ?? null;
}

/** Something is going on, so the screen keeps looking. */
export const hasOpenRun = (runs: ApiAgentRun[]) => runs.some((run) => !isRunOver(run.status));

/** What the agent reported, without the prompt it started with (that is the ticket itself). Thoughts and actions are progress. */
export function reportedSteps(run: ApiAgentRun) {
  const [first, ...rest] = run.activities;
  return first?.type === "prompt" ? rest : run.activities;
}

/** An agent as someone who can be picked or mentioned, like a person. It has no email of its own. */
export function agentAsPerson(agent: Pick<ApiAgent, "userId" | "name">) {
  return { id: agent.userId, name: agent.name, email: "" };
}

/** What a person pastes into their AI to make it work through the runs it was given. */
export const QUEUE_PROMPT = "Work through my Kikiboard queue: call list_my_runs, take the oldest run with start_run, read it with get_run, do the work, and report with post_activity and complete_run.";

/** The address an AI connects to for one board. */
export const agentEndpoint = (origin: string, boardId: string) => `${origin || ""}/api/mcp/board/${boardId}`;

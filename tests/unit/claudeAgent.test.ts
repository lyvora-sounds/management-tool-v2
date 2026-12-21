import { describe, expect, it } from "vitest";
import { apiPathFor } from "@/lib/apiRoutes";
import { centsToDollars, isClaudeBot, isRunActive, mentionsClaude } from "@/lib/claudeAgent";

describe("Claude agent routes", () => {
  it.each([
    ["GET", "/api/organizations/o1/claude-agent", "/v1/organizations/o1/claude-agent"],
    ["PUT", "/api/organizations/o1/claude-agent", "/v1/organizations/o1/claude-agent"],
    ["DELETE", "/api/organizations/o1/claude-agent/key", "/v1/organizations/o1/claude-agent/key"],
    ["PUT", "/api/me/claude-key", "/v1/me/claude-key"],
    ["DELETE", "/api/me/claude-key", "/v1/me/claude-key"],
    ["GET", "/api/boards/b1/claude-agent", "/v1/boards/b1/claude-agent"],
    ["GET", "/api/tasks/t1/claude-runs", "/v1/tasks/t1/claude-runs"],
    ["POST", "/api/tasks/t1/claude-runs", "/v1/tasks/t1/claude-runs"],
    ["POST", "/api/claude-runs/r1/stop", "/v1/claude-runs/r1/stop"],
    ["POST", "/api/claude-runs/r1/messages", "/v1/claude-runs/r1/messages"],
  ])("%s %s goes to %s", (method, from, to) => {
    expect(apiPathFor(method, from)).toBe(to);
  });

  it("does not map methods the API does not have", () => {
    expect(apiPathFor("DELETE", "/api/tasks/t1/claude-runs")).toBeNull();
  });
});

describe("Claude agent helpers", () => {
  it("knows which runs are still going", () => {
    expect(["starting", "running"].every((s) => isRunActive(s as never))).toBe(true);
    expect(["completed", "failed", "stopped", "budget_reached"].some((s) => isRunActive(s as never))).toBe(false);
  });
  it("recognizes the Claude bot only by its address", () => {
    expect(isClaudeBot({ email: "claude@agent.kikiboard.local" })).toBe(true);
    expect(isClaudeBot({ email: "kiki@agent.kikiboard.local" })).toBe(false);
    expect(isClaudeBot({ email: "claude@example.com" })).toBe(false);
    expect(isClaudeBot(null)).toBe(false);
  });
  it("finds an @Claude mention as a word, not inside another", () => {
    expect(mentionsClaude("@Claude update the docs")).toBe(true);
    expect(mentionsClaude("thanks (@claude)")).toBe(true);
    expect(mentionsClaude("mail@claude.com or @claudette")).toBe(false);
  });
  it("shows cents as dollars", () => {
    expect(centsToDollars(1)).toBe("$0.01");
    expect(centsToDollars(50)).toBe("$0.50");
    expect(centsToDollars(500)).toBe("$5.00");
  });
});

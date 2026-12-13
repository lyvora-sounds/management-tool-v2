import { describe, expect, it, vi, afterEach } from "vitest";
import {
  costAnalysisOrigins,
  isCostHost,
  shouldRewriteCostPath,
} from "@/lib/costHost";

describe("isCostHost", () => {
  it("matches the production cost subdomain", () => {
    expect(isCostHost("cost.kikiboard.xyz")).toBe(true);
    expect(isCostHost("cost.kikiboard.xyz:443")).toBe(true);
    expect(isCostHost("kikiboard.xyz")).toBe(false);
    expect(isCostHost("api.kikiboard.xyz")).toBe(false);
  });
});

describe("shouldRewriteCostPath", () => {
  it("rewrites the satellite root and leaves the analysis path and auth alone", () => {
    expect(shouldRewriteCostPath("/")).toBe(true);
    expect(shouldRewriteCostPath("/dashboard")).toBe(true);
    expect(shouldRewriteCostPath("/cost")).toBe(false);
    expect(shouldRewriteCostPath("/cost/extra")).toBe(false);
    expect(shouldRewriteCostPath("/sign-in")).toBe(false);
    expect(shouldRewriteCostPath("/sso-callback")).toBe(false);
  });
});

describe("costAnalysisOrigins", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("always includes production and optional NEXT_PUBLIC_COST_URL", () => {
    expect(costAnalysisOrigins({})).toEqual(["https://cost.kikiboard.xyz"]);
    vi.stubEnv("NEXT_PUBLIC_COST_URL", "https://cost-preview.example");
    expect(costAnalysisOrigins()).toContain("https://cost.kikiboard.xyz");
    expect(costAnalysisOrigins()).toContain("https://cost-preview.example");
  });
});

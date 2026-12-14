import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHARED_INFRA,
  estimateMonthlyInfraUsd,
  infraUsdToPct,
} from "@/lib/cost-analysis/sharedInfra";

describe("sharedInfra", () => {
  it("estimates a positive monthly infra total at 50k customers", () => {
    const usd = estimateMonthlyInfraUsd(50_000, DEFAULT_SHARED_INFRA);
    expect(usd).toBeGreaterThan(0);
  });

  it("converts an infra dollar amount into a hosting percentage of revenue", () => {
    expect(infraUsdToPct(25_000, 250_000)).toBe(10);
    expect(infraUsdToPct(0, 250_000)).toBe(0);
    expect(infraUsdToPct(25_000, 0)).toBe(0);
  });

  it("clamps the hosting percentage at 100 when infra exceeds revenue", () => {
    expect(infraUsdToPct(400_000, 250_000)).toBe(100);
  });
});

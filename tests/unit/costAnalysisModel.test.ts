import { describe, expect, it } from "vitest";
import {
  API_INSTANCE_USD,
  MAX_INSTANCES,
  VERCEL_PRO,
  connectionSteps,
  defaultR2MbPerUser,
  estimate,
  ownedBreakdown,
  r2PerUserBreakdown,
  r2StorageEstimate,
  round2,
  scalePoints,
} from "@/lib/cost-analysis/model";

describe("cost analysis model", () => {
  it("scales Cloud Run below a full always-on instance for a small team", () => {
    const point = estimate({ mau: 50, mix: "balanced", compounding: false });
    expect(point.inst).toBe(1);
    expect(point.cloudRun).toBeLessThan(API_INSTANCE_USD);
    expect(point.kikiboard).toBeGreaterThan(VERCEL_PRO);
  });

  it("does not exceed the Cloud Run instance cap", () => {
    const point = estimate({ mau: 50_000, mix: "sse", compounding: false });
    expect(point.inst).toBeLessThanOrEqual(MAX_INSTANCES);
  });

  it("scales to zero at 0 connections, steps at 80 and 160, then caps at 240", () => {
    const steps = connectionSteps();
    const at0 = steps.find((s) => s.connections === 0)!;
    const at79 = steps.find((s) => s.connections === 79)!;
    const at81 = steps.find((s) => s.connections === 81)!;
    const at241 = steps.find((s) => s.connections === 241)!;
    const at400 = steps.find((s) => s.connections === 400)!;
    expect(at0.usd).toBe(0);
    expect(at79.usd).toBe(API_INSTANCE_USD);
    expect(at81.usd).toBeGreaterThan(at79.usd);
    expect(at241.usd).toBe(at400.usd);
  });

  it("keeps Clerk free through 50,000 MAU and bills overage above 50,000", () => {
    const at50k = estimate({ mau: 50_000, mix: "balanced", compounding: false });
    const at100k = estimate({ mau: 100_000, mix: "balanced", compounding: false });
    expect(at50k.clerk).toBe(0);
    expect(at100k.clerk).toBe(1025);
  });

  it("scales Vercel and Neon compute with high traffic instead of staying flat", () => {
    const at10k = estimate({ mau: 10_000, mix: "balanced", compounding: false });
    expect(at10k.vercel).toBeGreaterThan(VERCEL_PRO);
    expect(at10k.neonCompute).toBeGreaterThan(120);
  });

  it("charges more Cloud Run egress for attachment-heavy mix than balanced", () => {
    const balanced10k = estimate({ mau: 10_000, mix: "balanced", compounding: false });
    const files10k = estimate({ mau: 10_000, mix: "files", compounding: false });
    expect(files10k.cloudRun).toBeGreaterThan(balanced10k.cloudRun);
  });

  it("raises user-paid LLM when compounding is on", () => {
    const flat = estimate({ mau: 1000, mix: "ai", compounding: false });
    const grown = estimate({ mau: 1000, mix: "ai", compounding: true });
    expect(grown.llm).toBeGreaterThan(flat.llm);
  });

  it("models R2 storage free tier, 2027 rate, and proxied vs presigned egress", () => {
    const at100_50 = r2StorageEstimate({ mau: 100, mbPerUser: 50 });
    const at100_100 = r2StorageEstimate({ mau: 100, mbPerUser: 100 });
    const at100_300 = r2StorageEstimate({ mau: 100, mbPerUser: 300 });
    expect(at100_50.r2Usd).toBe(0);
    expect(at100_100.r2Usd).toBe(0);
    expect(at100_300.r2Usd).toBe(0.3);
    expect(at100_300.r2Usd2027).toBe(0.37);

    const proxied = r2StorageEstimate({ mau: 10_000, mbPerUser: 300, delivery: "proxied" });
    const presigned = r2StorageEstimate({ mau: 10_000, mbPerUser: 300, delivery: "presigned" });
    expect(proxied.totalGb).toBe(3000);
    expect(proxied.r2Usd).toBe(44.85);
    expect(proxied.r2Usd2027).toBe(55.32);
    expect(proxied.egressUsd).toBe(359.88);
    expect(presigned.egressUsd).toBe(0);
    expect(presigned.r2Usd).toBe(44.85);
  });

  it("applies custom r2MbPerUser and r2Delivery overrides to estimate()", () => {
    const at50mb = estimate({ mau: 10_000, mix: "balanced", compounding: false, r2MbPerUser: 50 });
    const at300mb = estimate({ mau: 10_000, mix: "balanced", compounding: false, r2MbPerUser: 300 });
    const presigned300mb = estimate({
      mau: 10_000,
      mix: "balanced",
      compounding: false,
      r2MbPerUser: 300,
      r2Delivery: "presigned",
    });
    expect(at300mb.r2Gb).toBeGreaterThan(at50mb.r2Gb);
    expect(at300mb.r2).toBeGreaterThan(at50mb.r2);
    expect(at300mb.cloudRun).toBeGreaterThan(at50mb.cloudRun);
    expect(presigned300mb.r2).toBe(at300mb.r2);
    expect(presigned300mb.cloudRun).toBeLessThan(at300mb.cloudRun);
    expect(presigned300mb.attachmentEgress).toBe(0);
  });

  it("does not double-count proxied attachment egress in the owned breakdown", () => {
    const point = estimate({ mau: 10_000, mix: "balanced", compounding: false });
    const parts = ownedBreakdown(point);
    expect(parts.cloudRun).toBeLessThan(point.cloudRun);
    expect(parts.cloudRun + point.attachmentEgress).toBeCloseTo(point.cloudRun, 2);
    expect(
      Math.abs(
        roundSum([parts.cloudRun, parts.vercel, parts.neonCompute, parts.neonStore, parts.clerk, parts.r2]) -
          point.kikiboard,
      ),
    ).toBeLessThanOrEqual(0.01);
  });

  it("uses the same MB/user storage and egress as the R2 tab when mbPerUser is set", () => {
    const mb = defaultR2MbPerUser("balanced");
    const points = scalePoints("balanced", false, { r2MbPerUser: mb, r2Delivery: "proxied" });
    const at10k = points.find((p) => p.mau === 10_000)!;
    const row = r2PerUserBreakdown(mb, "proxied").find((r) => r.mau === 10_000)!;
    expect(at10k.r2).toBe(row.r2Usd);
    expect(at10k.attachmentEgress).toBe(row.egressUsd);
    expect(round2(at10k.r2 + at10k.attachmentEgress)).toBe(row.totalUsd);
  });
});

function roundSum(ns: number[]) {
  return round2(ns.reduce((a, b) => a + b, 0));
}

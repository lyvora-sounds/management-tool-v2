/** List-price model for the signed-in cost analysis (not a live invoice). */

export const API_INSTANCE_USD = 49.93;
export const API_INSTANCE_HOUR_USD = API_INSTANCE_USD / 730;
export const MIN_INSTANCES = 0;
export const CONCURRENCY = 80;
export const MAX_INSTANCES = 3;
export const GCP_EGRESS_GB = 0.12;
export const NEON_CU_HOUR = 0.106;
export const NEON_STORAGE = 0.35;
/** Dec 2026 list price (scheduled to move to $0.0185/GB-month in 2027). */
export const R2_STORAGE = 0.015;
export const R2_FREE_GB = 10;
export const R2_STORAGE_2027 = 0.0185;
export const R2_MB_PRESETS = [50, 100, 300, 1_000] as const;
export const VERCEL_PRO = 20;
export const VERCEL_ORIGIN_GB = 0.06;
export const VERCEL_CDN_GB = 0.15;
export const VERCEL_SSR_PER_M = 1.1;
export const CLERK_FREE_MRU = 50_000;
export const CLERK_PRO_BASE = 25;
export const CLERK_OVERAGE_PER_MRU = 0.02;
export const LLM_PER_CALL = 0.015;
export const MAU_AXIS = [
  10, 25, 50, 100, 250, 500, 1_000, 2_500, 5_000, 8_000, 10_000, 15_000, 25_000, 50_000, 100_000,
] as const;

export type Mix = "balanced" | "sse" | "ai" | "files";
export type R2Delivery = "proxied" | "presigned";
export type ChartSet = "users" | "perUser" | "r2" | "volume" | "shape";

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function clerkUsd(mau: number) {
  if (mau <= CLERK_FREE_MRU) return 0;
  return CLERK_PRO_BASE + (mau - CLERK_FREE_MRU) * CLERK_OVERAGE_PER_MRU;
}

function otherInfraUsd(mau: number) {
  const emails = mau * 2;
  const resend =
    emails <= 3_000
      ? 0
      : emails <= 50_000
        ? 20
        : 90 + (Math.max(0, emails - 100_000) / 1_000) * 0.9;
  return 2 + resend;
}

function llmPerUserDay(mix: Mix) {
  if (mix === "ai") return 0.18;
  if (mix === "files") return 0.02;
  if (mix === "sse") return 0.015;
  return 0.04;
}

export function defaultR2MbPerUser(mix: Mix): number {
  return mix === "files" ? 36 : 4.8;
}

export type R2Estimate = {
  mau: number;
  totalGb: number;
  r2Usd: number;
  r2Usd2027: number;
  egressUsd: number;
  totalUsd: number;
};

export function r2StorageEstimate(opts: {
  mau: number;
  mbPerUser: number;
  monthlyDownloadFactor?: number;
  delivery?: R2Delivery;
}): R2Estimate {
  const mau = Math.max(0, opts.mau);
  const mbPerUser = Math.max(0, opts.mbPerUser);
  const factor = Math.max(0, opts.monthlyDownloadFactor ?? 1);
  const delivery = opts.delivery ?? "proxied";
  const totalGb = mau * (mbPerUser / 1_000);
  const billableGb = Math.max(0, totalGb - R2_FREE_GB);
  const r2Usd = billableGb * R2_STORAGE;
  const r2Usd2027 = billableGb * R2_STORAGE_2027;
  const downloadGb = totalGb * factor;
  const egressUsd =
    delivery === "proxied" ? Math.max(0, downloadGb - 1) * GCP_EGRESS_GB : 0;
  return {
    mau,
    totalGb: round2(totalGb),
    r2Usd: round2(r2Usd),
    r2Usd2027: round2(r2Usd2027),
    egressUsd: round2(egressUsd),
    totalUsd: round2(r2Usd + egressUsd),
  };
}

export function r2PerUserBreakdown(
  mbPerUser: number,
  delivery: R2Delivery = "proxied",
): R2Estimate[] {
  return [100, 1_000, 10_000, 50_000].map((mau) =>
    r2StorageEstimate({ mau, mbPerUser, delivery }),
  );
}

export type CostPoint = {
  mau: number;
  kikiboard: number;
  llm: number;
  cloudRun: number;
  vercel: number;
  neonCompute: number;
  neonStore: number;
  r2: number;
  r2Gb: number;
  attachmentEgress: number;
  clerk: number;
  other: number;
  inst: number;
};

export function estimate(opts: {
  mau: number;
  mix: Mix;
  compounding: boolean;
  r2MbPerUser?: number | null;
  r2Delivery?: R2Delivery;
}): CostPoint {
  const { mau, mix, compounding } = opts;
  const delivery = opts.r2Delivery ?? "proxied";
  const dau = mau / 2.5;
  const userHoursMonth = dau <= 0 ? 0 : dau * (mix === "sse" ? 75 : 40);
  const wantConcurrent = dau <= 0 ? 0 : Math.round(dau * (mix === "sse" ? 0.55 : 0.32));
  const served = Math.min(wantConcurrent, CONCURRENCY * MAX_INSTANCES);
  const load = mix === "sse" ? served * 1.4 : served;
  const inst =
    dau <= 0 ? MIN_INSTANCES : clamp(Math.ceil(load / CONCURRENCY), 1, MAX_INSTANCES);

  const baseHours = dau <= 0 ? 0 : Math.min(730, 12 + dau * (mix === "sse" ? 9 : 4.5));
  const extraUtil = clamp(wantConcurrent / (CONCURRENCY * MAX_INSTANCES), 0.35, 1);
  const instanceHours = baseHours + Math.max(0, inst - 1) * baseHours * extraUtil;
  const cloudRunCompute = instanceHours * API_INSTANCE_HOUR_USD;
  const pollGb = userHoursMonth * 0.012;

  const fileMul = mix === "files" ? 0.09 : 0.012;
  const r2Gb =
    opts.r2MbPerUser != null
      ? Math.max(0, mau) * (Math.max(0, opts.r2MbPerUser) / 1_000)
      : dau * fileMul;
  const r2 = Math.max(0, r2Gb - R2_FREE_GB) * R2_STORAGE;
  const fileDownloadGb =
    delivery === "presigned"
      ? 0
      : opts.r2MbPerUser != null
        ? r2Gb
        : dau * (mix === "files" ? 0.6 : 0.08);
  const cloudRunEgress = Math.max(0, pollGb + fileDownloadGb - 1) * GCP_EGRESS_GB;
  const attachmentEgress =
    delivery === "presigned" ? 0 : Math.max(0, fileDownloadGb - 1) * GCP_EGRESS_GB;
  const cloudRun = cloudRunCompute + cloudRunEgress;

  const ssrInvocations = userHoursMonth * 144;
  const vercelCreditUsage =
    (ssrInvocations / 1_000_000) * VERCEL_SSR_PER_M + pollGb * VERCEL_ORIGIN_GB;
  const vercelCdnOverage = Math.max(0, pollGb * 1.15 - 1_000) * VERCEL_CDN_GB;
  const vercel = VERCEL_PRO + Math.max(0, vercelCreditUsage - VERCEL_PRO) + vercelCdnOverage;

  const hoursWarm = dau <= 0 ? 0 : Math.min(730, 12 + dau * (mix === "sse" ? 10 : 5));
  const cu = clamp(0.25 * (1 + wantConcurrent / 120) * (mix === "sse" ? 1.35 : 1), 0.25, 16);
  const neonCompute = hoursWarm * cu * NEON_CU_HOUR;

  const dataGb = Math.max(0.15, dau * 0.035);
  const neonStore = dataGb * NEON_STORAGE;
  const clerk = clerkUsd(mau);
  const other = otherInfraUsd(mau);
  const intensity = compounding && dau > 10 ? Math.pow(dau / 10, 0.65) : 1;
  const llm = dau <= 0 ? 0 : dau * 30 * llmPerUserDay(mix) * intensity;
  const kikiboard = cloudRun + neonCompute + neonStore + r2 + clerk + vercel + other;
  return {
    mau,
    kikiboard: round2(kikiboard),
    llm: round2(llm),
    cloudRun: round2(cloudRun),
    vercel: round2(vercel),
    neonCompute: round2(neonCompute),
    neonStore: round2(neonStore),
    r2: round2(r2),
    r2Gb: round2(r2Gb),
    attachmentEgress: round2(attachmentEgress),
    clerk: round2(clerk),
    other: round2(other),
    inst,
  };
}

export function scalePoints(
  mix: Mix,
  compounding: boolean,
  opts?: { r2MbPerUser?: number | null; r2Delivery?: R2Delivery },
): CostPoint[] {
  return MAU_AXIS.map((mau) =>
    estimate({
      mau,
      mix,
      compounding,
      r2MbPerUser: opts?.r2MbPerUser,
      r2Delivery: opts?.r2Delivery,
    }),
  );
}

/** Cloud Run compute + poll egress, with proxied file egress moved to the R2 bucket. */
export function cloudRunExcludingAttachment(point: CostPoint) {
  return round2(Math.max(0, point.cloudRun - point.attachmentEgress));
}

/** R2 storage + proxied attachment egress + email/other. */
export function r2OwnedBucket(point: CostPoint) {
  return round2(point.r2 + point.attachmentEgress + point.other);
}

/** Owned slices that must sum to `kikiboard` (file egress is not double-counted). */
export function ownedBreakdown(point: CostPoint) {
  return {
    cloudRun: cloudRunExcludingAttachment(point),
    vercel: point.vercel,
    neonCompute: point.neonCompute,
    neonStore: point.neonStore,
    clerk: point.clerk,
    r2: r2OwnedBucket(point),
  };
}

export function connectionSteps(): { connections: number; usd: number }[] {
  const axis = [0, 20, 40, 79, 80, 81, 160, 161, 240, 241, 400];
  return axis.map((c) => ({
    connections: c,
    usd:
      c === 0
        ? 0
        : round2(clamp(Math.ceil(c / CONCURRENCY), 1, MAX_INSTANCES) * API_INSTANCE_USD),
  }));
}

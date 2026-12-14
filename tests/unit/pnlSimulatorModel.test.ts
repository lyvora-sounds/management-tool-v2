import { describe, expect, it } from "vitest";
import {
  DEFAULT_COST_LINES,
  clerkMonthlyCost,
  type CostLine,
} from "@/lib/pnl-simulator/costLines";
import {
  DEFAULT_PNL_INPUTS,
  PNL_PRESETS,
  autoAdjustForScale,
  computePnl,
  pnlToCsv,
  tierComparison,
} from "@/lib/pnl-simulator/model";

describe("pnl with cost lines", () => {
  it("matches the original P&L when Clerk is free and the default lines are used", () => {
    const legacy = computePnl(DEFAULT_PNL_INPUTS);
    const m = computePnl({ ...DEFAULT_PNL_INPUTS, costLines: DEFAULT_COST_LINES });
    expect(m.infrastructure).toBe(legacy.infrastructure);
    expect(m.totalPayroll).toBe(legacy.totalPayroll);
    expect(m.totalCosts).toBe(legacy.totalCosts);
    expect(m.netProfit).toBe(legacy.netProfit);
  });

  it("adds Clerk to costs only above the free tier", () => {
    const at60k = computePnl({
      ...DEFAULT_PNL_INPUTS,
      customers: 60_000,
      costLines: DEFAULT_COST_LINES,
    });
    const clerk = clerkMonthlyCost(60_000);
    expect(clerk).toBeGreaterThan(0);
    expect(at60k.clerk).toBe(clerk);
    expect(at60k.totalCosts).toBeCloseTo(
      at60k.infrastructure + at60k.totalOpEx + at60k.clerk,
      6,
    );
    expect(at60k.netProfit).toBeCloseTo(at60k.revenue - at60k.totalCosts, 6);
  });

  it("reflects an added cost line and its category in the P&L", () => {
    const legal: CostLine = {
      id: "legal",
      name: "Legal",
      category: "other",
      driver: "fixed",
      amount: 500,
    };
    const m = computePnl({
      ...DEFAULT_PNL_INPUTS,
      costLines: [...DEFAULT_COST_LINES, legal],
    });
    const base = computePnl({ ...DEFAULT_PNL_INPUTS, costLines: DEFAULT_COST_LINES });
    expect(m.totalCosts).toBeCloseTo(base.totalCosts + 500, 6);
    expect(m.byCategory.other).toBeCloseTo(base.byCategory.other + 500, 6);
  });

  it("carries the full cost breakdown on every tier point", () => {
    const [tier] = tierComparison({ ...DEFAULT_PNL_INPUTS, costLines: DEFAULT_COST_LINES });
    expect(tier.breakdown).toEqual({
      hosting: DEFAULT_COST_LINES.find((line) => line.id === "hosting")!.percent! / 100 * tier.revenue,
      paymentFees: 0,
      clerk: 0,
      payroll: DEFAULT_PNL_INPUTS.foundersPayroll +
        DEFAULT_PNL_INPUTS.engineersPayroll +
        DEFAULT_PNL_INPUTS.productPayroll +
        DEFAULT_PNL_INPUTS.csPayroll,
      marketing: DEFAULT_PNL_INPUTS.marketingSpend,
      other: 0,
    });
    const sum = Object.values(tier.breakdown).reduce((total, value) => total + value, 0);
    expect(sum).toBeCloseTo(tier.totalCosts, 6);
  });

  it("exports every cost line and the category totals", () => {
    const inputs = { ...DEFAULT_PNL_INPUTS, costLines: DEFAULT_COST_LINES };
    const csv = pnlToCsv(inputs, computePnl(inputs));
    const quotedLabels = [...csv.matchAll(/"([^"]*)"/g)].map((match) => match[1]!.trim());
    for (const line of DEFAULT_COST_LINES) {
      expect(quotedLabels).toContain(line.name);
    }
    expect(csv).toContain('"Category: Cost of revenue"');
    expect(csv).toContain('"Category: Payroll"');
    expect(csv).toContain('"Category: Marketing"');
    expect(csv).not.toContain('"Category: Other"');
  });
});

describe("pnlSimulator model", () => {
  it("computes all 12 formulas accurately on default 50k Full inputs (payment fees OFF)", () => {
    const m = computePnl(DEFAULT_PNL_INPUTS);

    // Revenue = 50,000 * 5 = 250,000
    expect(m.revenue).toBe(250_000);
    // Infrastructure = 10% of 250,000 = 25,000
    expect(m.infrastructure).toBe(25_000);
    expect(m.paymentFees).toBe(0);
    // Gross Profit = 250,000 - 25,000 - 0 = 225,000
    expect(m.grossProfit).toBe(225_000);
    // Payroll = 30k + 30k + 6k + 3k = 69,000
    expect(m.totalPayroll).toBe(69_000);
    // OpEx = 69k + 20k marketing = 89,000
    expect(m.totalOpEx).toBe(89_000);
    // Total Costs = 25k + 0 + 89k = 114,000
    expect(m.totalCosts).toBe(114_000);
    // Net Profit = 250,000 - 114,000 = 136,000
    expect(m.netProfit).toBe(136_000);
    // Net Margin = 136,000 / 250,000 * 100 = 54.4%
    expect(m.netMarginPct).toBeCloseTo(54.4, 6);
    expect(m.annualizedNet).toBe(136_000 * 12);
    // Contribution Margin / customer = 5 * (1 - 0.10) = 4.50
    expect(m.contributionMarginPerCustomer).toBeCloseTo(4.5, 6);
    // Break-Even Customers = 89,000 / 4.50 = 19,777.777...
    expect(m.breakEvenCustomers).toBeCloseTo(89_000 / 4.5, 4);
  });

  it("includes payment processing fees (2.9% + $0.30/customer) when toggled ON", () => {
    const m = computePnl({
      ...DEFAULT_PNL_INPUTS,
      paymentFeesEnabled: true,
    });

    // 250,000 * 0.029 + 50,000 * 0.30 = 7,250 + 15,000 = 22,250
    expect(m.paymentFees).toBeCloseTo(22_250, 6);
    expect(m.grossProfit).toBeCloseTo(202_750, 6);
    expect(m.totalCosts).toBeCloseTo(136_250, 6);
    expect(m.netProfit).toBeCloseTo(113_750, 6);
    // Contribution margin = 5 * 0.90 - (5 * 0.029 + 0.30) = 4.50 - 0.445 = 4.055
    expect(m.contributionMarginPerCustomer).toBeCloseTo(4.055, 6);
    expect(m.breakEvenCustomers).toBeCloseTo(89_000 / 4.055, 4);
  });

  it("defines exact values for all 4 quick-load presets", () => {
    expect(PNL_PRESETS.map((p) => p.label)).toEqual([
      "50k Full",
      "10k Modest",
      "5k Modest",
      "2k Modest",
    ]);

    const modest10k = PNL_PRESETS.find((p) => p.id === "10k-modest")!;
    expect(modest10k.inputs.customers).toBe(10_000);
    expect(modest10k.inputs.foundersPayroll).toBe(9_000);
    const m10k = computePnl({ ...modest10k.inputs, paymentFeesEnabled: false });
    // Rev 50k; Infra 5k; Payroll 9+30+6+3 = 48k; OpEx 48+20 = 68k; TotalCosts 73k -> Net -23k
    expect(m10k.netProfit).toBe(-23_000);
  });

  it("handles zero customers and non-positive contribution margin without NaN/Infinity", () => {
    const zeroCustomers = computePnl({ ...DEFAULT_PNL_INPUTS, customers: 0 });
    expect(zeroCustomers.revenue).toBe(0);
    expect(zeroCustomers.netMarginPct).toBe(0);
    expect(zeroCustomers.netProfit).toBe(-89_000);

    const negativeCm = computePnl({
      ...DEFAULT_PNL_INPUTS,
      arpu: 1,
      infraPct: 50,
      paymentFeesEnabled: true,
    });
    // Contribution = 1*(0.5) - (0.029 + 0.30) = 0.171 > 0
    expect(negativeCm.contributionMarginPerCustomer).toBeCloseTo(0.171, 6);

    const zeroCm = computePnl({
      ...DEFAULT_PNL_INPUTS,
      arpu: 1,
      infraPct: 50,
      paymentFeesEnabled: false,
      marketingSpend: 0,
    });
    expect(zeroCm.breakEvenCustomers).toBeGreaterThan(0);

    const trulyZeroCm = computePnl({
      ...DEFAULT_PNL_INPUTS,
      arpu: 0.5,
      infraPct: 50,
      paymentFeesEnabled: true,
    });
    // 0.25 - (0.0145 + 0.30) < 0
    expect(trulyZeroCm.contributionMarginPerCustomer).toBeLessThan(0);
    expect(trulyZeroCm.breakEvenCustomers).toBeNull();
  });

  it("scales low-maintenance B2C team costs smoothly while preserving typed inputs and pinned fields", () => {
    const small = autoAdjustForScale(5_000, 5, {}, DEFAULT_PNL_INPUTS);
    expect(small.foundersPayroll).toBeLessThan(DEFAULT_PNL_INPUTS.foundersPayroll);
    expect(small.engineersPayroll).toBeLessThan(DEFAULT_PNL_INPUTS.engineersPayroll);
    expect(small.marketingSpend).toBeLessThan(DEFAULT_PNL_INPUTS.marketingSpend);

    const typedExact = autoAdjustForScale(1_234, 4.99, {}, DEFAULT_PNL_INPUTS);
    expect(typedExact.customers).toBe(1_234);
    expect(typedExact.arpu).toBe(4.99);

    const withPin = autoAdjustForScale(
      5_000,
      5,
      { engineersPayroll: true },
      { ...DEFAULT_PNL_INPUTS, engineersPayroll: 42_000 },
    );
    expect(withPin.engineersPayroll).toBe(42_000);
    expect(withPin.foundersPayroll).toBe(small.foundersPayroll);
  });

  it("computes multi-tier comparison across 50k, 10k, 5k, and 2k in fixed and auto modes", () => {
    const fixed = tierComparison(DEFAULT_PNL_INPUTS, "fixed");
    expect(fixed.map((p) => p.customers)).toEqual([50_000, 10_000, 5_000, 2_000]);
    expect(fixed[0]!.netProfit).toBe(136_000);
    expect(fixed[1]!.netProfit).toBe(50_000 - 5_000 - 89_000); // -44,000
    expect(fixed[2]!.netProfit).toBe(25_000 - 2_500 - 89_000); // -66,500
    expect(fixed[3]!.netProfit).toBe(10_000 - 1_000 - 89_000); // -80,000

    const editedHighOpEx = {
      ...DEFAULT_PNL_INPUTS,
      foundersPayroll: 45_000,
      engineersPayroll: 45_000,
    };
    const fixedHigh = tierComparison(editedHighOpEx, "fixed");
    const auto = tierComparison(editedHighOpEx, "auto");
    // Auto mode ignores manual slider pins and scales OpEx smoothly per tier
    expect(auto[1]!.opEx).toBeLessThan(fixedHigh[1]!.opEx);
    expect(auto[1]!.netProfit).toBeGreaterThan(0);
    expect(auto[2]!.netProfit).toBeGreaterThan(0);
    expect(auto[3]!.netProfit).toBeGreaterThan(0);
  });

  it("exports structured CSV rows with monthly and annualized figures", () => {
    const m = computePnl(DEFAULT_PNL_INPUTS);
    const csv = pnlToCsv(DEFAULT_PNL_INPUTS, m);
    expect(csv).toContain("Line Item,Monthly (USD),Annualized (USD),% of Revenue");
    expect(csv).toContain('"Revenue",250000.00,3000000.00,100.0%');
    expect(csv).toContain('"Net Profit / (Loss)",136000.00,1632000.00,54.4%');
  });
});

describe("category totals without editable cost lines", () => {
  it("fills byCategory from the classic payroll and hosting fields", () => {
    const m = computePnl(DEFAULT_PNL_INPUTS);
    expect(m.byCategory.cogs).toBe(m.infrastructure);
    expect(m.byCategory.payroll).toBe(m.totalPayroll);
    expect(m.byCategory.marketing).toBe(DEFAULT_PNL_INPUTS.marketingSpend);
    expect(m.byCategory.other).toBe(0);
  });
});

describe("pnl inputs have no upper limit", () => {
  it("keeps any customer count and price when auto-adjusting", () => {
    const adjusted = autoAdjustForScale(5_000_000, 250, {}, DEFAULT_PNL_INPUTS);
    expect(adjusted.customers).toBe(5_000_000);
    expect(adjusted.arpu).toBe(250);
  });

  it("keeps a manually set cost above the old slider maximum", () => {
    const adjusted = autoAdjustForScale(
      50_000,
      5,
      { engineersPayroll: true },
      { ...DEFAULT_PNL_INPUTS, engineersPayroll: 900_000 },
    );
    expect(adjusted.engineersPayroll).toBe(900_000);
  });

  it("computes a P&L for values above every old slider maximum", () => {
    const m = computePnl({
      ...DEFAULT_PNL_INPUTS,
      customers: 2_000_000,
      arpu: 200,
      engineersPayroll: 950_000,
      marketingSpend: 480_000,
    });
    expect(m.revenue).toBe(400_000_000);
    expect(m.totalCosts).toBeGreaterThan(1_400_000);
  });

  it("still limits the hosting percentage to 0-100", () => {
    const adjusted = autoAdjustForScale(50_000, 5, {}, DEFAULT_PNL_INPUTS);
    expect(adjusted.infraPct).toBeGreaterThanOrEqual(0);
    expect(adjusted.infraPct).toBeLessThanOrEqual(100);
  });
});

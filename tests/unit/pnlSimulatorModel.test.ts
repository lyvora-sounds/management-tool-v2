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
    expect(at60k.pretaxProfit).toBeCloseTo(at60k.revenue - at60k.totalCosts, 6);
    expect(at60k.netProfit).toBeCloseTo(at60k.pretaxProfit - at60k.incomeTax, 6);
  });

  it("reflects an added cost line and its category in the P&L", () => {
    const legal: CostLine = {
      id: "legal-extra",
      name: "Legal (extra)",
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
    const tiers = tierComparison({ ...DEFAULT_PNL_INPUTS, costLines: DEFAULT_COST_LINES });
    const tier = tiers.find((point) => point.customers === 50_000)!;
    expect(tier.breakdown).toEqual({
      hosting: DEFAULT_COST_LINES.find((line) => line.id === "hosting")!.percent! / 100 * tier.revenue,
      paymentFees: 0,
      clerk: 0,
      payroll: DEFAULT_PNL_INPUTS.foundersPayroll +
        DEFAULT_PNL_INPUTS.engineersPayroll +
        DEFAULT_PNL_INPUTS.productPayroll +
        DEFAULT_PNL_INPUTS.csPayroll,
      marketing: DEFAULT_PNL_INPUTS.marketingSpend,
      other:
        DEFAULT_PNL_INPUTS.hrSpend +
        DEFAULT_PNL_INPUTS.legalSpend +
        DEFAULT_PNL_INPUTS.complianceSpend,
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
    expect(csv).toContain('"Category: Other"');
  });
});

describe("pnlSimulator model", () => {
  it("computes formulas accurately on default 50k Full inputs (payment fees OFF)", () => {
    const m = computePnl(DEFAULT_PNL_INPUTS);
    const ops =
      DEFAULT_PNL_INPUTS.hrSpend +
      DEFAULT_PNL_INPUTS.legalSpend +
      DEFAULT_PNL_INPUTS.complianceSpend;

    // Revenue = 50,000 * 5 = 250,000
    expect(m.revenue).toBe(250_000);
    // Infrastructure = 10% of 250,000 = 25,000
    expect(m.infrastructure).toBe(25_000);
    expect(m.paymentFees).toBe(0);
    // Gross Profit = 250,000 - 25,000 - 0 = 225,000
    expect(m.grossProfit).toBe(225_000);
    // Payroll = 30k + 30k + 6k + 8k = 74,000
    expect(m.totalPayroll).toBe(74_000);
    // OpEx = 74k + 20k marketing + 5.7k ops = 99,700
    expect(m.totalOpEx).toBe(74_000 + 20_000 + ops);
    // Total operating costs = 25k + 99.7k = 124,700
    expect(m.totalCosts).toBe(25_000 + 74_000 + 20_000 + ops);
    expect(m.pretaxProfit).toBe(250_000 - m.totalCosts);
    // UAE-style tax: 9% above $102k/yr free allowance
    expect(m.incomeTax).toBeCloseTo(10_512, 6);
    expect(m.netProfit).toBeCloseTo(m.pretaxProfit - m.incomeTax, 6);
    expect(m.netMarginPct).toBeCloseTo((m.netProfit / 250_000) * 100, 6);
    expect(m.annualizedNet).toBeCloseTo(m.netProfit * 12, 6);
    // Contribution Margin / customer = 5 * (1 - 0.10) = 4.50
    expect(m.contributionMarginPerCustomer).toBeCloseTo(4.5, 6);
    // Break-Even Customers = OpEx / 4.50
    expect(m.breakEvenCustomers).toBeCloseTo(m.totalOpEx / 4.5, 4);
  });

  it("includes payment processing fees (2.9% + $0.30/customer) when toggled ON", () => {
    const m = computePnl({
      ...DEFAULT_PNL_INPUTS,
      paymentFeesEnabled: true,
    });

    // 250,000 * 0.029 + 50,000 * 0.30 = 7,250 + 15,000 = 22,250
    expect(m.paymentFees).toBeCloseTo(22_250, 6);
    expect(m.grossProfit).toBeCloseTo(202_750, 6);
    expect(m.totalCosts).toBeCloseTo(25_000 + 22_250 + m.totalOpEx, 6);
    expect(m.pretaxProfit).toBeCloseTo(250_000 - m.totalCosts, 6);
    expect(m.netProfit).toBeCloseTo(m.pretaxProfit - m.incomeTax, 6);
    // Contribution margin = 5 * 0.90 - (5 * 0.029 + 0.30) = 4.50 - 0.445 = 4.055
    expect(m.contributionMarginPerCustomer).toBeCloseTo(4.055, 6);
    expect(m.breakEvenCustomers).toBeCloseTo(m.totalOpEx / 4.055, 4);
  });

  it("defines quick-load presets including 100k and 1M", () => {
    expect(PNL_PRESETS.map((p) => p.id)).toEqual([
      "1m-scale",
      "100k-scale",
      "50k-full",
      "10k-modest",
      "5k-modest",
      "2k-modest",
    ]);

    const at100k = PNL_PRESETS.find((p) => p.id === "100k-scale")!;
    expect(at100k.inputs.customers).toBe(100_000);
    const at1m = PNL_PRESETS.find((p) => p.id === "1m-scale")!;
    expect(at1m.inputs.customers).toBe(1_000_000);

    const modest10k = PNL_PRESETS.find((p) => p.id === "10k-modest")!;
    expect(modest10k.inputs.customers).toBe(10_000);
    expect(modest10k.inputs.foundersPayroll).toBe(15_000);
    expect(modest10k.inputs.csPayroll).toBe(4_000);
  });

  it("scales customer support faster than a flat lean curve", () => {
    const at10k = autoAdjustForScale(10_000, 5, {}, DEFAULT_PNL_INPUTS);
    const at50k = autoAdjustForScale(50_000, 5, {}, DEFAULT_PNL_INPUTS);
    const at100k = autoAdjustForScale(100_000, 5, {}, DEFAULT_PNL_INPUTS);
    const at1m = autoAdjustForScale(1_000_000, 5, {}, DEFAULT_PNL_INPUTS);

    // Roughly 1 CS FTE (~$4k) per ~12-15k self-serve customers once past early stage.
    expect(at10k.csPayroll).toBeGreaterThanOrEqual(3_000);
    expect(at50k.csPayroll).toBeGreaterThanOrEqual(8_000);
    expect(at100k.csPayroll).toBeGreaterThan(at50k.csPayroll);
    expect(at1m.csPayroll).toBeGreaterThanOrEqual(80_000);
    expect(at1m.csPayroll).toBeGreaterThan(at100k.csPayroll * 4);
  });

  it("keeps HR near zero and legal modest while the company is small", () => {
    const at2k = autoAdjustForScale(2_000, 5, {}, DEFAULT_PNL_INPUTS);
    const at50k = autoAdjustForScale(50_000, 5, {}, DEFAULT_PNL_INPUTS);
    expect(at2k.hrSpend).toBe(0);
    expect(at2k.legalSpend).toBeLessThanOrEqual(500);
    expect(at2k.complianceSpend).toBeLessThanOrEqual(200);
    expect(at50k.hrSpend).toBeGreaterThan(at2k.hrSpend);
    expect(at50k.legalSpend).toBeGreaterThan(at2k.legalSpend);
  });

  it("applies no income tax under the UAE free allowance", () => {
    const m = computePnl({
      ...DEFAULT_PNL_INPUTS,
      customers: 2_000,
      foundersPayroll: 3_000,
      engineersPayroll: 4_000,
      productPayroll: 0,
      csPayroll: 0,
      marketingSpend: 1_000,
      hrSpend: 0,
      legalSpend: 300,
      complianceSpend: 100,
      infraPct: 7,
    });
    // Pretax annual is well under $102k free allowance → $0 tax
    expect(m.pretaxProfit * 12).toBeLessThan(DEFAULT_PNL_INPUTS.incomeTaxFreeAnnual);
    expect(m.incomeTax).toBe(0);
    expect(m.netProfit).toBe(m.pretaxProfit);
  });

  it("handles zero customers and non-positive contribution margin without NaN/Infinity", () => {
    const zeroCustomers = computePnl({ ...DEFAULT_PNL_INPUTS, customers: 0 });
    expect(zeroCustomers.revenue).toBe(0);
    expect(zeroCustomers.netMarginPct).toBe(0);
    expect(zeroCustomers.incomeTax).toBe(0);
    expect(zeroCustomers.netProfit).toBe(-zeroCustomers.totalCosts);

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

  it("computes multi-tier comparison across 1M down to 2k in fixed and auto modes", () => {
    const fixed = tierComparison(DEFAULT_PNL_INPUTS, "fixed");
    expect(fixed.map((p) => p.customers)).toEqual([
      1_000_000,
      100_000,
      50_000,
      10_000,
      5_000,
      2_000,
    ]);
    expect(fixed.map((p) => p.label)).toEqual([
      "1M",
      "100k",
      "50k",
      "10k",
      "5k",
      "2k",
    ]);
    const opEx = DEFAULT_PNL_INPUTS.foundersPayroll +
      DEFAULT_PNL_INPUTS.engineersPayroll +
      DEFAULT_PNL_INPUTS.productPayroll +
      DEFAULT_PNL_INPUTS.csPayroll +
      DEFAULT_PNL_INPUTS.marketingSpend +
      DEFAULT_PNL_INPUTS.hrSpend +
      DEFAULT_PNL_INPUTS.legalSpend +
      DEFAULT_PNL_INPUTS.complianceSpend;
    const at50k = fixed.find((p) => p.customers === 50_000)!;
    const pretax = 250_000 - 25_000 - opEx;
    expect(at50k.netProfit).toBeCloseTo(
      computePnl({ ...DEFAULT_PNL_INPUTS, customers: 50_000 }).netProfit,
      6,
    );
    expect(pretax).toBe(computePnl(DEFAULT_PNL_INPUTS).pretaxProfit);

    const editedHighOpEx = {
      ...DEFAULT_PNL_INPUTS,
      foundersPayroll: 45_000,
      engineersPayroll: 45_000,
    };
    const fixedHigh = tierComparison(editedHighOpEx, "fixed");
    const auto = tierComparison(editedHighOpEx, "auto");
    const auto10k = auto.find((p) => p.customers === 10_000)!;
    const fixed10k = fixedHigh.find((p) => p.customers === 10_000)!;
    // Auto mode ignores manual slider pins and scales OpEx smoothly per tier
    expect(auto10k.opEx).toBeLessThan(fixed10k.opEx);
    expect(auto10k.netProfit).toBeGreaterThan(0);
    expect(auto.find((p) => p.customers === 5_000)!.netProfit).toBeGreaterThan(0);
    expect(auto.find((p) => p.customers === 2_000)!.netProfit).toBeGreaterThan(0);
  });

  it("exports structured CSV rows with monthly and annualized figures", () => {
    const m = computePnl(DEFAULT_PNL_INPUTS);
    const csv = pnlToCsv(DEFAULT_PNL_INPUTS, m);
    expect(csv).toContain("Line Item,Monthly (USD),Annualized (USD),% of Revenue");
    expect(csv).toContain('"Revenue",250000.00,3000000.00,100.0%');
    expect(csv).toContain('"Pretax Profit / (Loss)"');
    expect(csv).toContain('"Net Profit / (Loss)"');
    expect(csv).toContain('"HR"');
    expect(csv).toContain('"Legal"');
    expect(csv).toContain('"Compliance"');
    expect(m.netProfit).toBeCloseTo(114_788, 0);
  });
});

describe("category totals without editable cost lines", () => {
  it("fills byCategory from the classic payroll, hosting, and ops fields", () => {
    const m = computePnl(DEFAULT_PNL_INPUTS);
    expect(m.byCategory.cogs).toBe(m.infrastructure);
    expect(m.byCategory.payroll).toBe(m.totalPayroll);
    expect(m.byCategory.marketing).toBe(DEFAULT_PNL_INPUTS.marketingSpend);
    expect(m.byCategory.other).toBe(
      DEFAULT_PNL_INPUTS.hrSpend +
        DEFAULT_PNL_INPUTS.legalSpend +
        DEFAULT_PNL_INPUTS.complianceSpend,
    );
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

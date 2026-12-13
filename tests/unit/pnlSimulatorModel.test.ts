import { describe, expect, it } from "vitest";
import {
  DEFAULT_PNL_INPUTS,
  PNL_PRESETS,
  autoAdjustForScale,
  computePnl,
  pnlToCsv,
  tierComparison,
} from "@/lib/pnl-simulator/model";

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

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { ResourceSummary } from "../types.js";
import { diffResources, evaluateBudget, formatBudgetReport, loadBudgetConfig } from "./rules.js";

const SAMPLE: ResourceSummary = {
  cpuInstructions: 50_000,
  readBytes: 2_048,
  writeBytes: 512,
  minResourceFee: "100000",
  readOnlyKeys: 2,
  readWriteKeys: 1,
  eventCount: 1,
  contractId: "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  functionName: "transfer",
};

test("evaluateBudget passes when all metrics are within limits", () => {
  const result = evaluateBudget(SAMPLE, {
    maxCpuInstructions: 100_000,
    maxReadBytes: 4_096,
    maxWriteBytes: 1_024,
    maxResourceFee: "200000",
  });
  assert.equal(result.pass, true);
  assert.equal(result.violations.length, 0);
  assert.equal(result.utilization.maxCpuInstructions, 50);
  assert.match(formatBudgetReport(result, "markdown"), /PASS/);
});

test("evaluateBudget reports violations and honors perContract overrides", () => {
  const result = evaluateBudget(SAMPLE, {
    maxCpuInstructions: 100_000,
    perContract: {
      [SAMPLE.contractId!]: { maxCpuInstructions: 25_000 },
    },
  });
  assert.equal(result.pass, false);
  assert.equal(result.violations.length, 1);
  assert.equal(result.violations[0]?.metric, "maxCpuInstructions");
  assert.match(formatBudgetReport(result, "text"), /FAIL/);
});

test("diffResources calculates deltas and percentages", () => {
  const next: ResourceSummary = { ...SAMPLE, cpuInstructions: 75_000, eventCount: 3 };
  const diffs = diffResources(SAMPLE, next);
  const cpu = diffs.find((d) => d.metric === "cpuInstructions");
  assert.equal(cpu?.delta, 25_000);
  assert.equal(cpu?.percentChange, 50);
});

test("diffResources preserves BigInt precision for minResourceFee deltas", () => {
  const largeBase: ResourceSummary = { ...SAMPLE, minResourceFee: "9007199254740993" };
  const largeNext: ResourceSummary = { ...SAMPLE, minResourceFee: "9007199254740994" };
  const largeDiffs = diffResources(largeBase, largeNext);
  const largeFee = largeDiffs.find((d) => d.metric === "minResourceFee");
  assert.equal(largeFee?.baseline, "9007199254740993");
  assert.equal(largeFee?.current, "9007199254740994");
  assert.equal(largeFee?.delta, "1");
  assert.doesNotThrow(() => JSON.stringify(largeDiffs));

  const reduced = diffResources(
    { ...SAMPLE, minResourceFee: "200000" },
    { ...SAMPLE, minResourceFee: "150000" },
  ).find((d) => d.metric === "minResourceFee");
  assert.equal(reduced?.delta, "-50000");
  assert.equal(reduced?.percentChange, -25);

  const fromZero = diffResources(
    { ...SAMPLE, minResourceFee: "0" },
    { ...SAMPLE, minResourceFee: "1000" },
  ).find((d) => d.metric === "minResourceFee");
  assert.equal(fromZero?.delta, "1000");
  assert.equal(fromZero?.percentChange, null);
});

test("evaluateBudget fires a violation when eventCount exceeds maxEventCount", () => {
  const result = evaluateBudget({ ...SAMPLE, eventCount: 4 }, { maxEventCount: 3 });
  assert.equal(result.pass, false);
  assert.equal(result.violations.length, 1);
  assert.equal(result.violations[0]?.metric, "maxEventCount");
  assert.equal(result.violations[0]?.actual, 4);
  assert.equal(result.violations[0]?.limit, 3);
  assert.match(result.violations[0]?.message ?? "", /Events: 4 exceeds budget 3/);
});

test("evaluateBudget passes at exactly maxEventCount and reports utilization", () => {
  const result = evaluateBudget({ ...SAMPLE, eventCount: 2 }, { maxEventCount: 2 });
  assert.equal(result.pass, true);
  assert.equal(result.utilization.maxEventCount, 100);
  assert.equal(evaluateBudget(SAMPLE, { maxEventCount: 4 }).utilization.maxEventCount, 25);
  // No limit set, no utilization entry.
  assert.equal(evaluateBudget(SAMPLE, {}).utilization.maxEventCount, undefined);
});

test("evaluateBudget honors perContract maxEventCount overrides", () => {
  const config = {
    maxEventCount: 10,
    perContract: { [SAMPLE.contractId!]: { maxEventCount: 0 } },
  };
  const result = evaluateBudget(SAMPLE, config);
  assert.equal(result.appliedLimits.maxEventCount, 0);
  assert.equal(result.pass, false);
  assert.equal(evaluateBudget(SAMPLE, config, "COTHER").pass, true);
});

test("loadBudgetConfig accepts maxEventCount and rejects invalid values", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "soroban-trace-"));
  const write = (config: unknown) => {
    const file = path.join(dir, "soroban-budget.json");
    fs.writeFileSync(file, JSON.stringify(config));
    return file;
  };
  try {
    assert.equal(loadBudgetConfig(write({ maxEventCount: 5 })).maxEventCount, 5);
    assert.throws(() => loadBudgetConfig(write({ maxEventCount: -1 })), /Invalid maxEventCount/);
    assert.throws(() => loadBudgetConfig(write({ maxEventCount: "5" })), /Invalid maxEventCount/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

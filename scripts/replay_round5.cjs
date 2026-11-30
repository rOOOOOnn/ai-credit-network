const engine = require("../engine/contagion_engine.js");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");
const options = { forecastThrough: 2033, includeFirstGpuRefresh: true, audit4Contracts: true };
const base = { lifecycle: true, financing: true, forecasts: true };
const severe = { round5: { ...base, path: "severe" },
  ocean: { fundingAvailability: 30, refiSuccessRate: 40, interestRate: 12, maxCapacity: 50, creditTighteningBps: 325 },
  gpuCollateralHaircut: 0.4 };
const run = inputs => engine.runSimulation(entities, transactions, { ...options, ...inputs });
const quarter = "2033Q4";
const asText = value => value == null ? "-" : typeof value === "number" ? value.toFixed(4) : String(value);
function table(columns, rows) {
  console.log("| " + columns.join(" | ") + " |");
  console.log("| " + columns.map(() => "---").join(" | ") + " |");
  for (const row of rows) console.log("| " + row.map(asText).join(" | ") + " |");
}
const cases = new Map([
  ["Original", run({})], ["Lifecycle only", run({ round5: { lifecycle: true } })],
  ["Financing only", run({ round5: { financing: true } })], ["Forecasts only", run({ round5: { forecasts: true } })],
  ["Combined", run({ round5: base })], ["Severe", run(severe)]
]);
const studied = ["AMZN", "NVDA", "CRWV", "ANTHROPIC"];
const first = (result, id) => result.scenarioSummary[id]?.defaultQuarter ?? null;
const ending = (result, id) => result.timeline[quarter].entities[id];
const periods = result => result.allQuarters.filter(q => q >= "2026Q4").map(q => result.timeline[q]);
const total = (result, id, field) => periods(result).reduce((sum, period) => sum + (period.entities[id].financingCashSources?.[field] ?? 0), 0);
const peak = (result, id) => Math.max(...periods(result).map(period => period.entities[id].fundingGap ?? 0));
console.log("### Network results");
table(["Case", "AMZN first L3", "NVDA first L3", "CRWV first L3", "ANTHROPIC first L3", "All entities with an L3 trigger"],
  [...cases].map(([label, result]) => [label, ...studied.map(id => first(result, id)), entities
    .filter(entity => first(result, entity.id)).map(entity => [entity.id, first(result, entity.id)])
    .sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0])).map(pair => pair.join(" ")).join(", ")]));
console.log("\n### Amazon");
table(["Case", "2033Q4 CapEx", "2033Q4 FCF", "Peak funding gap"],
  [...cases].map(([label, result]) => [label, ending(result, "AMZN").capex, ending(result, "AMZN").fcf, peak(result, "AMZN")]));
console.log("\n### Amazon CapEx sensitivity");
table(["Quarterly scenario input", "First L3", "2033Q4 CapEx", "2033Q4 FCF", "Peak funding gap"],
  [...[60, 65, 70, 72, 75].map(capex => [capex, run({ round5: base, overrides: { AMZN: { capex } } })]), ["Declining", cases.get("Combined")]]
    .map(([label, result]) => [label, first(result, "AMZN"), ending(result, "AMZN").capex, ending(result, "AMZN").fcf, peak(result, "AMZN")]));
console.log("\n### NVIDIA");
table(["Case", "2033Q4 revenue", "2033Q4 modeled growth (%)", "Total TX59 L2 revenue loss", "TX59 L2 after expiry"],
  [...cases].map(([label, result]) => {
    const loss = rows => rows.flatMap(p => p.contagionLog).filter(e => e.txId === "TX59" && e.layer === "L2_COMMERCIAL")
      .reduce((sum, event) => sum + event.impactB, 0);
    return [label, ending(result, "NVDA").revenue, 100 * ending(result, "NVDA").revenueGrowth,
      loss(periods(result)), loss(periods(result).filter(p => p.quarter > "2028Q4"))];
  }));
console.log("\n### CoreWeave");
table(["Case", "First L3", "Total assumed equity", "Total assumed new debt", "Total debt rollover", "Ending remaining issuance capacity"],
  [["Original", cases.get("Original")], ["Combined", cases.get("Combined")], ["Combined without assumed equity",
    run({ round5: { ...base, coreWeaveEquity: false } })], ["Severe", cases.get("Severe")]]
    .map(([label, result]) => [label, first(result, "CRWV"),
      total(result, "CRWV", "scenarioEquity") + total(result, "CRWV", "legacyNonDebtFinancing"),
      total(result, "CRWV", "scenarioDebt") + total(result, "CRWV", "legacyNewDebt"),
      total(result, "CRWV", "debtRollover"), ending(result, "CRWV").financingForecast?.remainingCapacity]));
console.log("\n### Anthropic");
table(["Case", "Opening cash", "Current investments", "Equity offering cash posted", "2026Q4 closing cash", "2033Q4 closing cash", "First L3"],
  [["Include estimated issuer net proceeds", cases.get("Combined")], ["Exclude estimated issuer net proceeds",
    run({ round5: base, overrides: { ANTHROPIC: { includeScheduledEquity: false } } })]].map(([label, result]) => {
    const { ipoLiquidityBridge: b, cash } = result.timeline["2026Q4"].entities.ANTHROPIC;
    return [label, b.openingCashBeforeOffering, b.currentInvestments, b.offeringCashIncluded, cash,
      ending(result, "ANTHROPIC").cash, first(result, "ANTHROPIC")];
  }));

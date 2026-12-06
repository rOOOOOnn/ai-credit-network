const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const engine = require("../engine/contagion_engine");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");
const archive = require("../docs/audit7_1_model_results.json");
const root = path.resolve(__dirname, "..");
const audit7 = "a13b9cd64fea1ab8022933ad24046af03ee4f5d6";
const audit71 = "f822f2ccd49c7acdbbabb5accd16e575d590aa37";
const major = ["MSFT", "AMZN", "GOOGL", "META", "CRWV", "NBIS", "APLD", "CORZ", "OPENAI", "ANTHROPIC", "NVDA", "ORCL"];
const economic = { retainedUnclassifiedShare: .5, capacityAttrition: .05,
  capacitySensitiveRevenueShare: .5, reinvestmentRecovery: .1 };
const round = value => Number(value.toFixed(4));
const sum = values => round(values.reduce((a, b) => a + (b ?? 0), 0));
const minFinite = values => Math.min(...values.filter(Number.isFinite));
const periods = result => result.allQuarters.filter(q => result.timeline[q].financingLedger);
function historical(commit) {
  const module = { exports: {} };
  const source = execFileSync("git", ["show", `${commit}:engine/contagion_engine.js`], { cwd: root, encoding: "utf8" });
  vm.runInNewContext(source, { module });
  return module.exports;
}
function model(inputs, runtime = engine) {
  const { preset, ...options } = inputs;
  return preset ? runtime.runContractRiskScenario(entities, transactions, preset, options)
    : runtime.runSimulation(entities, transactions, options);
}
function company(result, id, qs = periods(result)) {
  const states = qs.map(q => result.timeline[q].entities[id]);
  const last = states.at(-1);
  const value = field => sum(states.map(state => state[field]));
  const capex = field => states.some(state => Number.isFinite(state.capexComposition?.[field]))
    ? sum(states.map(state => state.capexComposition?.[field])) : null;
  const gross = value("capex");
  const maintenance = capex("maintenance");
  const committed = capex("committed");
  const observedCapacity = states.filter(state => state.workoutInvestment);
  return { firstDefault: result.scenarioSummary[id]?.defaultQuarter ?? null, endRevenue: last.revenue,
    cumulativeRevenue: value("revenue"), cumulativeOcf: value("ocf"), cumulativeFcf: value("fcf"),
    cumulativeCapex: gross, operatingCashDirectCost: sum(states.map(s => s.operatingCashBridge?.incrementalComputeCashCost)),
    accruedInterest: value("interestExp"), cashInterest: value("cashInterestPaid"),
    cashTax: sum(states.map(s => s.cashTaxLedger?.cashTaxPaid)), ebitda: null,
    modeledMaintenance: maintenance, modeledCommitment: committed, modeledDiscretionary: capex("discretionary"),
    modeledDeferral: capex("deferredThisQuarter"), modeledDiscretionaryCut: capex("cut"), cancellation: null,
    modeledReplacement: capex("replacement"), modeledUnclassified: capex("unknown"),
    suspendedBaseCapex: sum(states.map(s => s.workoutCapitalPolicy?.suspendedBaseCapex)),
    endDebt: last.debt, endCashOnHand: last.cashOnHand, endLiquidity: last.availableLiquidity,
    endUndrawn: last.undrawnCommittedFacilities ?? last.undrawnCredit,
    endGrossShortfall: last.fundingGap, endNetFunding: last.requiredFinancing,
    duePrincipal: value("auditedRefinancingPrincipalDue"), actualRollover: sum(states.map(s => s.financingCashSources?.debtRollover)),
    endDSCR: last.debtServiceCoverage, endFleetValue: last.gpuCollateralValue ?? null,
    endCapacityFactor: observedCapacity.at(-1)?.workoutInvestment.closingCapacityFactor ?? null };
}
function summarize(result, withCompanies = false) {
  const qs = periods(result);
  const ids = result.riskRanking.filter(row => row.corporateRankEligible && row.inputStatus !== "Unavailable").map(row => row.id);
  const rows = Object.fromEntries(ids.map(id => [id, company(result, id, qs)]));
  const defaults = ids.filter(id => rows[id].firstDefault).map(id => [id, rows[id].firstDefault]).sort();
  const pool = qs.map(q => result.timeline[q].scenarioFundingPools.PRIVATE_CREDIT_OCEAN);
  const events = qs.flatMap(q => result.timeline[q].contagionLog);
  const facilities = qs.flatMap(q => Object.values(result.timeline[q].lenderLedger ?? {}));
  return { horizon: [qs[0], qs.at(-1)], defaults, defaultCount: defaults.length,
    debtCreditLoss: sum(result.creditEvents.filter(event => engine.DEBT_TX_TYPES.includes(event.type)).map(e => e.recognizedLoss)),
    creditEventLoss: sum(result.creditEvents.map(e => e.recognizedLoss)),
    identifiedLenderImpairment: sum(facilities.filter(row => row.lender).map(row => row.creditImpairment)),
    poolCapitalImpairment: sum(facilities.filter(row => row.lender === "PRIVATE_CREDIT_OCEAN").map(row => row.creditImpairment)),
    poolMinAvailable: minFinite(pool.map(row => row.availableForNewIssuance)),
    affectedEntities: new Set(events.map(e => e.to).filter(Boolean)).size, maxHop: Math.max(0, ...events.map(e => e.hop ?? 0)),
    aggregate: Object.fromEntries(["cumulativeRevenue", "cumulativeOcf", "cumulativeFcf", "cumulativeCapex",
      "cashTax", "cashInterest", "accruedInterest", "operatingCashDirectCost", "endDebt", "endGrossShortfall",
      "endNetFunding", "actualRollover", "duePrincipal"].map(field => [field, sum(Object.values(rows).map(row => row[field]))])),
    ...(withCompanies ? { companies: Object.fromEntries(major.map(id => [id, rows[id]])) } : {}) };
}

const audit7Baseline = summarize(model({ forecastQuarters: 9 }, historical(audit7)), true);
const audit71Baseline = summarize(model({ forecastQuarters: 9 }, historical(audit71)), true);
const baseline = summarize(model({ forecastQuarters: 9 }), true);
assert.equal(JSON.stringify(audit71Baseline), JSON.stringify(baseline), "Archived default conventions must reproduce");
const attribution = Object.fromEntries(Object.keys(baseline.aggregate).map(key => [key,
  round(audit71Baseline.aggregate[key] - audit7Baseline.aggregate[key])]));
assert.ok(Math.abs(attribution.cumulativeFcf - attribution.cumulativeOcf + attribution.cumulativeCapex) <= .0001);

const sensitivities = {};
function run(name, inputs, withCompanies = false) {
  sensitivities[name] = { inputs, ...summarize(model(inputs), withCompanies) };
}
for (const [name, share] of Object.entries({ expansionSuspended: 0, partialReinvestment: .5, committedAndContinued: 1 })) {
  for (const horizon of [9, 21, 41]) run(`${name}-${horizon}`, { forecastQuarters: horizon,
    workoutInvestment: { ...economic, retainedUnclassifiedShare: share } }, true);
}
run("maintenanceProxy", { forecastQuarters: 21, workoutInvestment: { ...economic, retainedUnclassifiedShare: .25 } }, true);
run("investDuringRestructuring", { forecastQuarters: 21, workoutInvestment: economic,
  overrides: { CRWV: { workoutInvestment: { ...economic,
    retainedUnclassifiedShareByQuarter: Object.fromEntries([2028, 2029, 2030, 2031].flatMap(year =>
      [1, 2, 3, 4].map(q => [`${year}Q${q}`, 1]))) } } } }, true);
for (const rate of [0, 25, 50, 85, 100]) run(`marketRefinancing-${rate}`, { forecastQuarters: 21,
  ocean: { refiSuccessRate: rate }, workoutInvestment: economic }, true);
for (const haircut of [0, .1, .2, .3, .4, .5, .6]) run(`collateral-${haircut}`, { forecastQuarters: 9, gpuCollateralHaircut: haircut });
for (const lgd of [.25, .45, .65, .85]) run(`recovery-${lgd}`, { forecastQuarters: 9, lgd });
for (const guaranteeCallRate of [0, .5]) run(`guarantee-${guaranteeCallRate}`, { forecastQuarters: 21, guaranteeCallRate });
for (const longRunGrowth of [-.005, .005]) run(`terminal-${longRunGrowth}`, { forecastQuarters: 41, workoutInvestment: economic,
  longRunGrowth }, true);

// Controlled exposures are separate from named-company records with no verified pledge schedule.
const gpu = { id: "GPU", payer: "PRIVATE_CREDIT_OCEAN", receiver: "BORROWER", type: "GPU-backed Financing",
  startQ: "2026Q3", endQ: "2031Q4", totalCommitment: 10, amountDrawn: 10, amountRepaid: 0 };
const syntheticCompanies = [
  { id: "BORROWER", financials: { "2026Q3": { cash: 4, debt: 10, revenue: 10 } },
    defaults: { interestRate: 0, capex: 0, ocfMarginBeforeFinancing: 0, revGrowth: 0 } },
  { id: "PRIVATE_CREDIT_OCEAN", isOcean: true }
];
const controlledLiquidation = [];
for (const haircut of [0, .1, .2, .3, .4, .5, .6]) for (const delay of [0, 4]) {
  const inputs = { forecastQuarters: 1, forcedDefaultsByQuarter: { "2026Q4": ["BORROWER"] },
    gpuCollateralHaircut: haircut, lgd: .5, ocean: { cumulativeCapacity: 20 },
    collateralTerms: { GPU: { eligibleCollateralValue: 16, maintenanceLtv: .75, liquidationHaircut: .25,
      recoveryDelayQuarters: delay, recoveryDiscountRate: .2 } } };
  const result = engine.runSimulation(syntheticCompanies, [gpu], inputs);
  const quarter = result.timeline["2026Q4"];
  const collateral = quarter.entities.BORROWER.gpuMarginByFacility.GPU;
  const event = result.creditEvents.find(e => e.txId === "GPU");
  controlledLiquidation.push({ haircut, delay, stressedLtv: collateral.stressedLtv,
    marginCall: collateral.cureAmount, recognizedLoss: event.recognizedLoss,
    collateralRecovery: event.collateralRecovery, cashRecovery: quarter.lenderLedger.GPU.realizedRecovery,
    poolNav: quarter.scenarioFundingPools.PRIVATE_CREDIT_OCEAN.modeledNav });
}

const reverseStress = [];
for (const demandShock of [.1, .25, .5]) for (const rates of [0, 200, 400]) for (const capacity of [2, 25, 100]) {
  const result = model({ forecastQuarters: 9, preset: "baseline", floatingRateShockBps: rates,
    gpuCollateralHaircut: rates / 1000, lgd: .45 + rates / 2000, workoutInvestment: economic,
    ocean: { cumulativeCapacity: capacity, maxCapacity: capacity, refiSuccessRate: capacity === 2 ? 10 : 50 },
    contractRisk: { demandShock, demandExposure: Object.fromEntries(major.map(id => [id, 1])) },
    ...(rates === 400 ? { forcedDefaultsByQuarter: { "2027Q2": ["CEG"] } } : {}) });
  reverseStress.push({ demandShock, rates, capacity, ...summarize(result) });
}

const output = { auditedCommit: audit71, currency: "USD billions", audit7Baseline, audit71Baseline, baseline,
  attribution, archivedInventory: { scenarios: Object.keys(archive.cases).length, reverseStress: archive.reverseStressGrid.length,
    verification: "node tests/audit7_1_replay.cjs" }, sensitivities, controlledLiquidation, reverseStress };
const file = path.join(root, "docs/audit7_2_scenario_results.json");
const serialized = JSON.stringify(output, null, 2) + "\n";
if (process.argv.includes("--write")) fs.writeFileSync(file, serialized);
else if (process.argv.includes("--check")) {
  assert.equal(serialized, fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n"));
  console.log(`${Object.keys(sensitivities).length} sensitivities, ${reverseStress.length} joint stresses and ${controlledLiquidation.length} liquidation controls reproduce`);
} else process.stdout.write(serialized);

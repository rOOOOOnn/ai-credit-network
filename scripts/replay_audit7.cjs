const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const creditTotals = require("./audit7_1_credit_totals.cjs");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "engine/contagion_engine.js"), "utf8");
const engine = require("../engine/contagion_engine");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");
const prior = require("../docs/audit6_model_results.json");
const auditedCommit = "126846db8c9a7e57c4977e5e7a67afe63cef89f5";
const readEngine = code => {
  const module = { exports: {} };
  vm.runInNewContext(code, { module });
  return module.exports;
};

const cases = Object.fromEntries(Object.entries(prior.scenarios).map(([id, row]) => [id, row.parameters]));
const fundingPlan = { mode: "manual", capacity: 20, quarterlyLimit: 5, annual: { 2027: { debt: 20 } } };
Object.assign(cases, {
  auditBaseline: { forecastQuarters: 9 },
  auditFiveYear: { forecastQuarters: 21 },
  auditTenYear: { forecastQuarters: 41 },
  demandAndCredit: { preset: "demand50", ocean: { maxCapacity: 40, cumulativeCapacity: 40, refiSuccessRate: 15 } },
  collateralAndRollover: { preset: "rolloverFailure", gpuCollateralHaircut: .5 },
  ratesAndCapex: { preset: "flexible25", floatingRateShockBps: 300 },
  correlatedDefault: { forcedDefaultsByQuarter: { "2026Q4": ["AMZN", "NVDA"] } },
  poolAndCollateral: { ocean: { maxCapacity: 2, cumulativeCapacity: 2 }, gpuCollateralHaircut: .5,
    financingPlans: { CRWV: fundingPlan, NBIS: fundingPlan, OPENAI: fundingPlan } },
  poolCapitalConstrained: { ocean: { originationCapitalBudget: 2, maxCapacity: 20, cumulativeCapacity: 20 },
    financingPlans: { NBIS: fundingPlan, OPENAI: fundingPlan } },
  estimatedSpendingHigh: { forecastQuarters: 9, commercialExposureBasis: "quarterly-spending",
    forcedDefaultsByQuarter: { "2026Q4": ["AMZN"] } },
  estimatedSpendingLow: { forecastQuarters: 9, commercialExposureBasis: "excluded",
    forcedDefaultsByQuarter: { "2026Q4": ["AMZN"] } },
  securitiesHalf: { forecastQuarters: 9, openingInvestmentSaleFraction: .5 },
  securitiesFull: { forecastQuarters: 9, openingInvestmentSaleFraction: 1 },
  higherCashTax: { overrides: { NVDA: { cashTax: { effectiveRate: .25 } } } },
  delayedCashTax: { overrides: { NVDA: { cashTax: { paymentFractionByQuarter: { "2026Q4": 0 } } } } },
  utilityDisruption: { forcedDefaultsByQuarter: { "2026Q4": ["CEG", "VST"] } },
  explicitRenegotiation: { preset: "renegotiation", contractRisk: {
    incrementalSchedules: { TX13: { confirmedOutsideBaseCash: true, remainingObligation: 5,
      assumedPartialCancellationConsent: true, partialCancellationPenaltyRate: .2,
      paymentSchedule: [{ quarter: "2027Q4", mandatory: 3 }] } },
    renegotiationActions: { TX13: { cancel: true, cancelQuarter: "2027Q4", cancelAmount: 1 } }
  } }
});

function simulate(runtime, { preset, counterfactual, ...options }) {
  if (counterfactual) {
    const anchor = "const interestPaid = money(namedInterest + residualInterest);";
    assert.equal(source.split(anchor).length, 2);
    runtime = readEngine(source.replace(anchor, 'const interestPaid = e.id === "AMZN" ? money(begDebt * Math.max(0, oceanBaseRate + spread) / 4) : money(namedInterest + residualInterest);'));
  }
  return preset ? runtime.runContractRiskScenario(entities, transactions, preset, options)
    : runtime.runSimulation(entities, transactions, options);
}

const total = values => Number(values.reduce((sum, amount) => sum + (amount ?? 0), 0).toFixed(4));
const sortedDefaults = result => Object.entries(result.scenarioSummary)
  .filter(([, row]) => row.defaultQuarter)
  .map(([id, row]) => ({ id, quarter: row.defaultQuarter }))
  .sort((a, b) => a.quarter.localeCompare(b.quarter) || a.id.localeCompare(b.id));
function summarize(result, includeProfiles = false) {
  const periods = Object.values(result.timeline).filter(period => period.financingLedger);
  const first = periods[0];
  const last = periods.at(-1);
  const corporateIds = new Set(result.riskRanking.filter(row => row.corporateRankEligible && row.inputStatus !== "Unavailable")
    .map(row => row.id));
  const corporateRows = period => Object.entries(period.entities).filter(([id]) => corporateIds.has(id)).map(([, row]) => row);
  const events = periods.flatMap(period => period.contagionLog);
  const defaults = sortedDefaults(result);
  const layers = ["L1_FINANCIAL", "L2_COMMERCIAL", "L3_OPERATIONAL", "L4_SECONDARY"];
  return {
    horizon: [first.quarter, last.quarter], defaults, corporateDefaults: defaults.filter(row => corporateIds.has(row.id)),
    endingCash: total(corporateRows(last).map(row => row.cash)),
    endingDebt: total(corporateRows(last).map(row => row.debt)),
    endingFundingGap: total(corporateRows(last).map(row => row.fundingGap)),
    endingNetFundingRequirement: total(corporateRows(last).map(row => row.netFundingRequirement ?? row.requiredFinancing)),
    endingInterestPayableIdentified: corporateRows(last).some(row => row.interestPayable != null)
      ? total(corporateRows(last).map(row => row.interestPayable)) : null,
    cumulativeFcf: total(periods.flatMap(period => corporateRows(period).map(row => row.fcf))),
    lenderCreditImpairment: total(result.creditEvents.filter(event => engine.DEBT_TX_TYPES.includes(event.type))
      .map(event => event.recognizedLoss)),
    recognizedFinancialLoss: total(result.creditEvents.map(event => event.recognizedLoss)),
    contagion: Object.fromEntries(layers.map(layer => {
      const rows = events.filter(event => event.layer === layer);
      return [layer, { events: rows.length, impact: total(rows.map(row => row.impactB)) }];
    })),
    affectedEntities: new Set(events.map(event => event.to).filter(Boolean)).size,
    maxPropagationHop: Math.max(0, ...events.map(event => event.hop ?? 0)),
    finalPrivateFund: last.scenarioFundingPools.PRIVATE_CREDIT_OCEAN,
    negotiatedContracts: periods.flatMap(period => Object.values(period.contractPaymentLedger ?? {}))
      .filter(row => row.cancelledCommitment > 0)
      .map(row => ({ id: row.txId, quarter: row.quarter, cancelledCommitment: row.cancelledCommitment,
        penalty: row.cancellationCost, paid: row.actualCashPaid })),
    tx59: { postExpiryEvents: periods.filter(p => p.quarter > "2028Q4").flatMap(p => p.contagionLog)
      .filter(event => event.txId === "TX59").length },
    ranks: result.riskRanking.filter(row => row.rank != null).map(row => [row.id, row.rank]),
    ...(includeProfiles ? { riskProfiles: result.riskRanking.map(row => ({
      id: row.id, metrics: row.metrics, observedRiskDimensions: row.observedRiskDimensions, dimensionRanks: row.dimensionRanks
    })) } : {}),
    limitations: result.scenarioLimitations
  };
}

function validate(result, scenario) {
  const counts = { liquidityBridges: 0, facilityBalances: 0, poolCashBridges: 0, interestBridges: 0 };
  const close = (a, b, label) => assert.ok(Math.abs(a - b) <= .000101, `${scenario} ${label}: ${a} != ${b}`);
  for (const period of Object.values(result.timeline).filter(row => row.financingLedger)) {
    for (const [id, row] of Object.entries(period.entities)) {
      if (!Number.isFinite(row.fcf)) continue;
      close(row.fcf, row.ocf - row.capex, `${period.quarter} ${id} FCF`);
      close(row.cash, row.begCash + row.fcf + row.newDebt + row.rcfDraw + row.equityInflow -
        row.principalRepay - row.leasePrincipal - row.gpuMarginCall + row.disposalProceeds + row.openingInvestmentSale -
        (row.projectGuaranteeCashPaid ?? 0) - (row.unallocatedGuaranteeCashPaid ?? 0), `${period.quarter} ${id} cash`);
      counts.liquidityBridges++;
    }
    for (const row of Object.values(period.lenderLedger ?? {})) {
      close(row.closingInterestReceivable, row.openingInterestReceivable + row.accruedUnpaidInterest -
        row.interestArrearsReceived, `${period.quarter} ${row.borrower} interest`);
      assert.ok(row.closingInterestReceivable >= 0);
      assert.ok(row.realizedRecovery <= row.principalReceived + .000101);
      counts.interestBridges++;
    }
    for (const row of Object.values(period.financingLedger)) {
      if (row.endingOutstanding === null) continue;
      close(row.endingOutstanding, row.beginningOutstanding + row.newDrawdown - row.principalRepayment -
        (row.nonCashConversion ?? 0), `${period.quarter} ${row.txId} principal`);
      counts.facilityBalances++;
    }
    const pool = period.scenarioFundingPools.PRIVATE_CREDIT_OCEAN;
    close(pool.remainingScenarioCapacity, pool.openingCapacity + pool.cumulativeRepayments + pool.cumulativeInterest -
      pool.cumulativeDrawdowns, `${period.quarter} private pool cash`);
    close(pool.modeledNav, pool.remainingScenarioCapacity + pool.trackedFundedLoanAssets + pool.unattributedPoolAssets,
      `${period.quarter} private pool NAV`);
    assert.ok(pool.remainingScenarioCapacity >= 0);
    assert.ok(period.scenarioFundingPools.EXTERNAL_EQUITY_POOL.remainingScenarioCapacity >= 0);
    counts.poolCashBridges++;
  }
  return counts;
}

const results = Object.fromEntries(Object.entries(cases).map(([id, inputs]) => {
  const result = simulate(engine, inputs);
  return [id, { inputs, ...summarize(result, id === "auditBaseline"), checks: validate(result, id) }];
}));
const thresholds = [];
for (const demandShock of [0, .05, .1, .15, .2, .3, .4, .5, .6, .7, .8]) {
  for (const capacity of [250, 100, 25, 2, 0]) {
    const inputs = { forecastQuarters: 9, preset: "baseline",
      contractRisk: { demandShock, demandExposure: Object.fromEntries(entities.map(entity => [entity.id, 1])) },
      ocean: { cumulativeCapacity: capacity, maxCapacity: capacity },
      financingPlans: { NBIS: fundingPlan, OPENAI: fundingPlan, CRWV: fundingPlan } };
    const result = simulate(engine, inputs);
    const periods = Object.values(result.timeline).filter(period => period.financingLedger);
    const lenderImpairments = {};
    for (const period of periods) for (const [id, row] of Object.entries(period.lenderTotals)) {
      lenderImpairments[id] = total([lenderImpairments[id], row.impairment]);
    }
    thresholds.push({ demandShock, capacity, defaults: sortedDefaults(result).map(row => row.id),
      corporateDefaults: sortedDefaults(result).filter(row => result.riskRanking.find(entity => entity.id === row.id)?.corporateRankEligible).length,
      firstPoolExhaustion: periods.find(period =>
        Math.min(capacity, period.scenarioFundingPools.PRIVATE_CREDIT_OCEAN.availableForNewIssuance) <= .0001)?.quarter ?? null,
      ...creditTotals(result.creditEvents, lenderImpairments),
      lendersWithAtLeastFiveBillionImpairment: Object.entries(lenderImpairments).filter(([, loss]) => loss >= 5) });
  }
}

const auditedSource = execFileSync("git", ["show", `${auditedCommit}:engine/contagion_engine.js`], { cwd: root, encoding: "utf8" });
const audited = summarize(simulate(readEngine(auditedSource), cases.auditBaseline));
const audit71 = process.argv.includes("--audit7-1");
const audit7Baseline = audit71 ? require("../docs/audit7_model_results.json").cases.auditBaseline : undefined;
const output = JSON.stringify({ auditedCommit, currency: "USD billions", auditedBaseline: audited, audit7Baseline,
  historicalCasesReplayed: Object.keys(prior.scenarios).length, reverseStressGrid: thresholds, cases: results }, null, 2) + "\n";
if (process.argv.includes("--write")) fs.writeFileSync(path.join(root,
  audit71 ? "docs/audit7_1_model_results.json" : "docs/audit7_model_results.json"), output);
else process.stdout.write(output);

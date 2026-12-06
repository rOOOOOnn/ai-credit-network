const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const engine = require("../engine/contagion_engine");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");
const archived = require("../docs/audit5_model_results.json");
const base = { forecastQuarters: 20 };
const companyIds = ["AMZN", "MSFT", "GOOGL", "META", "NVDA", "ORCL", "CRWV", "NBIS", "APLD", "CORZ"];
const formerCoreWeavePlan = { mode: "manual", capacity: 30.8, quarterlyLimit: 7.7, annual: { 2027: { debt: 24.8, equity: 6 } },
  evidence: "Audit 5 counterfactual. Assumed, not an identified funding commitment" };
const conditionalDraw = { AMZN_EQUIPMENT_DDTL: { "2027Q1": 10, "2027Q2": 10 } };
const forced = { forcedDefaultsByQuarter: { "2026Q4": ["AMZN"] } };
const delayed = { kind: "Cure", entityId: "AMZN", reason: "Explicit scenario cure assumption" };
const scenarios = {
  baseline: {},
  rate100: { floatingRateShockBps: 100 },
  rate200: { floatingRateShockBps: 200 },
  rate300: { floatingRateShockBps: 300 },
  floatingOnly: { floatingRateShockBps: 200, referenceRates: { SOFR: .04, EURIBOR: .025 } },
  fixedCouponControl: { overrides: { AMZN: { couponRangePosition: 0 } } },
  couponUpper: { overrides: { AMZN: { couponRangePosition: 1 } } },
  amazonLiquidityStress: { overrides: { AMZN: { openingInvestmentSaleFraction: 0.5, capex: 72 } } },
  amazonMaturityControl: { overrides: { AMZN: { capex: 45 } } },
  amazonEquipment: { facilityDrawdowns: conditionalDraw, eligibleEquipmentPurchases: conditionalDraw },
  historicalCoreWeaveAssumption: { financingPlans: { CRWV: formerCoreWeavePlan } },
  committedOnly: { ocean: { maxCapacity: 0, cumulativeCapacity: 250, refiSuccessRate: 0 } },
  partialAvailability: { ocean: { fundingAvailability: 50, maxCapacity: 125, cumulativeCapacity: 125 } },
  coreWeaveFinancingFreeze: { overrides: { CRWV: { refiSuccess: 0, financing: { mode: "manual", frozen: true, capacity: 0 } } } },
  nebiusRefinancingStress: { overrides: { NBIS: { refiSuccess: 0, financing: { mode: "manual", frozen: true, capacity: 0 } } } },
  marketFreeze: { ocean: { fundingAvailability: 0, refiSuccessRate: 0, cumulativeCapacity: 250, maxCapacity: 0 }, equityPoolCapacity: 0 },
  refinancingFailure: { ocean: { refiSuccessRate: 0 } },
  privateCreditContraction: { preset: "privateCreditStress", ocean: { maxCapacity: 60, cumulativeCapacity: 60 } },
  privateCreditExhaustion: { ocean: { maxCapacity: 2, cumulativeCapacity: 2 }, preset: "privateCreditStress" },
  equityContractionWithFormerPlan: { equityPoolCapacity: 2, financingPlans: { CRWV: formerCoreWeavePlan } },
  demand50: { preset: "demand50" },
  gpu30: { gpuCollateralHaircut: 0.3 },
  gpu40: { gpuCollateralHaircut: 0.4 },
  gpu50: { gpuCollateralHaircut: 0.5 },
  renegotiation: { preset: "renegotiation" },
  persistentBorrowerDefault: forced,
  customerRecoveryWithoutReinstatement: { ...forced, workoutEvents: { "2027Q1": [delayed] } },
  customerRecovery: { ...forced, workoutEvents: { "2027Q1": [delayed] },
    commercialActions: { "2027Q1": [{ txId: "TX59", kind: "Reinstate", reason: "Explicit supplier agreement scenario" }] } },
  combined: { preset: "systemic", floatingRateShockBps: 300, ocean: { maxCapacity: 50, cumulativeCapacity: 50 }, equityPoolCapacity: 1 },
  tenYear: { forecastQuarters: 40 }
};
function summarize(model, inputs) {
  const periods = Object.values(model.timeline).filter(period => period.financingLedger);
  const opening = periods[0];
  const last = periods.at(-1);
  const events = periods.flatMap(period => period.contagionLog);
  const ranking = Object.fromEntries(model.riskRanking.map(row => [row.id, row]));
  const defaults = Object.entries(model.scenarioSummary).filter(([, result]) => result.defaultQuarter)
    .sort((a, b) => a[1].defaultQuarter.localeCompare(b[1].defaultQuarter) || a[0].localeCompare(b[0]))
    .map(([id, result]) => ({ id, quarter: result.defaultQuarter }));
  return {
    parameters: { ...base, ...inputs }, through: last.quarter, defaults,
    network: { affectedEntities: new Set(events.map(event => event.to).filter(Boolean)).size,
      impactsByLayer: Object.fromEntries([...new Set(events.map(event => event.layer))].sort()
        .map(layer => [layer, Number(events.filter(event => event.layer === layer)
          .reduce((sum, event) => sum + (event.impactB ?? 0), 0).toFixed(4))])) },
    poolTimeline: Object.fromEntries(periods.map(p => [p.quarter, p.scenarioFundingPools])),
    companies: Object.fromEntries(companyIds.map(id => {
      const state = opening.entities[id];
      const terminal = last.entities[id];
      const rank = ranking[id];
      return [id, {
        openingCash: state.begCash, marketableSecuritiesReported: state.openingLiquidityDisclosure?.currentInvestments ?? null,
        openingDebt: state.interestBreakdown?.openingDebt ?? null, openingUndrawnAfterDraws: state.undrawnCredit,
        openingInterestExpense: state.interestExp, interestBreakdown: state.interestBreakdown,
        openingOcf: state.ocf, openingCapex: state.capex, openingFcf: state.fcf,
        firstDistress: periods.find(p => p.entities[id].distressLevel > 0)?.quarter ?? null,
        firstModeledDefault: model.scenarioSummary[id]?.defaultQuarter ?? null,
        terminalStatus: terminal.defaultStatus, terminalFundingRequirement: terminal.requiredFinancing,
        peakFundingGap: rank.peakFundingGap, liquidityRank: rank.rank,
        metrics: rank.metrics, dimensionRanks: rank.dimensionRanks, systemicFootprint: rank.systemicFootprint,
        financing: Object.fromEntries(["scenarioDebt", "scenarioEquity", "scheduledEquity", "contractualTermDraw", "debtRollover", "rcfDraw"]
          .map(key => [key, Number(periods.reduce((sum, period) => sum +
            (period.entities[id].financingCashSources?.[key] ?? 0), 0).toFixed(4))])),
        quarters: Object.fromEntries(periods.map(p => {
          const row = p.entities[id];
          return [p.quarter, { cash: row.cash, interest: row.interestExp, fcf: row.fcf, fundingGap: row.fundingGap,
            unpaidMaturityPrincipal: row.unpaidMaturityPrincipal, distressLevel: row.distressLevel }];
        }))
      }];
    })),
    defaultEvents: model.defaultEvents, tx59CommercialEvents: model.commercialEvents.filter(e => e.txId === "TX59"),
    tx59LossByQuarter: Object.fromEntries(periods.map(p => [p.quarter, p.contagionLog.filter(
      e => e.txId === "TX59" && e.layer === "L2_COMMERCIAL").reduce((sum, e) => sum + e.impactB, 0)])),
    scenarioLimitations: model.scenarioLimitations
  };
}
const results = {};
for (const [name, inputs] of Object.entries(scenarios)) {
  const { preset, ...options } = inputs;
  const model = preset
    ? engine.runContractRiskScenario(entities, transactions, preset, { ...base, ...options })
    : engine.runSimulation(entities, transactions, { ...base, ...options });
  results[name] = summarize(model, inputs);
}
// Isolate Amazon's obsolete interest formula while keeping all other Audit 6 assumptions unchanged.
const engineFile = path.resolve(__dirname, "../engine/contagion_engine.js");
const source = fs.readFileSync(engineFile, "utf8");
const mark = "const interestPaid = money(namedInterest + residualInterest);";
if (source.split(mark).length !== 2) throw new Error("The Amazon interest counterfactual needs review");
const legacy = { exports: {} };
vm.runInNewContext(source.replace(mark, 'const interestPaid = e.id === "AMZN" ? money(begDebt * Math.max(0, oceanBaseRate + spread) / 4) : money(namedInterest + residualInterest);'), { module: legacy });
const counterfactual = legacy.exports.runSimulation(entities, transactions, base);
results.audit6WithOldAmazonInterest = summarize(counterfactual, { counterfactual: "All Amazon opening debt receives the former floating-rate proxy" });
const audit5Baseline = archived.cases.baseline;
const output = {
  baselineRevision: "b3957b939b582e77f6982200fbac0485868a17e3",
  audit5PreservedBaseline: { defaults: audit5Baseline.defaults, entities: audit5Baseline.entities, layers: audit5Baseline.layers },
  defaults: { units: "USD billions", quarterAccrual: 0.25, referenceRates: { SOFR: 0.04, EURIBOR: 0.025 },
    referenceRateBasis: "Flat forecast assumptions", couponRangePosition: 0.5, unclassifiedFloatingShare: 0,
    privateCreditCapacity: 250, equityPoolCapacity: 6, standardHorizonQuarters: 20 },
  scenarios: results
};
console.log(JSON.stringify(output, null, 2));

const { execFileSync } = require("node:child_process");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const revision = process.argv[2];
function loadModel() {
  if (!revision) return {
    engine: require("../engine/contagion_engine.js"),
    entities: require("../data/entities.json"),
    transactions: require("../data/transactions.json")
  };
  const read = name => execFileSync("git", ["show", revision + ":" + name],
    { cwd: root, encoding: "utf8" });
  const module = { exports: {} };
  vm.runInNewContext(read("engine/contagion_engine.js"), { module });
  return { engine: module.exports, entities: JSON.parse(read("data/entities.json")),
    transactions: JSON.parse(read("data/transactions.json")) };
}

const { engine, entities, transactions } = loadModel();
const options = { forecastThrough: 2033, audit4Contracts: true };
const round = value => Number(value.toFixed(4));
const sum = (values, field) => round(values.reduce((total, row) => total + (row[field] ?? 0), 0));
const reported = ["AMZN", "NVDA", "CRWV", "NBIS", "OPENAI", "ANTHROPIC"];
const measure = (result, detailed) => {
  const quarters = result.allQuarters.filter(q => q >= "2026Q4");
  const periods = quarters.map(q => result.timeline[q]);
  const corporate = entities.filter(e => !e.isOcean && !e.lossAbsorbingInvestor && e.id !== "EXTERNAL_EQUITY_POOL");
  const defaults = corporate.map(e => [e.id, result.scenarioSummary[e.id]?.defaultQuarter]).filter(([, q]) => q)
    .sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
  const ending = periods.at(-1).entities;
  const events = periods.flatMap(period => period.contagionLog);
  const layers = Object.fromEntries(["L1_FINANCIAL", "L2_COMMERCIAL", "L3_OPERATIONAL", "L4_SECONDARY"]
    .map(layer => [layer, { events: events.filter(e => e.layer === layer).length,
      impact: sum(events.filter(e => e.layer === layer), "impactB") }]));
  return {
    firstDefaults: defaults.filter(([, q]) => q === defaults[0]?.[1]),
    defaultCount: defaults.length, defaults, layers, lenderAndGuaranteeLoss: sum(result.creditEvents, "recognizedLoss"),
    l2DefaultRevenueLoss: sum(events.filter(e => e.exposureEvent), "impactB"),
    tx59PostExpiryEvents: periods.filter(period => period.quarter > "2028Q4").flatMap(period => period.contagionLog)
      .filter(event => event.txId === "TX59").length,
    affectedEntities: new Set(events.map(e => e.to).filter(Boolean)).size,
    maximumReportedHop: Math.max(0, ...events.map(e => e.hop ?? 0)),
    terminalGrossDebt: sum(corporate.map(e => ending[e.id]), "debt"),
    terminalFcf: sum(corporate.map(e => ending[e.id]), "fcf"),
    cumulativeFcf: round(periods.reduce((acc, p) => acc + sum(corporate.map(e => p.entities[e.id]), "fcf"), 0)),
    terminalFundingGap: sum(corporate.map(e => ending[e.id]), "fundingGap"),
    terminalFundingPoolCapacity: periods.at(-1).scenarioFundingPools ?? null,
    entities: Object.fromEntries(reported.map(id => [id, {
      openingCash: periods[0].entities[id].begCash,
      openingCashFromInvestmentSales: periods[0].entities[id].openingInvestmentSale,
      terminal: Object.fromEntries(["cash", "debt", "fcf", "fundingGap", "capex", "revenue"]
        .map(field => [field, ending[id][field] ?? null])),
      peakFundingGap: Math.max(...periods.map(p => p.entities[id].fundingGap ?? 0)),
      newAssumedEquity: sum(periods.map(p => p.entities[id].financingCashSources ?? {}), "scenarioEquity"),
      rollover: sum(periods.map(p => p.entities[id].financingCashSources ?? {}), "debtRollover")
    }])),
    ranking: result.riskRanking?.filter(row => row.rank != null).map(({ id, rank, metrics }) =>
      detailed ? { id, rank, metrics } : id) ?? null,
    limitations: result.scenarioLimitations ?? []
  };
};

const run = inputs => engine.runSimulation(entities, transactions, { ...options, ...inputs });
const stress = (id, inputs) => engine.runContractRiskScenario(entities, transactions, id, { ...options, ...inputs });
const starting = run({});
const topHistorical = entities.filter(e => !e.isOcean && !e.lossAbsorbingInvestor)
  .sort((a, b) => (starting.timeline["2026Q3"].entities[b.id]?.fragilityScore ?? 0) -
    (starting.timeline["2026Q3"].entities[a.id]?.fragilityScore ?? 0))[0]?.id;
const tightening = { fundingAvailability: 30, interestRate: 12, refiSuccessRate: 40, maxCapacity: 50, creditTighteningBps: 325 };
const round5 = { lifecycle: true, financing: true, forecasts: true };
const cases = {
  baseline: starting,
  networkHighestRisk: run({ round5, forcedDefaults: topHistorical ? [topHistorical] : [] }),
  networkCreditTightening: run({ round5, ocean: tightening }),
  networkGpuHaircut: run({ round5, gpuCollateralHaircut: 0.4,
    ocean: { fundingAvailability: 70, interestRate: 9.5, refiSuccessRate: 60, maxCapacity: 150, creditTighteningBps: 150 } }),
  networkRevenueShock: run({ round5, overrides: {
    NVDA: { revGrowth: -0.5, revDecel: 0 }, CRWV: { revGrowth: -0.5, revDecel: 0 }, ORCL: { revGrowth: -0.35, revDecel: 0 }
  } }),
  networkDownside: run({ round5: { ...round5, path: "downside" },
    ocean: { fundingAvailability: 70, refiSuccessRate: 65, interestRate: 9, creditTighteningBps: 150 } }),
  networkSevere: run({ round5: { ...round5, path: "severe" }, ocean: tightening, gpuCollateralHaircut: 0.4 }),
  priorUiProfile: run({ round5: true }),
  financingFreeze: run({ ocean: { fundingAvailability: 0, refiSuccessRate: 0, maxCapacity: 0 }, equityPoolCapacity: 0 }),
  ...Object.fromEntries(Object.keys(engine.CONTRACT_RISK_SCENARIOS).map(id => ["preset_" + id, stress(id)])),
  ...Object.fromEntries([30, 40, 50].map(haircut => ["gpu" + haircut, run({ gpuCollateralHaircut: haircut / 100 })])),
  ...Object.fromEntries([0, 0.5, 1].map(fraction => ["amazonSale" + fraction,
    run({ overrides: { AMZN: { openingInvestmentSaleFraction: fraction } } })])),
  amazonFlatCapex: run({ overrides: { AMZN: { capex: 72 } } }),
  coreWeaveRestricted: run({ overrides: { CRWV: { financing: {
    mode: "manual", annual: { 2027: { debt: 24.8, equity: 6 } }, quarterlyLimit: 7.7, capacity: 10 } } } }),
  partialRefinancing: run({ ocean: { refiSuccessRate: 40 } }),
  anthropicIpoEstimate: run({ overrides: { ANTHROPIC: { includeScheduledEquity: true } } })
};
console.log(JSON.stringify({ revision: revision ?? "working tree", units: "USD billions",
  horizon: "2026Q4–2033Q4", entities: entities.length, transactions: transactions.length,
  cases: Object.fromEntries(Object.entries(cases).map(([label, result]) => [label, measure(result, label === "baseline" || label === "preset_baseline")]))
}, null, 2));

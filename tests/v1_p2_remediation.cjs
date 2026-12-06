const assert = require("node:assert/strict");
const { getHistoricalSnapshot, runSimulation } = require("../engine/contagion_engine");
const issuers = require("../data/entities.json");

for (const [id, catalogue, end] of [
  ["AVGO", "broadcom", "2026-05-03"],
  ["MU", "micron", "2026-05-28"],
  ["DELL", "dell", "2026-05-01"]
]) {
  const entity = issuers.find(row => row.id === id);
  const actual = entity.financials["2026Q2"];
  assert.ok(require(`../data/research/${catalogue}-history.json`).flatMap(row => row.periods)
    .some(row => row.quarter === "2026Q2" && row.periodEnd === end));
  const selected = getHistoricalSnapshot(entity, "2026Q2", true);
  assert.equal(selected.periodEnd, end);
  assert.equal(selected.disclosedDate, actual.disclosedDate);
  assert.equal(selected.revenue, actual.revenue);
  assert.equal(selected.hasActual, true);
  assert.notEqual(getHistoricalSnapshot(entity, "2026Q1", true).sourceQuarter, "2026Q2");
  const delayed = { ...entity, financials: { ...entity.financials,
    "2026Q2": { ...actual, disclosedDate: "2026-07-01" } } };
  assert.notEqual(getHistoricalSnapshot(delayed, "2026Q2", true).sourceQuarter, "2026Q2");
}

for (const id of ["VANTAGE", "SPV_BEIGNET", "SPV_JUPITER", "SPV_ABILENE", "SPV_CRWV8",
  "SPV_XPV", "SPV_VALOR", "SPV_SOPAIPILLA"]) {
  const entity = issuers.find(row => row.id === id);
  const snapshot = entity.financials["2026Q3"];
  assert.ok(snapshot.disclosedDate < snapshot.periodEnd);
  assert.notEqual(getHistoricalSnapshot(entity, "2026Q3", true).sourceQuarter, "2026Q3", id);
  assert.equal(getHistoricalSnapshot(entity, "2026Q3").sourceQuarter, "2026Q3", id);
}

function company(id, cash, debt, capex = 0) {
  return { id, financials: { "2026Q3": { revenue: 10, cash, debt } },
    defaults: { minCash: 0, revGrowth: 0, capex, interestRate: 0, grossMargin: .5, cashConv: .8,
      ocfMarginBeforeFinancing: 0 } };
}
const pool = "PRIVATE_CREDIT_OCEAN";
const entities = [company("BORROWER", 0, 10, 2), company("LENDER", 10, 0), { id: pool, isOcean: true }];
const loan = { id: "LOAN", type: "Direct Loan", receiver: "BORROWER", totalCommitment: 10,
  amountDrawn: 10, amountRepaid: 0, startQ: "2026Q3", endQ: "2030Q4", announcedDate: "2026-07-01" };

for (const lender of [null, "LENDER"]) {
  const result = runSimulation(entities, [{ ...loan, payer: lender }], {
    forecastQuarters: 3, lgd: .4, ocean: { cumulativeCapacity: 20, originationCapitalBudget: 12 }
  });
  const opening = result.timeline["2026Q4"];
  const event = opening.contagionLog.find(row => row.txId === loan.id && row.layer === "L1_FINANCIAL");
  assert.equal(event.from, "BORROWER");
  assert.equal(event.to, lender);
  assert.equal(event.impactB, 4);
  const borrower = result.riskRanking.find(row => row.id === "BORROWER");
  assert.equal(borrower.metrics.networkContagionRisk, 0);
  assert.equal(borrower.systemicFootprint.affectedCounterparties, lender === null ? 0 : 1);
  const lenderRisk = result.riskRanking.find(row => row.id === "LENDER");
  assert.equal(lenderRisk.metrics.networkContagionRisk, lender === null ? 0 : 1);
  const credit = result.creditEvents.find(row => row.txId === loan.id);
  assert.equal(credit.fundedEAD, 10);
  assert.equal(credit.undrawnEAD, 0);
  assert.equal(credit.recognizedLoss, 4);
  assert.equal(credit.expectedRecovery, 6);
  assert.equal(opening.lenderLedger.LOAN.creditImpairment, 4);
  assert.equal(opening.scenarioFundingPools[pool].modeledNav, 20);
  assert.equal(opening.scenarioFundingPools[pool].availableForNewIssuance, 12);
  assert.equal(result.scenarioSummary.BORROWER.defaultQuarter, "2026Q4");
}
console.log("Legacy PIT and known/unallocated lender P2 regressions passed");

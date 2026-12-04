const assert = require("node:assert/strict");
const engine = require("../engine/contagion_engine.js");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");
const byId = new Map(transactions.map(tx => [tx.id, tx]));
const close = (a, b, message) => assert.ok(Math.abs(a - b) <= 0.000100001, message ?? `${a} != ${b}`);
const next = q => q.endsWith("4") ? `${Number(q.slice(0, 4)) + 1}Q1` : q.slice(0, 5) + (Number(q.at(-1)) + 1);

for (const tx of transactions) {
  if (tx.startQ && tx.endQ) assert.ok(tx.startQ <= tx.endQ, tx.id);
  for (const entry of tx.contractTerms?.paymentSchedule ?? []) {
    assert.match(entry.quarter, /^\d{4}Q[1-4]$/);
    if (tx.startQ) assert.ok(entry.quarter >= tx.startQ, tx.id);
    if (tx.endQ) assert.ok(entry.quarter <= tx.endQ, tx.id);
    for (const field of ["mandatory", "variable"]) {
      if (entry[field] != null) assert.ok(Number.isFinite(entry[field]) && entry[field] >= 0, tx.id);
    }
  }
  if (engine.OPERATIONAL_TX_TYPES.includes(tx.type) && tx.endQ) {
    assert.equal(engine.isTransactionActive(tx, tx.endQ), true, tx.id);
    assert.equal(engine.isTransactionActive(tx, next(tx.endQ)), false, tx.id);
  }
}
for (const id of ["TX24", "TX25", ...[58, 59, 60, 61, 62, 63].map(n => "TX" + n)]) {
  const tx = byId.get(id);
  assert.equal(tx.contractTerms.round5CommercialProxy.evidenceStatus, "Assumption");
  assert.equal(tx.contractTerms.posting, "reference_only");
  assert.equal(tx.contractTerms.paymentSchedule.length, 0);
}
assert.equal(engine.isTransactionActive(byId.get("TX59"), "2029Q1"), false);
assert.equal(engine.isTransactionActive(byId.get("TX59"), "2035Q1"), false);
for (const id of ["TX06A", "TX06B"]) {
  assert.equal(engine.computeTransactionEAD(byId.get(id), "2028Q1").totalEAD, 0);
}
for (const [id, lender, principal] of [["TX12A", "AMZN", 2.186], ["TX12B", "AMZN", 4.017], ["TX14A", "GOOGL", 0]]) {
  assert.equal(byId.get(id).payer, lender);
  close(engine.computeTransactionEAD(byId.get(id), "2026Q3").fundedEAD, principal);
}
assert.equal(engine.getTransactionLifecycle(byId.get("TX14A"), "2026Q1").phase, "CONVERTED");
const overdue = { id: "OVERDUE", type: "Direct Loan", startQ: "2026Q2", endQ: "2026Q4",
  amountDrawn: 3, amountRepaid: 1, totalCommitment: 5 };
assert.equal(engine.isTransactionActive(overdue, "2027Q1"), false);
assert.equal(engine.computeTransactionEAD(overdue, "2027Q1").fundedEAD, 2);
assert.equal(engine.computeTransactionEAD(overdue, "2027Q1").undrawnEAD, 0);

const makeCompany = (id, sector, debt = 0) => ({
  id, sector, financials: { "2026Q3": { cash: 10, debt, revenue: 10, dataType: "Actual" } },
  defaults: { revGrowth: 0, grossMargin: 1, cashConv: 1, capex: 0, opex: 0 }
});
const supplier = makeCompany("SUP", "Cooling & Power Equipment");
const customers = [makeCompany("BUY1", "AI Model Lab"), makeCompany("BUY2", "AI Model Lab")];
const deals = customers.map(({ id }) => ({ id: id + "_TX", payer: id, receiver: "SUP", type: "Cooling / Electrical Infrastructure",
  startQ: "2026Q4", endQ: "2027Q2", quarterlyPayment: 2 }));
const fixture = (ids, extra = {}) => engine.runSimulation([supplier, ...customers], deals,
  { defaultHaircut: 0.75, forcedDefaults: ids, ...extra });
for (const count of [1, 2]) {
  const simulated = fixture(customers.slice(0, count).map(c => c.id));
  const windows = ["2026Q4", "2027Q1", "2027Q2", "2027Q3"];
  for (const [index, q] of windows.entries()) {
    const period = simulated.timeline[q];
    close(period.entities.SUP.revenue, index === 3 ? 10 : 10 - 1.5 * count);
    const stream = period.contagionLog.filter(e => deals.some(tx => tx.id === e.txId) && e.layer === "L2_COMMERCIAL");
    assert.equal(stream.length, index === 3 ? 0 : count);
    for (const event of stream) assert.equal(event.exposureEvent, index === 0 ? "INITIAL_LOSS" : "ONGOING_REVENUE_LOSS");
  }
}

const companies = [makeCompany("FAIL", "AI Model Lab"), makeCompany("PEER", "AI Model Lab", 30),
  makeCompany("OTHER", "Power & Nuclear Utilities", 30)];
const l4 = engine.runSimulation(companies, [], { forcedDefaults: ["FAIL"] });
const first = l4.timeline["2026Q4"].contagionLog.filter(e => e.layer === "L4_SECONDARY");
assert.deepEqual(first.map(e => e.to), ["PEER"]);
assert.equal(l4.timeline["2027Q1"].entities.PEER.secondaryOpeningSpreadBps, 50);
assert.ok(!l4.timeline["2027Q1"].contagionLog.some(e => e.layer === "L4_SECONDARY"));
const noL4 = engine.runSimulation(companies, [], { forcedDefaults: ["FAIL"], enableSecondaryContagion: false });
close(l4.timeline["2026Q4"].entities.PEER.interestExp - noL4.timeline["2026Q4"].entities.PEER.interestExp, first[0].impactB);

const maturityBorrower = makeCompany("MATURITY", "AI Model Lab", 4);
const maturityModel = engine.runSimulation([maturityBorrower], [{
  id: "NEXT_MATURITY", payer: "LENDER", receiver: maturityBorrower.id, type: "Corporate Bond",
  startQ: "2026Q3", endQ: "2027Q1", amountDrawn: 4, amountRepaid: 0, totalCommitment: 4
}], { ocean: { refiSuccessRate: 0 } });
assert.equal(maturityModel.timeline["2026Q4"].entities.MATURITY.principalRepay, 0);
assert.equal(maturityModel.timeline["2026Q4"].entities.MATURITY.nextQuarterMaturityPrincipal, 4);
assert.equal(maturityModel.timeline["2027Q1"].entities.MATURITY.nextQuarterMaturityPrincipal, 0);

const sharedPlan = { mode: "manual", capacity: 16, quarterlyLimit: 4, annual: { 2027: { debt: 8, equity: 8 } } };
const shared = engine.runSimulation(customers, [], {
  equityPoolCapacity: 3, ocean: { cumulativeCapacity: 2, fundingAvailability: 100, refiSuccessRate: 100 },
  overrides: Object.fromEntries(customers.map(({ id }) => [id, { financing: sharedPlan, refiSuccess: 1 }]))
});
const bothFunding = shared.allQuarters.filter(q => q >= "2026Q4").flatMap(q => Object.values(shared.timeline[q].entities));
close(bothFunding.reduce((sum, state) => sum + state.financingCashSources.scenarioEquity, 0), 3);
close(bothFunding.reduce((sum, state) => sum + state.financingCashSources.scenarioDebt, 0), 2);

const baseline = engine.runSimulation(entities, transactions);
const opening = baseline.timeline["2026Q4"];
assert.equal(opening.entities.NVDA.openingFiscalCashFlowDisclosure.fiscalPeriod, "FY2027Q3");
assert.equal(opening.entities.NVDA.begCash, 29.089);
const staleNvidia = entities.map(e => e.id !== "NVDA" ? e : { ...e,
  audit4Liquidity: { ...e.audit4Liquidity, asOf: "2026-07-26", cashAndEquivalents: 22.443 },
  audit4FiscalCashFlow: { ...e.audit4FiscalCashFlow, periodEnd: "2026-07-26", revenue: 96.221 }
});
const staleOpening = engine.runSimulation(staleNvidia, transactions).timeline["2026Q4"].entities.NVDA;
assert.equal(staleOpening.begCash, 29.089);
assert.equal(staleOpening.priorQuarterRevenue, 115.844);
assert.equal(staleOpening.openingFiscalCashFlowDisclosure, null);
assert.equal(opening.entities.ANTHROPIC.ipoLiquidityBridge.offeringCashIncluded, 0);
assert.equal(opening.entities.AMZN.openingInvestmentSale, 0);
assert.equal(engine.runSimulation(entities, transactions, { overrides: { AMZN: { openingInvestmentSaleFraction: 0.5 } } })
  .timeline["2026Q4"].entities.AMZN.openingInvestmentSale, 29.2215);
assert.ok(baseline.riskRanking.filter(row => entities.find(e => e.id === row.id).lossAbsorbingInvestor).every(row => row.rank === null));
const privatized = engine.runContractRiskScenario(entities, transactions, "privateCreditStress");
assert.equal(privatized.timeline["2026Q4"].financingLedger.TX06B.scenarioDrawLimit, 2.05);
const financingPlans = { CRWV: { mode: "manual", capacity: 10, quarterlyLimit: 3, annual: { 2027: { debt: 10 } } } };
const privateWithPlan = engine.runContractRiskScenario(entities, transactions, "privateCreditStress", { financingPlans });
const baselineWithPlan = engine.runContractRiskScenario(entities, transactions, "baseline", { financingPlans });
assert.ok(privateWithPlan.timeline["2027Q1"].entities.CRWV.assumedNewDebt <
  baselineWithPlan.timeline["2027Q1"].entities.CRWV.assumedNewDebt);
const renegotiation = engine.runContractRiskScenario(entities, transactions, "renegotiation");
assert.equal(renegotiation.scenarioLimitations.length, 1);
assert.equal(renegotiation.timeline["2026Q4"].entities.NVDA.contractDemandRevenueLoss, 0);
assert.equal(byId.get("TX65").type, "Cooling / Electrical Infrastructure");
for (const id of ["TX37", "TX38", "TX40C"]) {
  const transactionEad = engine.computeTransactionEAD(byId.get(id), "2026Q4");
  assert.equal(transactionEad.fundedEAD, null);
  assert.equal(transactionEad.totalEAD, null);
}
assert.ok(baseline.parentSpvReconciliation.filter(row => ["SPV_BEIGNET", "SPV_SOPAIPILLA"].includes(row.spvId))
  .every(row => row.spvFundedDebt === null && row.spvDebtSnapshot > 0));

for (const years of [1, 3, 5, 10]) {
  const result = engine.runSimulation(entities, transactions, { forecastQuarters: years * 4 });
  const periods = result.allQuarters.filter(q => q >= "2026Q4");
  assert.equal(periods.length, years * 4);
  const terminalGrowth = result.timeline[periods.at(-1)].entities.NVDA.standaloneRevenueGrowthAssumption;
  const initialGrowth = result.timeline[periods[0]].entities.NVDA.standaloneRevenueGrowthAssumption;
  close(terminalGrowth, initialGrowth * 2 ** (-(periods.length - 1) / 4), "NVDA terminal convergence");
  for (const q of periods) {
    const period = result.timeline[q];
    for (const [id, state] of Object.entries(period.entities)) {
      if (!Number.isFinite(state.fcf)) continue;
      close(state.fcf, state.ocf - state.capex, `${id} ${q} FCF`);
      close(state.cash, state.begCash + state.fcf + state.newDebt + state.rcfDraw + state.equityInflow -
        state.principalRepay - state.leasePrincipal - state.gpuMarginCall + state.disposalProceeds +
        state.openingInvestmentSale - (state.projectGuaranteeCashPaid ?? 0) - (state.unallocatedGuaranteeCashPaid ?? 0),
        `${id} ${q} cash bridge`);
    }
    assert.ok(period.scenarioFundingPools.PRIVATE_CREDIT_OCEAN.remainingScenarioCapacity >= 0);
    assert.ok(period.scenarioFundingPools.EXTERNAL_EQUITY_POOL.remainingScenarioCapacity >= 0);
  }
}

console.log("Audit 5 independent contract, persistent contagion, liquidity, funding and four-horizon tests passed");

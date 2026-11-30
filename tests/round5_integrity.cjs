const assert = require("node:assert/strict");
const engine = require("../engine/contagion_engine.js");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");
const options = { forecastThrough: 2033, includeFirstGpuRefresh: true, audit4Contracts: true };
const strict = { contractualMaturity: true };
const original = engine.runSimulation(entities, transactions, options);
const corrected = engine.runSimulation(entities, transactions, { ...options, round5: true });
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 0.0002, `${actual} != ${expected}`);

const gpu = transactions.filter(tx => /^TX(58|59|60|61|62|63)$/.test(tx.id));
assert.equal(gpu.length, 6);
for (const tx of gpu) {
  assert.equal(engine.isTransactionActive(tx, tx.endQ, strict), true);
  assert.equal(engine.isTransactionActive(tx, "2029Q1", strict), false);
  assert.equal(engine.getVisibleTransactions([tx], "2029Q1", null, strict).length, 0);
}
assert.ok(original.timeline["2032Q1"].contagionLog.some(event => event.txId === "TX59" && event.layer === "L2_COMMERCIAL"));
const events59 = Object.values(corrected.timeline).flatMap(period => period.contagionLog ?? []).filter(event => event.txId === "TX59");
const forecast = corrected.allQuarters.filter(q => q >= "2026Q4");
for (const q of forecast) {
  const events = corrected.timeline[q].contagionLog.filter(event => event.txId === "TX59");
  assert.ok(events.every(event => event.layer !== "L1_FINANCIAL"));
  if (q > "2028Q4") assert.equal(events.length, 0);
  const quarterLoss = events.filter(event => event.layer === "L2_COMMERCIAL").reduce((sum, event) => sum + event.impactB, 0);
  assert.ok(quarterLoss <= 64 / 20 + 0.0002);
}
assert.ok(events59.some(event => event.layer === "L2_COMMERCIAL"));

const revolver = { id: "TEST_RCF", type: "Direct Loan", facilityKind: "Revolver",
  startQ: "2026Q4", endQ: "2027Q1", amountDrawn: 6, amountRepaid: 2, totalCommitment: 10 };
const matured = engine.computeTransactionEAD(revolver, "2027Q2", strict);
assert.equal(matured.fundedEAD, 4);
assert.equal(matured.undrawnCommitment, 0);
assert.equal(matured.undrawnEAD, 0);
assert.equal(engine.getTransactionLifecycle(revolver, "2027Q2", strict).phase, "MATURED_OUTSTANDING");
assert.equal(engine.getTransactionLifecycle({ ...revolver, amountRepaid: 6 }, "2027Q2", strict).phase, "EXPIRED");
assert.equal(engine.computeTransactionEAD({ ...revolver, amountDrawn: 0, amountRepaid: 0 }, "2027Q2", strict).totalEAD, 0);
const nbis = corrected.timeline["2030Q1"].financingLedger.NBIS_FEB30;
assert.equal(nbis.canDraw, false);
close(nbis.unpaidMaturityPrincipal, 1.3139);
close(nbis.endingOutstanding, nbis.unpaidMaturityPrincipal);
close(nbis.defaultExposure, nbis.endingOutstanding);
close(nbis.beginningOutstanding + nbis.newDrawdown - nbis.principalRepayment - nbis.nonCashConversion, nbis.endingOutstanding);

const invoice = {
  id: "R5_INVOICE", type: "Take-or-Pay Contract", payer: "MSFT", receiver: "AMZN",
  startQ: "2027Q1", endQ: "2027Q1", totalCommitment: 5000, remainingCommitment: 5000,
  contractTerms: { obligationClass: "take_or_pay", legalStatus: "executed", cashFlowClass: "operating_expense", posting: "incremental", evidenceStatus: "Assumption",
    remainingObligation: 5000, paymentSchedule: [{ quarter: "2027Q1", mandatory: 5000 }] }
};
const invoiceResult = engine.runContractRiskScenario(entities, [...transactions, invoice], "baseline", { round5: true });
const billed = invoiceResult.timeline["2027Q1"].contractPaymentLedger[invoice.id];
const afterExpiry = invoiceResult.timeline["2027Q2"].contractPaymentLedger[invoice.id];
assert.equal(billed.newBilledPrincipal, 5000);
assert.equal(afterExpiry.newBilledPrincipal, 0);
close(afterExpiry.openingArrears, billed.unpaidObligations);
close(afterExpiry.actualCashPaid, afterExpiry.actualCashReceived);

const crwv = q => corrected.timeline[q].entities.CRWV;
const firstEquity = crwv("2027Q1");
close(firstEquity.financingCashSources.scenarioDebt, 6.2 * 0.78 * 0.85);
close(firstEquity.financingCashSources.scenarioEquity, 1.5);
close(firstEquity.financingForecast.remainingCapacity, 30.8 - 1.5 - 4.1106);
assert.equal(firstEquity.scenarioCapitalAccounting.lender, null);
close(firstEquity.scenarioCapitalAccounting.unallocatedNewDebt, firstEquity.financingCashSources.scenarioDebt);
close(firstEquity.debt, crwv("2026Q4").debt + firstEquity.newDebt + firstEquity.rcfDraw -
  firstEquity.principalRepay - firstEquity.nonCashDebtConversion);
assert.equal(crwv("2027Q4").scenarioCapitalAccounting.cumulativeEquityIssued, 6);
assert.equal(crwv("2028Q1").financingCashSources.scenarioEquity, 0);
assert.equal(crwv("2028Q1").financingCashSources.scenarioDebt, 0);
const exhausted = engine.runSimulation(entities, transactions, { ...options, round5: true,
  overrides: { CRWV: { financing: { ...engine.round5DefaultFinancing("CRWV"), capacity: 1 } } } });
assert.equal(exhausted.timeline["2027Q1"].entities.CRWV.financingForecast.remainingCapacity, 0);
assert.equal(exhausted.timeline["2027Q2"].entities.CRWV.assumedNewDebt, 0);

close(corrected.timeline["2027Q2"].entities.AMZN.baseCapexAssumption, 68.5);
const terminal = corrected.timeline["2033Q4"].entities;
assert.equal(terminal.AMZN.baseCapexAssumption, 60);
assert.equal(terminal.NVDA.standaloneRevenueGrowthAssumption, 0.02);
close(terminal.AMZN.fcf, terminal.AMZN.ocf - terminal.AMZN.capex);
const excluded = engine.runSimulation(entities, transactions, { ...options, round5: true,
  overrides: { ANTHROPIC: { includeScheduledEquity: false } } });
const ant = corrected.timeline["2026Q4"].entities.ANTHROPIC;
const noIpo = excluded.timeline["2026Q4"].entities.ANTHROPIC;
assert.deepEqual(ant.ipoLiquidityBridge, {
  openingCashBeforeOffering: 95.6, currentInvestments: 36.3, issuerNetProceedsEstimate: 117,
  issuerFinalNetProceeds: null, offeringCashIncluded: 117, cashAfterOfferingBeforeOtherFlows: 212.6
});
close(ant.cash - noIpo.cash, 117);
assert.equal(corrected.timeline["2027Q1"].entities.ANTHROPIC.financingCashSources.scheduledEquity, 0);
assert.equal(noIpo.ipoLiquidityBridge.offeringCashIncluded, 0);
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const replay = execFileSync(process.execPath, [path.join(__dirname, "../scripts/replay_round5.cjs")],
  { encoding: "utf8" }).trim();
const report = readFileSync(path.join(__dirname, "../docs/round5_model_integrity.md"), "utf8")
  .replace(/\r\n/g, "\n").trim();
assert.ok(report.endsWith(replay), "Round 5 report tables must match the full network replay");
console.log("Round 5: commercial expiry and arrears, funded EAD, maturity shortfall, finite financing, forecast paths, IPO reconciliation passed.");

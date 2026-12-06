const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const engine = require("../engine/contagion_engine");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");

const tx = {
  ...transactions.find(row => row.id === "TX13"),
  id: "TEST_CONTRACT", payer: "MSFT", receiver: "AMZN", startQ: "2027Q1", endQ: "2027Q2",
  contractTerms: {
    legalStatus: "executed", cashFlowClass: "operating_expense", obligationClass: "take_or_pay",
    posting: "incremental", evidenceStatus: "Assumption", remainingObligation: 3,
    deferralAllowed: true, cancellationAllowed: true, cancellationPenalty: 0.5, noticePeriodMonths: 0,
    paymentSchedule: [{ quarter: "2027Q1", mandatory: 2, variable: 1 },
      { quarter: "2027Q2", mandatory: 2 }]
  }
};
const scenarios = { contractRisk: { byTransaction: { TEST_CONTRACT: { usage: 0 } } } };
const simulate = (extra = [], options = scenarios) => engine.runContractRiskScenario(
  entities, [...transactions, ...extra], "baseline", options
);
const result = simulate([tx]);
const baseline = simulate();
const openaiOrder = transactions.find(row => row.id === "TX05B").contractTerms;
assert.equal(openaiOrder.contractValueCeiling, 4);
assert.equal(openaiOrder.minimumPayment, null);
const valorLease = transactions.find(row => row.id === "TX42").contractTerms;
assert.equal(valorLease.disclosedAssetTransactionValue, 5.4);
assert.equal(valorLease.disclosedFinancingValue, 3.5);
assert.equal(valorLease.remainingObligation, null);
const microsoftCoreweaveMsa = transactions.find(row => row.id === "TX25").contractTerms;
assert.equal(microsoftCoreweaveMsa.serviceOutageReliefThresholdBusinessDays, 2);
assert.deepEqual(microsoftCoreweaveMsa.invoicePaymentOptionsDays, [10, 60]);
assert.equal(microsoftCoreweaveMsa.minimumPayment, null);
const ledger = quarter => result.timeline[quarter].contractPaymentLedger.TEST_CONTRACT;
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.00011, `${actual} != ${expected}`);
assert.equal(ledger("2026Q4"), undefined);
assert.equal(ledger("2027Q1").mandatoryPaymentDue, 2);
assert.equal(ledger("2027Q1").variablePaymentDue, 0);
assert.equal(ledger("2027Q2").principalPayment, 1);
assert.equal(ledger("2027Q2").remainingCommitment, 0);
assert.equal(ledger("2027Q3").actualCashPaid, 0);
assert.equal(ledger("2027Q1").actualCashPaid, ledger("2027Q1").actualCashReceived);
for (const [id, delta] of [["MSFT", -2], ["AMZN", 2]]) {
  const observed = result.timeline["2027Q1"].entities[id];
  const control = baseline.timeline["2027Q1"].entities[id];
  close(observed.cash - control.cash, delta);
  close(observed.fcf - control.fcf, delta);
  const bridge = control.contractRevenueBridge;
  const expectedRevenue = Math.max(0, (bridge.openingCashNeed - delta) / bridge.revenueCashRate);
  assert.equal(observed.requiredRevenue, Number(expectedRevenue.toFixed(2)));
}
const deferred = engine.contractPaymentDue(tx, "2027Q1", null, { usage: 0, deferUntil: "2027Q3" });
assert.equal(deferred.due, 0);
assert.equal(deferred.deferredPayment, 2);
const cancelled = engine.contractPaymentDue(tx, "2027Q1", null, { cancel: true });
assert.equal(cancelled.cancelledCommitment, 3);
assert.equal(cancelled.penaltyDue, 0.5);
const noticeTx = { ...tx, contractTerms: { ...tx.contractTerms, noticePeriodMonths: 3 } };
const notice = { cancel: true, noticeQuarter: "2027Q1", usage: 0 };
const beforeNotice = engine.contractPaymentDue(noticeTx, "2027Q1", null, notice);
assert.equal(beforeNotice.mandatoryPaymentDue, 2);
assert.equal(beforeNotice.cancellationCost, 0);
const afterNotice = engine.contractPaymentDue(noticeTx, "2027Q2",
  { remainingCommitment: 1, unpaidObligations: 0 }, notice);
assert.equal(afterNotice.mandatoryPaymentDue, 0);
assert.equal(afterNotice.cancelledCommitment, 1);
assert.equal(afterNotice.cancellationCost, 0.5);
const expired = engine.contractPaymentDue(noticeTx, "2027Q3",
  { remainingCommitment: 1, unpaidObligations: 1 }, notice);
assert.equal(expired.due, 1);
assert.equal(expired.cancellationCost, 0);
assert.equal(engine.contractPaymentDue({ ...tx, announcedDate: "2027-04-01" }, "2027Q1", null), null);
assert.equal(engine.contractPaymentDue({ ...tx, contractTerms: { ...tx.contractTerms, remainingObligation: null } },
  "2027Q1", null), null);

const composition = engine.capexFlexibility(20, 2, 1, 4,
  { maintenance: 3, committed: 5, discretionary: 4, deferrable: 2 }, 1);
assert.deepEqual(composition, { maintenance: 4, replacement: 2, committed: 5, protectedGpuPurchases: 4,
  forecast: 0, discretionary: 4, assumedDiscretionary: 0, deferrable: 2, cut: 4, remainingDiscretionary: 0,
  unknown: 2, evidenceStatus: "Unavailable" });
assert.equal(baseline.riskRanking.length, 50);
const companyRisk = id => baseline.riskRanking.find(row => row.id === id);
assert.equal(companyRisk("MSFT").recognizedFinanceLeaseCash12m, 8.0468);
assert.equal(companyRisk("MSFT").incrementalLeaseCash12m, null);
assert.equal(companyRisk("MSFT").modeledMandatoryAndLease12m, 8.0468);
assert.equal(companyRisk("ORCL").incrementalLeaseCash12m, null);
assert.equal(companyRisk("ORCL").recognizedFinanceLeaseCash12m, null);
const oracleLeaseMaturities = entities.find(entity => entity.id === "ORCL").capexComposition.recognizedLeaseMaturities;
for (const lease of [oracleLeaseMaturities.operating, oracleLeaseMaturities.finance]) {
  close(lease.undiscounted - lease.imputedInterest, lease.liability);
}
close(oracleLeaseMaturities.operating.remainingFY2027 + oracleLeaseMaturities.finance.remainingFY2027, 3.839);
assert.equal(companyRisk("ORCL").modeledMandatoryAndLease12m, null);
const phasedOracle = engine.runSimulation(entities, transactions, {
  overrides: { ORCL: { includeOracleUncommencedLeaseScenario: true } }
}).riskRanking.find(row => row.id === "ORCL");
assert.equal(phasedOracle.modeledMandatoryAndLease12m, 4.2354);
assert.equal(companyRisk("OPENAI").modeledMandatoryAndLease12m, null);
assert.ok(companyRisk("OPENAI").contractCoverage36m.visibleContracts > 0);
assert.equal(companyRisk("OPENAI").contractCoverage36m.scheduledContracts, 0);
assert.equal(result.riskRanking.find(row => row.id === "MSFT").contractCoverage36m.scheduledContracts, 1);
assert.ok(baseline.riskRanking.every(row => row.inputStatus !== "Unavailable" || row.rank === null));
const identified = baseline.timeline["2027Q1"].contractPaymentLedger.TX13;
const polarisLease = transactions.find(tx => tx.id === "TX28").contractTerms;
assert.equal(polarisLease.disclosedCapacityMilestones[0].operationalMW +
  polarisLease.disclosedCapacityMilestones[1].incrementalMW, polarisLease.capacityMW);
assert.equal(polarisLease.disclosedCapacityMilestones[1].evidenceStatus, "Forecast");
assert.equal(polarisLease.disclosedContractValue, 10.71);
assert.equal(polarisLease.valueIncludingOptionalRenewals, 27.4);
assert.equal(polarisLease.minimumPayment, null);
assert.deepEqual(polarisLease.paymentSchedule, []);
assert.equal(baseline.timeline["2027Q1"].contractPaymentLedger.TX28.actualCashPaid, null);
const irenGpuServices = transactions.find(tx => tx.id === "TX50").contractTerms;
assert.equal(irenGpuServices.disclosedContractValue, 3.4);
assert.equal(irenGpuServices.disclosedTranches, 3);
assert.equal(irenGpuServices.remainingObligation, null);
assert.equal(baseline.timeline["2027Q1"].contractPaymentLedger.TX50.actualCashPaid, null);
const vistraPpa = transactions.find(tx => tx.id === "TX69").contractTerms;
const coreweaveColocation = transactions.find(tx => tx.id === "TX66").contractTerms;
const daltonGross = coreweaveColocation.illustrativeSiteBasis.capacityMW *
  coreweaveColocation.monthlyBaseFeeUsdPerKW / 1e6;
assert.equal(daltonGross, 0.003);
assert.equal(daltonGross * (1 - coreweaveColocation.developmentCreditShareOfInvoice), 0.0015);
assert.equal(baseline.timeline["2027Q4"].contractPaymentLedger.TX66.actualCashPaid, null);
assert.equal(vistraPpa.operatingCapacityMW + vistraPpa.uprateCapacityMW, 2609);
for (const id of ["TX53", "TX54", "TX55"]) {
  const terms = transactions.find(tx => tx.id === id).contractTerms;
  const row = baseline.timeline["2027Q1"].contractPaymentLedger[id];
  assert.equal(row.actualCashPaid, null, id);
  assert.equal(row.mandatoryPaymentDue, null, id);
  if (id === "TX55") {
    assert.equal(terms.legalStatus, "announced");
    assert.equal(terms.announcedDeploymentMW, 10000);
    assert.equal(terms.capacityMW, undefined);
  } else {
    assert.equal(terms.legalStatus, "executed");
    assert.equal(terms.capacityMW, 1000);
    assert.equal(terms.warrantFullVestingPurchaseThresholdMW, 6000);
  }
}
for (const id of ["TX68", "TX69"]) {
  const row = baseline.timeline["2027Q4"].contractPaymentLedger[id];
  assert.equal(row.evidenceStatus, "Disclosed");
  assert.equal(row.mandatoryPaymentDue, null);
  assert.equal(row.actualCashPaid, null);
}
for (const [id, field, amount] of [["TX02", "historicalDisclosedPurchaseAmount", 250],
  ["TX04A", "disclosedContractValue", 38], ["TX04B", "disclosedContractValue", 100]]) {
  const terms = transactions.find(tx => tx.id === id).contractTerms;
  assert.equal(terms[field], amount);
  assert.equal(terms.remainingObligation, null);
  const ref = baseline.timeline["2027Q1"].contractPaymentLedger[id];
  assert.equal(ref.mandatoryPaymentDue, null);
  assert.equal(ref.actualCashPaid, null);
}
assert.equal(identified.disclosedMinimum, 110);
assert.equal(identified.actualCashPaid, null);
assert.equal(identified.remainingCommitment, null);
const schedule = {
  confirmedOutsideBaseCash: true, remainingObligation: 2,
  paymentSchedule: [{ quarter: "2027Q1", mandatory: 2 }]
};
const incremental = simulate([], { contractRisk: { incrementalSchedules: { TX13: schedule } } });
const assumed = incremental.timeline["2027Q1"].contractPaymentLedger.TX13;
assert.equal(assumed.evidenceStatus, "Assumption");
assert.equal(assumed.disclosedMinimum, 110);
assert.equal(assumed.actualCashPaid, 2);
assert.equal(assumed.actualCashReceived, 2);
assert.equal(assumed.remainingCommitment, 0);
const overlap = simulate([], { contractRisk: {
  incrementalSchedules: { TX13: { ...schedule, confirmedOutsideBaseCash: false }, TX29: schedule }
} });
assert.equal(overlap.timeline["2027Q1"].contractPaymentLedger.TX13.actualCashPaid, null);
assert.equal(overlap.timeline["2027Q1"].contractPaymentLedger.TX29.actualCashPaid, null);
const deferral = runRenegotiation({ deferUntil: "2027Q3", usage: 0 });
assert.equal(deferral.timeline["2027Q1"].contractPaymentLedger.TEST_CONTRACT.deferredBalance, 2);
assert.equal(deferral.timeline["2027Q1"].contractPaymentLedger.TEST_CONTRACT.actualCashPaid, 0);
assert.equal(deferral.timeline["2027Q2"].contractPaymentLedger.TEST_CONTRACT.actualCashPaid, 1);
assert.equal(deferral.timeline["2027Q3"].contractPaymentLedger.TEST_CONTRACT.actualCashPaid, 2);
const deferredSettlement = deferral.timeline["2027Q3"].contractPaymentLedger.TEST_CONTRACT;
assert.equal(deferredSettlement.mandatoryPaymentDue, 0);
assert.equal(deferredSettlement.actualCashReceived, 2);
assert.equal(deferredSettlement.deferredBalance, 0);
assert.equal(deferredSettlement.remainingCommitment, 0);
assert.equal(deferredSettlement.releasedDeferredPrincipal, 2);
assert.equal(deferredSettlement.newBilledPrincipal, 2);
assert.equal(deferredSettlement.cashAppliedToOpeningArrears, 0);
assert.equal(deferredSettlement.cashAppliedToCurrentBill, 2);
const afterDeferredSettlement = deferral.timeline["2027Q4"].contractPaymentLedger.TEST_CONTRACT;
assert.equal(afterDeferredSettlement.actualCashPaid, 0);
assert.equal(afterDeferredSettlement.actualCashReceived, 0);
assert.equal(afterDeferredSettlement.unpaidObligations, 0);
const cancellation = runRenegotiation({ cancel: true });
assert.equal(cancellation.timeline["2027Q1"].contractPaymentLedger.TEST_CONTRACT.actualCashPaid, 0.5);
assert.equal(cancellation.timeline["2027Q2"].contractPaymentLedger.TEST_CONTRACT.actualCashPaid, 0);
const partialOrder = { ...tx, contractTerms: { ...tx.contractTerms,
  remainingObligation: 4, partialCancellationAllowed: true, partialCancellationPenaltyRate: 0.2,
  paymentSchedule: [{ quarter: "2027Q1", mandatory: 2, variable: 1 }, { quarter: "2027Q2", mandatory: 1 }] } };
const partialAction = { cancel: true, cancelQuarter: "2027Q1", cancelAmount: 1.5, usage: 0 };
const partialCancellation = simulate([partialOrder], { contractRisk: { byTransaction: { TEST_CONTRACT: partialAction } } });
const reducedOrder = partialCancellation.timeline["2027Q1"].contractPaymentLedger.TEST_CONTRACT;
assert.equal(reducedOrder.cancelledCommitment, 1);
assert.equal(reducedOrder.cancellationCost, 0.2);
assert.equal(reducedOrder.mandatoryPaymentDue, 2);
assert.equal(reducedOrder.actualCashPaid, 2.2);
assert.equal(reducedOrder.actualCashReceived, 2.2);
assert.equal(reducedOrder.remainingCommitment, 1);
assert.equal(partialCancellation.timeline["2027Q2"].contractPaymentLedger.TEST_CONTRACT.actualCashPaid, 1);
const noPartialConsent = engine.contractPaymentDue(tx, "2027Q1", null, partialAction);
const outageOrder = { ...tx, contractTerms: { ...tx.contractTerms, serviceOutageReliefThresholdBusinessDays: 2 } };
const outage = { eligibilityConfirmed: true, consecutiveBusinessDays: 2, unperformedFees: 0.75 };
const outagePolicy = { usage: 0, serviceOutageRelief: { "2027Q1": outage } };
const outageRun = simulate([outageOrder], { contractRisk: { byTransaction: { TEST_CONTRACT: outagePolicy } } });
const outageLedger = outageRun.timeline["2027Q1"].contractPaymentLedger.TEST_CONTRACT;
assert.equal(outageLedger.serviceFeeWaiver, 0.75);
assert.equal(outageLedger.actualCashPaid, 1.25);
assert.equal(outageLedger.actualCashReceived, 1.25);
assert.equal(outageLedger.remainingCommitment, 1);
const arrearsWithOutage = engine.contractPaymentDue(outageOrder, "2027Q1",
  { remainingCommitment: 3, unpaidObligations: 1 }, outagePolicy);
assert.equal(arrearsWithOutage.due, 2.25);
assert.equal(engine.contractPaymentDue(outageOrder, "2027Q1", null,
  { ...outagePolicy, serviceOutageRelief: { "2027Q1": { ...outage, consecutiveBusinessDays: 1 } } }).serviceFeeWaiver, 0);
assert.equal(noPartialConsent.cancelledCommitment, 0);
assert.equal(noPartialConsent.cancellationCost, 0);
const noVerifiedFee = { ...partialOrder, contractTerms: { ...partialOrder.contractTerms,
  partialCancellationPenaltyRate: null } };
assert.equal(engine.contractPaymentDue(noVerifiedFee, "2027Q1", null, partialAction).cancelledCommitment, 0);
assert.equal(engine.contractPaymentDue(partialOrder, "2027Q1", null,
  { ...partialAction, cancelQuarter: "2027Q2" }).cancelledCommitment, 0);
const smallerCancellation = simulate([partialOrder], { contractRisk: { byTransaction: {
  TEST_CONTRACT: { ...partialAction, cancelAmount: 0.5 }
} } });
const nextInvoice = smallerCancellation.timeline["2027Q2"].contractPaymentLedger.TEST_CONTRACT;
assert.equal(nextInvoice.cancelledCommitment, 0);
assert.equal(nextInvoice.cancellationCost, 0);
assert.equal(nextInvoice.remainingCommitment, 0.5);
const originalSupplier = { ...tx, contractTerms: { ...tx.contractTerms, substitutionAllowed: true } };
const alternateSupplier = { ...tx, id: "TEST_ALTERNATE", receiver: "GOOGL",
  contractTerms: { ...tx.contractTerms, paymentSchedule: [{ quarter: "2027Q1", variable: 1 }] } };
const transferSettings = {
  demandShock: 0.5, demandExposure: { MSFT: 1 },
  procurementTransfers: { "2027Q1": [{ from: tx.id, to: alternateSupplier.id, amount: 0.25 }] }
};
const transferRun = engine.runContractRiskScenario(entities, [...transactions, originalSupplier, alternateSupplier],
  "renegotiation", { contractRisk: transferSettings,
    overrides: { MSFT: { capex: 0, ocfMarginBeforeFinancing: 0.8 } } });
const transfers = transferRun.timeline["2027Q1"].contractPaymentLedger;
assert.equal(transfers.TEST_CONTRACT.mandatoryPaymentDue, 2);
assert.equal(transfers.TEST_CONTRACT.actualCashReceived, 2.25);
assert.equal(transfers.TEST_ALTERNATE.actualCashReceived, 0.75);
assert.equal(transfers.TEST_CONTRACT.actualCashPaid + transfers.TEST_ALTERNATE.actualCashPaid, 3);
assert.equal(transfers.TEST_CONTRACT.procurementTransfer.delta, -0.25);
assert.equal(transfers.TEST_ALTERNATE.procurementTransfer.delta, 0.25);
const withoutPermission = engine.runContractRiskScenario(entities, [...transactions, tx, alternateSupplier],
  "renegotiation", { contractRisk: transferSettings });
assert.equal(withoutPermission.timeline["2027Q1"].contractPaymentLedger.TEST_CONTRACT.procurementTransfer, null);

function runRenegotiation(action) {
  return engine.runContractRiskScenario(entities, [...transactions, tx], "renegotiation", {
    contractRisk: { renegotiationActions: { TEST_CONTRACT: action } }
  });
}

const unavailableCash = simulate([{ ...tx, payer: "EXTERNAL_EQUITY_POOL" }]);
assert.equal(unavailableCash.timeline["2027Q1"].contractPaymentLedger.TEST_CONTRACT.settlementStatus, "Unavailable");
assert.equal(unavailableCash.timeline["2027Q1"].contractPaymentLedger.TEST_CONTRACT.actualCashReceived, null);
const bigInvoice = { ...tx, contractTerms: { ...tx.contractTerms, remainingObligation: 5000,
  paymentSchedule: [{ quarter: "2027Q1", mandatory: 5000 }] } };
const shortfall = simulate([bigInvoice]);
const unpaid = shortfall.timeline["2027Q1"].contractPaymentLedger.TEST_CONTRACT;
assert.equal(unpaid.actualCashPaid, unpaid.actualCashReceived);
close(unpaid.actualCashPaid + unpaid.unpaidObligations, 5000);
assert.equal(unpaid.settlementStatus, "Unpaid");
const receivablesAtIssue = shortfall.timeline["2027Q1"].entities.AMZN;
const payablesAtIssue = shortfall.timeline["2027Q1"].entities.MSFT;
assert.equal(payablesAtIssue.contractOpeningPayables, 0);
assert.equal(payablesAtIssue.contractNewInvoices, 5000);
assert.equal(payablesAtIssue.contractCashSettled, receivablesAtIssue.contractCashCollected);
assert.equal(payablesAtIssue.contractClosingPayables, receivablesAtIssue.contractClosingReceivables);
assert.equal(receivablesAtIssue.contractOpeningReceivables, 0);
assert.equal(receivablesAtIssue.contractNewBillings, 5000);
close(receivablesAtIssue.contractClosingReceivables, 5000 - receivablesAtIssue.contractCashCollected);
assert.equal(shortfall.timeline["2027Q1"].contagionLog.filter(event => event.txId === "TEST_CONTRACT" &&
  event.layer === "L2_COMMERCIAL").length, 1);
for (const quarter of ["2027Q2", "2027Q3"]) {
  const period = shortfall.timeline[quarter];
  const row = period.contractPaymentLedger.TEST_CONTRACT;
  const receivables = period.entities.AMZN;
  const payables = period.entities.MSFT;
  assert.equal(payables.contractOpeningPayables, receivables.contractOpeningReceivables);
  assert.equal(payables.contractNewInvoices, 0);
  assert.equal(payables.contractCashSettled, receivables.contractCashCollected);
  assert.equal(payables.contractClosingPayables, receivables.contractClosingReceivables);
  assert.equal(receivables.contractNewBillings, 0);
  close(receivables.contractOpeningReceivables - receivables.contractCashCollected, receivables.contractClosingReceivables);
  assert.equal(row.mandatoryPaymentDue, 0);
  assert.equal(row.due, row.openingCommitment);
  assert.equal(row.openingArrears, row.due);
  assert.equal(row.newBilledPrincipal, 0);
  assert.equal(row.cashAppliedToOpeningArrears, row.actualCashPaid);
  assert.equal(row.cashAppliedToCurrentBill, 0);
  close(row.actualCashPaid + row.unpaidObligations, row.openingCommitment);
  close(row.netArrearsChange, -row.actualCashPaid);
  assert.equal(row.actualCashPaid, row.actualCashReceived);
  assert.equal(row.remainingCommitment, row.unpaidObligations);
  assert.equal(period.contagionLog.filter(event => event.txId === "TEST_CONTRACT" &&
    event.layer === "L2_COMMERCIAL").length, 0);
}

const funded = engine.runContractRiskScenario(entities, transactions, "funding300");
const fundedRow = funded.timeline["2026Q4"].entities.OPENAI;
assert.equal(fundedRow.begCash, baseline.timeline["2026Q4"].entities.OPENAI.begCash);
assert.ok(fundedRow.undrawnCredit <= baseline.timeline["2026Q4"].entities.OPENAI.undrawnCredit * 0.25);
const independent = id => engine.runContractRiskScenario(entities, transactions, id);
for (const [id, bps] of [["spread100", 100], ["spread200", 200], ["spread300", 300]]) {
  const borrower = independent(id).timeline["2026Q4"].entities.CRWV;
  const control = baseline.timeline["2026Q4"].entities.CRWV;
  close(borrower.interestExp - control.interestExp, control.secondaryFloatingPrincipal * bps / 40000, 0.0001);
  close(borrower.undrawnCredit + borrower.rcfDraw, baseline.timeline["2026Q4"].entities.CRWV.undrawnCredit);
}
const bankOnly = independent("bankTightening").timeline["2026Q4"].entities.OPENAI;
assert.equal(bankOnly.undrawnCredit, 4.4);
assert.equal(bankOnly.interestExp, baseline.timeline["2026Q4"].entities.OPENAI.interestExp);
const privateOnlyQuarter = independent("privateCreditStress").timeline["2026Q4"];
assert.equal(privateOnlyQuarter.entities.OPENAI.undrawnCredit, 2.65);
assert.equal(privateOnlyQuarter.financingLedger.TX06A.scenarioDrawLimit, undefined);
assert.equal(privateOnlyQuarter.financingLedger.TX06B.scenarioDrawLimit, 2.05);
for (const [id, expected] of [["bankTightening", [0.3, 4.1]], ["privateCreditStress", [0.6, 2.05]]]) {
  const stressed = engine.runContractRiskScenario(entities, transactions, id,
    { overrides: { OPENAI: { computePay: 1000 } } }).timeline["2026Q4"];
  const facilities = ["TX06A", "TX06B"].map(txId => stressed.financingLedger[txId]);
  assert.deepEqual(facilities.map(row => row.newDrawdown), expected);
  close(stressed.entities.OPENAI.rcfDraw, expected[0] + expected[1]);
  for (const row of facilities) close(row.endingOutstanding, row.beginningOutstanding + row.newDrawdown - row.principalRepayment);
}
const solventBorrower = { overrides: { CRWV: { capex: 0, ocfMarginBeforeFinancing: 0.9 } } };
const rolloverState = id => engine.runContractRiskScenario(entities, transactions, id, solventBorrower)
  .timeline["2028Q1"].entities.CRWV;
const partialRollover = rolloverState("refinancingStress");
assert.ok(partialRollover.auditedRefinancingPrincipalDue > 0);
close(partialRollover.financingCashSources.debtRollover,
  partialRollover.auditedRefinancingPrincipalDue * partialRollover.auditedRefinancingFactor, 0.0001);
assert.ok(partialRollover.financingCashSources.debtRollover < rolloverState("baseline").financingCashSources.debtRollover);
const blockedRollover = independent("rolloverFailure");
assert.ok(blockedRollover.allQuarters.flatMap(q => Object.values(blockedRollover.timeline[q].entities))
  .every(row => (row.financingCashSources?.debtRollover ?? 0) === 0));
const deferrablePlan = {
  overrides: { MSFT: { capexComposition: { deferrable: 4, evidenceStatus: "Assumption" } } },
  contractRisk: { capexDeferrals: { MSFT: {
    "2027Q1": { amount: 3, cost: 0.5, dueQuarter: "2027Q2" }
  } } }
};
const projectDeferral = engine.runContractRiskScenario(entities, transactions, "renegotiation", deferrablePlan);
const projectControl = engine.runContractRiskScenario(entities, transactions, "renegotiation",
  { overrides: deferrablePlan.overrides });
for (const [quarter, difference] of [["2027Q1", -3], ["2027Q2", 3.5]]) {
  const model = projectDeferral.timeline[quarter].entities.MSFT;
  const reference = projectControl.timeline[quarter].entities.MSFT;
  close(model.capex - reference.capex, difference);
  close(model.fcf - reference.fcf, -difference);
}
const systemic = engine.runContractRiskScenario(entities, transactions, "systemic");
for (const amount of [5.5, 11]) {
  const quarter = "2027Q4";
  const trueUp = engine.runContractRiskScenario(entities, transactions, "systemic", { contractRisk: {
    incrementalSchedules: { TX13: { confirmedOutsideBaseCash: true, remainingObligation: amount,
      paymentSchedule: [{ quarter, mandatory: amount }] } }
  } }).timeline[quarter];
  const reference = systemic.timeline[quarter].entities;
  assert.equal(trueUp.contractPaymentLedger.TX13.actualCashPaid, amount);
  assert.equal(trueUp.contractPaymentLedger.TX13.actualCashReceived, amount);
  close(reference.ANTHROPIC.cash - trueUp.entities.ANTHROPIC.cash, amount);
  close(trueUp.entities.AMZN.cash - reference.AMZN.cash, amount);
}
assert.deepEqual(new Set(systemic.allQuarters.flatMap(q =>
  (systemic.timeline[q].contagionLog ?? []).map(event => event.layer))),
new Set(["L1_FINANCIAL", "L2_COMMERCIAL", "L3_OPERATIONAL", "L4_SECONDARY"]));
const debtControl = engine.runSimulation(entities, transactions, { audit4Contracts: true, forecastThrough: 2029 });
assert.deepEqual(baseline.parentSpvReconciliation, debtControl.parentSpvReconciliation);
assert.equal(baseline.timeline["2026Q4"].entities.AMZN.capexComposition.committed, 13.955);
const belowFloor = engine.runContractRiskScenario(entities, transactions, "flexible25",
  { overrides: { AMZN: { capex: 10 } } }).timeline["2026Q4"].entities.AMZN;
assert.equal(belowFloor.capexComposition.committedFloorTopUp, 3.955);
assert.equal(belowFloor.capexComposition.cut, 0);
assert.equal(belowFloor.capex, 13.955);
close(belowFloor.ocf - belowFloor.fcf, 13.955);
assert.deepEqual(companyRisk("AMZN").capexRigidityRange,
  { lower: 0.1938, upper: 1, lowerAmount: 13.955, upperAmount: 72 });
assert.deepEqual(companyRisk("GOOGL").capexRigidityRange,
  { lower: 0, upper: 1, lowerAmount: 0, upperAmount: 49 });
assert.equal(entities.find(row => row.id === "DLR").capexComposition.disclosedCapitalCommitments, 4.1);
assert.equal(entities.find(row => row.id === "EQIX").capexComposition.materialPurchaseCommitments, 8.759);
const irenCommitments = entities.find(row => row.id === "IREN").capexComposition;
assert.equal(irenCommitments.dellMay2026Order.cancellationRequiresSupplierConsent, true);
assert.equal(irenCommitments.dellMay2026Order.paymentDaysAfterLaterOfInvoiceOrShipment, 30);
assert.equal(irenCommitments.dellMay2026Order.quarterlySchedule, null);
assert.equal(irenCommitments.disclosedCapitalCommitments, 18.947);
close(irenCommitments.capitalCommitmentObservations["2026-09-30"] -
  irenCommitments.capitalCommitmentObservations["2026-06-30"], 5.137);
assert.equal(irenCommitments.somePurchaseCommitmentsCancellable, true);
assert.equal(irenCommitments.cancellationCost, null);
assert.equal(baseline.timeline["2026Q4"].entities.IREN.capexComposition.committed, null);
const amdCommitments = entities.find(row => row.id === "AMD").capexComposition;
close(Object.values(amdCommitments.materialCommitmentBuckets).reduce((sum, amount) => sum + amount, 0), 48.761);
assert.deepEqual([amdCommitments.separateCloudCapacityMaximum, amdCommitments.separatePartnerUncommencedLeasePayments,
  amdCommitments.separateGuaranteeMaximum], [6.175, 13.3, 8.5]);
const amdBaseline = baseline.timeline["2026Q4"].entities.AMD;
const amdControl = debtControl.timeline["2026Q4"].entities.AMD;
assert.equal(amdBaseline.capexComposition.committed, null);
assert.deepEqual([amdBaseline.cash, amdBaseline.ocf, amdBaseline.capex], [amdControl.cash, amdControl.ocf, amdControl.capex]);
for (const [id, expected] of [["NVDA", 390], ["DELL", 34.8]]) {
  const commitments = entities.find(row => row.id === id).capexComposition;
  assert.equal(commitments.materialPurchaseCommitments, expected);
  close(Object.values(commitments.materialCommitmentBuckets).reduce((sum, amount) => sum + amount, 0), expected);
  assert.equal(commitments.disclosedCapitalCommitments, null);
  for (const quarter of ["2026Q4", "2027Q1"]) {
    const observed = baseline.timeline[quarter].entities[id];
    const control = debtControl.timeline[quarter].entities[id];
    assert.equal(observed.capexComposition.committed, null);
    assert.deepEqual([observed.cash, observed.ocf, observed.capex], [control.cash, control.ocf, control.capex]);
  }
}
const nvidiaCommitments = entities.find(row => row.id === "NVDA").capexComposition;
assert.deepEqual([nvidiaCommitments.separateCloudServices, nvidiaCommitments.separateUncommencedLeasePayments,
  nvidiaCommitments.separateEquityCommitments, nvidiaCommitments.separateConditionalNeocloudMaximum], [28, 74, 20, 32]);
for (const id of ["DLR", "EQIX"]) {
  assert.equal(baseline.timeline["2026Q4"].entities[id].capexComposition.committed, null);
}
assert.equal(baseline.timeline["2027Q1"].entities.AMZN.capexComposition.committed, null);
assert.equal(baseline.timeline["2026Q4"].entities.AMZN.capex, debtControl.timeline["2026Q4"].entities.AMZN.capex);
assert.equal(baseline.timeline["2026Q4"].entities.GOOGL.capexComposition.committed, null);
assert.equal(entities.find(row => row.id === "META").capexComposition.materialPurchaseCommitments, 454.52);
assert.equal(baseline.timeline["2026Q4"].entities.META.capexComposition.committed, null);
assert.equal(entities.find(row => row.id === "CRWV").capexComposition.disclosedCapitalCommitments, 2.1);
assert.equal(baseline.timeline["2026Q4"].entities.CRWV.capexComposition.committed, null);
const sale = { cohorts: [{ acquired: "2023Q1", cost: 10 }], economicLife: 4,
  replacementRatio: 0.5, residualValue: 0.2, disposalHaircut: 0.4 };
const refresh = engine.fleetRefresh(sale.cohorts, "2027Q1", sale);
assert.equal(refresh.disposalProceeds, 0.6);
assert.equal(refresh.replacementCapex, 5);
const fleetOptions = { overrides: { MSFT: { gpuRefresh: { ...sale, disposalHaircut: 0 } } } };
const cashAt = haircut => engine.runContractRiskScenario(entities, transactions, "baseline",
  { ...fleetOptions, contractRisk: { disposalHaircut: haircut } }).timeline["2027Q1"].entities.MSFT;
const unhaircutSale = cashAt(0);
const stressedSale = cashAt(0.4);
assert.equal(unhaircutSale.disposalProceeds, 1);
assert.equal(stressedSale.disposalProceeds, 0.6);
assert.equal(stressedSale.fcf, unhaircutSale.fcf);
close(unhaircutSale.cash - stressedSale.cash, 0.4);

for (const [file, records, field] of [
  ["entities", entities, "capexComposition"], ["transactions", transactions, "contractTerms"]
]) {
  const [header, ...rows] = readFileSync(join(__dirname, "..", "data", file + ".csv"), "utf8").trim().split(/\r?\n/);
  const parse = line => Array.from(line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g),
    ([, quoted, plain]) => quoted === undefined ? plain : quoted.replaceAll('""', '"'));
  const column = parse(header).indexOf(field);
  const byId = new Map(rows.map(line => {
    const cells = parse(line);
    return [cells[0], cells[column]];
  }));
  for (const record of records) {
    assert.deepEqual(JSON.parse(byId.get(record.id)), record[field] ?? null, record.id);
  }
}
const root = join(__dirname, "..");
const dellPurchaseHistory = entities.find(entity => entity.id === "DELL").capexComposition.purchaseCommitmentObservations;
close(dellPurchaseHistory["2026-07-31"].total - dellPurchaseHistory["2026-05-01"].total, 14);
close(dellPurchaseHistory["2026-07-31"].dueWithin12m - dellPurchaseHistory["2026-05-01"].dueWithin12m, 7.3);
for (const run of [result, deferral, cancellation, partialCancellation, outageRun, shortfall, transferRun, withoutPermission]) {
  for (const quarter of run.allQuarters) {
    const period = run.timeline[quarter];
    const accounts = Object.values(period.entities);
    const sum = field => accounts.reduce((total, account) => total + (account[field] ?? 0), 0);
    for (const row of Object.values(period.contractPaymentLedger ?? {})) {
      if (row.posting !== "incremental" || row.actualCashPaid == null) continue;
      close(row.openingCommitment + row.newCommitment - row.cancelledCommitment - row.serviceFeeWaiver - row.principalPayment,
        row.remainingCommitment);
      close(row.openingArrears + row.newBilledPrincipal + row.cancellationCost - row.actualCashPaid,
        row.unpaidObligations + row.unpaidPenalty);
      close(row.cashAppliedToOpeningArrears + row.cashAppliedToCurrentBill, row.actualCashPaid);
      close(row.actualCashPaid, row.actualCashReceived);
    }
    for (const [payable, receivable] of [
      ["contractOpeningPayables", "contractOpeningReceivables"],
      ["contractNewInvoices", "contractNewBillings"],
      ["contractCashSettled", "contractCashCollected"],
      ["contractClosingPayables", "contractClosingReceivables"]
    ]) close(sum(payable), sum(receivable));
    close(sum("contractOpeningPayables") + sum("contractNewInvoices") - sum("contractCashSettled"),
      sum("contractClosingPayables"));
  }
}
const alphabetCapex = entities.find(entity => entity.id === "GOOGL").capexComposition;
assert.equal(alphabetCapex.standbyLettersOfCreditIncludedInMultiYear, 4.5);
assert.equal(alphabetCapex.separatelyDisclosedFinancialGuaranteesMaximum, 22.8);
assert.equal(alphabetCapex.disclosedCapitalCommitments, null);
const microsoftCapex = entities.find(entity => entity.id === "MSFT").capexComposition;
close(microsoftCapex.capitalCommitmentBuckets.FY2027 + microsoftCapex.capitalCommitmentBuckets.thereafter, 34.566);
close(microsoftCapex.materialCommitmentBuckets.FY2027 + microsoftCapex.materialCommitmentBuckets.thereafter, 194.06);
assert.equal(microsoftCapex.committedByQuarter, undefined);
const microsoftProcurement = microsoftCapex.procurementBalanceSheet;
assert.equal(microsoftProcurement.ppeInAccountsPayable, 26.5);
close(microsoftProcurement.supplierRestrictedShortTermInvestments +
  microsoftProcurement.supplierRestrictedLongTermInvestments, 12.6);
const coreWeaveCapex = entities.find(entity => entity.id === "CRWV").capexComposition;
const developmentFunding = coreWeaveCapex.separateDevelopmentFunding;
close(developmentFunding.unconsolidatedVieCommitmentMaximum - developmentFunding.funded, 1.041);
assert.equal(developmentFunding.quarterlyFundingSchedule, null);
assert.equal(coreWeaveCapex.disclosedCapitalCommitments, 2.1);
assert.equal(coreWeaveCapex.committedByQuarter, undefined);
const fullCut = engine.runContractRiskScenario(entities, transactions, "fullUnallocatedCut");
const maximumFlexibility = fullCut.riskRanking;
const smciRisk = maximumFlexibility.find(row => row.id === "SMCI");
const openingSmciRevenue = fullCut.timeline["2026Q4"].entities.SMCI.revenue;
const smciLiquidity = fullCut.allQuarters.filter(q => q >= "2026Q4").slice(0, 4)
  .map(q => fullCut.timeline[q].entities.SMCI);
close(smciRisk.metrics.liquidityRisk, Math.max(...smciLiquidity.map(row =>
  row.minCash - row.cash - row.undrawnCredit + row.unpaidMaturityPrincipal)) / (4 * openingSmciRevenue), 0.0001);
const ranked = maximumFlexibility.filter(row => row.rank != null);
for (let index = 1; index < ranked.length; index++) {
  const before = ranked[index - 1];
  const after = ranked[index];
  assert.ok(before.metrics.liquidityRisk >= after.metrics.liquidityRisk);
}
const superMicro = fullCut.timeline["2028Q2"].entities.SMCI;
assert.equal(superMicro.capex, 0);
const superMicroCommitments = entities.find(entity => entity.id === "SMCI").capexComposition;
assert.equal(superMicroCommitments.materialPurchaseCommitments, 33.3);
assert.equal(superMicroCommitments.disclosedCapitalCommitments, null);
const nebiusCommitments = entities.find(entity => entity.id === "NBIS").capexComposition;
close(["2026Q4", "2027", "2028", "2029"].reduce((total, period) =>
  total + nebiusCommitments.materialCommitmentBuckets[period], 0), 0.8874);
assert.equal(nebiusCommitments.disclosedCapitalCommitments, null);
assert.equal(nebiusCommitments.committedByQuarter, undefined);
const digitalRealty = entities.find(entity => entity.id === "DLR").capexComposition;
close(digitalRealty.disclosedCapitalCommitments - digitalRealty.reimbursableConstructionCommitments, 3.786);
assert.deepEqual([digitalRealty.capexGuidance.low, digitalRealty.capexGuidance.high], [0.8, 1.2]);
assert.equal(digitalRealty.capexGuidance.evidenceStatus, "Forecast");
assert.equal(digitalRealty.committedByQuarter, undefined);
const equinix = entities.find(entity => entity.id === "EQIX").capexComposition;
assert.deepEqual([equinix.recurringCapexGuidance.low, equinix.recurringCapexGuidance.high], [0.141, 0.161]);
assert.equal(equinix.recurringCapexGuidance.evidenceStatus, "Forecast");
assert.equal(equinix.maintenance, null);
const report = readFileSync(join(root, "docs", "contractual_obligation_risk_report.md"), "utf8").replaceAll("\r\n", "\n");
const publishedTables = report.split("<!-- BEGIN GENERATED CONTRACT RISK TABLES -->")[1]
  .split("<!-- END GENERATED CONTRACT RISK TABLES -->")[0].trim();
const replay = execFileSync(process.execPath, [join(root, "scripts", "replay_contract_risk.cjs")], { encoding: "utf8" })
  .replaceAll("\r\n", "\n").trim();
assert.match(publishedTables, /^\| 1 \| 1\.0410 \| 5\.8911 \| 4\.8501 \| 0\.0000 \|$/m);
assert.match(publishedTables, /^\| AMZN \| 72\.0000 \| .*13\.9550–72\.0000 \| 1–5 \| 0\.1938–1\.0000 \| 1–26 \|/m);
assert.match(publishedTables, /^\| Protected amount \| 26 \| AMZN \| — \| 25 \|$/m);
assert.match(publishedTables, /^\| Protected share \| 26 \| — \| — \| 26 \|$/m);
assert.match(publishedTables, /^\| 5\.4490 \| 13\.9550 \| 8\.5060 \|$/m);
assert.match(publishedTables, /^\| 4 \| 0\.0000 \| 14\.1177 \| -221\.6032 \| 231\.6032 \| 2027Q3 \|$/m);
assert.match(publishedTables, /^\| 0\.5 \| 7\.3600 \| 7\.3600 \|$/m);
assert.match(publishedTables, /^\| 2026-12-01 \| 2026-12-01 \| 2026-12-31 \| 2026Q4 \|$/m);
assert.match(publishedTables, /^\| 2026-12-01 \| 2026-12-02 \| 2027-01-01 \| 2027Q1 \|$/m);
assert.match(publishedTables, /^\| 2026-12-02 \| 2026-12-01 \| 2027-01-01 \| 2027Q1 \|$/m);
assert.match(publishedTables, /^\| 1 \| 0\.5 \| 9\.0000 \| 3\.0000 \| 3\.0000 \|$/m);
assert.match(publishedTables, /^\| 0\.75 \| 0\.5 \| 6\.7500 \| 3\.0000 \| 5\.2500 \|$/m);
assert.match(publishedTables, /^\| 0\.5 \| 0 \| 4\.5000 \| 0\.0000 \| 10\.5000 \|$/m);
assert.match(publishedTables, /^\| 1 \| 0 \| 8\.6000 \| 0\.0000 \| 2\.1124 \| 2\.8876 \|$/m);
assert.match(publishedTables, /^\| 1 \| 0\.5 \| 8\.6000 \| 4\.3000 \| 6\.4124 \| 0\.0000 \|$/m);
close(24.354 - 0.597 - 12.535, baseline.timeline["2026Q4"].entities.META.begCash);
const polarisDelay = replay.split("### Polaris Forge 1 delivery delay sensitivity")[1].split("\n### ")[0];
const polarisDelayRows = polarisDelay.trim().split("\n").slice(2).map(line =>
  line.split("|").slice(1, -1).map(value => Number(value.trim())));
assert.deepEqual(polarisDelayRows, [
  [0, 0.1785, 0.0669, 0],
  [1, 0.1785, 0.0669, 0.0669],
  [2, 0.1785, 0.0669, 0.1339],
  [4, 0.1785, 0.0669, 0.2678]
]);
assert.match(replay, /^\| privateCreditStress \| /m);
assert.match(replay, /^\| renegotiation \| /m);
console.log("Contract cash reconciliation, CapEx classification and coverage checks passed.");

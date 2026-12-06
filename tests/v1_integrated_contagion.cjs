const assert = require("node:assert/strict");
const { runSimulation } = require("../engine/contagion_engine");

const pool = "PRIVATE_CREDIT_OCEAN";
const origin = "BORROWER";
const first = "2026Q4";

function company(id, cash, debt, capex = 0, creditPeerGroup = null) {
  return {
    id, creditPeerGroup, financials: { "2026Q3": { revenue: 10, cash, debt } },
    defaults: { minCash: 0, revGrowth: 0, capex, interestRate: 0, grossMargin: .5, cashConv: .8,
      ocfMarginBeforeFinancing: 0 }
  };
}

const entities = [
  company(origin, 0, 10, 2, "Infrastructure"),
  company("PEER", 2, 6, 0, "Infrastructure"),
  company("SUPPLIER", 20, 0),
  company("CUSTOMER", 20, 0),
  { id: pool, isOcean: true }
];
const common = { startQ: "2026Q3", endQ: "2030Q4", announcedDate: "2026-07-01" };
const transactions = [
  { ...common, id: "LOAN", type: "Direct Loan", payer: pool, receiver: origin,
    totalCommitment: 10, amountDrawn: 10, amountRepaid: 0 },
  { ...common, id: "PEER_LOAN", type: "Direct Loan", payer: pool, receiver: "PEER",
    totalCommitment: 6, amountDrawn: 6, amountRepaid: 0, isFloatingRate: true },
  { ...common, id: "PURCHASE", type: "Cooling / Electrical Infrastructure", payer: origin,
    receiver: "SUPPLIER", quarterlyPayment: 4 },
  { ...common, id: "SERVICE", type: "Cloud Computing Purchase", payer: "CUSTOMER", receiver: origin,
    quarterlyPayment: 2, substitutionAvailability: .5, switchingTimeWeeks: 13, replacementCostPremium: .25 }
];

const options = { forecastQuarters: 3, lgd: .4, defaultHaircut: .5,
  ocean: { cumulativeCapacity: 20, originationCapitalBudget: 12, interestRate: 0, refiSuccessRate: 0 } };
const run = runSimulation(entities, transactions, options);
const opening = run.timeline[first];
const event = (layer, txId) => opening.contagionLog.find(row => row.layer === layer && row.txId === txId);
const close = (actual, expected, label) => assert.ok(Math.abs(actual - expected) <= .0001, `${label}: ${actual} vs ${expected}`);
assert.equal(run.scenarioSummary[origin].defaultQuarter, first);
const credit = run.creditEvents.filter(row => row.txId === "LOAN");
assert.equal(credit.length, 1);
assert.equal(credit[0].fundedEAD, 10);
close(event("L1_FINANCIAL", "LOAN").impactB, 10 * .4, "Pool impairment");
close(opening.scenarioFundingPools[pool].modeledNav, 20 + 6 + 10 * (1 - .4), "Pool NAV");
close(opening.scenarioFundingPools[pool].availableForNewIssuance, 12 - 4, "Pool lending capacity");
close(event("L2_COMMERCIAL", "PURCHASE").impactB, 4 * .5, "Supplier revenue loss");
close(opening.entities.SUPPLIER.cash, 20 - 4 * .5 * .5 * .8, "Supplier collections");
const operational = opening.contagionLog.filter(row => row.layer === "L3_OPERATIONAL" && row.txId === "SERVICE");
const switching = 2 * .5 * .25;
const lostRevenue = 2 * .5 * .45 * .7;
close(operational.find(row => row.migrationCashCost).impactB, switching, "Switching cost");
close(operational.find(row => row.deferredRevenue).impactB, lostRevenue, "Service interruption");
close(opening.entities.CUSTOMER.cash, 20 - switching - lostRevenue * .5 * .8, "Downstream cash");
close(run.timeline["2027Q1"].entities.CUSTOMER.operationalRecoveryRevenue, lostRevenue * .75, "Deferred service recovery");
const spread = event("L4_SECONDARY", "L4_SPREAD");
assert.equal(spread.to, "PEER");
assert.equal(spread.spreadWideningBps, 100);
close(spread.impactB, 6 * .01 / 4, "Quarterly floating-cost shock");
const reverse = runSimulation([...entities].reverse(), [...transactions].reverse(), options);
assert.deepEqual(reverse.creditEvents, run.creditEvents);
assert.deepEqual(reverse.timeline[first].contagionLog, opening.contagionLog);
console.log("Endogenous borrower default reconciled independently across four contagion layers");

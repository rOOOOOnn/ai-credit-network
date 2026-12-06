const assert = require("node:assert/strict");
const { runSimulation } = require("../engine/contagion_engine");

const borrower = {
  id: "B",
  financials: { "2026Q3": { cash: 50, debt: 0, revenue: 20 } },
  defaults: { minCash: 0, revGrowth: 0, capex: 8, ocfMarginBeforeFinancing: .5, interestRate: 0 },
  capexComposition: { maintenance: 1, committedByQuarter: { "2027Q1": 1, "2027Q2": 1 } }
};
const options = { forecastQuarters: 4, forcedDefaultsByQuarter: { "2026Q4": ["B"] },
  workoutInvestment: { retainedUnclassifiedShare: .5, capacityAttrition: .2,
    capacitySensitiveRevenueShare: .5, reinvestmentRecovery: .25 } };
const model = runSimulation([borrower], [], options);
const q1 = model.timeline["2027Q1"].entities.B;
const q2 = model.timeline["2027Q2"].entities.B;
assert.equal(q1.capex, 5, "Fund the 2 protected and half of 6 remaining");
assert.equal(q1.revenue, 20, "Existing capacity is available for one more quarter");
assert.equal(q1.fcf, 5, "10 cash operating margin less 5 investment");
assert.equal(q1.workoutInvestment.closingCapacityFactor, .925, "Foregoing 3/8 investment reduces capacity by 7.5%");
assert.equal(q2.revenue, 19.25, "Only half the 20 revenue is exposed to 7.5% lost capacity");
assert.equal(q2.fcf, 4.625);
const cure = runSimulation([borrower], [], { ...options, workoutEvents: {
  "2027Q2": [{ kind: "Cure", entityId: "B", reason: "Assumed confirmed plan without arrears" }]
} }).timeline["2027Q3"].entities.B;
assert.equal(cure.capex, 8);
assert.equal(cure.workoutInvestment.openingCapacityFactor, .8556);
assert.equal(cure.workoutInvestment.closingCapacityFactor, .8917);

const secured = { id: "GPU", payer: "PRIVATE_CREDIT_OCEAN", receiver: "B", startQ: "2026Q3",
  endQ: "2031Q4", type: "GPU-backed Financing", totalCommitment: 10, amountDrawn: 10, amountRepaid: 0 };
const withDebt = { ...borrower, financials: { "2026Q3": { cash: 5, debt: 10, revenue: 20 } } };
const pool = { id: "PRIVATE_CREDIT_OCEAN", isOcean: true };
const pledged = runSimulation([withDebt, pool], [secured], { ...options, forecastQuarters: 1, lgd: .5,
  gpuCollateralHaircut: .2,
  collateralTerms: { GPU: { eligibleCollateralValue: 10, maintenanceLtv: .75, liquidationHaircut: .25,
    recoveryDelayQuarters: 4, recoveryDiscountRate: .2 } }, ocean: { cumulativeCapacity: 20 } });
const credit = pledged.creditEvents.find(row => row.txId === "GPU");
assert.equal(credit.collateralRecovery, 5, "10 x 80% x 75% / 1.2");
assert.equal(credit.recognizedLoss, 2.5, "50% loss on 5 unsecured");
assert.equal(pledged.timeline["2026Q4"].entities.B.gpuMarginByFacility.GPU.stressedLtv, 1.25);
assert.equal(pledged.timeline["2026Q4"].scenarioFundingPools.PRIVATE_CREDIT_OCEAN.modeledNav, 27.5,
  "20 cash plus 7.5 net funded principal before any recovery cash");
console.log("13 independent Audit 7.2 cash, CapEx, capacity, liquidation and NAV assertions passed");

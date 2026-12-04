const assert = require("node:assert/strict");
const engine = require(process.env.AUDIT71_ENGINE || "../engine/contagion_engine");
const creditTotals = require(process.env.AUDIT71_TOTALS || "../scripts/audit7_1_credit_totals.cjs");
const poolId = "PRIVATE_CREDIT_OCEAN";
const q0 = "2026Q4";
const q1 = "2027Q1";
const q2 = "2027Q2";
const q3 = "2027Q3";
const reason = "Agreed workout in the controlled fixture";
const evidence = [];
const tolerance = .000101;

function check(label, inputs, calculation, expected, actual) {
  const numerical = typeof expected === "number";
  const difference = numerical ? actual - expected : null;
  const pass = numerical ? Math.abs(difference) <= tolerance : actual === expected;
  evidence.push({ label, inputs, calculation, expected, actual, difference, tolerance: numerical ? tolerance : null, pass });
  assert.ok(pass, `${label}: ${actual} != ${expected}`);
}

function issuer(id, cash, debt = 0, overrides = {}) {
  return { id, financials: { "2026Q3": { cash, debt, revenue: 10, dataType: "Actual" } },
    defaults: { minCash: 0, revGrowth: 0, capex: 0, refiSuccess: 1, interestRate: 0,
      ocfMarginBeforeFinancing: 0, ...overrides } };
}
const instrument = (id, principal, endQ = "2030Q4", extra = {}) => ({
  id, payer: poolId, receiver: "B", startQ: "2026Q3", endQ, type: "Corporate Bond",
  totalCommitment: principal, amountDrawn: principal, amountRepaid: 0, ...extra
});
const simulate = (entities, loans, options = {}) => engine.runSimulation(
  [...entities, { id: poolId, isOcean: true }], loans,
  { forecastQuarters: 5, ocean: { refiSuccessRate: 0, cumulativeCapacity: 20 }, ...options }
);

const checks = {
  interest() {
    const loan = instrument("COUPON", 10);
    for (const [cash, payment] of [[2, .2], [.1, .1], [0, 0]]) {
      const close = simulate([issuer("B", cash, 10, { interestRate: .08 })], [loan]).timeline[q0];
      const row = close.lenderLedger.COUPON;
      check("Quarterly cash coupon", { cash, payment }, "From $0.2B due, pay only available cash", payment, row.interestReceived);
      check("Separate unpaid claim", { cash, payment }, "$200M due less settlement", .2 - payment, close.entities.B.interestPayable);
      check("Principal stays at face", { cash }, "No capitalization on this bond", 10, row.remainingEad);
    }
    const borrower = { ...issuer("B", 0, 10, { interestRate: .08 }),
      scheduledEquityInflows: { [q3]: 3 } };
    const stress = simulate([borrower], [loan], {
      workoutEvents: { [q3]: [{ kind: "Interest repayment", txId: loan.id, amount: .25, reason }] }
    }).timeline;
    check("Three-quarter carried interest", {}, "Three $200M missed coupons", .6, stress[q2].entities.B.interestPayable);
    check("Recovery and fourth coupon", {}, "600 + 200 - 250 million", .55, stress[q3].lenderLedger.COUPON.closingInterestReceivable);
    check("Borrower cash after coupon recovery", {}, "3B equity receipt less $250M repayment", 2.75, stress[q3].entities.B.cash);
    check("Pool receives interest recovery", {}, "20B opening cash plus $250M actually collected", 20.25,
      stress[q3].scenarioFundingPools[poolId].remainingScenarioCapacity);
    const afterArrears = simulate([issuer("B", .1, 10, { interestRate: .08 })], [loan], {
      forcedDefaultsByQuarter: { [q3]: ["B"] }
    });
    check("Interest does not inflate credit event EAD", {}, "Original funded principal only", 10,
      afterArrears.creditEvents.find(event => event.txId === loan.id).fundedEAD);
  },
  transition() {
    const borrower = { ...issuer("B", 0, 10, { capex: 2 }), scheduledEquityInflows: { [q1]: 5 } };
    const loan = instrument("PERSIST", 10);
    const options = { workoutEvents: {
      [q1]: [{ kind: "Workout", entityId: "B", reason }],
      [q2]: [{ kind: "Cure", entityId: "B", reason }]
    } };
    const result = simulate([borrower], [loan], options);
    const record = simulate([borrower], [loan]);
    check("Level 3 recorded", {}, "Opening cash minus capex is -2", true, result.timeline[q0].entities.B.defaultStatus.active);
    check("Cash recovery alone does not cure", {}, "Cash recovery without agreed transition", true,
      record.timeline[q1].entities.B.defaultStatus.active);
    check("Explicit workout state", {}, "Lender and borrower agree workout", "Workout", result.timeline[q1].entities.B.defaultStatus.state);
    check("Explicit cure", {}, "Cash restored and modeled arrears cleared", false, result.timeline[q2].entities.B.defaultStatus.active);
    check("Loss recognition once", {}, "One default, one impairment", 1, record.creditEvents.filter(row => row.txId === loan.id).length);
    check("Principal impairment", {}, "$10B at 45% loss", 4.5, record.timeline[q0].lenderLedger.PERSIST.creditImpairment);
    check("Private credit NAV", {}, "$20B liquid plus $5.5B net loan", 25.5, record.timeline[q0].scenarioFundingPools[poolId].modeledNav);
  },
  liquidity() {
    const borrower = issuer("B", 2, 5, { minCash: 4 });
    const line = instrument("REV", 0, "2028Q4", { facilityKind: "Revolver", totalCommitment: 3, remainingCommitment: 3 });
    const base = simulate([borrower], [line]).timeline[q0].entities.B;
    check("Gross cash shortfall", {}, "Cash target $4B less $2B closing cash", 2, base.grossCashShortfall);
    check("Net requirement with committed credit", {}, "$3B line covers $2B gap", 0, base.netFundingRequirement);
    check("Available liquidity", {}, "$2B cash plus $3B drawable line", 5, base.availableLiquidity);
    const failed = simulate([borrower], [instrument("MATURITY", 5, q0)]).timeline[q0].entities.B;
    check("Maturity shortfall separately identified", {}, "$5B due less $2B available", 3, failed.unfundedMaturityObligations);
    check("Gross gap includes unpaid maturity", {}, "$4B target plus $3B unpaid", 7, failed.grossCashShortfall);
    check("Net gap without line", {}, "Same $7B with zero committed credit", 7, failed.netFundingRequirement);
  },
  principalAndRollover() {
    const options = { ocean: { maxCapacity: 2, cumulativeCapacity: 2, refiSuccessRate: 100 },
      refinancingTerms: { MATURITY: { lender: poolId, maturityQuarter: "2027Q3" } } };
    const note = instrument("MATURITY", 5, q0);
    const failure = simulate([issuer("B", 0, 5)], [note], options).timeline[q0];
    check("No circular repayment", {}, "No borrower liquidity to close the rollover", 0,
      failure.scenarioFundingPools[poolId].repaymentsThisQuarter);
    const paid = simulate([issuer("B", 3, 5)], [note], options).timeline[q0];
    check("Matured old principal", {}, "$5B less $3B internal and $2B new cash", 0, paid.financingLedger.MATURITY.endingOutstanding);
    check("Replacement recorded once", {}, "$2B new funded note", 2, paid.financingLedger["REFI-MATURITY-2026Q4"].endingOutstanding);
    check("Fund cash after actual settlement", {}, "2 - 2 + 5", 5, paid.scenarioFundingPools[poolId].remainingScenarioCapacity);
  },
  allocation() {
    const plan = { mode: "manual", capacity: 12, quarterlyLimit: 4, annual: { 2027: { debt: 16 } } };
    const options = { ocean: { maxCapacity: 3, cumulativeCapacity: 3, refiSuccessRate: 100 },
      financingPlans: { A: plan, B: plan } };
    for (const ids of [["A", "B"], ["B", "A"]]) {
      const period = simulate(ids.map(id => issuer(id, 10)), [], options).timeline[q1];
      for (const id of ids) check("Equal simultaneous allocations", ids, "$3B shared equally", 1.5,
        period.entities[id].financingCashSources.scenarioDebt);
    }
  },
  classification() {
    const events = [{ type: "Loan Guarantee", recognizedLoss: 2 }, { type: "Corporate Bond", recognizedLoss: 4 }];
    const classified = creditTotals(events, { BANK: 4 });
    check("Guarantee retained in aggregate", {}, "$4B impairment plus $2B guarantee", 6, classified.recognizedFinancialLoss);
    check("Guarantee excluded from lender impairment", {}, "$4B in facility allowances only", 4, classified.identifiedLenderImpairment);
  },
  collateralAndReceivables() {
    const note = instrument("SECURED", 2, "2030Q4", { type: "GPU-backed Financing",
      collateralTerms: { eligibleCollateralValue: 19.2, maintenanceLtv: .85 } });
    const buyer = issuer("B", 10, 2);
    const collateral = simulate([buyer], [note], { gpuCollateralHaircut: .3 }).timeline[q0].entities.B.gpuMarginByFacility.SECURED;
    check("Hand-calculated LTV", {}, "$2B / $13.44B", .1488, collateral.stressedLtv);
    check("No phantom cure", {}, "14.88% is below 85%", 0, collateral.marginCall);
    const supplier = issuer("SUP", 5);
    supplier.financials["2026Q3"].ar = 10;
    const result = simulate([supplier], [], { receivableCashFlows: {
      SUP: { [q0]: { creditSales: 2, collections: 1, impairment: 4, writeOff: 3, incrementalCollections: true } }
    } }).timeline[q0];
    check("Gross AR roll-forward", {}, "10 + 2 - 1 - 3", 8, result.receivableLedger.SUP.closing);
    check("Cash excludes AR write-off", {}, "$5B opening plus $1B collected", 6, result.entities.SUP.cash);
  }
};

for (const [name, run] of Object.entries(checks)) if (!process.argv[2] || process.argv[2] === name) run();
if (process.env.AUDIT71_JSON) console.log(JSON.stringify(evidence, null, 2));
else console.log(`${evidence.length} independent financial assertions passed`);

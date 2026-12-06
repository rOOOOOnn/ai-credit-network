const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const engine = require(process.env.AUDIT6_ENGINE || "../engine/contagion_engine");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 0.000101, `${actual} != ${expected}`);
const run = (accounts, contracts, options = {}) => engine.runSimulation(accounts, contracts, { forecastQuarters: 6, ...options });
const state = (result, quarter, id) => result.timeline[quarter].entities[id];
const company = (id, cash = 10, debt = 0, revenue = 10, sector = "AI Model Lab") => ({
  id, sector, financials: { "2026Q3": { cash, debt, revenue, dataType: "Actual" } },
  defaults: { revGrowth: 0, grossMargin: 1, cashConv: 1, capex: 0, opex: 0, interestRate: 0,
    ocfMarginBeforeFinancing: 0, minCash: 0 }
});
const note = (id, receiver, amount, endQ, extra = {}) => ({ id, receiver, payer: "LENDER",
  type: "Corporate Bond", startQ: "2026Q3", endQ, amountDrawn: amount, amountRepaid: 0,
  totalCommitment: amount, ...extra });
const suites = {
  interest() {
    const borrower = company("BORROWER", 30, 100);
    const debt = [note("FLOAT", borrower.id, 20, "2029Q4", { isFloatingRate: true,
      pricing: { index: "SOFR", spread: 0.01, cap: 0.065, floor: 0.035, resetFrequencyQuarters: 2 } }),
    note("FIXED", borrower.id, 40, "2029Q4", { reportedCashCoupon: 0.03 })];
    const options = { referenceRates: { SOFR: { "2026Q4": 0.04, "2027Q1": 0.01, "2027Q2": 0.02 } },
      overrides: { BORROWER: { interestRate: 0.04 } } };
    const regular = run([borrower], debt, options);
    const stressed = run([borrower], debt, { ...options, floatingRateShockBps: 200 });
    close(state(regular, "2026Q4", borrower.id).interestExp, (20 * .05 + 40 * .03 + 40 * .04) / 4);
    close(state(regular, "2027Q1", borrower.id).interestExp, state(regular, "2026Q4", borrower.id).interestExp);
    close(state(regular, "2027Q2", borrower.id).interestExp, (20 * .035 + 40 * .03 + 40 * .04) / 4);
    close(state(stressed, "2026Q4", borrower.id).interestExp, (20 * .065 + 40 * .03 + 40 * .04) / 4);
    const amazon = state(run(entities, transactions), "2026Q4", "AMZN");
    assert.ok(amazon.interestBreakdown.floatingPrincipal > 17.5 && amazon.interestBreakdown.floatingPrincipal < 25);
    close(amazon.interestExp, amazon.interestBreakdown.namedInterest + amazon.interestBreakdown.residualInterest);
    assert.ok(amazon.interestExp < 2.25);
    const drawOptions = { facilityDrawdowns: { AMZN_EQUIPMENT_DDTL: { "2027Q1": 5 } } };
    assert.equal(run(entities, transactions, drawOptions).timeline["2027Q1"].financingLedger.AMZN_EQUIPMENT_DDTL.newDrawdown, 0);
    assert.equal(run(entities, transactions, { ...drawOptions,
      eligibleEquipmentPurchases: { AMZN_EQUIPMENT_DDTL: { "2027Q1": 2 } } })
      .timeline["2027Q1"].financingLedger.AMZN_EQUIPMENT_DDTL.newDrawdown, 2);
  },
  defaultState() {
    const borrower = { ...company("BORROWER", 0.3, 5), scheduledEquityInflows: { "2027Q2": 10 } };
    const accounts = [borrower, company("LENDER")];
    const debt = [note("A", borrower.id, 3, "2026Q4"), note("B", borrower.id, 2, "2027Q1")];
    const base = { ocean: { refiSuccessRate: 0 } };
    const result = run(accounts, debt, base);
    close(state(result, "2026Q4", borrower.id).unpaidMaturityPrincipal, 2.7);
    close(state(result, "2027Q1", borrower.id).unpaidMaturityPrincipal, 4.7);
    const positive = state(result, "2027Q2", borrower.id);
    assert.ok(positive.cash > 0);
    assert.equal(positive.distressLevel, 3);
    assert.equal(positive.defaultStatus.state, "Payment default");
    close(result.timeline["2027Q2"].financingLedger.A.endingOutstanding, 2.7);
    assert.equal(result.creditEvents.filter(event => event.txId === "A").length, 1);
    const reason = "Agreed workout fixture";
    const workout = run(accounts, debt, { ...base, workoutEvents: {
      "2027Q2": [{ kind: "Workout", entityId: borrower.id, reason }, { kind: "Repayment", txId: "A", amount: 1, reason }],
      "2027Q3": [{ kind: "Repayment", txId: "A", amount: 3, reason }, { kind: "Waiver", txId: "B", amount: 2, reason }]
    } });
    assert.equal(state(workout, "2027Q2", borrower.id).defaultStatus.state, "Workout");
    close(state(workout, "2027Q2", borrower.id).unpaidMaturityPrincipal, 3.7);
    close(workout.timeline["2027Q3"].financingLedger.A.workoutRecoveredPrincipal, 2.7);
    close(workout.timeline["2027Q3"].financingLedger.B.writtenOffPrincipal, 2);
    assert.equal(state(workout, "2027Q3", borrower.id).defaultStatus.state, "Cured");
    const revised = run(accounts, debt, { ...base, workoutEvents: { "2027Q2": [
      { kind: "Restructure", txId: "A", maturityQuarter: "2027Q4", reason },
      { kind: "Restructure", txId: "B", maturityQuarter: "2027Q4", reason }
    ] } });
    close(revised.timeline["2027Q2"].financingLedger.A.restructuredPrincipal, 2.7);
    close(revised.timeline["2027Q2"].financingLedger.A.endingOutstanding, 2.7);
    close(revised.timeline["2027Q4"].financingLedger.A.principalRepayment, 2.7);
    assert.equal(state(revised, "2027Q2", borrower.id).defaultStatus.state, "Cured");
    for (const replay of [result, workout, revised]) {
      let cash = .3;
      for (const q of replay.allQuarters.filter(q => q >= "2026Q4")) {
        const row = state(replay, q, borrower.id);
        close(row.cash, cash + row.fcf + row.equityInflow - row.principalRepay);
        cash = row.cash;
        for (const loan of Object.values(replay.timeline[q].financingLedger)) {
          close(loan.endingOutstanding, loan.beginningOutstanding + loan.newDrawdown - loan.principalRepayment - loan.nonCashConversion);
        }
      }
    }
  },
  ranking() {
    const accounts = [company("SMALL", 1, 1, 5), company("LARGE", 5, 10, 100),
      company("HEALTHY", 50, 4, 12), { ...company("FUND"), lossAbsorbingInvestor: true }];
    const result = run(accounts, [], { overrides: { SMALL: { minCash: 3 }, LARGE: { minCash: 15 } } });
    const rows = Object.fromEntries(result.riskRanking.map(row => [row.id, row]));
    assert.ok(rows.SMALL.peakFundingGap < rows.LARGE.peakFundingGap);
    assert.ok(rows.SMALL.rank < rows.LARGE.rank);
    assert.ok(rows.LARGE.rank < rows.HEALTHY.rank);
    assert.equal(rows.HEALTHY.dimensionRanks.leverageRisk, 1);
    assert.equal(rows.HEALTHY.dimensionRanks.customerConcentrationRisk, null);
    assert.equal(rows.FUND.rank, null);
    for (const row of result.riskRanking) assert.equal(Object.keys(row.dimensionRanks).length, 9);
    const all = run(entities, transactions).riskRanking;
    for (const key of Object.keys(all[0].metrics)) {
      const observed = all.filter(row => row.corporateRankEligible && row.inputStatus !== "Unavailable" && Number.isFinite(row.metrics[key]));
      observed.sort((a, b) => (key === "debtServiceRisk" ? a.metrics[key] - b.metrics[key] : b.metrics[key] - a.metrics[key]) ||
        a.id.localeCompare(b.id));
      for (const row of observed) {
        const valuesAhead = observed.filter(peer => key === "debtServiceRisk"
          ? peer.metrics[key] < row.metrics[key] : peer.metrics[key] > row.metrics[key]);
        assert.equal(row.dimensionRanks[key], valuesAhead.length + 1, key);
      }
    }
  },
  pool() {
    const base = run(entities, transactions);
    assert.equal(state(base, "2027Q1", "CRWV").financingCashSources.scenarioEquity, 0);
    assert.equal(state(base, "2027Q1", "CRWV").financingCashSources.scenarioDebt, 0);
    const accounts = [company("ALPHA"), company("BETA")];
    const plan = { mode: "manual", capacity: 24, quarterlyLimit: 4, annual: { 2027: { debt: 24 } } };
    const options = { financingPlans: { ALPHA: plan, BETA: plan },
      ocean: { cumulativeCapacity: 2.5, maxCapacity: 20, fundingAvailability: 100, refiSuccessRate: 100 } };
    const r = run(accounts, [], options);
    const pool = q => r.timeline[q].scenarioFundingPools.PRIVATE_CREDIT_OCEAN;
    close(pool("2027Q1").issuanceThisQuarter, 2.5);
    close(pool("2027Q2").issuanceThisQuarter, 0);
    const lender = "PRIVATE_CREDIT_OCEAN";
    const p = run([company("ALPHA", 10, 1), accounts[1]], [note("DUE", "ALPHA", 1, "2026Q4", { payer: lender })],
      { ...options, ocean: { ...options.ocean, refiSuccessRate: 0 } });
    const opening = p.timeline["2026Q4"].scenarioFundingPools.PRIVATE_CREDIT_OCEAN;
    close(opening.cumulativeRepayments, 1);
    close(opening.remainingScenarioCapacity, 3.5);
    const committedBorrowers = [company("ALPHA", 0), company("BETA", 0)];
    const revolvers = committedBorrowers.map(entity => ({ ...note("RCF-" + entity.id, entity.id, 0, "2028Q4"),
      payer: lender, type: "Direct Loan", facilityKind: "Revolver", totalCommitment: 4, remainingCommitment: 4 }));
    const committed = run(committedBorrowers, revolvers, {
      ocean: { cumulativeCapacity: 3, maxCapacity: 3 },
      overrides: { ALPHA: { capex: 5 }, BETA: { capex: 5 } }
    });
    const poolClose = committed.timeline["2026Q4"].scenarioFundingPools[lender];
    close(poolClose.committedDrawsThisQuarter, 3);
    close(poolClose.remainingScenarioCapacity, 0);
    close(committed.timeline["2026Q4"].financingLedger["RCF-ALPHA"].newDrawdown, 1.5);
    close(committed.timeline["2026Q4"].financingLedger["RCF-BETA"].newDrawdown, 1.5);
    for (const result of [base, r, p]) for (const period of Object.values(result.timeline)) {
      const row = period.scenarioFundingPools?.[lender];
      if (!row) continue;
      close(row.openingCapacity + row.cumulativeRepayments + row.cumulativeInterest -
        row.cumulativeDrawdowns, row.remainingScenarioCapacity);
      assert.ok(row.remainingScenarioCapacity >= 0);
    }
  },
  commercial() {
    const accounts = [company("A"), company("B"), company("SUP")];
    const contracts = ["A", "B"].map(id => ({ id, payer: id, receiver: "SUP", type: "Cooling / Electrical Infrastructure",
      startQ: "2026Q3", endQ: "2027Q4", quarterlyPayment: 2 }));
    const reason = "Documented scenario instruction";
    const result = run(accounts, contracts, {
      forcedDefaultsByQuarter: { "2026Q4": ["A", "B"], "2027Q4": ["A"] },
      workoutEvents: { "2027Q1": ["A", "B"].map(entityId => ({ kind: "Cure", entityId, reason })) },
      commercialActions: {
        "2027Q2": [{ txId: "A", kind: "Partial recovery", fraction: 0.5, reason }, { txId: "B", kind: "Terminate", reason }],
        "2027Q3": [{ txId: "A", kind: "Reinstate", reason }, { txId: "B", kind: "Reinstate", reason }]
      }
    });
    const expected = [7, 7, 7.75, 8.5, 7, 10];
    Object.values(result.timeline).filter(p => p.quarter >= "2026Q4").forEach((p, i) => close(p.entities.SUP.revenue, expected[i]));
    assert.equal(state(result, "2027Q1", "A").defaultStatus.state, "Cured");
    assert.equal(result.commercialEvents.filter(e => e.kind === "Second default").length, 1);
    assert.equal(result.timeline["2028Q1"].commercialRelationships.A.expired, true);
    assert.ok(!result.timeline["2028Q1"].contagionLog.some(e => ["A", "B"].includes(e.txId)));
    const distressed = run([company("A", 1), company("SUP")], [contracts[0]], { overrides: { A: { minCash: 2 } } });
    assert.ok(state(distressed, "2026Q4", "A").distressLevel > 0);
    close(state(distressed, "2026Q4", "SUP").revenue, 10);
  },
  spread() {
    const defaulters = Array.from({ length: 5 }, (_, i) => company("D" + i));
    const peer = company("PEER", 1, 8);
    const other = company("OTHER", 1, 8, 10, "Utilities");
    const r = run([...defaulters, peer, other], [], { forcedDefaults: defaulters.map(e => e.id) });
    close(state(r, "2026Q4", "PEER").secondaryClosingSpreadBps, 250);
    close(state(r, "2027Q1", "PEER").secondaryClosingSpreadBps, 125);
    close(state(r, "2026Q4", "OTHER").secondaryClosingSpreadBps, 0);
  },
  expiry() {
    const tx = transactions.find(t => t.id === "TX59");
    assert.equal(engine.isTransactionActive(tx, tx.endQ), true);
    assert.equal(engine.isTransactionActive(tx, "2029Q1"), false);
    assert.equal(engine.isTransactionActive(tx, "2035Q1"), false);
  },
  offline() {
    const root = process.env.AUDIT6_HTML_DIR || path.resolve(__dirname, "..");
    for (const page of ["index.html", "index_en.html", "index_zh.html"]) {
      const html = fs.readFileSync(path.join(root, page), "utf8");
      assert.doesNotMatch(html, /fonts\.(?:googleapis|gstatic)\.com|<(?:link|script)[^>]+(?:src|href)=["'](?:https?:)?\/\//i);
    }
  }
};
for (const [name, test] of Object.entries(suites)) {
  if (!process.argv[2] || process.argv[2] === name) {
    test();
    console.log("PASS " + name);
  }
}

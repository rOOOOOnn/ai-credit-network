const assert = require("node:assert/strict");
const engine = require(process.env.AUDIT7_ENGINE || "../engine/contagion_engine");
const pool = "PRIVATE_CREDIT_OCEAN";
const poolEntity = { id: pool, isOcean: true };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < .000101, `${actual} != ${expected}`);
const company = (id, cash = 10, debt = 0, ar = undefined) => ({
  id, sector: "AI Model Lab",
  financials: { "2026Q3": { cash, debt, revenue: 10, ar, dataType: "Actual" } },
  defaults: { revGrowth: 0, grossMargin: 1, cashConv: 1, capex: 0, interestRate: 0,
    ocfMarginBeforeFinancing: 0, minCash: 0, refiSuccess: 1 }
});
const note = (id, payer, receiver, amount, endQ = "2030Q4", extra = {}) => ({
  id, payer, receiver, type: "Corporate Bond", startQ: "2026Q3", endQ,
  amountDrawn: amount, amountRepaid: 0, totalCommitment: amount, ...extra
});
const run = (entities, transactions, options = {}) =>
  engine.runSimulation(entities, transactions, { forecastQuarters: 5, ...options });
const q0 = "2026Q4";
const checks = {
  lenders() {
    const borrower = { ...company("BORROWER", 0, 10), scheduledEquityInflows: { "2027Q1": 10 } };
    const companies = [borrower, company("BANK"), poolEntity];
    const loans = [note("POOL", pool, borrower.id, 6, q0), note("BANK", "BANK", borrower.id, 4, q0)];
    const base = { ocean: { cumulativeCapacity: 20, refiSuccessRate: 0 }, lgd: .5 };
    const opening = run(companies, loans, base).timeline[q0];
    close(opening.lenderLedger.POOL.creditImpairment, 3);
    close(opening.lenderLedger.BANK.creditImpairment, 2);
    close(opening.lenderLedger.POOL.netLoanAsset, 3);
    close(opening.entities.BANK.lenderPosition.cumulativeCapitalImpact, -2);
    close(opening.scenarioFundingPools[pool].modeledNav, 23);
    close(opening.scenarioFundingPools[pool].remainingScenarioCapacity, 20);
    close(opening.lenderLedger.POOL.principalReceived, 0);
    const recovered = run(companies, loans, { ...base, workoutEvents: {
      "2027Q1": [{ kind: "Repayment", txId: "POOL", amount: 2, reason: "Cash received" }],
      "2027Q2": [{ kind: "Waiver", txId: "POOL", amount: 1, reason: "Creditor write-off" },
        { kind: "Repayment", txId: "POOL", amount: 3, reason: "Closing recovery" }]
    } });
    close(recovered.timeline["2027Q1"].lenderLedger.POOL.realizedRecovery, 2);
    close(recovered.timeline["2027Q2"].lenderLedger.POOL.writeOff, 1);
    close(recovered.timeline["2027Q2"].lenderLedger.POOL.remainingEad, 0);
    close(recovered.timeline["2027Q2"].scenarioFundingPools[pool].remainingScenarioCapacity, 25);
    const zero = run(companies, loans, { ...base, lgd: 1 }).timeline[q0];
    close(zero.lenderLedger.POOL.netLoanAsset, 0);
    const capitalConstrained = run([...companies, company("OTHER")], loans, {
      ...base, ocean: { ...base.ocean, originationCapitalBudget: 4, refiSuccessRate: 100 },
      financingPlans: { OTHER: { mode: "manual", capacity: 10, quarterlyLimit: 5, annual: { 2027: { debt: 20 } } } }
    });
    const distressedFund = capitalConstrained.timeline[q0].scenarioFundingPools[pool];
    close(distressedFund.remainingScenarioCapacity, 20);
    close(distressedFund.originationCapitalHeadroom, 1);
    close(capitalConstrained.timeline["2027Q1"].entities.OTHER.financingCashSources.scenarioDebt, 1);
  },
  allocation() {
    const a = company("A");
    const b = company("B");
    const c = company("C");
    const plan = { mode: "manual", capacity: 20, quarterlyLimit: 8, annual: { 2027: { debt: 24, equity: 12 } } };
    const plans = Object.fromEntries([a,b,c].map(x => [x.id, plan]));
    const options = { financingPlans: plans, equityPoolCapacity: 3, ocean: { maxCapacity: 3, cumulativeCapacity: 3 } };
    const facilities = [note("AA", "BANK", "A", 0), note("BB", "BANK", "B", 0)];
    const extract = result => Object.fromEntries([a,b,c].map(({id}) => [id,
      result.timeline["2027Q1"].entities[id].financingCashSources]));
    const reference = extract(run([a,b,c], facilities, options));
    for (const row of Object.values(reference)) {
      close(row.scenarioDebt, 1);
      close(row.scenarioEquity, 1);
    }
    for (const order of [[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]]) {
      assert.deepEqual(extract(run(order, [...facilities].reverse(), { ...options,
        financingPlans: Object.fromEntries(order.map(x => [x.id, plan])) })), reference);
    }
  },
  rollover() {
    const borrower = company("BORROWER", 0, 5);
    const loan = note("OLD", pool, borrower.id, 5, q0);
    const base = { ocean: { maxCapacity: 2, cumulativeCapacity: 2, refiSuccessRate: 100 },
      refinancingTerms: { OLD: { lender: pool, maturityQuarter: "2027Q3" } } };
    const result = run([borrower,poolEntity], [loan], base).timeline[q0];
    close(result.financingLedger.OLD.principalRepayment, 0);
    close(result.financingLedger.OLD.endingOutstanding, 5);
    assert.equal(result.financingLedger["REFI-OLD-2026Q4"], undefined);
    const source = result.scenarioFundingPools[pool];
    close(source.cumulativeDrawdowns, 0);
    close(source.cumulativeRepayments, 0);
    close(source.remainingScenarioCapacity, 2);
    close(source.modeledNav, 2 + 5 * .55);
    const success = run([company("BORROWER", 3, 5), poolEntity], [loan], base).timeline[q0];
    close(success.financingLedger.OLD.principalRepayment, 5);
    close(success.financingLedger["REFI-OLD-2026Q4"].endingOutstanding, 2);
    close(success.entities.BORROWER.cash, 0);
    const fail = run([borrower,poolEntity], [loan], { ocean: { maxCapacity: 2, cumulativeCapacity: 2,
      refiSuccessRate: 0 } }).timeline[q0];
    close(fail.financingLedger.OLD.endingOutstanding, 5);
    close(fail.scenarioFundingPools[pool].cumulativeRepayments, 0);
  },
  collateral() {
    for (const ltv of [.1488,.30,.50,.65,.72,.80,1]) {
      const borrower = company("BORROWER", 100, 100 * ltv);
      const loan = note("GPU", "BANK", borrower.id, 100 * ltv, "2030Q4", { type: "GPU-backed Financing",
        collateralTerms: { eligibleCollateralValue: 100, maintenanceLtv: .85, cureLtv: .7 } });
      const projected = run([borrower], [loan], { gpuCollateralHaircut: .2,
        marginCures: { GPU: { [q0]: 10 } } });
      const row = projected.timeline[q0].entities.BORROWER.gpuMarginByFacility.GPU;
      close(row.stressedLtv, (100 * ltv) / 80);
      const due = 100 * ltv > 80 * .85 ? 100 * ltv / .7 - 80 : 0;
      close(row.cureAmount, due);
      close(row.marginCall, Math.min(10, due));
      close(projected.timeline["2027Q1"].entities.BORROWER.gpuMarginCall, 0);
    }
  },
  ar() {
    const supplier = company("SELLER", 5, 0, 10);
    const reduced = run([supplier], [], { receivableCashFlows: { SELLER: {
      [q0]: { creditSales: 2, collections: 1, impairment: 4, writeOff: 3, overdue: 4, incrementalCollections: true },
      "2027Q1": { recoveries: 2 }
    } } });
    const ledger = reduced.timeline[q0].receivableLedger.SELLER;
    close(ledger.closing, 10 + 2 - 1 - 3);
    close(ledger.closingAllowance, 1);
    close(reduced.timeline[q0].entities.SELLER.cash, 6);
    close(reduced.timeline["2027Q1"].entities.SELLER.cash, 8);
    const bare = run([supplier], [], { receivableCashFlows: { SELLER: {
      [q0]: { impairment: 10, writeOff: 10 }
    } } });
    close(bare.timeline[q0].receivableLedger.SELLER.closing, 0);
    close(bare.timeline[q0].entities.SELLER.cash, 5);
    const customer = company("CUSTOMER", 0, 2);
    const creditor = company("CREDITOR");
    supplier.isHardwareSupplier = true;
    const contract = { id: "SALES", payer: customer.id, receiver: supplier.id, type: "GPU / Server Purchase",
      quarterlyPayment: 2, startQ: "2026Q3", endQ: q0 };
    const customerDebt = note("CUSTOMER_DEBT", creditor.id, customer.id, 2);
    const shock = run([supplier, customer, creditor], [contract, customerDebt], {
      forcedDefaultsByQuarter: { [q0]: [customer.id] }
    });
    const period = shock.timeline[q0];
    close(period.receivableLedger.SELLER.writeOff, .9);
    close(period.receivableLedger.SELLER.closing, 9.1);
    close(period.entities.SELLER.cash, 5 - 1.5 * .98);
    close(period.lenderLedger.CUSTOMER_DEBT.creditImpairment, .9);
    close(period.entities.CREDITOR.cash, 10);
    close(shock.timeline["2027Q1"].receivableLedger.SELLER.writeOff, 0);
  },
  equity() {
    const investor = company("INVESTOR");
    const investee = company("INVESTEE", 0, 5);
    const maturity = note("MATURITY", "BANK", investee.id, 5, q0);
    for (const [funded, impairment] of [[0, 0], [null, 0], [5, 4]]) {
      const investment = note("EQUITY", investor.id, investee.id, funded, "2030Q4", {
        type: "Equity Investment", totalCommitment: 10
      });
      const result = run([investor, investee], [maturity, investment], {
        ocean: { refiSuccessRate: 0 }
      });
      const opening = result.timeline[q0];
      close(opening.entities.INVESTOR.equityImpairment, impairment);
      close(opening.entities.INVESTOR.cash, 10);
      close(result.timeline["2027Q1"].entities.INVESTOR.equityImpairment, 0);
    }
  },
  symmetricPolicies() {
    const entities = require("../data/entities.json");
    const transactions = require("../data/transactions.json");
    const baseline = run(entities, transactions).timeline[q0].entities;
    for (const id of ["AMZN", "GOOGL", "NVDA", "MSFT", "META"]) {
      close(baseline[id].openingInvestmentSale, 0);
    }
    close(baseline.ORCL.incrementalLeasePayment, 0);
    const scenario = run(entities, transactions, {
      openingInvestmentSaleFraction: .5,
      overrides: { ORCL: { includeOracleUncommencedLeaseScenario: true } }
    }).timeline;
    close(scenario[q0].entities.AMZN.openingInvestmentSale, 29.2215);
    assert.ok(scenario[q0].entities.GOOGL.openingInvestmentSale > 0);
    assert.ok(scenario["2027Q1"].entities.ORCL.incrementalLeasePayment > 0);
  },
  projectConsolidation() {
    const parent = company("PARENT", 10, 5);
    const project = { ...company("SPV_PROJECT", 3, 5), consolidatedInParent: parent.id };
    const loan = note("PROJECT_FACILITY", "BANK", project.id, 5);
    const result = run([parent, project, company("BANK")], [loan], { forcedDefaults: [parent.id] });
    const opening = result.timeline[q0];
    close(opening.entities.PARENT.interestBreakdown.namedPrincipal, 5);
    assert.equal(opening.entities.SPV_PROJECT.cash, null);
    assert.equal(result.riskRanking.find(row => row.id === project.id).rank, null);
    close(opening.lenderLedger.PROJECT_FACILITY.remainingEad, 5);
    close(opening.projectDebtReconciliation.SPV_PROJECT.fundedPrincipal, 5);
    close(opening.projectDebtReconciliation.SPV_PROJECT.parentConsolidatedModeledDebt, 5);
    assert.ok(!result.creditEvents.some(event => event.txId === loan.id));
    const failed = run([parent, project, company("BANK")], [loan], { forcedDefaults: [project.id] });
    const impairment = failed.creditEvents.find(event => event.txId === loan.id);
    assert.equal(impairment.borrower, project.id);
    close(impairment.fundedEAD, 5);
  },
  forecastAndWorkout() {
    const issuer = company("ISSUER", 10, 5);
    issuer.defaults.revGrowth = .08;
    issuer.defaults.capex = 6;
    issuer.capexComposition = { maintenance: 1, committedByQuarter: { "2027Q1": 2 } };
    const forecast = run([issuer], [], { forecastQuarters: 40, longRunGrowth: .01,
      overrides: { ISSUER: { terminalCapexRevenueShare: .1 } } });
    close(forecast.timeline["2036Q3"].entities.ISSUER.standaloneRevenueGrowthAssumption,
      .01 + .07 * 2 ** (-39 / 4));
    const workout = run([issuer], [note("DUE", "BANK", issuer.id, 5, q0)], {
      forcedDefaultsByQuarter: { [q0]: [issuer.id] }
    });
    const q1 = workout.timeline["2027Q1"].entities.ISSUER;
    close(q1.capex, 3);
    close(q1.workoutCapitalPolicy.suspendedBaseCapex, 3);
    assert.ok(q1.defaultStatus.active);
  },
  proxyAndCoverage() {
    const customer = company("CUSTOMER");
    const supplier = company("SUPPLIER");
    supplier.financials["2026Q3"].periodEnd = "2026-10-25";
    supplier.financials["2026Q3"].disclosedDate = "2026-11-18";
    const contract = { id: "ESTIMATED", payer: customer.id, receiver: supplier.id, type: "GPU / Server Purchase",
      quarterlyPayment: 4, totalCommitment: 4, startQ: "2026Q1", endQ: "2026Q4",
      contractTerms: { posting: "reference_only", legalStatus: "unknown",
        round5CommercialProxy: { evidenceStatus: "Assumption" } } };
    for (const [basis, loss] of [["term-average", .75], ["quarterly-spending", 3], ["excluded", 0]]) {
      const result = run([customer, supplier], [contract], { commercialExposureBasis: basis,
        contractRisk: {}, forcedDefaultsByQuarter: { [q0]: [customer.id] } });
      close(result.timeline[q0].entities.SUPPLIER.commercialRevenueLoss ?? 0, loss);
      close(result.timeline[q0].contractPaymentLedger.ESTIMATED.actualCashPaid ?? 0, 0);
      close(result.timeline["2027Q1"].entities.SUPPLIER.commercialRevenueLoss ?? 0, 0);
      assert.equal(result.anchorCoverage.SUPPLIER.calendarOffsetDays, 25);
    }
  },
  tax() {
    const issuer = company("ISSUER");
    const result = run([issuer], [], { overrides: { ISSUER: { ocfMarginBeforeFinancing: .5, cashTax: {
      effectiveRate: .20, openingNol: 2, paymentFractionByQuarter: { [q0]: .5 },
      taxableIncomeAdjustmentByQuarter: { "2027Q1": -10, "2027Q2": -5 }
    } } } });
    const at = q => result.timeline[q].entities.ISSUER.cashTaxLedger;
    close(at(q0).cashTaxPaid, (5 - 2) * .2 / 2);
    close(at(q0).closingUnpaidTax, .3);
    close(at("2027Q1").currentLiability, 0);
    close(at("2027Q1").cashTaxPaid, .3);
    close(at("2027Q1").closingNol, 5);
    close(at("2027Q2").currentLiability, 0);
    close(at("2027Q3").nolUsed, 5);
    close(at("2027Q4").cashTaxPaid, 1);
    const calibrated = company("CALIBRATED");
    delete calibrated.defaults.ocfMarginBeforeFinancing;
    calibrated.defaults.grossMargin = .5;
    calibrated.financials["2026Q3"].ocf = 5;
    const baseline = run([calibrated], []).timeline[q0].entities.CALIBRATED;
    close(baseline.cashTaxLedger.cashTaxPaid, 5 * .15 / .85);
    close(baseline.ocf, 5);
    const shock = run([calibrated], [], { overrides: { CALIBRATED: { revGrowth: -.5 } } })
      .timeline[q0].entities.CALIBRATED;
    close(shock.cashTaxLedger.cashTaxPaid, (5 / .85 - 2.5) * .15);
    close(shock.ocf, 5 - 2.5 * .85);
  },
  growthDecay() {
    const customer = company("CUSTOMER");
    const cloud = { ...company("CLOUD", 100), isCloudOrNeocloud: true,
      capexComposition: { discretionary: 10 } };
    cloud.defaults.capex = 10;
    const hardware = { ...company("HARDWARE"), isHardwareSupplier: true, hardwareSupplyShare: 1 };
    const contract = { id: "CLOUD_SALES", payer: customer.id, receiver: cloud.id, type: "Cloud Computing Purchase",
      quarterlyPayment: 8, startQ: "2026Q3", endQ: q0 };
    const result = run([customer, cloud, hardware], [contract], { forcedDefaultsByQuarter: { [q0]: [customer.id] } });
    const impact = result.timeline[q0].contagionLog.find(event => event.txId === "A3_CAPEX").impactB;
    const firstPenalty = Number((-impact / 10 * .85 / 2).toFixed(4));
    const secondPenalty = Number((firstPenalty / 2).toFixed(4));
    const revenue = q => result.timeline[q].entities.HARDWARE.revenue;
    close(revenue("2027Q1"), 10 * (1 + firstPenalty));
    close(revenue("2027Q2"), revenue("2027Q1") * (1 + secondPenalty));
    assert.ok(!result.timeline["2027Q1"].contagionLog.some(event => event.txId === "A3_CAPEX"));
  }
};
for (const [name, test] of Object.entries(checks)) {
  if (!process.argv[2] || process.argv[2] === name) {
    test();
    console.log("PASS " + name);
  }
}

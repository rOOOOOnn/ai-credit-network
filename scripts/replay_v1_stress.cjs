const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const engine = require("../engine/contagion_engine");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");
const { normalize } = require("../engine/financial_observations");
const catalog = path.join(__dirname, "../data/research");
const researchObservations = fs.readdirSync(catalog).filter(file => file.endsWith(".json")).sort()
  .flatMap(file => JSON.parse(fs.readFileSync(path.join(catalog, file), "utf8"))).flatMap(normalize);

const demandExposure = Object.fromEntries(["MSFT", "AMZN", "GOOGL", "META", "CRWV", "NBIS", "APLD", "CORZ"]
  .map(id => [id, 1]));
const assumptions = {
  baseline: {},
  sourceCalibratedOpening: { researchOpeningAsOf: "2026-12-06", researchObservations },
  hyperscalerCapexReduction: { overrides: {
    AMZN: { capexByQuarter: { "2027Q1": 45, "2027Q2": 45, "2027Q3": 45, "2027Q4": 45 } }
  } },
  concentratedCustomerLoss: { contractRisk: { demandShock: .8, demandExposure: { CRWV: .5 } } },
  neocloudRefinancingFailure: { overrides: { CRWV: { refiSuccess: 0 }, NBIS: { refiSuccess: 0 } } },
  powerShortage: { overrides: { CORZ: { capacityDisruptions: {
    "2027Q1": { category: "Power shortage", revenueShareUnavailable: .3 }
  } } } },
  dataCenterDelay: { overrides: { CRWV: { capacityDisruptions: {
    "2027Q1": { category: "Data center delay", revenueShareUnavailable: .25 },
    "2027Q2": { category: "Data center delay", revenueShareUnavailable: .25 }
  } } } },
  demandDecline: { contractRisk: { demandShock: .35, demandExposure } },
  refinancingContraction: { ocean: { refiSuccessRate: 0, fundingAvailability: 0 } },
  lenderCapitalConstraint: { ocean: { originationCapitalBudget: 10 } },
  collateralRepricing: { gpuCollateralHaircut: .45 },
  floatingRateIncrease: { floatingRateShockBps: 350 },
  privateCreditContraction: { ocean: { cumulativeCapacity: 25, maxCapacity: 25, fundingAvailability: 25 } }
};
for (const recoveryDelayQuarters of [0, 4]) {
  assumptions[`coreWeaveCollateralSaleDelay${recoveryDelayQuarters}`] = {
    gpuCollateralHaircut: .35,
    collateralTerms: { CRWV_DDTL20: { eligibleCollateralValue: 4, maintenanceLtv: .8,
      liquidationHaircut: .25, recoveryDelayQuarters, recoveryDiscountRate: .2 } }
  };
}
for (const demandShock of [.2, .4, .6]) {
  for (const cumulativeCapacity of [15, 50, 150]) {
    assumptions[`jointDemand${demandShock}Capacity${cumulativeCapacity}`] = {
      contractRisk: { demandShock, demandExposure }, gpuCollateralHaircut: .35, floatingRateShockBps: 300,
      ocean: { cumulativeCapacity, maxCapacity: cumulativeCapacity, refiSuccessRate: 25 }
    };
  }
}

const reconciliation = {
  toleranceUsdBillions: .0003,
  entityQuarterRows: 0,
  facilityQuarterRows: 0,
  lenderFacilityQuarterRows: 0
};
function checkClose(label, reported, recomputed) {
  assert.ok(Number.isFinite(reported) && Math.abs(reported - recomputed) <= reconciliation.toleranceUsdBillions,
    `${label}: reported ${reported}, independently recomputed ${recomputed}`);
}
function reconcileQuarter(label, quarter) {
  for (const [entityId, row] of Object.entries(quarter.entities)) {
    if (row.insufficientData || !Number.isFinite(row.cashOnHand)) continue;
    const entity = `${label}/${entityId}`;
    checkClose(`${entity} cash position`, row.cash, row.cashOnHand - row.unfundedCashDeficit);
    checkClose(`${entity} free cash flow`, row.fcf, row.ocf - row.capex);
    const cashInflows = row.newDebt + row.equityInflow + row.rcfDraw + row.openingInvestmentSale + row.disposalProceeds;
    const separateCashUses = row.principalRepay + row.leasePrincipal + row.gpuMarginCall +
      (row.projectGuaranteeCashPaid ?? 0) + (row.unallocatedGuaranteeCashPaid ?? 0);
    checkClose(`${entity} cash roll-forward`, row.cash, row.begCash + row.fcf + cashInflows - separateCashUses);
    checkClose(`${entity} available liquidity`, row.availableLiquidity,
      Math.max(0, row.cash + row.undrawnCommittedFacilities));
    checkClose(`${entity} net funding requirement`, row.netFundingRequirement,
      Math.max(0, row.grossCashShortfall - row.undrawnCommittedFacilities));
    reconciliation.entityQuarterRows++;
  }
  for (const row of Object.values(quarter.financingLedger)) {
    if (!Number.isFinite(row.beginningOutstanding) || !Number.isFinite(row.endingOutstanding)) continue;
    const facility = `${label}/${row.txId}`;
    checkClose(`${facility} closing principal`, row.endingOutstanding,
      row.beginningOutstanding + row.newDrawdown - row.principalRepayment - row.nonCashConversion);
    reconciliation.facilityQuarterRows++;
  }
  for (const [txId, row] of Object.entries(quarter.lenderLedger)) {
    const lender = `${label}/${txId}`;
    checkClose(`${lender} net loan asset`, row.netLoanAsset, row.closingGrossExposure - row.closingAllowance);
    checkClose(`${lender} closing interest receivable`, row.closingInterestReceivable,
      row.openingInterestReceivable + row.accruedUnpaidInterest - row.interestArrearsReceived);
    reconciliation.lenderFacilityQuarterRows++;
  }
}

const cases = {};
for (const [id, assumption] of Object.entries(assumptions)) {
  const inputs = { forecastQuarters: 9, ...assumption };
  const result = engine.runSimulation(entities, transactions, inputs);
  const defaults = Object.entries(result.scenarioSummary)
    .filter(([, row]) => row.defaultQuarter).map(([entityId, row]) => ({ entityId, quarter: row.defaultQuarter }));
  const eventLedger = result.creditEvents;
  const eventIds = new Set();
  for (const event of eventLedger) {
    const label = `${id}: ${event.defaultEventId}`;
    // Each published figure is rounded separately to four decimals in USD billions.
    const tolerance = .0002;
    assert.ok(!eventIds.has(event.defaultEventId), `${label} appears twice`);
    eventIds.add(event.defaultEventId);
    assert.ok(Math.abs(event.fundedEAD + event.undrawnEAD + event.guaranteeEAD - event.totalEAD) <= tolerance,
      `${label} exposure components do not reconcile`);
    assert.ok(Math.abs(event.recognizedLoss + event.expectedRecovery - event.totalEAD) <= tolerance,
      `${label} loss and expected recovery do not reconcile`);
  }
  const contagionByQuarter = Object.fromEntries(result.allQuarters
    .filter(quarter => result.timeline[quarter].financingLedger)
    .map(quarter => [quarter, result.timeline[quarter].contagionLog]));
  const horizons = Object.keys(contagionByQuarter);
  for (const quarter of horizons) reconcileQuarter(`${id}/${quarter}`, result.timeline[quarter]);
  const terminal = result.timeline[horizons.at(-1)];
  const selectedEntities = ["AMZN", "CRWV", "NBIS", "CORZ", "META", "MSFT"].map(entityId => {
    const quarters = horizons.map(quarter => {
      const state = result.timeline[quarter].entities[entityId];
      return { quarter, revenue: state.revenue, capex: state.capex, fcf: state.fcf,
        cashOnHand: state.cashOnHand, researchOpening: state.researchOpening, netFundingRequirement: state.requiredFinancing };
    });
    return { entityId, quarters };
  });
  const defaultsByQuarter = Object.fromEntries(horizons.map(quarter =>
    [quarter, defaults.filter(row => row.quarter === quarter).length]));
  const activeLayers = [...new Set(Object.values(contagionByQuarter).flat().map(event => event.layer))].sort();
  const recognizedCreditLoss = Number(eventLedger.reduce((sum, event) => sum + event.recognizedLoss, 0).toFixed(4));
  assert.ok(Number.isFinite(recognizedCreditLoss), `${id} has a credit event with a missing loss value`);
  const poolIssuanceByQuarter = horizons.map(quarter => {
    const pool = result.timeline[quarter].scenarioFundingPools.PRIVATE_CREDIT_OCEAN;
    const label = `${id} ${quarter}`;
    const nav = pool.remainingScenarioCapacity + pool.trackedFundedLoanAssets + pool.unattributedPoolAssets;
    assert.ok(Math.abs(nav - pool.modeledNav) <= .0002, `${label} pool NAV does not reconcile`);
    const unrestrictedCapacity = pool.remainingScenarioCapacity - pool.reservedUndrawn;
    const issuanceHeadroom = Math.max(0, Math.min(unrestrictedCapacity,
      pool.originationCapitalHeadroom ?? Infinity));
    assert.ok(Math.abs(issuanceHeadroom - pool.availableForNewIssuance) <= .0002,
      `${label} pool issuance headroom does not reconcile`);
    return pool.availableForNewIssuance;
  });
  const comparison = { defaultCount: defaults.length, defaultsByQuarter, activeLayers, recognizedCreditLoss,
    minimumPoolCapacityForNewIssuance: Math.min(...poolIssuanceByQuarter) };
  cases[id] = { inputs, comparison, defaults, terminalPool: terminal.scenarioFundingPools.PRIVATE_CREDIT_OCEAN,
    selectedEntities, eventLedger, contagionByQuarter };
}
const collateralEvent = delay => cases[`coreWeaveCollateralSaleDelay${delay}`].eventLedger
  .find(event => event.txId === "CRWV_DDTL20");
const immediateSale = collateralEvent(0);
const delayedSale = collateralEvent(4);
assert.ok(immediateSale && delayedSale, "Both liquidation stresses must reach a facility workout");
assert.equal(immediateSale.fundedEAD, delayedSale.fundedEAD);
assert.equal(delayedSale.collateralRecoveryAssumption.netSaleValue, immediateSale.collateralRecovery);
assert.ok(delayedSale.collateralRecovery < immediateSale.collateralRecovery);
assert.ok(delayedSale.recognizedLoss > immediateSale.recognizedLoss);

// Search the entire grid because losses and defaults need not increase monotonically.
const baselineComparison = cases.baseline.comparison;
const reverseStressCriteria = {
  minimumDefaults: baselineComparison.defaultCount + 2,
  minimumDefaultsInOneQuarter: Math.max(...Object.values(baselineComparison.defaultsByQuarter)) + 1
};
const reverseStress = {
  criteria: reverseStressCriteria,
  assumptions: { forecastQuarters: 9, gpuCollateralHaircut: .35, floatingRateShockBps: 300,
    refinancingSuccessPercent: 25, demandExposure },
  grids: [15, 50, 150].map(startingPoolCapacity => {
    const points = Array.from({ length: 21 }, (_, index) => {
      const demandShock = index / 20;
      const result = engine.runSimulation(entities, transactions, {
        forecastQuarters: 9, gpuCollateralHaircut: .35, floatingRateShockBps: 300,
        contractRisk: { demandShock, demandExposure },
        ocean: { cumulativeCapacity: startingPoolCapacity, maxCapacity: startingPoolCapacity, refiSuccessRate: 25 }
      });
      const defaultsByQuarter = {};
      for (const row of Object.values(result.scenarioSummary)) {
        if (row.defaultQuarter) defaultsByQuarter[row.defaultQuarter] = (defaultsByQuarter[row.defaultQuarter] ?? 0) + 1;
      }
      const defaultCount = Object.values(defaultsByQuarter).reduce((sum, count) => sum + count, 0);
      const peakQuarterDefaults = Math.max(0, ...Object.values(defaultsByQuarter));
      const recognizedCreditLoss = Number(result.creditEvents.reduce((sum, event) => sum + event.recognizedLoss, 0).toFixed(4));
      return { demandShock, defaultCount, peakQuarterDefaults, recognizedCreditLoss,
        meetsCriteria: defaultCount >= reverseStressCriteria.minimumDefaults &&
          peakQuarterDefaults >= reverseStressCriteria.minimumDefaultsInOneQuarter };
    });
    const firstMatch = points.findIndex(point => point.meetsCriteria);
    return {
      startingPoolCapacity, points,
      firstPassingTestedDemandShock: points[firstMatch]?.demandShock ?? null,
      precedingTestedDemandShock: firstMatch > 0 ? points[firstMatch - 1].demandShock : null
    };
  })
};

const file = path.join(__dirname, "../docs/V1_STRESS_RESULTS.json");
const output = JSON.stringify({ currency: "USD billions", cases, reverseStress, reconciliation }, null, 2) + "\n";
if (process.argv.includes("--write")) fs.writeFileSync(file, output);
else {
  assert.equal(output, fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n"));
  console.log(`${Object.keys(cases).length} unforced research cases and ${reverseStress.grids.reduce((count, grid) => count + grid.points.length, 0)} reverse stress points reproduced`);
}

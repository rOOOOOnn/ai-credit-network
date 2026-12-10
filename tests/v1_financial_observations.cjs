const assert = require("node:assert/strict");
const data = require("../data/research/microsoft.json");
const entities = require("../data/entities.json");
const engine = require("../engine/contagion_engine");
const observations = require("../engine/financial_observations");

const rows = observations.normalize(data);
const entityIds = new Set(entities.map(entity => entity.id));
const cutoff = data.source.retrievalDate;
observations.validate(rows, entityIds, cutoff);
assert.equal(rows.length, 14);
assert.deepEqual(observations.atDate(rows, "MSFT", "2025-07-29"), {});
const known = observations.atDate(rows, "MSFT", "2025-07-30");
assert.equal(known.revenue.value, 76441);
assert.equal(known.fcf.value, 25568, "42,647 cash from operations less 17,079 in cash CapEx");
assert.equal(known.cash.periodStart, null);
assert.deepEqual(known.fcf.derivedFrom, ["ocf", "capex"]);
assert.equal(observations.atDate([...rows].reverse(), "MSFT", "2025-07-30").revenue.value, 76441);
const revision = { ...known.revenue, publicationDate: "2025-08-01", value: 76442 };
assert.equal(observations.atDate([revision, ...rows], "MSFT", "2025-07-30").revenue.value, 76441);
assert.equal(observations.atDate([...rows, revision], "MSFT", "2025-08-01").revenue.value, 76442);
assert.equal(observations.atDate([...rows, { ...revision, evidenceClass: "E" }], "MSFT", "2025-08-01").revenue.value, 76441);
assert.throws(() => observations.validate([...rows, rows[0]], entityIds, cutoff), /duplicate/);
for (const [change, error] of [
  [{ currency: "EUR" }, /currency/],
  [{ unit: "billions" }, /unit/],
  [{ quarter: "2024Q1" }, /period/],
  [{ periodStart: "2023-07-01" }, /fiscal quarter/],
  [{ retrievalDate: "2026-12-07" }, /disclosure/],
  [{ publicationDate: "2025-06-31" }, /disclosure/],
  [{ consolidation: "segment" }, /definition/],
  [{ sourceUrl: "file:///attachment" }, /source/]
]) {
  assert.throws(() => observations.validate([{ ...rows[0], ...change }], entityIds, cutoff), error);
}

const msft = entities.find(entity => entity.id === "MSFT");
const historical = engine.runSimulation([msft], [], {
  researchObservations: rows, pointInTimeBacktest: true, forecastThrough: 2026
}).timeline;
assert.deepEqual(historical["2025Q2"].entities.MSFT.researchObservations, {});
assert.equal(historical["2025Q3"].entities.MSFT.researchObservations.ocf.value, 42647);
assert.equal(historical["2026Q4"].entities.MSFT.researchObservations, undefined);

const issuer = { id: "ISSUER", financials: {
  "2025Q1": { disclosedDate: "2025-04-07", revenue: 10 },
  "2025Q2": { revenue: 20 },
  "2025Q3": { periodEnd: "2025-10-04", disclosedDate: "2025-09-30", revenue: 30 },
  "2025Q4": { disclosedDate: "2025-11-31", revenue: 40 },
  "2026Q1": { disclosedDate: "2026-03-01", publicationDate: "2026-04-01", revenue: 50 }
} };
for (const quarter of ["2025Q2", "2025Q3", "2025Q4", "2026Q1"]) {
  assert.equal(engine.getHistoricalSnapshot(issuer, quarter, true).revenue, 10);
}
assert.equal(engine.getHistoricalSnapshot(issuer, "2026Q1").revenue, 50);
console.log("Source normalization, fiscal checks, revision selection and PIT regression passed");

const { importCompanyFacts } = require("../scripts/import_sec_companyfacts.cjs");
const rawFact = { start: "2025-04-01", end: "2025-06-30", val: 10e6, accn: "0000789019-25-000001", filed: "2025-07-30", form: "10-K" };
const companyFacts = { cik: 789019, facts: { "us-gaap": {
  RevenueFromContractWithCustomerExcludingAssessedTax: { units: { USD: [
    rawFact,
    { ...rawFact, start: "2025-01-01", val: 22e6 },
    { ...rawFact, accn: "0000789019-25-000002", filed: "2025-08-15", val: 12e6 }
  ] } },
  CashAndCashEquivalentsAtCarryingValue: { units: { USD: [{ ...rawFact, start: undefined, val: 31e6 }] } },
  InterestExpense: { units: { USD: [rawFact, { ...rawFact, val: 2e6 }] } }
} } };
const imported = importCompanyFacts(companyFacts, msft, "2025-08-30", "2025-01-01");
assert.equal(imported.conflicts.length, 1);
const importedRows = imported.records.flatMap(observations.normalize);
assert.equal(importedRows.length, 3);
assert.equal(observations.atDate(importedRows, "MSFT", "2025-08-01").revenue.value, 10);
assert.equal(observations.atDate(importedRows, "MSFT", "2025-08-30").revenue.value, 12);
assert.equal(observations.atDate(importedRows, "MSFT", "2025-08-30").cash.value, 31);
assert.match(importedRows[0].sourceUrl, /0000789019-25-000001-index.htm$/);
assert.throws(() => importCompanyFacts({ ...companyFacts, cik: 1 }, msft, "2025-08-30", "2025-01-01"), /CIK/);
console.log("SEC Company Facts fixture passed for units, period selection, conflicts and revisions");

const before = engine.runSimulation([issuer], [], { pointInTimeBacktest: true }).timeline["2025Q2"].entities.ISSUER;
const link = { id: "TEST", type: "Direct Loan", payer: "FUND", receiver: "ISSUER", startQ: "2024Q1",
  announcedDate: "2024-02-01", secondaryPriceCents: 70, forceMajeureActive: true };
const historicalScore = transaction => engine.runSimulation([issuer], [transaction], { pointInTimeBacktest: true })
  .timeline["2025Q2"].entities.ISSUER.fragilityScore;
assert.equal(historicalScore(link), before.fragilityScore, "Undated market observations are unavailable");
assert.ok(historicalScore({ ...link, secondaryPriceDate: "2025-06-30" }) > before.fragilityScore);
assert.equal(historicalScore({ ...link, secondaryPriceDate: "2025-07-01" }), before.fragilityScore);
console.log("Historical fragility excludes undated and forward-dated market observations");

const current = observations.normalize(require("../data/research/msft-fy27-q1.json"));
const openingInput = { researchObservations: current, researchOpeningAsOf: "2026-12-06", forecastQuarters: 1 };
const anchored = engine.runSimulation([msft], [], openingInput).timeline["2026Q4"].entities.MSFT;
assert.equal(anchored.begCash, 20.281);
assert.equal(anchored.priorQuarterRevenue, 92.279);
assert.equal(anchored.researchOpening.inputs.ocf.value, 58000);
const beforePublication = engine.runSimulation([msft], [], { ...openingInput, researchOpeningAsOf: "2026-10-27" });
assert.equal(beforePublication.timeline["2026Q4"].entities.MSFT.researchOpening, undefined);
const mismatched = current.map(row => row.metricId === "ocf" ? { ...row, periodStart: "2026-07-02" } : row);
assert.equal(observations.openingAtDate(mismatched, "MSFT", "2026Q3", "2026-12-06"), null);
assert.throws(() => engine.runSimulation([msft], [], { ...openingInput, researchOpeningAsOf: "2027-01-01" }), /opening window/);
console.log("Published coherent observations feed the forecast opening without forward disclosure leakage");

const ytd = { cik: 789019, facts: { "us-gaap": {
  NetCashProvidedByUsedInOperatingActivities: { units: { USD: [
    { ...rawFact, start: "2025-01-01", end: "2025-03-31", accn: "0000789019-25-000003", filed: "2025-04-30", val: 12e6 },
    { ...rawFact, start: "2025-01-01", val: 32e6 },
    { ...rawFact, start: "2025-01-01", end: "2025-03-31", accn: "0000789019-25-000004", filed: "2025-08-15", val: 13e6 }
  ] } }
} } };
const ytdRows = importCompanyFacts(ytd, msft, "2025-08-30", "2025-01-01").records.flatMap(observations.normalize);
const discrete = observations.atDate(ytdRows, "MSFT", "2025-07-30").ocf;
assert.equal(discrete.value, 20);
assert.equal(discrete.periodStart, "2025-04-01");
assert.equal(discrete.calculation.prior.publicationDate, "2025-04-30");
assert.equal(discrete.calculation.current.value - discrete.calculation.prior.value, discrete.value * 1e6);
const fromSecondQuarter = importCompanyFacts(ytd, msft, "2025-08-30", "2025-06-30").records
  .flatMap(observations.normalize);
assert.ok(fromSecondQuarter.every(row => row.periodEnd >= "2025-06-30"));
assert.deepEqual(observations.atDate(fromSecondQuarter, "MSFT", "2025-07-30").ocf, discrete);
assert.throws(() => observations.validate([{ ...discrete, value: 21 }], entityIds, cutoff),
  /year-to-date calculation evidence/);
const laterPriorInput = { ...discrete.calculation.prior, publicationDate: "2025-08-15" };
assert.throws(() => observations.validate([{ ...discrete,
  calculation: { ...discrete.calculation, prior: laterPriorInput }
}], entityIds, cutoff), /year-to-date calculation evidence/);
console.log("Quarterly SEC cash-flow derivation carries both observations and excludes later revisions");

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { importBatch } = require("../scripts/import_sec_companyfacts.cjs");
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "v1-companyfacts-"));
try {
  fs.writeFileSync(path.join(directory, "CIK0000789019.json"), JSON.stringify(companyFacts));
  const batch = importBatch(directory, [{ id: "MISSING", cik: "1" }, msft], "2025-08-30", "2025-01-01");
  assert.deepEqual(batch.missing, ["MISSING"]);
  assert.equal(batch.conflicts.length, 1);
  assert.equal(batch.conflicts[0].entityId, "MSFT");
  assert.deepEqual(batch.records, imported.records);
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
console.log("Batch SEC import retains per-issuer failures and reproducible observations");

const msftPanel = [data, require("../data/research/msft-fy27-q1.json"),
  ...require("../data/research/microsoft-history.json")].flatMap(observations.normalize);
observations.validate(msftPanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-12)) {
  const rowsInQuarter = msftPanel.filter(row => row.quarter === quarter);
  const latest = observations.atDate(rowsInQuarter, "MSFT", cutoff);
  for (const metric of ["revenue", "operatingIncome", "ocf", "capex", "cash", "fcf"]) {
    assert.ok(latest[metric], `Microsoft ${quarter}: ${metric} missing`);
  }
  assert.equal(latest.fcf.value, latest.ocf.value - latest.capex.value);
}
assert.equal(observations.atDate(msftPanel, "MSFT", "2024-01-30").revenue.value, 62020);
console.log("Microsoft primary disclosures cover 12 consecutive quarters for six core metrics");

const { execFileSync } = require("node:child_process");
const coverageScript = path.join(__dirname, "../scripts/build_v1_coverage.cjs");
const dated = JSON.parse(execFileSync(process.execPath, [coverageScript, "--as-of", "2024-01-30"], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }));
assert.equal(dated.normalizedCatalogAsOf, "2024-01-30");
assert.ok(dated.observations.every(row => row.publicationDate <= dated.normalizedCatalogAsOf));
assert.deepEqual(dated.financingDisclosures, []);
assert.deepEqual(dated.debtMaturityDisclosures, []);
assert.deepEqual(dated.contractDisclosures, []);
assert.ok(dated.fundingNodes.every(row => entityIds.has(row.entityId)));
const unallocated = dated.facilities.find(row => row.id === "CRWV_DDTL20");
assert.equal(unallocated.modeledFundingNode, null);
assert.equal(unallocated.bilateralAllocationVerified, false);
assert.ok(unallocated.exposureBasis.includes("lender allocations"));
const nebiusTerm = dated.facilities.find(row => row.id === "NBIS_TERM");
assert.deepEqual(nebiusTerm.legalBorrowers, ["Nebius Compute II, LLC", "Nebius Compute II Oy"]);
assert.equal(nebiusTerm.principalSchedule.scenarioDataType, "Assumption");
const awsMinimum = dated.relationships.find(row => row.id === "TX13");
assert.equal(awsMinimum.contractTerms.posting, "reference_only");
assert.equal(awsMinimum.contractTerms.minimumPayment, 110);
assert.deepEqual(awsMinimum.contractTerms.paymentSchedule, []);
const vistraPpa = dated.relationships.find(row => row.id === "TX69");
assert.equal(vistraPpa.minimumPayment, null);
assert.equal(vistraPpa.contractedCapacityMW,
  vistraPpa.contractTerms.operatingCapacityMW + vistraPpa.contractTerms.uprateCapacityMW);
assert.ok(dated.customerCashDisclosures.some(row => row.supplierId === "NBIS"));
const onFinancingDate = JSON.parse(execFileSync(process.execPath,
  [coverageScript, "--as-of", "2026-11-23"], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }));
const beforeFinancing = JSON.parse(execFileSync(process.execPath,
  [coverageScript, "--as-of", "2025-11-03"], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }));
assert.equal(beforeFinancing.contractDisclosures.filter(row => row.id === "MSFT-IREN-2025-11-02").length, 1);
assert.equal(beforeFinancing.financingDisclosures.some(row => row.entityId === "IREN"), false);
assert.equal(beforeFinancing.contractDisclosures.some(row => row.id === "TX13"), false);
const disclosedMinimum = onFinancingDate.contractDisclosures.find(row => row.id === "TX13");
assert.equal(disclosedMinimum.minimumPayment, 110);
assert.equal(disclosedMinimum.cancellationException, "Amazon uncured material breach");
assert.equal(Object.hasOwn(disclosedMinimum, "modeledStartQuarter"), false);
assert.ok(onFinancingDate.contractDisclosures.every(row => row.publicationDate <= onFinancingDate.normalizedCatalogAsOf));
const maturity = onFinancingDate.debtMaturityDisclosures.find(row => row.entityId === "APLD");
assert.equal(maturity.periodEnd, "2026-08-31");
assert.equal(maturity.publicationDate, "2026-10-07");
assert.equal(maturity.principalByPeriod.FY2027Remaining, .108739);
assert.ok(onFinancingDate.debtMaturityDisclosures.every(row => row.publicationDate <= onFinancingDate.normalizedCatalogAsOf));
const disclosedFinancing = Object.fromEntries(onFinancingDate.financingDisclosures.map(row => [row.id, row]));
assert.equal(disclosedFinancing["OPENAI-2026-03-31-round"].committedCapital, 122000);
assert.equal(disclosedFinancing["APLD-2026-11-23-bridge"].commitment, 300);
assert.equal(disclosedFinancing["ANTHROPIC-2026-11-20-ipo"], undefined);
assert.equal(disclosedFinancing["CRUSOE-2026-09-17-series-f"].grossIssuerProceeds, null);
assert.equal(disclosedFinancing["CRUSOE-2026-10-22-neuberger"].drawnBalance, null);
assert.equal(disclosedFinancing["IREN-2026-06-01-hardware-3-ddtl"].relatedFacilityId, "IREN_GPU1_DDTL");
assert.equal(disclosedFinancing["IREN-2026-06-01-hardware-3-notes"].fixedCouponPercent, 5.96);
assert.equal(disclosedFinancing["LAMBDA-2026-05-07-facility"].previousCommitment, 275);
assert.equal(disclosedFinancing["LAMBDA-2026-10-01-facility"].commitment, 1008);
assert.equal(disclosedFinancing["LAMBDA-2026-10-01-facility"].drawnBalance, null);
assert.deepEqual(dated.coverage.find(row => row.entityId === "MSFT").metrics.revenue.observedPeriods, ["2023Q4"]);
assert.deepEqual(dated.coverage.find(row => row.entityId === "ANTHROPIC").metrics.revenue.observedPeriods, []);
console.log("Coverage exports exclude observations published after the requested information date");

const amazonPanel = [require("../data/research/amazon.json"),
  require("../data/research/amzn-2026-q3.json"),
  ...require("../data/research/amazon-history.json")].flatMap(observations.normalize);
observations.validate(amazonPanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-12)) {
  const latest = observations.atDate(amazonPanel.filter(row => row.quarter === quarter), "AMZN", cutoff);
  for (const metric of ["revenue", "operatingIncome", "ocf", "capex", "fcf"]) {
    assert.ok(latest[metric], `Amazon ${quarter}: ${metric} missing`);
  }
  assert.equal(latest.fcf.value, latest.ocf.value - latest.capex.value);
}

const alphabetPanel = [...require("../data/research/alphabet.json"),
  require("../data/research/googl-2026-q3.json")].flatMap(observations.normalize);
observations.validate(alphabetPanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-12)) {
  const latest = observations.atDate(alphabetPanel.filter(row => row.quarter === quarter), "GOOGL", cutoff);
  for (const metric of ["revenue", "operatingIncome", "ocf", "capex", "fcf"]) {
    assert.ok(latest[metric], `Alphabet ${quarter}: ${metric} missing`);
  }
  assert.equal(latest.fcf.value, latest.ocf.value - latest.capex.value);
}

const metaPanel = [...require("../data/research/meta.json"),
  require("../data/research/meta-2026-q3.json")].flatMap(observations.normalize);
observations.validate(metaPanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-12)) {
  const latest = observations.atDate(metaPanel.filter(row => row.quarter === quarter), "META", cutoff);
  for (const metric of ["revenue", "operatingIncome", "ocf", "capex", "fcf"]) {
    assert.ok(latest[metric], `Meta ${quarter}: ${metric} missing`);
  }
  assert.equal(latest.fcf.value, latest.ocf.value - latest.capex.value);
}

const nvidiaPanel = [...require("../data/research/nvidia-history.json"),
  require("../data/research/nvda-fy27-q3.json")].flatMap(observations.normalize);
observations.validate(nvidiaPanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-12)) {
  const latest = observations.atDate(nvidiaPanel.filter(row => row.quarter === quarter), "NVDA", cutoff);
  for (const metric of ["revenue", "operatingIncome", "ocf"]) {
    assert.ok(latest[metric], `NVIDIA ${quarter}: ${metric} missing`);
  }
}
assert.equal(nvidiaPanel.find(row => row.quarter === "2026Q3").periodEnd, "2026-07-26");

const coreWeavePanel = [require("../data/research/coreweave.json"),
  ...require("../data/research/coreweave-history.json"),
  require("../data/research/crwv-2026-q3.json")].flatMap(observations.normalize);
observations.validate(coreWeavePanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-8)) {
  const latest = observations.atDate(coreWeavePanel.filter(row => row.quarter === quarter), "CRWV", cutoff);
  for (const metric of ["revenue", "operatingIncome", "ocf", "capex", "fcf"]) {
    assert.ok(latest[metric], `CoreWeave ${quarter}: ${metric} missing`);
  }
  assert.equal(latest.fcf.value, latest.ocf.value - latest.capex.value);
}
assert.equal(observations.openingAtDate(coreWeavePanel, "CRWV", "2026Q3", cutoff).ocf.value, 1975);

const nebiusPanel = [...require("../data/research/nebius-history.json"),
  require("../data/research/nbis-2026-q3.json")].flatMap(observations.normalize);
observations.validate(nebiusPanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-9)) {
  const latest = observations.atDate(nebiusPanel.filter(row => row.quarter === quarter), "NBIS", cutoff);
  for (const metric of ["revenue", "operatingIncome", "ocf"]) {
    assert.ok(latest[metric], `Nebius ${quarter}: ${metric} missing`);
  }
}
assert.equal(observations.atDate(nebiusPanel, "NBIS", "2026-08-12").ocf.value, 2246.1);

const appliedDigitalPanel = [...require("../data/research/applied-digital-history.json"),
  require("../data/research/apld-fy27-q1.json")].flatMap(observations.normalize);
observations.validate(appliedDigitalPanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-8)) {
  const latest = observations.atDate(appliedDigitalPanel.filter(row => row.quarter === quarter), "APLD", cutoff);
  assert.ok(latest.revenue, `Applied Digital ${quarter}: missing GAAP revenue`);
  assert.ok(latest.operatingIncome, `Applied Digital ${quarter}: missing GAAP operating income`);
}
assert.equal(observations.openingAtDate(appliedDigitalPanel, "APLD", "2026Q3", cutoff).ocf.value, 63.921);

const coreScientificPanel = [...require("../data/research/core-scientific-history.json"),
  require("../data/research/corz-2026-q3.json")].flatMap(observations.normalize);
observations.validate(coreScientificPanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-10)) {
  const latest = observations.atDate(coreScientificPanel.filter(row => row.quarter === quarter), "CORZ", cutoff);
  assert.ok(latest.revenue, `Core Scientific ${quarter}: missing revenue`);
  assert.ok(latest.operatingIncome, `Core Scientific ${quarter}: missing operating income`);
}
assert.equal(observations.atDate(coreScientificPanel, "CORZ", "2026-11-05").operatingIncome.value, 72.35);

const oraclePanel = require("../data/research/oracle-history.json").flatMap(observations.normalize);
observations.validate(oraclePanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-12)) {
  const latest = observations.atDate(oraclePanel.filter(row => row.quarter === quarter), "ORCL", cutoff);
  assert.ok(latest.revenue, `Oracle ${quarter}: missing GAAP revenue`);
  assert.ok(latest.operatingIncome, `Oracle ${quarter}: missing GAAP operating income`);
  assert.equal(latest.fcf.value, latest.ocf.value - latest.capex.value, `Oracle ${quarter}: cash-flow reconciliation`);
}
assert.equal(observations.atDate(oraclePanel, "ORCL", "2026-09-09").ocf.value, 14620);
assert.equal(observations.atDate(oraclePanel, "ORCL", "2026-09-10").fcf.value, -5396);
assert.equal(observations.openingAtDate(oraclePanel, "ORCL", "2026Q3", "2026-09-09"), null);
assert.equal(observations.openingAtDate(oraclePanel, "ORCL", "2026Q3", "2026-09-10").cash.value, 36369);

const amdPanel = require("../data/research/amd-history.json").flatMap(observations.normalize);
observations.validate(amdPanel, entityIds, cutoff);
for (const quarter of engine.QUARTERS_HIST.slice(-12)) {
  const facts = observations.atDate(amdPanel.filter(row => row.quarter === quarter), "AMD", cutoff);
  assert.equal(facts.fcf.value, facts.ocf.value - facts.capex.value, `AMD ${quarter} cash flow`);
}
const amdOpening = observations.openingAtDate(amdPanel, "AMD", "2026Q3", "2026-11-03");
assert.equal(amdOpening.cash.value, 7404);
assert.equal(amdOpening.ocf.value, 1202);
assert.equal(observations.openingAtDate(amdPanel, "AMD", "2026Q3", "2026-11-02"), null);

const fs = require("node:fs");
const { normalize, validate, definitions, isDate } = require("../engine/financial_observations");
const entities = require("../data/entities.json");

const concepts = {
  revenue: "RevenueFromContractWithCustomerExcludingAssessedTax",
  grossProfit: "GrossProfit",
  operatingIncome: "OperatingIncomeLoss",
  ocf: "NetCashProvidedByUsedInOperatingActivities",
  capex: "PaymentsToAcquirePropertyPlantAndEquipment",
  cash: "CashAndCashEquivalentsAtCarryingValue",
  shortTermInvestments: "ShortTermInvestments",
  interestExp: "InterestExpense"
};
const forms = new Set(["10-Q", "10-K", "10-Q/A", "10-K/A", "20-F", "20-F/A"]);

function importCompanyFacts(document, entity, retrievalDate, firstPeriodEnd) {
  if (!entity.cik || Number(document.cik) !== Number(entity.cik)) throw new Error("Company Facts CIK does not match the entity");
  if (!isDate(retrievalDate) || !isDate(firstPeriodEnd)) throw new Error("Expected ISO dates");
  const grouped = new Map();
  const conflicts = new Set();
  for (const [metricId, tag] of Object.entries(concepts)) {
    const frequency = definitions[metricId][0];
    const facts = document.facts?.["us-gaap"]?.[tag]?.units?.USD ?? [];
    for (const fact of facts) {
      const { start, end, val, accn, filed, form } = fact;
      if (!isDate(end) || !isDate(filed) || end < firstPeriodEnd || filed > retrievalDate ||
          !forms.has(form) || !/^\d{10}-\d{2}-\d{6}$/.test(accn ?? "") || !Number.isFinite(val)) continue;
      const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
      if (frequency === "instant" ? start != null : !isDate(start) || days < 77 || days > 105) continue;
      const key = JSON.stringify([metricId, end, filed]);
      const prior = grouped.get(key);
      if (prior && (prior.value !== val || prior.start !== start)) {
        conflicts.add(key);
      } else if (!prior || accn < prior.accn) {
        grouped.set(key, { metricId, start, end, value: val, accn, filed, form, tag });
      }
    }
  }

  const byAccession = new Map();
  for (const [key, fact] of grouped) {
    if (conflicts.has(key)) continue;
    const { metricId, start, end, value, accn, filed, form, tag } = fact;
    const accession = accn.replaceAll("-", "");
    if (!byAccession.has(accn)) {
      byAccession.set(accn, {
        entityId: entity.id, currency: "USD", unit: "millions",
        source: {
          id: `sec-${accn}`,
          url: `https://www.sec.gov/Archives/edgar/data/${Number(entity.cik)}/${accession}/${accn}-index.htm`,
          document: `SEC ${form} accession ${accn}`, evidenceClass: "A",
          publicationDate: filed, retrievalDate, tableReferences: {}
        },
        periods: []
      });
    }
    const record = byAccession.get(accn);
    record.source.tableReferences[metricId] = "Inline XBRL us-gaap:" + tag;
    // Balance-sheet facts may share a period end with one discrete flow window.
    // Keep the exact tagged duration even if another metric has a different start.
    const quarter = end.slice(0, 4) + "Q" + Math.ceil(Number(end.slice(5, 7)) / 3);
    let period = record.periods.find(row => row.periodEnd === end && (row.periodStart ?? null) === (start ?? null));
    if (!period) {
      period = { quarter, fiscalPeriod: null, periodStart: start ?? null, periodEnd: end, values: {} };
      record.periods.push(period);
    }
    period.values[metricId] = value / 1e6;
  }
  const records = [...byAccession.values()].sort((a, b) => a.source.id.localeCompare(b.source.id));
  validate(records.flatMap(normalize), new Set([entity.id]), retrievalDate);
  return { records, conflicts: [...conflicts].sort() };
}

if (require.main === module) {
  const [entityId, file, retrievalDate, firstPeriodEnd] = process.argv.slice(2);
  const entity = entities.find(entry => entry.id === entityId);
  if (!entity || !file) throw new Error("Usage: node scripts/import_sec_companyfacts.cjs ENTITY_ID companyfacts.json RETRIEVAL_DATE FIRST_PERIOD_END");
  const result = importCompanyFacts(JSON.parse(fs.readFileSync(file, "utf8")), entity, retrievalDate, firstPeriodEnd);
  if (result.conflicts.length) process.stderr.write(JSON.stringify({ conflictingObservations: result.conflicts }) + "\n");
  process.stdout.write(JSON.stringify(result.records, null, 2) + "\n");
}

module.exports = { importCompanyFacts };

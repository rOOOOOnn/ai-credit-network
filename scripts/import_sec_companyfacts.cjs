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
    const cumulative = [];
    const standalone = new Set();
    for (const fact of facts) {
      const { start, end, val, accn, filed, form } = fact;
      if (!isDate(end) || !isDate(filed) || end < firstPeriodEnd || filed > retrievalDate ||
          !forms.has(form) || !/^\d{10}-\d{2}-\d{6}$/.test(accn ?? "") || !Number.isFinite(val)) continue;
      const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
      if (frequency === "instant" && start != null || frequency === "quarterly" && !isDate(start)) continue;
      if (frequency === "quarterly" && ["ocf", "capex"].includes(metricId) && days >= 77 && days <= 380) {
        cumulative.push({ start, end, val, accn, filed, form, tag });
      }
      if (frequency === "quarterly" && (days < 77 || days > 105)) continue;
      standalone.add(end + "|" + filed);
      const key = JSON.stringify([metricId, end, filed]);
      const prior = grouped.get(key);
      if (prior && (prior.value !== val || prior.start !== start)) {
        conflicts.add(key);
      } else if (!prior || accn < prior.accn) {
        grouped.set(key, { metricId, start, end, value: val, accn, filed, form, tag });
      }
    }
    for (const current of cumulative) {
      const duration = (Date.parse(current.end) - Date.parse(current.start)) / 86400000 + 1;
      if (duration <= 105 || standalone.has(current.end + "|" + current.filed)) continue;
      const candidates = cumulative.filter(prior => {
        const quarterDays = (Date.parse(current.end) - Date.parse(prior.end)) / 86400000;
        return prior.start === current.start && prior.filed <= current.filed && quarterDays >= 77 && quarterDays <= 105;
      }).sort((a, b) => b.filed.localeCompare(a.filed) || a.accn.localeCompare(b.accn));
      const prior = candidates[0];
      if (!prior || candidates.some(row => row.filed === prior.filed && (row.val !== prior.val || row.end !== prior.end))) continue;
      const start = new Date(Date.parse(prior.end) + 86400000).toISOString().slice(0, 10);
      const key = JSON.stringify([metricId, current.end, current.filed]);
      const value = current.val - prior.val;
      const existing = grouped.get(key);
      if (existing && (existing.value !== value || existing.start !== start)) {
        conflicts.add(key);
      } else if (!existing || current.accn < existing.accn) {
        grouped.set(key, { ...current, metricId, start, value,
          calculation: { method: "difference-of-year-to-date",
            current: { accession: current.accn, periodStart: current.start, periodEnd: current.end, publicationDate: current.filed, value: current.val },
            prior: { accession: prior.accn, periodStart: prior.start, periodEnd: prior.end, publicationDate: prior.filed, value: prior.val },
            currency: "USD", unit: "dollars" } });
      }
    }
  }

  const byAccession = new Map();
  for (const [key, fact] of grouped) {
    if (conflicts.has(key)) continue;
    const { metricId, start, end, value, accn, filed, form, tag, calculation } = fact;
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
    if (calculation) (period.calculations ??= {})[metricId] = calculation;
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

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AICreditObservations = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const definitions = {
    revenue: ["quarterly", "Income statements", "Total revenue"],
    grossProfit: ["quarterly", "Income statements", "Revenue less cost of revenue"],
    interestExp: ["quarterly", "Income statements", "Reported interest expense"],
    operatingIncome: ["quarterly", "Income statements", "Operating income"],
    ocf: ["quarterly", "Cash flow statements", "Net cash from operations"],
    capex: ["quarterly", "Cash flow statements", "Cash purchases of property and equipment, including bundled asset purchases where disclosed (positive cash spending)"],
    cash: ["instant", "Balance sheets", "Cash and cash equivalents"],
    debt: ["instant", "Balance sheets", "Current and noncurrent borrowings, on the disclosed carrying-value basis"],
    shortTermInvestments: ["instant", "Balance sheets", "Short-term investments"],
    fcf: ["quarterly", "Cash flow statements", "Net cash from operations less cash additions to property and equipment"]
  };

  function isDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value);
    return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
  }

  function normalize({ source, entityId, currency, unit, periods }) {
    return periods.flatMap(({ quarter, fiscalPeriod, periodStart, periodEnd, values, calculations }) => {
      const metrics = { ...values };
      if (Number.isFinite(values.ocf) && Number.isFinite(values.capex)) {
        metrics.fcf = Math.round((values.ocf - values.capex) * 1e6) / 1e6;
      }
      return Object.entries(metrics).map(([metricId, value]) => {
        if (!Object.hasOwn(definitions, metricId)) throw new Error("Unknown metric: " + metricId);
        const [frequency, defaultTable, definition] = definitions[metricId];
        const tableReference = source.tableReferences?.[metricId] ?? defaultTable;
        return {
          entityId, metricId, value, currency, unit, quarter, fiscalPeriod,
          periodStart: frequency === "instant" ? null : periodStart, periodEnd, frequency,
          publicationDate: source.publicationDate, retrievalDate: source.retrievalDate,
          sourceId: source.id, sourceUrl: source.url, sourceDocument: source.document,
          tableReference, evidenceClass: source.evidenceClass, extractionConfidence: "high",
          consolidation: "consolidated", definition,
          ...(calculations?.[metricId] ? { calculation: calculations[metricId] } : {}), derivedFrom: metricId === "fcf" ? ["ocf", "capex"] : []
        };
      });
    });
  }

  function validate(rows, entityIds, cutoff) {
    if (!isDate(cutoff)) throw new Error("Invalid validation cutoff");
    const seen = new Set();
    for (const row of rows) {
      const fail = reason => { throw new Error([row.entityId, row.metricId, row.quarter, reason].join(" ")); };
      if (!entityIds.has(row.entityId) || !Object.hasOwn(definitions, row.metricId)) fail("unknown entity or metric");
      if (!Number.isFinite(row.value) || row.currency !== "USD" || row.unit !== "millions") fail("invalid value, currency or unit");
      if (row.metricId === "capex" && row.value < 0) fail("CapEx must be a positive outflow");
      if (![row.periodEnd, row.publicationDate, row.retrievalDate].every(isDate) ||
          row.periodEnd > row.publicationDate || row.publicationDate > row.retrievalDate ||
          row.retrievalDate > cutoff) fail("invalid disclosure dates");
      const calendarQuarter = row.periodEnd.slice(0, 4) + "Q" + Math.ceil(Number(row.periodEnd.slice(5, 7)) / 3);
      const [frequency, , definition] = definitions[row.metricId];
      if (row.quarter !== calendarQuarter || row.frequency !== frequency) fail("invalid reporting period");
      if (frequency === "instant") {
        if (row.periodStart !== null) fail("balance must be an instant");
      } else {
        const days = (Date.parse(row.periodEnd) - Date.parse(row.periodStart)) / 86400000 + 1;
        if (!isDate(row.periodStart) || days < 77 || days > 105) fail("expected a discrete fiscal quarter");
      }
      if (row.consolidation !== "consolidated" || row.definition !== definition ||
          typeof row.tableReference !== "string" || !row.tableReference.trim()) fail("inconsistent accounting definition");
      if (!row.sourceId || !row.sourceDocument || !/^[A-E]$/.test(row.evidenceClass) ||
          !["high", "medium", "low"].includes(row.extractionConfidence) ||
          !/^https:\/\//.test(row.sourceUrl ?? "")) fail("invalid source reference");
      if (row.calculation != null) {
        const { method, current, prior, currency, unit } = row.calculation;
        const validInput = input => input && [input.periodStart, input.periodEnd, input.publicationDate].every(isDate) &&
          input.periodStart <= input.periodEnd && input.periodEnd <= input.publicationDate &&
          /^\d{10}-\d{2}-\d{6}$/.test(input.accession) && Number.isFinite(input.value);
        if (method !== "difference-of-year-to-date" || !["ocf", "capex"].includes(row.metricId) ||
            currency !== row.currency || unit !== "dollars" || !validInput(current) || !validInput(prior) ||
            current.periodStart !== prior.periodStart || current.periodEnd !== row.periodEnd ||
            Date.parse(row.periodStart) - Date.parse(prior.periodEnd) !== 86400000 ||
            current.publicationDate !== row.publicationDate || prior.publicationDate > current.publicationDate ||
            row.sourceId !== "sec-" + current.accession || row.value !== (current.value - prior.value) / 1e6) {
          fail("invalid year-to-date calculation evidence");
        }
      }
      const key = JSON.stringify([row.entityId, row.metricId, row.periodEnd, row.publicationDate]);
      if (seen.has(key)) fail("duplicate observation");
      seen.add(key);
    }
  }

  function atDate(rows, entityId, cutoff) {
    if (!isDate(cutoff)) throw new Error("Invalid observation date");
    const latest = {};
    for (const row of rows) {
      if (row.entityId !== entityId || !Object.hasOwn(definitions, row.metricId) ||
          !/^[A-D]$/.test(row.evidenceClass) || !isDate(row.publicationDate) || !isDate(row.periodEnd) ||
          row.periodEnd > row.publicationDate || row.publicationDate > cutoff) continue;
      const prior = latest[row.metricId];
      if (!prior || row.periodEnd > prior.periodEnd ||
          (row.periodEnd === prior.periodEnd && row.publicationDate > prior.publicationDate)) latest[row.metricId] = row;
    }
    return latest;
  }

  function openingAtDate(rows, entityId, quarter, cutoff) {
    const eligible = rows.filter(row => row.quarter === quarter && /^[AC]$/.test(row.evidenceClass) &&
      row.currency === "USD" && row.unit === "millions" && row.consolidation === "consolidated" &&
      Number.isFinite(row.value));
    const dates = [...new Set(eligible.filter(row => row.entityId === entityId).map(row => row.periodEnd))].sort().reverse();
    for (const periodEnd of dates) {
      const snapshot = atDate(eligible.filter(row => row.periodEnd === periodEnd), entityId, cutoff);
      const { cash, revenue, ocf } = snapshot;
      if (!cash || !revenue || !ocf || !isDate(revenue.periodStart) || revenue.periodStart !== ocf.periodStart ||
          cash.value < 0 || revenue.value <= 0) continue;
      return { cash, revenue, ocf };
    }
    return null;
  }

  return { normalize, validate, atDate, openingAtDate, definitions, isDate };
});

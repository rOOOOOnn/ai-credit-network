const { writeFileSync } = require("node:fs");
const path = require("node:path");
const entities = require("../data/entities.json");
const concentrationFields = new Set(["customerConcentration", "customerConcentrationExclusiveUpperBound"]);
const cashFlowFields = new Set(["ocf", "capex", "fcf"]);

function snapshotCashFlowSources(bridge, quarter, key, value) {
  if (bridge?.quarter !== quarter || !cashFlowFields.has(key)) return [];
  const { direct, nineMonths, sixMonths } = bridge;
  const ocf = direct?.ocf ?? (nineMonths.ocf - sixMonths.ocf);
  const capex = direct ? direct.capex + (direct.capitalizedSoftware ?? 0) : nineMonths.capex - sixMonths.capex;
  const amounts = { ocf, capex, fcf: ocf - capex };
  if (Math.abs(amounts[key] - value) > 0.0000005) return [];
  return (direct ? [direct.sourceUrl] : [nineMonths.sourceUrl, sixMonths.sourceUrl]).filter(url => url?.startsWith("https://"));
}

const fields = [
  ["Revenue", "revenue"], ["OCF", "ocf"], ["FCF", "fcf"], ["CapEx", "capex"],
  ["Cash", "cash"], ["Debt", "debt"], ["Current debt", "shortTermDebt"],
  ["Noncurrent debt", "longTermDebt"], ["Payables", "accountsPayable"],
  ["Payables and accrued liabilities", "accountsPayableAndAccruedLiabilities"],
  ["Lease liabilities", "leaseLiab"], ["Operating lease liability", "operatingLeaseLiability"],
  ["Finance lease liability", "financeLeaseLiability"], ["Noncurrent lease liability", "noncurrentLeaseLiability"],
  ["Noncurrent operating lease liability", "noncurrentOperatingLeaseLiability"],
  ["Uncommenced leases", "offBalanceLeases"], ["Interest input", "interestExp"],
  ["Reported gross interest expense", "reportedGrossInterestExpense"],
  ["Reported net interest expense", "reportedNetInterestExpense"],
  ["Cash interest paid", "reportedCashInterestPaid"],
  ["Debt maturities", "debtMaturity"], ["RPO", "rpo"],
  ["Customer concentration", "customerConcentration"],
  ["Individual customer concentration upper bound (exclusive)", "customerConcentrationExclusiveUpperBound"],
  ["GPU purchases", "gpuPurchases"], ["GPU fleet age", "gpuFleetAge"], ["Replacement CapEx", "replacementCapex"],
  ["Financing commitments", "financingCommitments"], ["Undrawn credit", "undrawnCredit"],
  ["Net receivables", "ar"], ["Restricted cash", "restrictedCash"],
  ["Reported guarantee maximum", "offBalanceGuarantees"],
  ["Separate cloud service commitments", "separateCloudServiceCommitments"],
  ["Borrowing principal", "borrowingPrincipal"], ["Reported borrowing principal", "reportedBorrowingPrincipal"],
  ["Recourse principal", "recoursePrincipal"], ["Non-recourse principal", "nonRecoursePrincipal"],
  ["Instrument commitment", "facilityCommitment"], ["Instrument principal outstanding", "principalOutstanding"],
  ["Commenced lease maturities", "commencedLeaseMaturities"]
];

function renderFieldCoverage(rows) {
  const headers = ["Entity", "Calendar bucket", "Fiscal period end", "Disclosure", "Default record source", ...fields.map(([label]) => label)];
  const row = cells => "| " + cells.join(" | ") + " |";
  const titles = ["# Audit 4 historical field coverage", "",
    "Cells show the latest historical snapshot in USD billions, except customer concentration (percent) and GPU fleet age (years).",
    "Each populated cell shows its repository classification. A source link within a cell applies to that field. An em dash means the snapshot field is absent or null.",
    "The source column identifies the row's source pointer or a general entity pointer. Presence of a value or source pointer does not certify the underlying disclosure.",
    "Forecast-side disclosures, source verification and scope limitations are tracked in the [entity source register](audit4_entity_source_register.md) and [audit report](audit4_remediation_report.md).",
    "To regenerate, run `node scripts/render_audit4_field_coverage.cjs`.", ""];
  let populated = 0;
  let fieldPointers = 0;
  let recordPointers = 0;
  let entityPointers = 0;
  const actualWithoutFieldPointer = new Map(fields.map(([label, key]) => [key, { label, entities: [] }]));
  const body = rows.map(entity => {
    const quarter = Object.keys(entity.financials ?? {}).sort().at(-1);
    const record = entity.financials?.[quarter];
    const sourceUrl = record?.sourceUrl ?? entity.sourceUrl;
    const source = sourceUrl?.startsWith("https://")
      ? "[" + (record?.sourceUrl ? "Record pointer" : "Entity pointer") + "](" + sourceUrl + ")" : "—";
    const cells = fields.map(([, key]) => {
      const value = record?.[key];
      if (value == null) return "—";
      const classification = record[key + "DataType"] ?? record.dataType ?? "Unclassified";
      const display = typeof value === "object" ? "Structured"
        : concentrationFields.has(key) && typeof value === "number" ? Number((value * 100).toFixed(2)) + "%"
        : String(value).replaceAll("|", "\\|");
      const basis = record[key + "Basis"];
      const explicitSource = record[key + "SourceUrl"];
      const fieldSources = explicitSource?.startsWith("https://") ? [explicitSource]
        : snapshotCashFlowSources(entity.audit4CashFlowBridge, quarter, key, value);
      if (classification === "Actual" && fieldSources.length === 0) {
        actualWithoutFieldPointer.get(key).entities.push(entity.id);
      }
      populated++;
      if (fieldSources.length) fieldPointers++;
      else if (record?.sourceUrl?.startsWith("https://")) recordPointers++;
      else if (entity.sourceUrl?.startsWith("https://")) entityPointers++;
      return display + " · " + classification + (basis ? " (" + basis.replaceAll("|", "\\|") + ")" : "") +
        fieldSources.map((url, index) => " [" + (fieldSources.length === 1 ? "Source" : "Source " + (index + 1)) + "](" + url + ")").join("");
    });
    return row([entity.id, quarter ?? "—", record?.periodEnd ?? "—", record?.disclosedDate ?? "—", source, ...cells]);
  });
  const coverage = [
    "| Evidence pointer scope | Latest-snapshot fields |",
    "| --- | ---: |",
    row(["Field-specific pointer", fieldPointers]),
    row(["Record pointer only", recordPointers]),
    row(["Entity pointer only", entityPointers]),
    row(["Populated without HTTPS pointer", populated - fieldPointers - recordPointers - entityPointers]),
    row(["Absent or null", rows.length * fields.length - populated]),
    "",
    "Pointer counts measure traceability. Field confirmation additionally requires checking the period, reporting entity, definition and amount against the cited disclosure.",
    ""
  ];
  const remainingHeaders = ["Historical field", "Count", "Entities"];
  const remainingRows = [...actualWithoutFieldPointer.values()].filter(entry => entry.entities.length)
    .sort((left, right) => right.entities.length - left.entities.length)
    .map(({ label, entities }) => row([label, entities.length, entities.join(", ")]));
  const bridgeHeaders = ["Entity", "Calendar bucket", "Nine-month OCF / CapEx",
    "Six-month OCF / CapEx", "Quarter OCF / CapEx / FCF", "Filing evidence"];
  const bridgeRows = rows.filter(entity => entity.audit4CashFlowBridge?.nineMonths)
    .map(entity => {
      const { quarter, nineMonths, sixMonths, direct } = entity.audit4CashFlowBridge;
      const ocf = nineMonths.ocf - sixMonths.ocf;
      const capex = nineMonths.capex - sixMonths.capex;
      const amounts = values => values.map(value => Number(value.toFixed(6))).join(" / ");
      const sources = [
        "[Nine months](" + nineMonths.sourceUrl + ")",
        "[Six months](" + sixMonths.sourceUrl + ")"
      ];
      if (direct) sources.push("[Direct quarterly disclosure used in model](" + direct.sourceUrl + ")");
      return row([entity.id, quarter, amounts([nineMonths.ocf, nineMonths.capex]),
        amounts([sixMonths.ocf, sixMonths.capex]), amounts([ocf, capex, ocf - capex]), sources.join(", ")]);
    });
  const debtHeaders = ["Entity", "As of", "Series", "Outstanding face value ($B)", "Maturity years", "Source"];
  const debtRows = rows.filter(entity => entity.audit4DebtSeries).flatMap(entity => {
    const { asOf, sourceUrl, series } = entity.audit4DebtSeries;
    return series.map(({ name, principal, maturityYears }) =>
      row([entity.id, asOf, name, principal, maturityYears?.join("–") ?? "—", "[Debt note](" + sourceUrl + ")"]));
  });
  return [...titles, ...coverage, row(headers), row(headers.map(() => "---")), ...body, "",
    "## Actual values without a field-level source link", "",
    "This list identifies populated fields labeled Actual that use general provenance or lack a source link. Some can be reconciled using the report or paired-filing tables below.", "",
    ...(remainingRows.length
      ? [row(remainingHeaders), row(remainingHeaders.map(() => "---")), ...remainingRows]
      : ["Every populated field labeled Actual has a field-level source link."]), "",
    "## Quarterly cash flow computed from cumulative filings", "",
    "Quarterly OCF and cash CapEx are nine-month amounts less six-month amounts. FCF is the resulting OCF less CapEx. The model uses the direct quarterly disclosure where indicated.", "",
    row(bridgeHeaders), row(bridgeHeaders.map(() => "---")), ...bridgeRows, "",
    "## Debt by disclosed series", "",
    "Face values use reporting-date USD equivalents. The maturity ranges describe each series. Quarterly principal allocations require instrument-level schedules.", "",
    row(debtHeaders), row(debtHeaders.map(() => "---")), ...debtRows, "",
    "## Contract evidence", "",
    "The historical field matrix covers financial snapshots. Contract floors, cancellation rights and CapEx breakdowns are separately versioned in the JSON/CSV metadata and discussed in the [contract report](contractual_obligation_risk_report.md).",
    ""].join("\n");
}

if (require.main === module) {
  writeFileSync(path.resolve(__dirname, "../docs/audit4_field_coverage.md"), renderFieldCoverage(entities), "utf8");
}
module.exports = { renderFieldCoverage };

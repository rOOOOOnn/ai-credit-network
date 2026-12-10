const fs = require("node:fs");
const path = require("node:path");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");
const financingDisclosures = require("../data/financing_disclosures.json");
const researchDirectory = path.join(__dirname, "../data/research");
const raw = fs.readdirSync(researchDirectory).filter(file => file.endsWith(".json")).sort()
  .flatMap(file => JSON.parse(fs.readFileSync(path.join(researchDirectory, file), "utf8")));
const { normalize, validate, definitions, isDate } = require("../engine/financial_observations");
const { DEBT_TX_TYPES, OPERATIONAL_TX_TYPES, QUARTERS_HIST } = require("../engine/contagion_engine");

const rows = raw.flatMap(normalize);
const today = new Date().toISOString().slice(0, 10);
validate(rows, new Set(entities.map(entity => entity.id)), today);
const [option, cutoff, ...extra] = process.argv.slice(2);
if (option != null && (option !== "--as-of" || !isDate(cutoff) || cutoff > today || extra.length)) {
  throw new Error("Usage: node scripts/build_v1_coverage.cjs [--as-of YYYY-MM-DD]");
}
const asOf = cutoff ?? today;
const availableRows = rows.filter(row => row.publicationDate <= asOf);
const periods = observations => [...new Set(observations.map(row => row.quarter))].sort();
const metrics = [...Object.keys(definitions), "ebitda", "depreciation", "liquidity", "debtMaturity"];
const target = QUARTERS_HIST.slice(-12);
const coverage = entities.map(entity => ({
  entityId: entity.id,
  baselineSnapshotCounts: Object.values(entity.financials ?? {}).reduce((counts, snapshot) => {
    const classification = snapshot.dataType ?? "Unclassified";
    counts[classification] = (counts[classification] ?? 0) + 1;
    return counts;
  }, {}),
  metrics: Object.fromEntries(metrics.map(metricId => {
    const matching = availableRows.filter(row => row.entityId === entity.id && row.metricId === metricId);
    const observed = matching.filter(row => row.evidenceClass !== "E");
    return [metricId, {
      observedPeriods: periods(observed),
      scenarioPeriods: periods(matching.filter(row => row.evidenceClass === "E")),
      missingTargetPeriods: target.filter(quarter => !observed.some(row => row.quarter === quarter)),
      evidenceClasses: [...new Set(observed.map(row => row.evidenceClass))],
      baselineEstimatedPeriods: Object.entries(entity.financials ?? {}).filter(([, snapshot]) =>
        snapshot[metricId] != null && ["Estimated", "Assumption"].includes(snapshot[metricId + "DataType"] ?? snapshot.dataType))
        .map(([quarter]) => quarter).sort()
    }];
  }))
}));

const facilities = [...transactions, ...entities.flatMap(entity => entity.audit4Facilities ?? [])]
  .filter(tx => DEBT_TX_TYPES.includes(tx.type))
  .map(tx => ({
    id: tx.id, borrowerId: tx.receiver, legalBorrowers: tx.principalSchedule?.legalBorrowers ??
      (tx.legalBorrower ? [tx.legalBorrower] : []),
    modeledFundingNode: tx.payer ?? null, lenderDescription: tx.actualLender ?? null,
    bilateralAllocationVerified: tx.lenderAllocationVerified === true,
    currency: tx.currency ?? null, amountUnit: tx.currency === "USD" ? "billions" : null,
    facilityType: tx.facilityKind ?? tx.type, commitment: tx.totalCommitment ?? null,
    drawnToDate: tx.amountDrawn ?? null, principalOutstanding: tx.principalOutstanding ?? null,
    principalAsOfQuarter: tx.principalAsOfQuarter ?? null, undrawnCommitment: tx.remainingCommitment ?? null,
    rateDescription: tx.interestRate ?? null, floatingRate: tx.isFloatingRate ?? null,
    reportedCashCoupon: tx.reportedCashCoupon ?? null, reportedEffectiveInterestRate: tx.reportedEffectiveInterestRate ?? null,
    maturityDate: tx.maturityDate ?? null, commitmentTerminationDate: tx.commitmentTerminationDate ?? null,
    amortization: tx.reportedAmortizationTerms ?? null, principalSchedule: tx.principalSchedule ?? null,
    amortizationMonths: tx.reportedAmortizationMonths ?? null,
    seniority: tx.seniority ?? null, collateral: tx.collateral ?? null, guarantees: tx.guarantor ?? null,
    covenants: tx.covenants ?? null, refinancingStatus: tx.refinancingStatus ?? null,
    reportedRefinancing: tx.reportedRefinancing ?? null,
    sourceUrl: tx.sourceUrl ?? null, sourceDocument: tx.sourceDoc ?? null,
    announcementDate: tx.announcedDate ?? null, exposureBasis: tx.exposureBasis ?? null,
    guaranteeTermsSourceUrl: tx.guaranteeTermsSourceUrl ?? null,
    baselineStatus: tx.status ?? null, baselineConfidence: tx.confidence ?? null,
    supersedesFacilityIds: tx.supersedesFacilityIds ?? []
  }));
const fundingNodes = [...new Set(facilities.map(facility => facility.modeledFundingNode).filter(id => id != null))].sort().map(entityId => {
  const entity = entities.find(entry => entry.id === entityId);
  const exposures = facilities.filter(facility => facility.modeledFundingNode === entityId);
  return {
    entityId, sector: entity?.sector ?? null, modeledFacilityIds: exposures.map(facility => facility.id),
    verifiedBilateralFacilityIds: exposures.filter(facility => facility.bilateralAllocationVerified).map(facility => facility.id),
    fundLeverage: null, availableCapital: null, fundingSources: null
  };
});
const relationships = transactions.filter(tx => OPERATIONAL_TX_TYPES.includes(tx.type)).map(tx => ({
  id: tx.id, customerId: tx.payer, supplierId: tx.receiver, relationshipType: tx.type,
  announcedDate: tx.announcedDate ?? null, modeledStartQuarter: tx.startQ ?? null, modeledEndQuarter: tx.endQ ?? null,
  legalStatus: tx.contractTerms?.legalStatus ?? null, obligationClass: tx.contractTerms?.obligationClass ?? null,
  minimumPayment: tx.contractTerms?.minimumPayment ?? null, currency: tx.currency ?? null,
  terminationAllowed: tx.contractTerms?.cancellationAllowed ?? null,
  terminationPenalty: tx.contractTerms?.cancellationPenalty ?? null,
  contractedCapacityMW: tx.type === "Power Purchase Agreement" && tx.contractTerms?.legalStatus === "executed"
    ? tx.capacityMW ?? null : null,
  sourceUrl: tx.contractTerms?.sourceUrl ?? tx.sourceUrl ?? null,
  evidenceStatus: tx.contractTerms?.evidenceStatus ?? null,
  contractTerms: tx.contractTerms ?? null,
  modeledSubstitution: {
    availability: tx.substitutionAvailability ?? null, switchingTimeWeeks: tx.switchingTimeWeeks ?? null,
    replacementCostPremium: tx.replacementCostPremium ?? null
  }
}));
const customerCashDisclosures = entities.filter(entity => entity.audit4CustomerCashEvidence).map(entity => ({
  supplierId: entity.id, disclosures: entity.audit4CustomerCashEvidence
}));
const hardwareDisclosures = entities.filter(entity => entity.audit4HardwareDisclosure).map(entity => ({
  entityId: entity.id, accountingAndFleetDisclosures: entity.audit4HardwareDisclosure,
  perModelDeployedUnits: null, perModelAcquisitionCost: null, site: null,
  facilityId: null, utilization: null, energizedCapacityMW: null
}));
const knownEntities = new Set(entities.map(entity => entity.id));
const seenDisclosures = new Set();
const facilitiesById = new Map(facilities.map(facility => [facility.id, facility]));
const finance = financingDisclosures.map(row => {
  if (seenDisclosures.has(row.id) || !knownEntities.has(row.entityId) ||
      !isDate(row.publicationDate) || !isDate(row.retrievalDate) || row.publicationDate > row.retrievalDate ||
      (row.effectiveDate != null && (!isDate(row.effectiveDate) || row.effectiveDate > row.publicationDate)) ||
      (row.relatedFacilityId != null && facilitiesById.get(row.relatedFacilityId)?.borrowerId !== row.entityId) ||
      !row.sourceUrl.startsWith("https://") || !/^[A-D]$/.test(row.evidenceClass)) {
    throw new Error("Invalid financing disclosure: " + row.id);
  }
  seenDisclosures.add(row.id);
  if (row.kind !== "equity_issuance") return row;
  const grossIssuerProceeds = (row.sharesIssuedByCompany + row.concurrentPrivatePlacementShares) * row.pricePerShareUsd / 1e6;
  return { ...row, grossIssuerProceeds };
});
// Keep historical disclosures distinct from the modeled relationship inventory.
const contractDisclosures = relationships.flatMap(relationship => {
  const terms = relationship.contractTerms;
  if (terms?.evidenceStatus !== "Disclosed" || !isDate(terms.disclosedAt) ||
      terms.disclosedAt > asOf || !terms.sourceUrl?.startsWith("https://")) return [];
  return [{
    id: relationship.id, customerId: relationship.customerId, supplierId: relationship.supplierId,
    relationshipType: relationship.relationshipType, publicationDate: terms.disclosedAt, sourceUrl: terms.sourceUrl,
    legalStatus: terms.legalStatus, obligationClass: terms.obligationClass,
    minimumPayment: terms.minimumPayment, minimumPaymentPeriod: terms.minimumPaymentPeriod ?? null,
    amountUnit: relationship.currency === "USD" ? "billions" : null, currency: relationship.currency,
    terminationAllowed: terms.cancellationAllowed, terminationPenalty: terms.cancellationPenalty,
    cancellationException: terms.cancellationException ?? null,
    fieldEvidence: {
      legalStatus: terms.fieldEvidence?.legalStatus ?? null,
      obligationClass: terms.fieldEvidence?.obligationClass ?? null,
      minimumPayment: terms.fieldEvidence?.minimumPayment ?? null
    }
  }];
});
const underlyingContracts = new Map();
for (const row of finance) {
  const contract = row.underlyingContract;
  if (!contract) continue;
  if (!knownEntities.has(contract.customerId) || !isDate(contract.agreementDate) ||
      !isDate(contract.publicationDate) || contract.agreementDate > contract.publicationDate ||
      contract.publicationDate > row.publicationDate || !contract.sourceUrl?.startsWith("https://")) {
    throw new Error("Invalid underlying contract disclosure: " + row.id);
  }
  if (contract.publicationDate > asOf) continue;
  const id = [contract.customerId, row.entityId, contract.agreementDate].join("-");
  const record = { id, supplierId: row.entityId, currency: row.currency, amountUnit: row.unit, ...contract };
  if (underlyingContracts.has(id) && JSON.stringify(underlyingContracts.get(id)) !== JSON.stringify(record)) {
    throw new Error("Conflicting underlying contract disclosure: " + id);
  }
  underlyingContracts.set(id, record);
}
contractDisclosures.push(...underlyingContracts.values());
contractDisclosures.sort((left, right) => left.publicationDate.localeCompare(right.publicationDate) || left.id.localeCompare(right.id));
const debtMaturityDisclosures = entities.flatMap(entity =>
  Object.values(entity.financials ?? {}).flatMap(snapshot => {
    const { debtMaturity, debtMaturityBasis, debtMaturitySourceUrl, periodEnd, disclosedDate } = snapshot;
    if (!debtMaturityBasis || !debtMaturitySourceUrl?.startsWith("https://") ||
        !isDate(periodEnd) || !isDate(disclosedDate) || periodEnd > disclosedDate ||
        disclosedDate > asOf) return [];
    const amounts = Object.values(debtMaturity ?? {});
    if (!amounts.length || amounts.some(amount => !Number.isFinite(amount) || amount < 0)) {
      throw new Error("Invalid disclosed debt maturity schedule: " + entity.id);
    }
    return [{ entityId: entity.id, periodEnd, publicationDate: disclosedDate, currency: "USD", unit: "billions",
      basis: debtMaturityBasis, sourceUrl: debtMaturitySourceUrl, principalByPeriod: debtMaturity }];
  }));
const output = {
  normalizedCatalogAsOf: asOf, targetQuarters: target,
  inventoryBasis: {
    pointInTime: ["sources", "observations", "financingDisclosures", "contractDisclosures", "debtMaturityDisclosures", "coverage.metrics.observedPeriods",
      "coverage.metrics.scenarioPeriods", "coverage.metrics.evidenceClasses", "coverage.metrics.missingTargetPeriods"],
    repositoryBaseline: ["facilities", "fundingNodes", "relationships", "hardwareDisclosures",
      "customerCashDisclosures", "coverage.baselineSnapshotCounts", "coverage.metrics.baselineEstimatedPeriods"]
  },
  sources: raw.filter(record => record.source.publicationDate <= asOf).map(record => record.source),
  observations: availableRows,
  coverage, facilities, fundingNodes, relationships, customerCashDisclosures, hardwareDisclosures,
  contractDisclosures, debtMaturityDisclosures,
  financingDisclosures: finance.filter(row => row.publicationDate <= asOf)
};
process.stdout.write(JSON.stringify(output, null, 2) + "\n");

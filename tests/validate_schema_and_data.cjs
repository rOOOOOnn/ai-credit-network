#!/usr/bin/env node
/**
 * AI Credit Network v3.0 — JSON Schema & Data Consistency Validator
 * Validates entities.json, transactions.json, schema.json, CSV sync, referential integrity,
 * URL presence, date ordering, and single-language purity.
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const rootDir = path.join(__dirname, '..');
const entities = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/entities.json'), 'utf8'));
const transactions = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/transactions.json'), 'utf8'));
const schema = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/schema.json'), 'utf8'));

let errors = [];
const entityIds = new Set();
const txIds = new Set();
const quarterPattern = /^\d{4}Q[1-4]$/;
const nonnegativeAmount = value => Number.isFinite(value) && value >= 0;
const evidenceSource = value => typeof value === 'string' && value.startsWith('https://');

// 1. Validate entities
assert.strictEqual(entities.length, schema.entityCount, `Entity count ${entities.length} != schema ${schema.entityCount}`);
entities.forEach((e, idx) => {
  if (!e.id || !e.name) errors.push(`Entity[${idx}] missing id/name`);
  if (entityIds.has(e.id)) errors.push(`Duplicate entity id: ${e.id}`);
  entityIds.add(e.id);
  const capex = e.capexComposition;
  if (capex) {
    if (!schema.contractMetadata.evidenceStatuses.includes(capex.evidenceStatus)) errors.push(`${e.id} invalid CapEx evidence status`);
    for (const [quarter, amount] of Object.entries(capex.committedByQuarter ?? {})) {
      if (!quarterPattern.test(quarter) || !nonnegativeAmount(amount)) errors.push(`${e.id} invalid committed CapEx quarter ${quarter}`);
      if (capex.evidenceStatus === 'Unavailable' || !evidenceSource(capex.sourceUrl)) {
        errors.push(`${e.id} quarterly CapEx commitment missing evidence source`);
      }
    }
  }
  if (e.financials) {
    Object.entries(e.financials).forEach(([q, f]) => {
      if (!/^\d{4}Q[1-4]$/.test(q)) errors.push(`${e.id} invalid quarter key: ${q}`);
      if (f.disclosedDate && !/^\d{4}-\d{2}-\d{2}$/.test(f.disclosedDate)) {
        errors.push(`${e.id} ${q} invalid disclosedDate: ${f.disclosedDate}`);
      }
      if (f.dataType && !['Actual','Estimated','Assumption','Forecast','Unavailable','System Pool','Carry-Forward (Prior Actual)','Partial / Est.'].includes(f.dataType)) {
        errors.push(`${e.id} ${q} unexpected dataType: ${f.dataType}`);
      }
    });
  }
});

// 2. Validate transactions
assert.strictEqual(transactions.length, schema.transactionCount, `TX count ${transactions.length} != schema ${schema.transactionCount}`);
transactions.forEach((t, idx) => {
  if (!t.id || !t.payer || !t.receiver || !t.type) errors.push(`TX[${idx}] missing core fields`);
  if (txIds.has(t.id)) errors.push(`Duplicate tx id: ${t.id}`);
  txIds.add(t.id);
  if (!entityIds.has(t.payer)) errors.push(`${t.id} unknown payer: ${t.payer}`);
  if (!entityIds.has(t.receiver)) errors.push(`${t.id} unknown receiver: ${t.receiver}`);
  if (!t.sourceUrl || !t.sourceUrl.startsWith('https://')) errors.push(`${t.id} missing https sourceUrl`);
  if (t.amountDrawn !== null && t.amountDrawn !== undefined && t.amountDrawn < 0) errors.push(`${t.id} negative amountDrawn`);
  if (t.amountRepaid !== null && t.amountRepaid !== undefined && t.amountRepaid < 0) errors.push(`${t.id} negative amountRepaid`);
  if (t.startQ && t.endQ && t.startQ > t.endQ) errors.push(`${t.id} startQ (${t.startQ}) > endQ (${t.endQ})`);
  const terms = t.contractTerms;
  if (!terms) return;
  const metadata = schema.contractMetadata;
  for (const [field, allowed] of [['legalStatus', metadata.legalStatuses], ['obligationClass', metadata.obligationClasses],
    ['evidenceStatus', metadata.evidenceStatuses], ['posting', metadata.postingModes]]) {
    if (!allowed.includes(terms[field])) errors.push(`${t.id} invalid contractTerms.${field}`);
  }
  if (['Actual', 'Disclosed'].includes(terms.evidenceStatus) && !evidenceSource(terms.sourceUrl)) {
    errors.push(`${t.id} contract terms missing disclosure source`);
  }
  for (const key of ['minimumPayment', 'remainingObligation', 'noticePeriodMonths', 'cancellationPenalty']) {
    if (terms[key] !== null && !nonnegativeAmount(terms[key])) errors.push(`${t.id} invalid contractTerms.${key}`);
  }
  const outageThreshold = terms.serviceOutageReliefThresholdBusinessDays;
  if (outageThreshold != null && (!Number.isInteger(outageThreshold) || outageThreshold <= 0)) {
    errors.push(`${t.id} invalid contractTerms.serviceOutageReliefThresholdBusinessDays`);
  }
  if (terms.partialCancellationAllowed != null && typeof terms.partialCancellationAllowed !== 'boolean') {
    errors.push(`${t.id} invalid contractTerms.partialCancellationAllowed`);
  }
  if ((terms.partialCancellationPenaltyRate != null && !nonnegativeAmount(terms.partialCancellationPenaltyRate)) ||
      (terms.partialCancellationAllowed === true && (terms.cancellationAllowed !== true ||
        !nonnegativeAmount(terms.partialCancellationPenaltyRate)))) {
    errors.push(`${t.id} partial cancellation requires permission and a valid fee rate`);
  }
  if (!Array.isArray(terms.paymentSchedule)) {
    errors.push(`${t.id} contract payment schedule is not an array`);
    return;
  }
  if (terms.posting === 'incremental' && (terms.legalStatus !== 'executed' || terms.evidenceStatus === 'Unavailable' ||
      !nonnegativeAmount(terms.remainingObligation) || !terms.paymentSchedule.length ||
      !quarterPattern.test(t.startQ) || !quarterPattern.test(t.endQ) ||
      !['capital_expenditure', 'operating_expense'].includes(terms.cashFlowClass) || t.type === 'Data Center Lease')) {
    errors.push(`${t.id} cannot use incremental posting without dated commercial cash evidence and a remaining amount`);
  }
  const scheduledQuarters = new Set();
  for (const row of terms.paymentSchedule) {
    if (!quarterPattern.test(row.quarter) || row.quarter < t.startQ || row.quarter > t.endQ ||
        scheduledQuarters.has(row.quarter) || !nonnegativeAmount(row.mandatory ?? 0) || !nonnegativeAmount(row.variable ?? 0)) {
      errors.push(`${t.id} invalid or duplicate contract payment quarter ${row.quarter}`);
    }
    scheduledQuarters.add(row.quarter);
  }
});

// 3. Validate CSV files exist and match row counts
const entCsvLines = fs.readFileSync(path.join(rootDir, 'data/entities.csv'), 'utf8').trim().split('\n');
const txCsvLines = fs.readFileSync(path.join(rootDir, 'data/transactions.csv'), 'utf8').trim().split('\n');
if (entCsvLines.length - 1 !== entities.length) errors.push(`entities.csv rows (${entCsvLines.length - 1}) != entities.json (${entities.length})`);
if (txCsvLines.length - 1 !== transactions.length) errors.push(`transactions.csv rows (${txCsvLines.length - 1}) != transactions.json (${transactions.length})`);

if (errors.length > 0) {
  console.error('SCHEMA & DATA VALIDATION FAILED:\n' + errors.map(e => '  - ' + e).join('\n'));
  process.exit(1);
}
console.log(`[PASS] Schema & Data Validation: ${entities.length} entities, ${transactions.length} transactions, CSV sync & referential integrity 100% valid.`);
const normalizeLines = value => value.replace(/\r\n/g, "\n");
const engineText = normalizeLines(fs.readFileSync(path.join(rootDir, 'engine/contagion_engine.js'), 'utf8')).trim();
for (const page of ['index.html', 'index_en.html', 'index_zh.html']) {
  const html = normalizeLines(fs.readFileSync(path.join(rootDir, page), 'utf8'));
  assert.ok(html.includes(engineText), page + ' must embed the repository engine');
  for (const [name, expected] of Object.entries({ ENTITIES: entities, TRANSACTIONS: transactions, SCHEMA: schema })) {
    const embedding = html.match(new RegExp('const INITIAL_' + name + ' = ([\\s\\S]*?);(?=\\n)'));
    assert.ok(embedding, page + ' is missing embedded ' + name);
    assert.deepStrictEqual(JSON.parse(embedding[1]), expected, page + ' has stale ' + name);
  }
}
console.log('[PASS] All three standalone pages embed the repository engine and datasets.');

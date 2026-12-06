const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const published = require("../docs/audit7_1_model_results.json");
const expectedBaseline = require("../docs/audit7_model_results.json").cases.auditBaseline;
const output = execFileSync(process.execPath, [path.join(root, "scripts/replay_audit7.cjs"), "--audit7-1"], {
  cwd: root, encoding: "utf8", maxBuffer: 8 * 1024 * 1024
});
const replay = JSON.parse(output);
assert.deepEqual(replay, published, "Published replay must reproduce exactly");
assert.deepEqual(replay.audit7Baseline, expectedBaseline, "Audit 7 comparison must preserve its original values");
assert.equal(Object.keys(replay.cases).length, 48);
assert.equal(replay.reverseStressGrid.length, 55);
assert.ok(replay.reverseStressGrid.some(row => row.recognizedFinancialLoss > row.identifiedLenderImpairment));
for (const row of replay.reverseStressGrid) {
  assert.equal(row.lenderImpairment, row.recognizedFinancialLoss);
  const identifiedLargeLosses = row.lendersWithAtLeastFiveBillionImpairment.reduce((sum, [, loss]) => sum + loss, 0);
  assert.ok(row.identifiedLenderImpairment >= identifiedLargeLosses - .000101);
}
console.log("48 scenarios and 55 reverse-stress points reproduce");

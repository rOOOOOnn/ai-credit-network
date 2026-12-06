const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const engine = fs.readFileSync(path.join(__dirname, "../engine/contagion_engine.js"), "utf8");
const totals = fs.readFileSync(path.join(__dirname, "../scripts/audit7_1_credit_totals.cjs"), "utf8");
const suite = path.join(__dirname, "audit7_1_independent.cjs");
const mutations = [
  ["M71-A", "transition", "|| liquidityExhausted) {", ") {"],
  ["M71-B", "interest", "const closingInterestReceivable = money(openingInterestReceivable +", "const closingInterestReceivable = money("],
  ["M71-C", "liquidity", "state.grossCashShortfall - state.undrawnCommittedFacilities", "state.grossCashShortfall"],
  ["M71-P", "principalAndRollover", "oceanFundingRemaining + privateRepayments + privateInterest", "oceanFundingRemaining + privateInterest"],
  ["M71-R", "interest", "+ accruedInterest - interestReceived - interestArrearsReceived", "+ accruedInterest - interestReceived - 2 * interestArrearsReceived"],
  ["M71-L1", "transition", "if (defaultedTxIds.has(tx.id)) return;", "if (false) return;"],
  ["M71-D", "classification", "sum(Object.values(impairmentByLender))", "recognizedFinancialLoss"]
];

const clean = spawnSync(process.execPath, [suite], { encoding: "utf8", env: { ...process.env, AUDIT71_ENGINE: "" } });
assert.equal(clean.status, 0, clean.stdout + clean.stderr);
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "credit-audit71-"));
const file = path.join(folder, "engine.cjs");
try {
  for (const [id, group, before, after] of mutations) {
    const isClassification = group === "classification";
    const source = isClassification ? totals : engine;
    assert.equal(source.split(before).length, 2, id);
    fs.writeFileSync(file, source.replace(before, after));
    const trial = spawnSync(process.execPath, [suite, group], {
      encoding: "utf8", env: { ...process.env, [isClassification ? "AUDIT71_TOTALS" : "AUDIT71_ENGINE"]: file }
    });
    assert.equal(trial.status, 1, `${id} survived: ${trial.stdout}${trial.stderr}`);
    assert.match(trial.stderr, /AssertionError/, `${id} must fail a financial assertion`);
    console.log(`DETECTED ${id}`);
  }
} finally {
  fs.rmSync(file, { force: true });
  fs.rmdirSync(folder);
}

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const engine = fs.readFileSync(path.join(__dirname, "../engine/contagion_engine.js"), "utf8");
const suite = path.join(__dirname, "audit7_remediation.cjs");
const mutations = [
  ["M7-02", "collateral", "const threshold = terms.maintenanceLtv;", "const threshold = .99;"],
  ["M7-05", "equity", "eqAmt * 0.80", "eqAmt * 0.10"],
  ["M7-06", "ar", "baseAr * share * lgd", "0"],
  ["M7-07", "tax", "calibrated ? .15 : .18", "calibrated ? 0 : .18"],
  ["M7-15", "growthDecay", "nextQGrowthPenalty[id] * 0.5", "nextQGrowthPenalty[id] * 1.0"]
];

const baseline = spawnSync(process.execPath, [suite], { encoding: "utf8", env: { ...process.env, AUDIT7_ENGINE: "" } });
assert.equal(baseline.status, 0, baseline.stdout + baseline.stderr);
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "credit-audit7-"));
const file = path.join(directory, "mutation.cjs");
try {
  for (const [id, test, before, after] of mutations) {
    assert.equal(engine.split(before).length, 2, `${id} must mutate exactly one expression`);
    fs.writeFileSync(file, engine.replace(before, after));
    const result = spawnSync(process.execPath, [suite, test], {
      encoding: "utf8", env: { ...process.env, AUDIT7_ENGINE: file }
    });
    assert.equal(result.status, 1, `${id} survived\n${result.stdout}${result.stderr}`);
    assert.match(result.stderr, /AssertionError/, `${id} must fail a financial assertion`);
    console.log(`DETECTED ${id}`);
  }
} finally {
  fs.rmSync(file, { force: true });
  fs.rmdirSync(directory);
}

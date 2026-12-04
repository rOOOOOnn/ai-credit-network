const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const file = path.join(root, "engine/contagion_engine.js");
const source = fs.readFileSync(file, "utf8");
const test = path.join(__dirname, "audit6_remediation.cjs");
const mutations = [
  ["entity-wide interest", "interest", "money(namedInterest + residualInterest)", "money(begDebt * Math.max(0.075, blendedRate(1)) / 4)"],
  ["erase matured principal", "defaultState", "unpaidMaturityPrincipal: previous?.unpaidMaturityPrincipal ?? 0", "unpaidMaturityPrincipal: 0"],
  ["silently cure with cash", "defaultState", "activeDefault?.active || totalLiq < 0", "totalLiq < 0"],
  ["M9 ignore eight dimensions", "ranking", "Object.keys(rows[0]?.metrics ?? {})", '["liquidityRisk"]'],
  ["M10 absolute-dollar rank", "ranking", "direction * (left.metrics[dimension] - right.metrics[dimension])", "dimension === 'liquidityRisk' ? right.peakFundingGap - left.peakFundingGap : direction * (left.metrics[dimension] - right.metrics[dimension])"],
  ["preferential CoreWeave financing", "pool", 'options.financingPlans?.[e.id] ?? { mode: "manual", capacity: 0 }',
    'options.financingPlans?.[e.id] ?? (e.id === "CRWV" ? { mode: "manual", capacity: 30.8, quarterlyLimit: 8, annual: { 2027: { debt: 24.8, equity: 6 } } } : { mode: "manual", capacity: 0 })'],
  ["reset pool quarterly", "pool", "let oceanUsedThisQ = 0;", "let oceanUsedThisQ = 0; oceanFundingRemaining = oceanOpeningCapacity;"],
  ["oversubscribe shared pool", "pool", "ocean.maxCapacity - oceanUsedThisQ, oceanFundingRemaining - privateReserve()", "ocean.maxCapacity - oceanUsedThisQ, Infinity"],
  ["irreversible L2", "commercial", "relationship.originalLoss * (1 - relationship.restoreFraction)", "relationship.originalLoss"],
  ["repeated L2 deduction", "commercial", "prev.commercialNeutralRevenue ?? priorQuarterRevenue", "priorQuarterRevenue"],
  ["repeated L4 events", "spread", "if (secondaryPairs.has(pair)) return;", "if (false) return;"],
  ["cross-sector L4", "spread", "defGroup !== null && defGroup === creditPeerGroup(peer)", "true"],
  ["expired commercial exposure", "expiry", "options.contractualMaturity !== false && !DEBT_TX_TYPES.includes(tx.type)", "false"],
  ["external font dependency", "offline"],
  ["uncapped L4 spread", "spread", "const spreadWideningBps = Math.min(100, 250 - priorBps);\n                secondarySpreadBpsById[peer.id] = Math.min(250, priorBps + spreadWideningBps);",
    "const spreadWideningBps = 100;\n                secondarySpreadBpsById[peer.id] = priorBps + spreadWideningBps;"]
];
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "ai-credit-audit6-"));
try {
  const engineFile = path.join(temporary, "engine.cjs");
  const portableSource = source.replaceAll("\r\n", "\n");
  for (const [name, suite, before, after] of mutations) {
    const env = { ...process.env };
    if (suite === "offline") {
      for (const page of ["index.html", "index_en.html", "index_zh.html"]) {
        const html = fs.readFileSync(path.join(root, page), "utf8");
        fs.writeFileSync(path.join(temporary, page), html.replace("</head>",
          '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"></head>'));
      }
      env.AUDIT6_HTML_DIR = temporary;
    } else {
      assert.equal(portableSource.split(before).length, 2, "Mutation must address one exact site: " + name);
      fs.writeFileSync(engineFile, portableSource.replace(before, after));
      env.AUDIT6_ENGINE = engineFile;
    }
    const result = spawnSync(process.execPath, [test, suite], { encoding: "utf8", env });
    assert.equal(result.status, 1, "Surviving mutation: " + name + "\n" + result.stdout + result.stderr);
    assert.match(result.stderr, /AssertionError/, "Mutation must fail a behavioral assertion: " + name);
    console.log("DETECTED " + name);
  }
} finally {
  const target = fs.realpathSync(temporary);
  assert.equal(path.dirname(target), fs.realpathSync(os.tmpdir()));
  assert.match(path.basename(target), /^ai-credit-audit6-/);
  fs.rmSync(target, { recursive: true, force: true });
}
console.log(`${mutations.length} detected, 0 survived`);

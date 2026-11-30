const { CONTRACT_RISK_SCENARIOS, runContractRiskScenario } = require("../engine/contagion_engine");
const entities = require("../data/entities.json");
const transactions = require("../data/transactions.json");
const money = value => value == null ? "—" : value.toFixed(4);
const table = (head, rows) => [
  "| " + head.join(" | ") + " |",
  "| " + head.map(() => "---").join(" | ") + " |",
  ...rows.map(row => "| " + row.map(value => value ?? "—").join(" | ") + " |")
].join("\n");

const results = Object.fromEntries(Object.keys(CONTRACT_RISK_SCENARIOS).map(id =>
  [id, runContractRiskScenario(entities, transactions, id)]
));
const trueUpQuarter = "2027Q4";
const trueUpRows = [0, 5.5, 11].map(amount => {
  const result = amount === 0 ? results.systemic : runContractRiskScenario(entities, transactions, "systemic", {
    contractRisk: { incrementalSchedules: { TX13: {
      confirmedOutsideBaseCash: true, remainingObligation: amount,
      paymentSchedule: [{ quarter: trueUpQuarter, mandatory: amount }]
    } } }
  });
  const { entities: companies, contractPaymentLedger } = result.timeline[trueUpQuarter];
  const ledger = contractPaymentLedger.TX13;
  const borrower = result.riskRanking.find(row => row.id === "ANTHROPIC");
  return [money(amount), money(ledger.actualCashPaid), money(ledger.actualCashReceived),
    money(ledger.unpaidObligations), money(companies.ANTHROPIC.cash), money(companies.AMZN.cash),
    money(borrower.metrics.liquidityRisk), borrower.firstSimulatedDefault];
});
const construction = entities.find(entity => entity.id === "CORZ").capexComposition;
const constructionQuarters = construction.expectedSpendWindowMonths / 3;
const constructionRows = [0, 1, 2].map(lag => {
  const grossPerQuarter = construction.disclosedCapitalCommitments / constructionQuarters;
  const reimbursablePerQuarter = construction.reimbursableConstructionCommitments / constructionQuarters;
  let cashUse = 0;
  let peak = 0;
  let atWindowEnd;
  for (let quarter = 0; quarter < constructionQuarters + lag; quarter++) {
    if (quarter < constructionQuarters) cashUse += grossPerQuarter;
    if (quarter >= lag && quarter < constructionQuarters + lag) cashUse -= reimbursablePerQuarter;
    peak = Math.max(peak, cashUse);
    if (quarter === constructionQuarters - 1) atWindowEnd = cashUse;
  }
  return [lag, money(grossPerQuarter), money(atWindowEnd), money(peak), money(cashUse)];
});

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(results, null, 2));
} else {
  console.log("### Scenario totals\n");
  console.log(table(["Scenario", "Ranked", "Unranked", "Simulated default", "Liquidity warning", "Reported peak gaps above zero"],
    Object.entries(results).map(([id, result]) => {
      const ranked = result.riskRanking.filter(row => row.rank !== null);
      return [id, ranked.length, entities.length - ranked.length,
        ranked.filter(row => row.firstSimulatedDefault).length,
        ranked.filter(row => row.firstLiquidityWarning).length,
        ranked.filter(row => row.metrics.liquidityRisk > 0).length];
    })));
  console.log("\n### Transaction evidence and cash posting\n");
  console.log(table(["ID", "Payer", "Receiver", "Trade type", "Legal status", "Obligation class",
    "Evidence", "Reported contract amount and scope", "Cash posting", "Bilateral schedule periods", "Source"], transactions.map(tx => {
    const terms = tx.contractTerms;
    const amount = [
      ["Minimum spend", terms?.minimumPayment], ["Reported value", terms?.disclosedContractValue],
      ["Historically disclosed purchase", terms?.historicalDisclosedPurchaseAmount],
      ["Ceiling", terms?.contractValueCeiling], ["Initial value", terms?.initialContractValue]
    ].filter(([, value]) => Number.isFinite(value)).map(([label, value]) => label + " " + money(value)).join("; ");
    return [tx.id, tx.payer, tx.receiver, tx.type, terms?.legalStatus, terms?.obligationClass,
      terms?.evidenceStatus, amount || null, terms?.posting ?? "Other ledger or equity",
      terms ? terms.paymentSchedule.length : null, terms?.sourceUrl ? "[Disclosure](" + terms.sourceUrl + ")" : null];
  })));
  console.log("\n### All-entity results\n");
  const ids = ["baseline", "rigid", "flexible", "flexible25", "fullUnallocatedCut"];
  const indexed = ids.map(id => new Map(results[id].riskRanking.map(row => [row.id, row])));
  const fullCut = indexed.at(-1);
  console.log(table(["Entity", "Base rank", "Rigid rank", "Documented flexibility rank", "25% flexibility rank", "Full unallocated cut rank", "Full cut peak funding gap", "Systemic rank", "Systemic closing cash",
    "Systemic peak funding gap", "Systemic warning", "Systemic simulated default", "Closing runway (months)"],
    results.systemic.riskRanking.map(row => {
      const ranks = indexed.map(scenario => scenario.get(row.id).rank);
      const fullCutGap = fullCut.get(row.id).metrics.liquidityRisk;
      return [row.id, ...ranks, money(fullCutGap), row.rank,
        money(row.closingCash), money(row.metrics.liquidityRisk), row.firstLiquidityWarning,
        row.firstSimulatedDefault, money(row.runwayMonths)];
    })));
  console.log("\n### CapEx and contractual evidence\n");
  const coverage = new Map([
    ["Capital-only quarter disclosed", []],
    ["Capital-only aggregate or estimated scope", []],
    ["Mixed or operating purchase disclosure", []],
    ["No comparable commitment figure in current inputs", []]
  ]);
  for (const { id, capexComposition: capex } of entities) {
    const status = Number.isFinite(capex.committedByQuarter?.["2026Q4"]) ? "Capital-only quarter disclosed"
      : Number.isFinite(capex.disclosedCapitalCommitments) ? "Capital-only aggregate or estimated scope"
      : Number.isFinite(capex.materialPurchaseCommitments) || Object.keys(capex.materialCommitmentBuckets ?? {}).length > 0
        ? "Mixed or operating purchase disclosure"
      : "No comparable commitment figure in current inputs";
    coverage.get(status).push(id);
  }
  console.log(table(["Opening-quarter CapEx evidence", "Count", "Entities"],
    [...coverage].map(([status, ids]) => [status, ids.length, ids.join(", ")])));
  console.log("");
  const comparableCapex = results.flexible.riskRanking.filter(row => row.rank != null && row.capexRigidityRange);
  const possibleRigidityRank = (row, low, high) => {
    const ahead = comparableCapex.filter(peer => peer.capexRigidityRange[low] > row.capexRigidityRange[high]).length;
    const behind = comparableCapex.filter(peer => peer.capexRigidityRange[high] < row.capexRigidityRange[low]).length;
    return [ahead + 1, comparableCapex.length - behind];
  };
  const amountRanks = new Map(comparableCapex.map(row =>
    [row.id, possibleRigidityRank(row, "lowerAmount", "upperAmount")]));
  const shareRanks = new Map(comparableCapex.map(row => [row.id, possibleRigidityRank(row, "lower", "upper")]));
  console.log(table(["Entity", "Opening-quarter CapEx", "Modeled committed", "Modeled discretionary", "Modeled deferrable",
    "Unallocated", "Protected amount range", "Possible protected-amount rank", "Protected share range", "Possible protected-share rank", "Disclosed capital commitments", "Cancellation cost", "Disclosed contract floor(s)", "Modeled lease cash, 12m"],
    results.flexible.riskRanking.map(row => {
      const source = entities.find(entity => entity.id === row.id).capexComposition;
      const floors = transactions.filter(tx => tx.payer === row.id && Number.isFinite(tx.contractTerms?.minimumPayment));
      return [row.id, money(row.totalCapex), money(row.capex?.committed), money(row.capex?.discretionary),
        money(row.capex?.deferrable), money(row.capex?.unknown),
        row.capexRigidityRange ? [row.capexRigidityRange.lowerAmount, row.capexRigidityRange.upperAmount].map(money).join("–") : "—",
        amountRanks.get(row.id)?.join("–"),
        row.capexRigidityRange ? [row.capexRigidityRange.lower, row.capexRigidityRange.upper].map(money).join("–") : "—",
        shareRanks.get(row.id)?.join("–"),
        money(source?.disclosedCapitalCommitments),
        money(source?.cancellationCost), floors.map(tx => `${tx.id} ${tx.contractTerms.minimumPayment}`).join(", ") || "—",
        money(row.leaseCash12m)];
    })));
  console.log("\n### Top-ten positions established by the model bounds\n");
  console.log(table(["Measure", "Comparable entities", "Within top ten throughout range", "Outside top ten throughout range", "Unresolved among comparable entities"],
    [["Protected amount", amountRanks], ["Protected share", shareRanks]].map(([label, ranks]) => {
      const top = [...ranks].filter(([, bounds]) => bounds[1] <= 10).map(([id]) => id);
      const outside = [...ranks].filter(([, bounds]) => bounds[0] > 10).map(([id]) => id);
      return [label, ranks.size, top.join(", ") || "—", outside.join(", ") || "—", ranks.size - top.length - outside.length];
    })));
  const oraclePurchases = entities.find(entity => entity.id === "ORCL").capexComposition.materialCommitmentBuckets["FY2027 remainder"];
  const amazonFloor = comparableCapex.find(row => row.id === "AMZN").capexRigidityRange.lowerAmount;
  console.log("\n### Oracle purchase scope and Amazon modeled floor\n");
  console.log(table(["Oracle mixed purchases, fiscal-year remainder", "Amazon opening-quarter capital floor",
    "Additional Oracle protected CapEx needed to match"],
  [[money(oraclePurchases), money(amazonFloor), money(amazonFloor - oraclePurchases)]]));
  console.log("\n### Liquidity after the 25% discretionary CapEx sensitivity\n");
  const rigid = new Map(results.rigid.riskRanking.map(row => [row.id, row]));
  console.log(table(["Entity", "Rigid peak funding gap", "Flexible peak funding gap", "Flexible first warning",
    "Flexible first simulated default", "Known scheduled contract cash, 12m", "Modeled lease cash, 12m"],
    results.flexible25.riskRanking.filter(row => row.metrics.liquidityRisk > 0).map(row =>
      [row.id, money(rigid.get(row.id).metrics.liquidityRisk), money(row.metrics.liquidityRisk),
        row.firstLiquidityWarning, row.firstSimulatedDefault, money(row.contractCash12m), money(row.leaseCash12m)])));
  console.log("\n### Liquidity if all unallocated CapEx can be cut\n");
  console.log(table(["Entity", "Rigid peak funding gap", "Peak funding gap after cuts", "First warning", "First simulated default"],
    results.fullUnallocatedCut.riskRanking.filter(row => row.metrics.liquidityRisk > 0 || row.firstSimulatedDefault).map(row =>
      [row.id, money(rigid.get(row.id).metrics.liquidityRisk), money(row.metrics.liquidityRisk),
        row.firstLiquidityWarning, row.firstSimulatedDefault])));
  console.log("\n### Demand and CapEx flexibility sensitivity\n");
  console.log(table(["AI demand decline", "Unallocated CapEx assumed adjustable", "Liquidity warnings",
    "Simulated defaults", "Companies with positive peak funding gaps"],
    [0.25, 0.5, 0.75].flatMap(demandShock => [0, 0.25, 1].map(assumedFlexShare => {
      const result = runContractRiskScenario(entities, transactions, "flexible", {
        contractRisk: { demandShock, assumedFlexShare }
      });
      const rows = result.riskRanking;
      const gaps = rows.filter(row => row.metrics.liquidityRisk > 0);
      const defaults = rows.filter(row => row.firstSimulatedDefault);
      return [demandShock * 100 + "%", assumedFlexShare * 100 + "%",
        rows.filter(row => row.firstLiquidityWarning).length,
        defaults.map(row => `${row.id} ${row.firstSimulatedDefault}`).join(", ") || "—",
        gaps.map(row => `${row.id} ${money(row.metrics.liquidityRisk)}`).join(", ") || "—"];
    }))));
  console.log("\n### Baseline payment model coverage\n");
  console.log(table(["Entity", "Visible purchase and lease edges", "Edges with incremental cash schedules",
    "Incremental modeled lease cash, 12m", "Recognized modeled finance lease cash, 12m",
    "Covered mandatory and lease cash, 12m", "Covered mandatory and lease cash, 36m"],
    results.baseline.riskRanking.map(row => [row.id, row.contractCoverage36m.visibleContracts,
      row.contractCoverage36m.scheduledContracts, money(row.incrementalLeaseCash12m),
      money(row.recognizedFinanceLeaseCash12m), money(row.modeledMandatoryAndLease12m),
      money(row.modeledMandatoryAndLease36m)])));
  console.log("\n### First systemic events by contagion layer\n");
  const systemic = results.systemic;
  const byLayer = new Map();
  for (const quarter of systemic.allQuarters) {
    for (const event of systemic.timeline[quarter].contagionLog ?? []) {
      const rows = byLayer.get(event.layer) ?? [];
      if (rows.length < 4) rows.push([quarter, event.txId, event.from, event.to, event.channel, money(event.impactB)]);
      byLayer.set(event.layer, rows);
    }
  }
  console.log(table(["Layer", "Quarter", "Transaction", "From", "To", "Channel", "Modeled impact"],
    [...byLayer.entries()].sort().flatMap(([layer, rows]) => rows.map(row => [layer, ...row]))));
  console.log("\n### Conditional Anthropic Amazon cash true-up\n");
  console.log(table(["Extra billed cash, 2027Q4", "Anthropic paid", "Amazon collected", "Unpaid",
    "Anthropic 2027Q4 cash", "Amazon 2027Q4 cash", "Anthropic peak funding gap", "Anthropic first modeled default"],
    trueUpRows));
  console.log("\n### Core Scientific construction reimbursement timing\n");
  console.log(table(["Collection lag in quarters", "Illustrative gross cash per quarter", "Net cash used at month 24",
    "Peak cumulative cash used", "Net cash used after full reimbursement"], constructionRows));
  console.log("\n### Dalton 1 development credit depletion\n");
  const license = transactions.find(tx => tx.id === "TX66").contractTerms;
  const monthlyFee = license.illustrativeSiteBasis.capacityMW * license.monthlyBaseFeeUsdPerKW / 1000;
  console.log(table(["Assumed opening credit ($M)", "Quarter", "Gross base fees ($M)", "Credits applied ($M)",
    "Net base cash due ($M)", "Closing credit ($M)"], [0, 6, 45].flatMap(opening => {
    let balance = opening;
    return [1, 2].map(quarter => {
      let applied = 0;
      for (let month = 0; month < 3; month++) {
        const credit = Math.min(balance, monthlyFee * license.developmentCreditShareOfInvoice);
        balance -= credit;
        applied += credit;
      }
      const gross = 3 * monthlyFee;
      return [opening, quarter, money(gross), money(applied), money(gross - applied), money(balance)];
    });
  })));
  console.log("\n### Abilene phase-one quarterly contractual base rent\n");
  const phaseOne = transactions.find(tx => tx.id === "TX29").phaseOneLeaseEvidence;
  const initialMonthly = phaseOne.dataHallsPerBuilding * phaseOne.monthlyBaseRentPerHall +
    phaseOne.monthlyNetworkCoreRentPerBuilding;
  const calendar = results.baseline.allQuarters.filter(q => results.baseline.timeline[q].contractPaymentLedger);
  console.log(table(["Quarter", "Base rent lower bound", "Base rent upper bound", "Actual cash received"],
    calendar.map(quarter => {
      const year = Number(quarter.slice(0, 4));
      const openingMonth = 3 * (Number(quarter.at(-1)) - 1) + 1;
      let lower = 0;
      let upper = 0;
      for (const start of phaseOne.buildingRentCommencement) {
        const [startYear, startMonth, startDay] = start.split("-").map(Number);
        for (let month = openingMonth; month < openingMonth + 3; month++) {
          const anniversaries = year - startYear - Number(month < startMonth);
          const current = initialMonthly * (1 + phaseOne.annualEscalator) ** anniversaries;
          upper += current;
          lower += month === startMonth && startDay > 1 ? current / (1 + phaseOne.annualEscalator) : current;
        }
      }
      return [quarter, money(lower), money(upper), null];
    })));
  console.log("\n### Amazon annual disclosed capital floor versus modeled budgets\n");
  const capitalBuckets = entities.find(entity => entity.id === "AMZN").capexComposition.capitalCommitmentBuckets;
  console.log(table(["Calendar year", "Unconditional PP&E commitments", "Baseline modeled CapEx",
    "25% flexibility modeled CapEx", "Commitment share of baseline budget", "Commitment share of flexibility budget"],
    Object.entries(capitalBuckets).flatMap(([year, floor]) => {
      const quarters = results.baseline.allQuarters.filter(q =>
        q.startsWith(year + "Q") && results.baseline.timeline[q].contractPaymentLedger);
      if (quarters.length !== 4) return [];
      const capex = id => quarters.reduce((sum, q) => sum + results[id].timeline[q].entities.AMZN.capex, 0);
      const baseline = capex("baseline");
      const flexible = capex("flexible25");
      return [[year, money(floor), money(baseline), money(flexible),
        baseline > 0 ? money(floor / baseline) : "—", flexible > 0 ? money(floor / flexible) : "—"]];
    })));
  console.log("\n### Amazon 2027 payment timing under a reduced budget\n");
  const amazon = entities.find(entity => entity.id === "AMZN");
  const quarters2027 = ["2027Q1", "2027Q2", "2027Q3", "2027Q4"];
  console.log(table(["Assumed timing", "First-quarter committed floor", "2027 CapEx top-up",
    "2027 modeled CapEx", "Lowest quarterly closing cash in 2027"], [
    ["Even", [15.975, 15.975, 15.975, 15.975]],
    ["Half in first quarter", [31.95, 10.65, 10.65, 10.65]],
    ["All in first quarter", [capitalBuckets["2027"], 0, 0, 0]]
  ].map(([name, allocation]) => {
    const committedByQuarter = { ...amazon.capexComposition.committedByQuarter,
      ...Object.fromEntries(quarters2027.map((quarter, index) => [quarter, allocation[index]])) };
    const result = runContractRiskScenario(entities, transactions, "rigid", { overrides: {
      AMZN: { capex: 20, capexGrowth: 0, capexComposition: {
        ...amazon.capexComposition, committedByQuarter, evidenceStatus: "Assumption"
      } }
    } });
    const rows = quarters2027.map(quarter => result.timeline[quarter].entities.AMZN);
    return [name, money(allocation[0]), money(rows.reduce((sum, row) => sum + row.capexComposition.committedFloorTopUp, 0)),
      money(rows.reduce((sum, row) => sum + row.capex, 0)), money(Math.min(...rows.map(row => row.cash)))];
  })));
  console.log("\n### CoreWeave development funding timing sensitivity\n");
  const development = entities.find(entity => entity.id === "CRWV").capexComposition.separateDevelopmentFunding;
  const unfunded = development.unconsolidatedVieCommitmentMaximum - development.funded;
  const coreWeaveOpening = results.baseline.timeline["2026Q4"].entities.CRWV;
  console.log(table(["Share funded in opening quarter", "Incremental investment cash use",
    "Baseline closing cash", "Closing cash after overlay", "Cash floor gap after overlay"],
    [0, 0.5, 1].map(share => {
      const cashUse = share * unfunded;
      const closingCash = coreWeaveOpening.cash - cashUse;
      return [share, money(cashUse), money(coreWeaveOpening.cash), money(closingCash),
        money(Math.max(0, coreWeaveOpening.minCash - closingCash))];
    })));
  console.log("\n### Oracle unstarted lease timing under systemic stress\n");
  console.log(table(["Additional delay (quarters)", "Incremental lease cash, 12m", "Incremental lease cash, 36m",
    "Closing cash", "Peak funding gap", "First simulated default"], [0, 2, 4].map(leaseDelayQuarters => {
      const result = leaseDelayQuarters === 0 ? results.systemic : runContractRiskScenario(entities, transactions,
        "systemic", { overrides: { ORCL: { leaseDelayQuarters } } });
      const row = result.riskRanking.find(company => company.id === "ORCL");
      const quarterlyPayments = result.allQuarters.filter(q => result.timeline[q].contractPaymentLedger)
        .map(q => result.timeline[q].entities.ORCL.leaseSchedule.payment);
      const leaseCash = quarters => quarterlyPayments.slice(0, quarters).reduce((sum, payment) => sum + payment, 0);
      return [leaseDelayQuarters, money(leaseCash(4)), money(leaseCash(12)),
        money(row.closingCash), money(row.metrics.liquidityRisk), row.firstSimulatedDefault];
    })));
  const irenCapital = entities.find(entity => entity.id === "IREN").capexComposition.disclosedCapitalCommitments;
  const dellOrder = entities.find(entity => entity.id === "IREN").capexComposition.dellMay2026Order;
  const irenPlan = entities.find(entity => entity.id === "IREN").capexComposition.annualCapexFundingPlan;
  console.log("\n### IREN fiscal-year CapEx financing sensitivity\n");
  console.log(table(["Share of cash and conditional committed sources available", "Share of targeted sources obtained",
    "Cash and conditional committed sources available", "Targeted sources received", "Plan funding gap"],
    [1, 0.75, 0.5].flatMap(availableShare => [0, 0.5, 1].map(share => {
      const available = irenPlan.cashAndConditionalCommittedSources * availableShare;
      const received = irenPlan.targetedSources * share;
      return [availableShare, share, money(available), money(received), money(irenPlan.remainingCapex - available - received)];
    }))));
  console.log("\n### IREN Dell order payment timing\n");
  console.log(table(["Assumed shipment date", "Assumed invoice date", "Calculated due date", "Calendar payment quarter"], [
    ["2026-12-01", "2026-12-01"], ["2026-12-01", "2026-12-02"], ["2026-12-02", "2026-12-01"]
  ].map(([shipment, invoice]) => {
    const due = new Date(Math.max(Date.parse(shipment), Date.parse(invoice)));
    due.setUTCDate(due.getUTCDate() + dellOrder.paymentDaysAfterLaterOfInvoiceOrShipment);
    const quarter = `${due.getUTCFullYear()}Q${Math.floor(due.getUTCMonth() / 3) + 1}`;
    return [shipment, invoice, due.toISOString().slice(0, 10), quarter];
  })));
  const polaris = transactions.find(tx => tx.id === "TX28").contractTerms;
  const plannedPolarisCapacity = polaris.disclosedCapacityMilestones.find(phase => phase.evidenceStatus === "Forecast").incrementalMW;
  const polarisQuarterlyRent = polaris.disclosedContractValue / (polaris.termYears * 4);
  const polarisPhaseRent = polarisQuarterlyRent * plannedPolarisCapacity / polaris.capacityMW;
  console.log("\n### Polaris Forge 1 delivery delay sensitivity\n");
  console.log(table(["Delay (quarters)", "Full site quarterly average rent", "Delayed phase quarterly rent proxy",
    "Cumulative illustrative rent deferred"], [0, 1, 2, 4].map(delay =>
      [delay, money(polarisQuarterlyRent), money(polarisPhaseRent), money(delay * polarisPhaseRent)])));
  console.log("\n### IREN hypothetical cancellation economics\n");
  console.log(table(["Illustrative share cancelled", "Fee share of cancelled face amount", "Gross cancelled",
    "Cancellation fee or supplier reimbursement", "Net avoided outlay"], [0, 0.1, 0.25].flatMap(share =>
    (share ? [0, 0.25, 0.5] : [0]).map(fee => {
      const cancelled = irenCapital * share;
      return [share, fee, money(cancelled), money(cancelled * fee), money(cancelled * (1 - fee))];
    }))));
  const metaCommitments = entities.find(entity => entity.id === "META").capexComposition;
  console.log("\n### Meta contingent cloud capacity resale sensitivity\n");
  console.log(table(["Assumed share resold", "Illustrative reduction", "Remaining contingent maximum"],
    [0, 0.25, 0.5, 1].map(share => {
      const maximum = metaCommitments.separateContingentCloudCapacityMaximum;
      return [share, money(maximum * share), money(maximum * (1 - share))];
    })));
  const dellGuarantee = entities.find(entity => entity.id === "DELL").capexComposition.separateContractManufacturerGuaranteeMaximum;
  const dellOpening = results.systemic.timeline["2026Q4"].entities.DELL;
  console.log("\n### Dell guarantee call and recourse timing sensitivity\n");
  console.log(table(["Share of guarantee maximum called", "Share of call recovered in quarter", "Gross cash call",
    "Cash recovery", "Closing cash after overlay", "Cash floor gap"],
    [0.25, 0.5, 1].flatMap(callShare => [0, 0.5, 1].map(recoveryShare => {
      const call = dellGuarantee * callShare;
      const recovery = call * recoveryShare;
      const closingCash = dellOpening.cash - call + recovery;
      return [callShare, recoveryShare, money(call), money(recovery), money(closingCash),
        money(Math.max(0, dellOpening.minCash - closingCash))];
    }))));
}

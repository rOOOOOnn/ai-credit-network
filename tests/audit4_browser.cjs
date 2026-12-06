const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");
const { runSimulation, runContractRiskScenario } = require("../engine/contagion_engine.js");

const pages = ["index.html", "index_en.html", "index_zh.html"];

async function checkPage(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const origin = new URL(url).origin;
  const externalRequests = [];
  await page.route("**/*", route => {
    const request = new URL(route.request().url());
    if (request.origin === origin) {
      const name = request.pathname.slice(1);
      const asset = /^vendor\/[a-zA-Z0-9.-]+\.js$/.test(name);
      if (!asset && !pages.includes(name)) return route.fulfill({ status: 404 });
      return route.fulfill({ path: path.resolve(__dirname, "..", name),
        contentType: asset ? "text/javascript" : "text/html; charset=utf-8" });
    }
    externalRequests.push(route.request().url());
    return route.abort();
  });
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    assert.deepEqual(await page.evaluate(() => [typeof d3.forceSimulation, typeof Chart]), ["function", "function"]);
    if (process.env.AI_CREDIT_OFFLINE_SMOKE === "1") {
      await page.locator("#openContractRisk").click();
      await page.locator("#contractRiskScenario").selectOption("renegotiation");
      assert.match(await page.locator("#contractRiskDialog").innerText(), /No amendments were supplied|当前未提供条款变更/);
      assert.deepEqual(externalRequests, []);
    assert.deepEqual(errors, []);
      console.log("Offline chart and contract controls passed:", url.split("/").at(-1));
      return;
    }
    const quarter = page.locator("#quarterHeaderBadge");
    const timeline = page.locator("#timelineSlider");
    assert.equal(await page.locator("#timelineStart").textContent(), "2022Q1");
    assert.equal(await page.locator("#timelineEnd").textContent(), "2033Q4");
    await timeline.press("End");
    assert.match(await quarter.textContent(), /^2033Q4/);
    await page.locator("#jumpActualBtn").click();
    const presets = page.locator("#scenarioSelect");
    await presets.selectOption("source_calibrated");
    assert.match(await quarter.textContent(), /^2026Q4/);
    await page.locator('[data-network-entity="MSFT"]').dispatchEvent("click");
    await page.locator("#tabBtnFinancials").click();
    const opening = page.locator("[data-research-opening]");
    assert.match(await opening.innerText(), /2026-12-06/);
    assert.equal(await opening.getByRole("link").count(), 3);
    await presets.selectOption("baseline");
    assert.equal(await opening.count(), 0);
    await presets.selectOption("funding_freeze");
    assert.match(await quarter.textContent(), /^2027Q4/);
    assert.match(await page.locator("#presetSummary").textContent(), /OpenAI.*Anthropic/);
    await presets.selectOption("credit_tightening");
    assert.equal(await page.locator("#oceanAvail").inputValue(), "30");
    await presets.selectOption("gpu_haircut");
    assert.equal(await page.locator("#oceanAvail").inputValue(), "70");
    await presets.selectOption("baseline");
    assert.equal(await page.locator("#oceanAvail").inputValue(), "100");
    await page.locator("#jumpActualBtn").click();

    const network = page.locator("#networkSvg");
    const networkFits = () => page.waitForFunction(() => {
      const container = document.getElementById("networkContainer");
      const box = document.getElementById("networkSvg").viewBox.baseVal;
      const node = document.querySelector('[data-network-entity="AMZN"]');
      const rect = node?.getBoundingClientRect();
      const bounds = container.getBoundingClientRect();
      return box.width === container.clientWidth && box.height === container.clientHeight &&
        box.width > 0 && rect && rect.left >= bounds.left && rect.right <= bounds.right &&
        rect.top >= bounds.top && rect.bottom <= bounds.bottom &&
        document.documentElement.scrollWidth === window.innerWidth;
    });
    await networkFits();
    await network.hover();
    await page.mouse.wheel(0, -140);
    await page.waitForFunction(() => d3.zoomTransform(document.getElementById("networkSvg")).k > 1);
    const zoom = await network.evaluate(svg => d3.zoomTransform(svg).k);
    for (const viewport of [{ width: 390, height: 740 }, { width: 1920, height: 1080 }, { width: 1440, height: 950 }]) {
      await page.setViewportSize(viewport);
      await networkFits();
      assert.equal(await network.evaluate(svg => d3.zoomTransform(svg).k), zoom);
    }
    await page.locator("#toggleLeftBtn").click();
    await networkFits();
    await page.locator("#toggleLeftBtn").click();
    await networkFits();

    await page.locator('[data-network-entity="MSFT"]').dispatchEvent("click");
    await page.locator("#tabBtnFinancials").click();
    const observed = page.locator("[data-research-observations]");
    assert.match(await observed.innerText(), /90,007/);
    assert.equal(await observed.getByRole("link").first().getAttribute("href"),
      "https://www.microsoft.com/en-us/investor/earnings/fy-2026-q4/press-release-webcast");

    await page.locator('[data-network-entity="ORCL"]').dispatchEvent("click");
    await page.locator("#tabBtnFinancials").click();
    assert.match(await observed.innerText(), /(?:Borrowings at carrying value|借款账面余额) 125,337/);

    await page.locator('[data-network-entity="AMZN"]').dispatchEvent("click");
    await page.locator("#tabBtnFinancials").click();
    const historicalRpo = page.locator('[data-financial-field="rpo"]');
    assert.match(await historicalRpo.innerText(), /578.*(?:Estimated|估算)/s);
    await page.locator('[data-network-entity="DLR"]').dispatchEvent("click");
    await page.locator("#tabBtnFinancials").click();
    assert.match(await page.locator('[data-financial-field="interestExp"]').innerText(),
      /\$0\.22B.*(?:Assumption|模型假设)/s);
    assert.match(await page.locator('[data-financial-field="reportedGrossInterestExpense"]').innerText(),
      /(?:Reported Interest Expense|财报利息费用).*\$0\.09B/s);
    await page.locator("#stepFwdBtn").click();
    await page.locator("#stepFwdBtn").click();
    const unallocated = page.locator("#contagionFeed .contagion-item:not([data-focus])").first();
    assert.match(await unallocated.innerText(), /→ (?:Unknown|未知)/);
    await unallocated.click();
    assert.equal(await unallocated.getAttribute("data-focus"), null);
    await page.locator('.wl-row[data-entity="DLR"]').click();
    await page.locator("#tabBtnFinancials").click();
    const maturities = page.locator("[data-facility-maturities]");
    assert.match(await maturities.innerText(), /DLR_GLOBAL_RCF/);
    await page.locator("#tabBtnForecast").click();
    const panel = page.locator("#financingScenario");
    await panel.locator("summary").click();
    const scenario = panel.locator("textarea");
    const settings = JSON.parse(await scenario.inputValue());
    settings.financing = { mode: "manual", history: {}, capacity: 36, quarterlyLimit: 9, annual: { 2027: { equity: 4 } } };
    await scenario.fill(JSON.stringify(settings));
    await panel.locator("button").click();
    const row = panel.locator("tbody tr").first();
    const annualEquity = row.locator("input").first();
    assert.equal(await annualEquity.inputValue(), "4");
    assert.equal(await row.locator("td").nth(7).innerText(), "4.00");
    await annualEquity.fill("8");
    await annualEquity.press("Tab");
    assert.ok(Number(await row.locator("td").nth(7).innerText()) <= 6);
    const companyRevenueGrowth = panel.locator("[data-company-revenue-growth]");
    const originalRevenueGrowth = await companyRevenueGrowth.inputValue();
    const annualClosingCashBeforeGrowth = await row.locator("td").last().innerText();
    await companyRevenueGrowth.fill("0.4");
    await companyRevenueGrowth.press("Tab");
    assert.equal(JSON.parse(await scenario.inputValue()).revGrowth, 0.4);
    assert.notEqual(await row.locator("td").last().innerText(), annualClosingCashBeforeGrowth);
    await companyRevenueGrowth.fill(originalRevenueGrowth);
    await companyRevenueGrowth.press("Tab");
    assert.equal(await row.locator("td").last().innerText(), annualClosingCashBeforeGrowth);
    const companyCreditSpread = panel.getByLabel(/Company incremental credit spread|公司额外信用利差/);
    await companyCreditSpread.fill("100");
    await companyCreditSpread.press("Tab");
    assert.equal(await companyCreditSpread.inputValue(), "100");
    assert.equal(JSON.parse(await scenario.inputValue()).companyCreditSpreadBps, 100);
    await companyCreditSpread.fill("0");
    await companyCreditSpread.press("Tab");
    const companyFundingAvailability = panel.locator("[data-financing-availability]");
    await companyFundingAvailability.fill("0.5");
    await companyFundingAvailability.press("Tab");
    assert.equal(await annualEquity.inputValue(), "8");
    assert.equal(await row.locator("td").nth(7).innerText(), "4.00");
    await companyFundingAvailability.fill("1");
    await companyFundingAvailability.press("Tab");
    assert.ok(Number(await row.locator("td").nth(7).innerText()) <= 6);
    assert.ok((await panel.locator("[data-financing-chart]").innerText()).includes("8.00"));
    const chartClosingCash = panel.locator('[data-financing-closing-cash="2027"]');
    const checkChartCash = async () => {
      const displayed = await row.locator("td").last().innerText();
      assert.ok((await chartClosingCash.innerText()).trimEnd().endsWith(displayed));
      const meter = chartClosingCash.locator("meter");
      assert.equal(Number(await meter.getAttribute("value")).toFixed(2), displayed);
      assert.ok(Number(await meter.getAttribute("min")) < 0);
    };
    await checkChartCash();
    const financingFreeze = panel.locator("[data-scenario-financing-freeze]");
    await financingFreeze.selectOption("freeze");
    assert.equal(await annualEquity.inputValue(), "8");
    assert.equal(await row.locator("td").nth(7).innerText(), "0.00");
    await checkChartCash();
    await financingFreeze.selectOption("enabled");
    assert.ok(Number(await row.locator("td").nth(7).innerText()) <= 6);
    const financeChart = panel.locator("[data-financing-chart]");
    assert.match(await financeChart.innerText(), /2028 (?:Financing growth|\u878d\u8d44\u589e\u901f) -100\.0%/);
    const finalYear = panel.locator("tbody tr").last();
    assert.equal(await finalYear.locator("td").first().innerText(), "2033");
    const finalYearEquity = finalYear.locator("input").first();
    await finalYearEquity.fill("4");
    await finalYearEquity.press("Tab");
    assert.equal(await finalYearEquity.inputValue(), "4");
    assert.equal(await finalYear.locator("td").nth(7).innerText(), "0.00");
    await panel.locator("select").first().selectOption("curve");
    assert.equal(await row.locator("input").count(), 0);
    await checkChartCash();
    const curveEquity = panel.getByLabel("equity ($B)", { exact: true });
    await curveEquity.fill("10");
    await curveEquity.press("Tab");
    assert.ok(Number(await row.locator("td").nth(7).innerText()) <= 6);
    const initialGrowth = panel.getByLabel(/Initial financing growth|初始融资增速/);
    await initialGrowth.fill("0.5");
    await initialGrowth.press("Tab");
    assert.equal(await row.locator("td").nth(10).innerText(), "50.0%");
    assert.match(await financeChart.innerText(), /2027 (?:Financing growth|融资增速) 50\.0%/);

    const curveType = panel.locator("[data-financing-curve]");
    const nextYear = panel.locator("tbody tr").nth(1);
    assert.equal(await nextYear.locator("td").first().innerText(), "2028");
    // $15B in 2027. The 2028 growth rate is 30%, 40.94% or 46.36%,
    // respectively, using a 50% start, zero floor and six-year horizon.
    for (const [shape, growth, planned] of [
      ["linear", "30.0%", "19.50"],
      ["exponential", "40.9%", "21.14"],
      ["logistic", "46.4%", "21.95"]
    ]) {
      await curveType.selectOption(shape);
      assert.equal(await nextYear.locator("td").nth(1).innerText(), planned);
      assert.equal(await nextYear.locator("td").nth(7).innerText(), "0.00");
      assert.equal(await nextYear.locator("td").nth(10).innerText(), growth);
      await checkChartCash();
    }
    await curveType.selectOption("historical");
    assert.match(await panel.locator("[data-financing-trend]").innerText(), /Insufficient Historical Data|历史融资数据不足/);
    const historicalSettings = JSON.parse(await scenario.inputValue());
    historicalSettings.financing.history = {
      2024: { dataType: "Actual", fullYear: true, amounts: { other: 1 } },
      2025: { dataType: "Actual", fullYear: true, amounts: { equity: 4, other: 0 } },
      2026: { dataType: "Actual", fullYear: true, amounts: { equity: 6 } }
    };
    await scenario.fill(JSON.stringify(historicalSettings));
    await panel.locator("button").click();
    const trend = await panel.locator("[data-financing-trend]").innerText();
    assert.equal(await panel.locator('[data-historical-financing="equity-2025"] meter').getAttribute("value"), "4");
    assert.equal(await panel.locator('[data-historical-financing="equity-2026"] meter').getAttribute("value"), "6");
    assert.equal(await panel.locator('[data-historical-financing^="debt-"]').count(), 0);
    assert.match(trend, /equity: 2025 = \$4B \/ 2026 = \$6B/);
    assert.match(trend, /other: 2024 = \$1B \/ 2025 = \$0B \((?:Latest pre-forecast year lacks complete actuals|预测前最近一年缺少完整实际数据)/);
    assert.match(trend, /(?:Insufficient Historical Data|历史融资数据不足): debt/);
    assert.ok(Number(await row.locator("td").nth(7).innerText()) <= 6);
    await panel.locator("select").first().selectOption("manual");
    assert.equal(await row.locator("input").first().inputValue(), "8");
    assert.equal(await panel.locator('[data-historical-financing="equity-2025"] meter').getAttribute("value"), "4");
    await panel.locator("select").first().selectOption("curve");
    assert.equal(await panel.locator("[data-financing-curve]").inputValue(), "historical");
    assert.ok(Number(await row.locator("td").nth(7).innerText()) <= 6);
    await panel.locator("select").first().selectOption("manual");
    await page.locator("#stepFwdBtn").click();
    assert.notEqual(await panel.locator("output").innerText(), "");
    const leaseSettings = JSON.parse(await scenario.inputValue());
    leaseSettings.incrementalLeaseTranches = [
      { type: "finance", startQuarter: "2026Q4", termQuarters: 8, quarterlyPayment: 2, annualDiscountRate: 0 },
      { type: "operating", startQuarter: "2026Q4", termQuarters: 8, quarterlyPayment: 0.5 }
    ];
    await scenario.fill(JSON.stringify(leaseSettings));
    await panel.locator("button").click();
    assert.match(await panel.locator("[data-lease-result]").innerText(), /2\.50 \/ 2\.00 \/ 0\.00/);
    const gpuSettings = JSON.parse(await scenario.inputValue());
    gpuSettings.continueCapitalExpansionInWorkout = true;
    gpuSettings.gpuRefresh = { economicLife: 7, accountingLife: 8, replacementRatio: 0.5, residualValue: 0.2, gpuPurchasesByQuarter: { "2027Q1": { quantity: 1000, unitCostUsd: 100000, generation: "Fixture" } } };
    await scenario.fill(JSON.stringify(gpuSettings));
    await panel.locator("button").click();
    assert.equal(await panel.locator("tbody tr").last().locator("td").first().innerText(), "2034");
    const capexGrowth = panel.getByLabel(/Base CapEx growth per quarter|基础资本开支季度增速/);
    await capexGrowth.fill("0.1");
    await capexGrowth.press("Tab");
    const utilization = panel.locator('[data-gpu-setting="utilizationRate"]');
    await utilization.fill("0.5");
    await utilization.press("Tab");
    const maintenanceCapex = panel.locator('[data-gpu-setting="quarterlyMaintenanceCapex"]');
    await maintenanceCapex.fill("0.2");
    await maintenanceCapex.press("Tab");
    assert.equal(JSON.parse(await scenario.inputValue()).gpuRefresh.quarterlyMaintenanceCapex, 0.2);
    const performanceRatio = panel.locator('[data-gpu-setting="replacementPerformanceRatio"]');
    await performanceRatio.fill("2");
    await performanceRatio.press("Tab");
    assert.equal(JSON.parse(await scenario.inputValue()).gpuRefresh.replacementPerformanceRatio, 2);
    const repurposeShare = panel.locator('[data-gpu-setting="repurposeShare"]');
    await repurposeShare.fill("0.5");
    await repurposeShare.press("Tab");
    assert.equal(JSON.parse(await scenario.inputValue()).gpuRefresh.repurposeShare, 0.5);
    const gpuRevenueShare = panel.locator('[data-gpu-setting="utilizationRevenueShare"]');
    await gpuRevenueShare.fill("0.5");
    await gpuRevenueShare.press("Tab");
    const equityValuation = panel.getByLabel(/Scenario equity pre-money valuation|情景股权投前估值/);
    await equityValuation.fill("18");
    await equityValuation.press("Tab");
    const secondQuarterWeight = panel.locator('[data-financing-quarter-weight="2"]');
    await secondQuarterWeight.fill("0");
    await secondQuarterWeight.press("Tab");
    assert.deepEqual(JSON.parse(await scenario.inputValue()).financing.quarterWeights, [1, 0, 1, 1]);
    const substitutionRatio = panel.getByLabel(/Operational substitution ratio|\u8fd0\u8425\u66ff\u4ee3\u5bb9\u91cf\u6bd4\u7387/);
    await substitutionRatio.fill("0.6");
    await substitutionRatio.press("Tab");
    assert.equal(JSON.parse(await scenario.inputValue()).operationalSubstitutionAvailability, 0.6);
    const recoveryInstallments = panel.locator("[data-operational-recovery-installments]");
    await recoveryInstallments.fill("2");
    await recoveryInstallments.press("Tab");
    assert.equal(JSON.parse(await scenario.inputValue()).operationalRecoveryInstallments, 2);
    const shownAllFinancing = await panel.locator('[data-all-financing="2027"]').innerText();
    await page.locator("#openDataModalBtn").click();
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#dlAuditLedgerJson").click();
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), "audit4_quarterly_credit_ledger.json");
    const ledger = JSON.parse(await fs.readFile(await download.path(), "utf8"));
    assert.equal(ledger.currency, "USD billions");
    const tx26Opening = ledger.quarters.find(row => row.quarter === "2026Q4").financingLedger.TX26;
    assert.equal(tx26Opening.cumulativeDrawdown, null);
    assert.deepEqual(tx26Opening.forecastPrincipalMovements, {
      openingPrincipal: 4.583, cumulativeDrawdown: 0,
      cumulativeRepayment: tx26Opening.principalRepayment, cumulativeNonCashConversion: 0
    });
    const replay = runSimulation(ledger.entities, ledger.transactions, ledger.simulationOptions);
    for (const id of ["OPENAI", "ANTHROPIC", "CRWV"]) {
      assert.deepEqual(ledger.scenarioSummary[id], replay.scenarioSummary[id]);
      for (const exported of ledger.quarters) {
        const actual = exported.liquiditySchedules[id];
        const expected = replay.timeline[exported.quarter].entities[id];
        assert.deepEqual([actual.endingCash, actual.fundingGap, actual.cashRunwayMonths,
          actual.distressLevel, exported.operatingCashBridges[id].endingFCF],
        [expected.cash, expected.fundingGap, expected.cashRunwayMonths, expected.distressLevel, expected.fcf],
        id + " " + exported.quarter + " exported scenario replay");
      }
    }
    const weightedEntity = Object.keys(ledger.simulationOptions.overrides)
      .find(id => ledger.simulationOptions.overrides[id].financing?.quarterWeights?.[1] === 0);
    assert.ok(weightedEntity);
    const gpuAcquisition = ledger.quarters.find(row => row.quarter === "2027Q1").gpuCashSchedules[weightedEntity];
    assert.equal(gpuAcquisition.purchasesIncludedInBaseCapex, 0.1);
    assert.equal(gpuAcquisition.maintenanceCapex, 0.2);
    assert.deepEqual(gpuAcquisition.closingCohorts, [{ acquired: "2027Q1", cost: 0.1, quantity: 1000, unitCostUsd: 100000, generation: "Fixture" }]);
    const gpuRefresh = ledger.quarters.find(row => row.quarter === "2034Q1").gpuCashSchedules[weightedEntity];
    assert.equal(gpuRefresh.replacementCapex, 0.025);
    assert.equal(gpuRefresh.disposalProceeds, 0.005);
    assert.deepEqual(gpuRefresh.grossCostBridge, {
      opening: 0.1, basePurchases: 0, replacements: 0.025, disposals: 0.025, closing: 0.1
    });
    assert.deepEqual(gpuRefresh.bookValueBridge, {
      opening: 0.0156, additions: 0.025, depreciation: 0.0031, disposedNetBookValue: 0.0031, closing: 0.0344
    });
    assert.deepEqual(gpuRefresh.fleetQuantities, {
      countedDevices: 1000, primaryCapacityUnits: 1000, includesEveryModeledCohort: true
    });
    assert.deepEqual(gpuRefresh.closingCohorts, [
      { acquired: "2027Q1", cost: 0.05, quantity: 500, unitCostUsd: 100000, generation: "Fixture" },
      { acquired: "2027Q1", cost: 0.025, quantity: 250, unitCostUsd: 100000, generation: "Fixture", lowTier: true },
      { acquired: "2034Q1", cost: 0.025, quantity: 250, unitCostUsd: 100000, generation: "Fixture", performanceUnitsPerGpu: 2 }
    ]);
    assert.equal(Number((gpuRefresh.replacementCapex - gpuRefresh.disposalProceeds).toFixed(4)), gpuRefresh.netReplacementCash);
    const totalCashFinancing = ledger.quarters.filter(row => row.quarter.startsWith("2027"))
      .reduce((sum, row) => sum + row.financingCashSources[weightedEntity].total, 0);
    assert.equal(shownAllFinancing, totalCashFinancing.toFixed(2));
    const zeroWeightQuarter = ledger.quarters.find(row => row.quarter === "2027Q2");
    assert.equal(zeroWeightQuarter.financingCashSources[weightedEntity].scenarioEquity, 0);
    assert.ok(Object.values(ledger.simulationOptions.overrides).some(row => row.capexGrowth === 0.1));
    assert.ok(Object.values(ledger.simulationOptions.overrides).some(row => row.gpuRefresh?.utilizationRate === 0.5));
    assert.ok(Object.values(ledger.simulationOptions.overrides).some(row => row.gpuRefresh?.utilizationRevenueShare === 0.5));
    assert.ok(Object.values(ledger.simulationOptions.overrides).some(row => row.equityPreMoneyValuation === 18));
    const firstQuarter = ledger.quarters[0];
    assert.equal(firstQuarter.quarter, "2026Q4");
    const crwvMargin = firstQuarter.gpuCashSchedules.CRWV;
    assert.equal(crwvMargin.marginStressByFacility.TX27, undefined);
    assert.deepEqual(["10", "20", "21", "30"].map(suffix =>
      crwvMargin.marginStressByFacility["CRWV_DDTL" + suffix].principal), [1.139, 2.796, 2.494, 2.323]);
    assert.equal(crwvMargin.marginCall, Number(Object.values(crwvMargin.marginStressByFacility)
      .reduce((sum, facility) => sum + facility.marginCall, 0).toFixed(4)));
    assert.ok(Array.isArray(firstQuarter.operationalRevenueLedger));
    assert.equal(typeof firstQuarter.operatingCashBridges.CRWV.endingOCF, "number");
    assert.ok(Array.isArray(firstQuarter.contagionEvents));
    const oracleLiquidity = firstQuarter.liquiditySchedules.ORCL;
    const borrowable = oracleLiquidity.undrawnCredit;
    assert.equal(oracleLiquidity.fundingGap, Number(Math.max(0,
      oracleLiquidity.minimumOperatingCash - oracleLiquidity.endingCash).toFixed(4)));
    assert.equal(oracleLiquidity.requiredFinancing, Number(Math.max(0,
      oracleLiquidity.minimumOperatingCash - oracleLiquidity.endingCash - borrowable).toFixed(4)));
    assert.equal(ledger.scenarioSummary.ORCL.defaultQuarter,
      ledger.quarters.find(row => row.liquiditySchedules.ORCL.distressLevel === 3)?.quarter ?? null);
    const oracleCredit = firstQuarter.secondaryCreditSchedules.ORCL;
    assert.equal(oracleCredit.openingSpreadBps, 0);
    assert.equal(oracleCredit.refinancingMultiplier, 1);
    assert.ok(Number.isFinite(oracleCredit.floatingPrincipal));
    const coreWeaveFinancing = firstQuarter.financingCashSources.CRWV;
    assert.equal(Number(Object.entries(coreWeaveFinancing).filter(([key]) => key !== "total")
      .reduce((sum, [, amount]) => sum + amount, 0).toFixed(4)), coreWeaveFinancing.total);
    assert.equal(firstQuarter.financingLedger.TX26.beginningOutstanding, 4.583);
    const coreWeaveDebt = ledger.parentSpvReconciliation.find(row => row.spvId === "SPV_CRWV8");
    assert.equal(coreWeaveDebt.parentConsolidatedDebt, 46.873);
    assert.equal(coreWeaveDebt.netSystemWidePrincipal, 47.505);
    assert.equal(firstQuarter.financingLedger.TX26.lender, null);
    assert.equal(firstQuarter.financingLedger.TX26.undrawnCommitment, null);
    const tx26 = ledger.transactions.find(tx => tx.id === "TX26");
    assert.equal(tx26.amountDrawn, null);
    assert.equal(tx26.conditionalReconciliationBounds.asOf, "2026-09-30");
    assert.deepEqual(tx26.conditionalReconciliationBounds.cumulativeDrawdown, [4.583, 4.646]);
    assert.deepEqual(tx26.conditionalReconciliationBounds.standaloneCarryingValue, [4.503, 4.583]);
    assert.equal(tx26.carryingValue, null);
    const oracleInitialLease = firstQuarter.leaseCashSchedules.ORCL;
    assert.equal(oracleInitialLease.incremental.uncommencedCommitment, 0);
    assert.equal(oracleInitialLease.incremental.payment, 0);
    const oracleStartedLease = ledger.quarters.find(row => row.quarter === "2027Q1").leaseCashSchedules.ORCL;
    assert.equal(oracleStartedLease.incremental.payment, 0);
    assert.equal(oracleStartedLease.principalCashPaid, 0);
    assert.equal(oracleStartedLease.incrementalOperatingCashPaid, 0);
    assert.equal(ledger.quarters.at(-1).quarter, "2034Q4");
    await page.locator("#closeDataModalBtn").click();
    await page.locator('[data-network-entity="CRWV"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    const coreWeaveLease = panel.locator("[data-lease-disclosure]");
    assert.equal(await panel.locator('[data-financing-facility^="CRWV_DDTL"]').count(), 0);
    assert.match(await coreWeaveLease.innerText(), /47\.40 \(2026-09-30\)/);
    assert.match(await coreWeaveLease.locator("a").getAttribute("href"), /crwv-20260930\.htm$/);
    assert.match(await coreWeaveLease.innerText(), /18\.697 \/ 0\.649/);
    const coreWeaveSettings = JSON.parse(await scenario.inputValue());
    const sweepInput = { CRWV_DDTL55: { "2026Q4": 1, "2027Q1": 1 } };
    const sweepEvents = { CRWV_DDTL55: { "2027Q1": {
      triggered: true, projectedContractValue: 3.6, collateralCash: 0.04
    } } };
    coreWeaveSettings.facilitySweepCash = sweepInput;
    coreWeaveSettings.facilitySweepEvents = sweepEvents;
    await scenario.fill(JSON.stringify(coreWeaveSettings));
    await panel.locator("button").click();
    assert.deepEqual(JSON.parse(await scenario.inputValue()).facilitySweepCash, sweepInput);
    const facilityBounds = panel.locator("[data-tx26-bounds]");
    const facilityText = await facilityBounds.innerText();
    for (const value of ["$4.583B", "$4.583–4.646B", "$0–0.063B", "$4.503–4.583B", "$3.854–3.917B"]) {
      assert.ok(facilityText.includes(value), value);
    }
    assert.match(await facilityBounds.getAttribute("href"), /crwv-20260930\.htm$/);
    const hardwareDisclosure = panel.locator("[data-gpu-disclosure]");
    assert.match(await hardwareDisclosure.innerText(), /6/);
    assert.match(await hardwareDisclosure.locator("a").first().getAttribute("href"), /crwv-20251231\.htm$/);
    assert.match(await hardwareDisclosure.innerText(), /250,000 \(2024-12-31\)/);
    assert.match(await hardwareDisclosure.locator("a").last().getAttribute("href"), /d899798ds1\.htm$/);
    assert.equal(await panel.locator('[data-gpu-setting="economicLife"]').inputValue(), "5");
    await page.locator('[data-network-entity="ANTHROPIC"]').dispatchEvent("click");
    assert.equal(await panel.getAttribute("data-entity"), "ANTHROPIC", errors.join("\n"));
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    assert.equal(await panel.locator('[data-historical-financing="equity-2023"] meter').getAttribute("value"), "0.448");
    assert.equal(await panel.locator('[data-historical-financing="equity-2025"] meter').getAttribute("value"), "16.659");
    const anthropicLease = panel.locator("[data-lease-disclosure]");
    assert.match(await anthropicLease.innerText(), /451\.20 \(2026-09-30\)/);
    assert.match(await anthropicLease.innerText(), /2\.810 \/ 1\.674/);
    assert.match(await anthropicLease.locator("a").getAttribute("href"), /anthropicpbc-424b4\.htm$/);
    await panel.locator("[data-disclosed-lease-stress]").selectOption("10");
    assert.equal(JSON.parse(await scenario.inputValue()).disclosedLeaseStressYears, 10);
    await page.locator('[data-network-entity="NBIS"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    assert.equal(await panel.locator('[data-historical-financing="equity-2024"] meter').getAttribute("value"), "0.6675");
    assert.equal(await panel.locator('[data-historical-financing="equity-2025"] meter').getAttribute("value"), "1.1262");
    assert.equal(await panel.locator('[data-historical-financing="equity-2026"]').count(), 0);
    const nebiusLease = panel.locator("[data-lease-disclosure]");
    assert.match(await nebiusLease.innerText(), /13[.]24/);
    await panel.locator("[data-disclosed-lease-stress]").selectOption("12");
    assert.equal(JSON.parse(await scenario.inputValue()).disclosedLeaseStressYears, 12);
    for (const [id, life, filing] of [
      ["MSFT", /2–6/, /msft-20260630\.htm$/],
      ["AMZN", /5.*(?:subset|\u90e8\u5206)/, /amzn-20251231\.htm$/],
      ["GOOGL", /6/, /goog-20251231\.htm$/],
      ["META", /5–5\.5/, /meta-20251231\.htm$/],
      ["ORCL", /6/, /orcl-20260831\.htm$/]
    ]) {
      await page.locator('[data-network-entity="' + id + '"]').dispatchEvent("click");
      await page.locator("#tabBtnForecast").click();
      if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
      const disclosure = panel.locator("[data-gpu-disclosure]");
      assert.match(await disclosure.innerText(), life);
      assert.match(await disclosure.locator("a").getAttribute("href"), filing);
      if (["MSFT", "GOOGL", "META"].includes(id)) {
        await panel.locator("[data-disclosed-lease-stress]").selectOption("10");
        assert.equal(JSON.parse(await scenario.inputValue()).disclosedLeaseStressYears, 10);
        if (id === "GOOGL") {
          const share = panel.locator("[data-disclosed-lease-finance-share]");
          await share.fill("0.5");
          await share.press("Tab");
          const rate = panel.locator("[data-disclosed-lease-finance-rate]");
          await rate.fill("0");
          await rate.press("Tab");
        }
      }
      if (id === "ORCL") {
        await panel.locator("[data-oracle-commenced-finance]").selectOption("enabled");
        assert.equal(JSON.parse(await scenario.inputValue()).includeOracleCommencedFinanceLease, true);
        const leaseDelay = panel.locator("label").filter({ hasText: /Lease delay|起租延迟/ }).locator("input");
        await leaseDelay.fill("4");
        await leaseDelay.press("Tab");
        assert.equal(JSON.parse(await scenario.inputValue()).leaseDelayQuarters, 4);
      }
    }
    await page.locator('[data-network-entity="OPENAI"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    await page.locator('[data-network-entity="SPCX_XAI"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    const spacexEvidence = panel.locator("[data-consolidated-evidence]");
    const spacexText = await spacexEvidence.innerText();
    assert.ok(spacexText.includes("$7.560B"));
    assert.ok(spacexText.includes("14.575 / 51.294 / 38.844"));
    assert.ok((await spacexEvidence.getAttribute("href")).endsWith("/spaceexplorationtechnologi.htm"));
    await page.locator('[data-network-entity="ANTHROPIC"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    const restatedSource = panel.locator('[data-financing-facility="ANTHROPIC_RCF_RESTATED"]');
    assert.match(await restatedSource.innerText(), /14\.795/);
    assert.match(await restatedSource.innerText(), /2031-09-04/);
    assert.match(await restatedSource.getAttribute("href"), /anthropicpbc-424b4\.htm$/);
    await page.locator('[data-network-entity="OPENAI"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    const tranches = panel.locator("[data-financing-tranche]");
    assert.match(await panel.locator("[data-round-reconciliation]").innerText(), /122 \/ 80 \/ 42/);
    assert.equal(await tranches.count(), 8);
    const april2025 = panel.locator('[data-financing-tranche="2025Q2"]');
    assert.match(await april2025.innerText(), /2025Q2 \$7\.5B \(SoftBank Vision Fund 2\)/);
    const december2025 = panel.locator('[data-financing-tranche="2025-12-26"]');
    assert.match(await december2025.innerText(), /2025-12-26 \$22\.5B \(SoftBank Vision Fund 2\)/);
    const octoberTranche = panel.locator('[data-financing-tranche="2026-10-01"]');
    assert.match(await octoberTranche.innerText(), /2026-10-01 \$10B \(SoftBank Vision Fund 2\)/);
    assert.match(await octoberTranche.getAttribute("href"), /financial-report_q2fy2026_01_en\.pdf$/);
    const receiptControl = panel.locator("[data-openai-october-receipt]");
    assert.equal(await receiptControl.inputValue(), "exclude");
    await receiptControl.selectOption("include");
    assert.equal(JSON.parse(await scenario.inputValue()).includeObservedRoundReceipt, true);
    await receiptControl.selectOption("exclude");
    assert.equal(JSON.parse(await scenario.inputValue()).includeObservedRoundReceipt, false);
    const amazonTranche = panel.locator('[data-financing-tranche="2026Q3"]');
    assert.match(await amazonTranche.innerText(), /2026Q3 \$21\.3B \(Amazon\)/);
    assert.match(await amazonTranche.getAttribute("href"), /amzn-20260930\.htm$/);
    await page.locator('[data-network-entity="NVDA"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    await panel.locator("[data-nvidia-lease-preset]").selectOption("annual");
    assert.equal(JSON.parse(await scenario.inputValue()).includeNvidiaLeaseBuckets, true);
    const nvidiaSettings = JSON.parse(await scenario.inputValue());
    nvidiaSettings.sbEnergyProjects = [{
      readyQuarter: "2028Q1", leaseStartQuarter: "2028Q1", termQuarters: 8,
      cap: 12, paymentsByQuarter: { "2028Q1": 2 }, replacementLeaseOrSaleProceeds: 3
    }];
    await scenario.fill(JSON.stringify(nvidiaSettings));
    await panel.locator("button").click();
    assert.deepEqual(JSON.parse(await scenario.inputValue()).sbEnergyProjects, nvidiaSettings.sbEnergyProjects);
    await page.locator('[data-network-entity="AMZN"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    await page.locator('[data-network-entity="IREN"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    assert.match(await panel.locator("[data-gpu-disclosure]").innerText(), /150,000 \(2026-03-31\)/);
    const irenGpu = panel.locator("[data-gpu-disclosure]");
    assert.match(await irenGpu.innerText(), /50,000 NVIDIA B300/);
    assert.match(await irenGpu.innerText(), /3[.]5/);
    assert.equal(await irenGpu.locator('a[href$="iren-expands-ai-cloud-capacity-to-150000-gpus"]').count(), 1);
    assert.match(await irenGpu.innerText(), /Dell Marketing L\.P\..*6\.7.*2027H2/);
    assert.match(await irenGpu.locator("a").last().getAttribute("href"), /67ed720a-021d-471a-8d9c-ea109edec817$/);
    await page.locator('[data-network-entity="AVGO"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    const broadcomSettings = JSON.parse(await scenario.inputValue());
    const residualInput = { TX21: {
      "2028Q4": { customerLeaseDefault: true, coveredOutstanding: 10, rackSaleValue: 3 }
    } };
    broadcomSettings.residualSupportScenarios = residualInput;
    await scenario.fill(JSON.stringify(broadcomSettings));
    await panel.locator("button").click();
    assert.deepEqual(JSON.parse(await scenario.inputValue()).residualSupportScenarios, residualInput);
    await page.locator('[data-network-entity="AMZN"]').dispatchEvent("click");
    await page.locator("#tabBtnForecast").click();
    if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
    assert.match(await panel.locator("[data-lease-disclosure]").innerText(), /164[.]92/);
    await panel.locator("[data-amazon-lease-preset]").selectOption("annual");
    assert.equal(JSON.parse(await scenario.inputValue()).includeAmazonLeaseBuckets, true);
    const eligibleEquipment = panel.locator('[data-eligible-equipment="2027Q1"]');
    await eligibleEquipment.fill("2");
    await eligibleEquipment.press("Tab");
    const equipmentDraw = panel.locator('[data-equipment-draw="2027Q1"]');
    await equipmentDraw.fill("2");
    await equipmentDraw.press("Tab");
    assert.equal(JSON.parse(await scenario.inputValue()).facilityDrawdowns.AMZN_EQUIPMENT_DDTL["2027Q1"], 2);
    await page.locator("#openDataModalBtn").click();
    const equipmentDownload = page.waitForEvent("download");
    await page.locator("#dlAuditLedgerJson").click();
    const equipmentExport = JSON.parse(await fs.readFile(await (await equipmentDownload).path(), "utf8"));
    assert.deepEqual(equipmentExport.simulationOptions.overrides.NVDA.sbEnergyProjects, nvidiaSettings.sbEnergyProjects);
    assert.equal(equipmentExport.simulationOptions.includeFirstGpuRefresh, true);
    assert.deepEqual(equipmentExport.simulationOptions.overrides.AVGO.residualSupportScenarios, residualInput);
    const residualLedger = equipmentExport.quarters.find(entry => entry.quarter === "2028Q4").guaranteeLedger.TX21;
    assert.deepEqual([residualLedger.disclosedMaximum, residualLedger.calledThisQuarter, residualLedger.remainingDisclosedCap],
      [29, 5.5, 23.5]);
    const residualEvent = equipmentExport.creditEvents.find(event => event.txId === "TX21");
    assert.deepEqual([residualEvent.borrower, residualEvent.lender, residualEvent.recognizedLoss],
      ["ANTHROPIC", "AVGO", 5.5]);

    const tx11Project = equipmentExport.quarters.find(entry => entry.quarter === "2028Q1")
      .guaranteeLedger.TX11.projects[0];
    assert.deepEqual([tx11Project.effectiveExposure, tx11Project.rentPaid, tx11Project.replacementLeaseOrSaleProceeds],
      [10, 2, 3]);
    const openingCreditLedger = equipmentExport.quarters[0].financingLedger;
    assert.deepEqual(equipmentExport.simulationOptions.overrides.CRWV.facilitySweepCash, sweepInput);
    assert.deepEqual(equipmentExport.simulationOptions.overrides.CRWV.facilitySweepEvents, sweepEvents);
    assert.equal(openingCreditLedger.CRWV_DDTL50.maturityDate, "2031-11-15");
    assert.equal(openingCreditLedger.CRWV_DDTL55.maturityDate, "2031-09-01");
    assert.equal(openingCreditLedger.CRWV_DDTL55.assumedCashSweepPaid, undefined);
    const securedNotes = openingCreditLedger.CORZ_SECURED_2031;
    assert.equal(securedNotes?.issuer, "Core Scientific Finance I LLC");
    assert.equal(securedNotes.borrower, "CORZ");
    assert.equal(securedNotes.maturityDate, "2031-05-15");
    assert.equal(securedNotes.principalSchedule.firstInstallmentDate, null);
    assert.equal(Number((securedNotes.principalSchedule.originalPrincipal * securedNotes.principalSchedule.annualRate / securedNotes.principalSchedule.paymentsPerYear).toFixed(5)), 0.18975);
    assert.equal(securedNotes.beginningOutstanding, 3.3);
    const restatedAnthropic = openingCreditLedger.ANTHROPIC_RCF_RESTATED;
    assert.equal(restatedAnthropic.lettersOfCredit, 0.205);
    assert.equal(restatedAnthropic.undrawnCommitment, 14.795);
    assert.equal(restatedAnthropic.endingOutstanding, 0);
    assert.equal(restatedAnthropic.lender, null);
    assert.equal(openingCreditLedger.TX17A, undefined);
    assert.equal(openingCreditLedger.TX17B, undefined);
    const oracleCommenced = equipmentExport.quarters[0].leaseCashSchedules.ORCL;
    assert.equal(oracleCommenced.recognizedFinance.payment, 0.2067);
    assert.equal(oracleCommenced.principalCashPaid, 0.0798);
    assert.equal(oracleCommenced.incremental.uncommencedCommitment, 0);
    const equipmentQuarter = equipmentExport.quarters.find(entry => entry.quarter === "2027Q1");
    assert.equal(equipmentQuarter.leaseCashSchedules.ORCL.incremental.payment, 0);
    const sweepLoan = equipmentQuarter.financingLedger.CRWV_DDTL55;
    assert.equal(sweepLoan.assumedEventSweep.paid, 0.04);
    assert.equal(sweepLoan.assumedEventSweep.targetMet, false);
    assert.equal(sweepLoan.assumedCashSweepPaid, 0.215);
    assert.equal(sweepLoan.principalRepayment, 0.255);
    assert.equal(sweepLoan.endingOutstanding, 1.3);
    const equipmentFacility = equipmentQuarter.financingLedger.AMZN_EQUIPMENT_DDTL;
    assert.equal(equipmentFacility.newDrawdown, 2);
    assert.equal(equipmentQuarter.leaseCashSchedules.MSFT.incremental.payment, 1.1394);
    assert.equal(equipmentQuarter.leaseCashSchedules.GOOGL.incremental.payment, 0.6525);
    assert.equal(equipmentQuarter.leaseCashSchedules.GOOGL.incremental.financePrincipal, 0.3263);
    assert.equal(equipmentQuarter.leaseCashSchedules.GOOGL.incremental.ocfCashPayment, 0.3262);
    assert.deepEqual(equipmentQuarter.leaseCashSchedules.GOOGL.incremental.financeLiabilityBridge, {
      opening: 0, newlyRecognized: 13.05, principalPaid: 0.3263, rounding: 0.0001, closing: 12.7238
    });
    assert.equal(equipmentQuarter.leaseCashSchedules.META.incremental.payment, 0.8893);
    assert.equal(equipmentQuarter.financingCashSources.AMZN.contractualTermDraw, 2);
    assert.deepEqual(equipmentFacility.trancheBalances, [
      { drawQuarter: "2027Q1", maturityQuarter: "2032Q1", principal: 2 }
    ]);
    await page.locator("#closeDataModalBtn").click();
    for (const id of ["OPENAI", "ANTHROPIC", "CRWV"]) {
      await page.locator('[data-network-entity="' + id + '"]').dispatchEvent("click");
      await page.locator("#tabBtnForecast").click();
      if (await panel.getAttribute("open") === null) await panel.locator("summary").click();
      const companySettings = JSON.parse(await scenario.inputValue());
      companySettings.financing = { mode: "manual", capacity: 40, quarterlyLimit: 10, annual: { 2027: { equity: 4 } } };
      await scenario.fill(JSON.stringify(companySettings));
      await panel.locator("button").click();
      const year = panel.locator("tbody tr").first();
      const receipts = year.locator("td").nth(7);
      const closingCash = year.locator("td").last();
      const chartCashMeter = panel.locator('[data-financing-closing-cash="2027"] meter');
      const fourRequested = Number(await receipts.innerText());
      assert.ok(fourRequested >= 0 && fourRequested <= 4, id);
      await year.locator("input").first().fill("8");
      await year.locator("input").first().press("Tab");
      const eightRequested = Number(await receipts.innerText());
      assert.ok(eightRequested >= fourRequested && eightRequested <= 6, id);
      const enabledCash = await closingCash.innerText();
      assert.equal(Number(await chartCashMeter.getAttribute("value")).toFixed(2), enabledCash, id);
      await panel.locator("[data-scenario-financing-freeze]").selectOption("freeze");
      assert.equal(await receipts.innerText(), "0.00", id);
      const frozenCash = await closingCash.innerText();
      if (eightRequested > 0) assert.notEqual(frozenCash, enabledCash, id);
      assert.equal(Number(await chartCashMeter.getAttribute("value")).toFixed(2), frozenCash, id);
      await panel.locator("[data-scenario-financing-freeze]").selectOption("enabled");
      await panel.locator("select").first().selectOption("curve");
      const growth = panel.getByLabel(/Initial financing growth|初始融资增速/);
      await growth.fill("0");
      await growth.press("Tab");
      const equity = panel.getByLabel("equity ($B)", { exact: true });
      await equity.fill("6");
      await equity.press("Tab");
      assert.ok(Number(await receipts.innerText()) <= 6, id);
      await panel.locator("select").first().selectOption("manual");
      assert.equal(Number(await receipts.innerText()), eightRequested, id);
    }
    await page.locator("#openContractRisk").click();
    const dashboard = page.locator("#contractRiskDialog");
    const exposureBasis = dashboard.locator("#contractRiskCommercialExposure");
    await exposureBasis.selectOption("quarterly-spending");
    assert.equal(await exposureBasis.inputValue(), "quarterly-spending");
    await exposureBasis.selectOption("term-average");
    const securitiesSale = dashboard.locator("#contractRiskInvestmentRealization");
    await securitiesSale.fill("50");
    await securitiesSale.press("Tab");
    assert.equal(await securitiesSale.inputValue(), "50");
    await securitiesSale.fill("0");
    await securitiesSale.press("Tab");
    await dashboard.locator("#contractRiskCompany").selectOption("ANTHROPIC");
    assert.match(await dashboard.locator("#contractRiskOutput").innerText(), /TX13.*110/s);
    assert.equal(await dashboard.locator("table").last().locator("tbody tr").count(), 50);
    const firstComparison = await dashboard.locator("table").first().locator("tbody tr").first().innerText();
    await dashboard.locator("#contractRiskScenario").selectOption("demand75");
    const stressed = await dashboard.locator("table").first().locator("tbody tr").first().innerText();
    assert.notEqual(stressed.split("\t")[2], firstComparison.split("\t")[2]);
    await dashboard.locator("#contractRiskQuarter").selectOption("2027Q4");
    assert.match(await dashboard.locator("#contractRiskOutput").innerText(), /TX13/);
    await dashboard.locator("#contractRiskAssumptionContract").selectOption("TX13");
    const contractCash = dashboard.locator("#contractRiskAssumptionCash");
    await contractCash.fill("2");
    await contractCash.press("Tab");
    const tx13 = dashboard.locator("table").nth(3).locator("tbody tr").filter({ hasText: "TX13" });
    assert.equal(await tx13.locator("td").nth(5).innerText(), "2");
    assert.equal(await tx13.locator("td").nth(6).innerText(), "2");
    assert.equal(await tx13.locator("td").nth(9).innerText(), "Assumption");
    assert.deepEqual((await tx13.locator("td").allTextContents()).slice(20, 24), ["2", "0", "0", "2"]);
    const cancelAmount = dashboard.locator("#contractRiskCancelAmount");
    const cancelFee = dashboard.locator("#contractRiskCancellationFee");
    await cancelAmount.fill("1");
    await cancelFee.fill("20");
    await cancelFee.press("Tab");
    assert.equal(await tx13.locator("td").nth(4).innerText(), "2");
    assert.equal(await tx13.locator("td").nth(5).innerText(), "2.2");
    assert.deepEqual((await tx13.locator("td").allTextContents()).slice(24, 26), ["1", "0.2"]);
    assert.match(await dashboard.locator("table").nth(3).locator("thead th").nth(26).innerText(),
      /Service fee waiver|服务费减免/);
    assert.equal(await tx13.locator("td").nth(26).innerText(), "0");
    assert.match(await tx13.locator("td").nth(27).innerText(), /Executed|已签署/);
    assert.match(await tx13.locator("td").nth(28).innerText(), /Take-or-pay|照付不议/);
    assert.match(await tx13.locator("td").nth(29).innerText(), /Incremental cash|计入增量现金/);
    await cancelAmount.fill("");
    await cancelAmount.press("Tab");
    assert.deepEqual((await dashboard.locator("table").nth(2).locator("tbody td").allTextContents()).slice(-4),
      ["0", "2", "2", "0"]);
    await dashboard.locator("#contractRiskCompany").selectOption("AMZN");
    assert.deepEqual((await dashboard.locator("table").nth(2).locator("tbody td").allTextContents()).slice(-8, -4),
      ["0", "2", "2", "0"]);
    await dashboard.locator("#contractRiskComparison").selectOption("rolloverFailure");
    assert.match(await dashboard.locator("table").first().innerText(), /Debt rollover failure|债务无法展期/);
    await dashboard.locator("#contractRiskCompany").selectOption("AMZN");
    assert.match(await dashboard.locator("table").nth(6).innerText(), /159\.64/);
    assert.match(await dashboard.locator("table").nth(1).innerText(), /19\.38%–100%/);
    const floorColumn = dashboard.locator("table").nth(1);
    assert.match(await floorColumn.innerText(), /13\.955–72/);
    assert.match(await floorColumn.locator("th").last().innerText(), /Top-up to committed spending floor|已承诺支出补足额/);
    assert.equal(await floorColumn.locator("td").last().innerText(), "0");
    assert.match(await dashboard.locator("table").nth(6).locator("a").getAttribute("href"), /amzn-20260930/);
    await dashboard.locator("#contractRiskCompany").selectOption("NBIS");
    const nebiusPeriods = dashboard.locator("table").nth(7);
    assert.equal(await nebiusPeriods.locator("tbody tr").count(), 6);
    assert.match(await nebiusPeriods.innerText(), /2027.*0\.2871/s);
    assert.match(await nebiusPeriods.locator("a").first().getAttribute("href"), /nbis-ex99d2/);
    await dashboard.locator("#contractRiskCompany").selectOption("DLR");
    const digitalRealtyGuidance = dashboard.locator("table").nth(7).locator("tbody tr").first();
    assert.deepEqual((await digitalRealtyGuidance.locator("td").allTextContents()).slice(2, 5), ["0.8", "1.2", "Forecast"]);
    assert.match(await digitalRealtyGuidance.locator("a").getAttribute("href"), /dlr-20260930/);
    await dashboard.locator("#contractRiskCompany").selectOption("EQIX");
    const equinixGuidance = dashboard.locator("table").nth(7).locator("tbody tr").last();
    assert.deepEqual((await equinixGuidance.locator("td").allTextContents()).slice(2, 5), ["0.141", "0.161", "Forecast"]);
    assert.match(await equinixGuidance.locator("a").getAttribute("href"), /a991eqix-q326xpr/);
    await dashboard.locator("#contractRiskAssumptionCash").fill("0");
    await dashboard.locator("#contractRiskCompany").selectOption("SMCI");
    await dashboard.locator("#contractRiskScenario").selectOption("fullUnallocatedCut");
    const fullCutCells = dashboard.locator("table").first().locator("tbody tr").first().locator("td");

    const fullCutDownload = page.waitForEvent("download");
    await dashboard.getByRole("button", { name: /^(Export ledgers|导出台账)$/ }).click();
    const fullCutExport = JSON.parse(await fs.readFile(await (await fullCutDownload).path(), "utf8"));
    const ranks = fullCutExport.result.riskRanking.filter(row => row.rank !== null);
    const smci = ranks.find(row => row.id === "SMCI");
    assert.equal(await fullCutCells.nth(3).innerText(), String(smci.peakFundingGap));
    assert.equal(await fullCutCells.nth(5).innerText(), smci.firstLiquidityWarning ?? "—");
    assert.equal(new Set(ranks.map(row => row.rank)).size, ranks.length);
    for (const row of ranks.slice(0, 2)) {
      await dashboard.locator("#contractRiskCompany").selectOption(row.id);
      assert.equal(await fullCutCells.nth(1).innerText(), String(row.rank));
    }
    await dashboard.locator("#contractRiskAssumptionCash").fill("2");
    await dashboard.locator("#contractRiskScenario").selectOption("baseline");
    await dashboard.locator("#contractRiskCompany").selectOption("MSFT");
    assert.match(await dashboard.locator("table").nth(2).innerText(), /8\.0468/);
    const procurement = dashboard.locator("table").nth(8);
    assert.deepEqual(await procurement.locator("tbody tr td:nth-child(3)").allTextContents(), ["26.5", "35.7", "4", "8.6"]);
    assert.match(await procurement.locator("a").first().getAttribute("href"), /msft-20260930/);
    await dashboard.locator("#contractRiskCompany").selectOption("GOOGL");
    const alphabetScope = dashboard.locator("table").nth(7);
    assert.deepEqual(await alphabetScope.locator("tbody tr td:nth-child(2)").allTextContents(), ["213.4", "802.1", "4.5", "22.8"]);
    assert.match(await alphabetScope.locator("a").first().getAttribute("href"), /goog-20260930/);
    await dashboard.locator("#contractRiskCompany").selectOption("META");
    const vistra = dashboard.locator("table").nth(3).locator("tbody tr").filter({ hasText: "TX69" });
    assert.equal(await vistra.locator("td").nth(13).innerText(), "2609");
    assert.equal(await vistra.locator("td").nth(14).innerText(), "20");
    assert.equal(await vistra.locator("td").nth(5).innerText(), "—");
    await dashboard.locator("#contractRiskCompany").selectOption("OPENAI");
    const contractRows = dashboard.locator("table").nth(3).locator("tbody tr");
    assert.equal(await contractRows.filter({ hasText: "TX53" }).locator("td").nth(13).innerText(), "1000");
    const broadcom = contractRows.filter({ hasText: "TX55" }).locator("td");
    assert.equal(await broadcom.nth(13).innerText(), "—");
    assert.equal(await broadcom.nth(15).innerText(), "10000");
    assert.equal(await broadcom.nth(5).innerText(), "—");
    await dashboard.locator("#contractRiskCompany").selectOption("APLD");
    const polaris = contractRows.filter({ hasText: "TX28" }).locator("td");
    assert.equal(await polaris.nth(16).innerText(), "10.71");
    assert.equal(await polaris.nth(17).innerText(), "27.4");
    assert.match(await polaris.nth(18).locator("a").getAttribute("href"), /apldpresentation11232026/);
    assert.match(await polaris.nth(19).locator("a").getAttribute("href"), /apldq127earningsrelease/);
    assert.equal(await polaris.nth(5).innerText(), "—");
    await cancelAmount.fill("1");
    await cancelFee.fill("20");
    await cancelFee.press("Tab");
    const contractDownload = page.waitForEvent("download");
    await dashboard.getByRole("button", { name: /^(Export ledgers|导出台账)$/ }).click();
    const exported = await contractDownload;
    assert.equal(exported.suggestedFilename(), "contract_risk_ledger.json");
    const contractExport = JSON.parse(await fs.readFile(await exported.path(), "utf8"));
    assert.equal(contractExport.inputs.entities.length, 50);
    assert.equal(contractExport.inputs.transactions.length, 82);
    assert.equal(contractExport.inputs.options.overrides.ORCL.leaseDelayQuarters, 4);
    const exportedSchedule = contractExport.inputs.options.contractRisk.incrementalSchedules.TX13;
    assert.equal(exportedSchedule.remainingObligation, 3);
    assert.equal(exportedSchedule.assumedPartialCancellationConsent, true);
    assert.equal(exportedSchedule.partialCancellationPenaltyRate, 0.2);
    assert.equal(contractExport.inputs.options.contractRisk.byTransaction.TX13.cancelAmount, 1);
    const replayed = runContractRiskScenario(contractExport.inputs.entities, contractExport.inputs.transactions,
      contractExport.scenario, contractExport.inputs.options);
    assert.deepEqual(replayed.timeline["2027Q4"].contractPaymentLedger, contractExport.result.timeline["2027Q4"].contractPaymentLedger);
    assert.equal(replayed.timeline["2027Q4"].contractPaymentLedger.TX13.actualCashPaid, 2.2);
    const retainedReplay = runContractRiskScenario(contractExport.inputs.entities, contractExport.inputs.transactions,
      contractExport.comparison, contractExport.inputs.comparisonOptions);
    assert.deepEqual(retainedReplay.timeline["2027Q4"].contractPaymentLedger,
      contractExport.compared.timeline["2027Q4"].contractPaymentLedger);
    assert.equal(retainedReplay.timeline["2027Q4"].contractPaymentLedger.TX13.actualCashPaid, 3);
    assert.deepEqual(replayed.riskRanking, contractExport.result.riskRanking);
    await dashboard.getByRole("button", { name: /^(Close|关闭)$/ }).click();
    assert.equal(await dashboard.isVisible(), false);
    assert.deepEqual(externalRequests, []);
    assert.deepEqual(errors, []);
    console.log("Browser interaction passed:", url.split("/").at(-1));
  } finally {
    await page.close();
  }
}

async function main() {
  let browser;
  try {
    const executablePath = process.env.AI_CREDIT_BROWSER_EXECUTABLE;
    browser = await chromium.launch(executablePath ? { executablePath } :
      { channel: process.env.AI_CREDIT_BROWSER_CHANNEL || "chrome" });
    for (const page of pages) await checkPage(browser, "http://audit7.test/" + page);
  } finally {
    await browser?.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

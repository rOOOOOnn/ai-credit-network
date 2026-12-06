  const baselineCredit = { fundingAvailability: 100, interestRate: 7.5, refiSuccessRate: 85, maxCapacity: 250, creditTighteningBps: 0 };
  const scenarioPresets = {
    baseline: {
      quarter: "2027Q4",
      en: "Baseline assumptions: 100% modeled funding availability, 85% refinancing success, 7.5% borrowing rate.",
      zh: "\u57fa\u51c6\u5047\u8bbe\uff1a\u878d\u8d44\u53ef\u7528\u6027 100%\uff0c\u518d\u878d\u8d44\u6210\u529f\u7387 85%\uff0c\u501f\u6b3e\u5229\u7387 7.5%\u3002"
    },
    source_calibrated: {
      quarter: "2026Q4",
      researchOpeningAsOf: "2026-12-06",
      en: "Uses disclosed cash, revenue and operating cash flow to calibrate eligible 2026Q4 model openings.",
      zh: "\u4f7f\u7528\u5df2\u62ab\u9732\u7684\u73b0\u91d1\u3001\u8425\u6536\u548c\u7ecf\u8425\u73b0\u91d1\u6d41\u6821\u51c6\u7b26\u5408\u6761\u4ef6\u7684 2026Q4 \u6a21\u578b\u671f\u521d\u503c\u3002"
    },
    highest_risk: {
      quarter: "2027Q2", forceHighest: true,
      en: "Forces the highest-ranked company at 2026Q3 into simulated default to show network transmission.",
      zh: "\u5047\u8bbe 2026Q3 \u98ce\u9669\u6392\u540d\u9996\u4f4d\u7684\u516c\u53f8\u8fdb\u5165\u6a21\u62df\u8fdd\u7ea6\uff0c\u89c2\u5bdf\u98ce\u9669\u4f20\u5bfc\u3002"
    },
    credit_tightening: {
      quarter: "2027Q4",
      ocean: { fundingAvailability: 30, interestRate: 12, refiSuccessRate: 40, maxCapacity: 50, creditTighteningBps: 325 },
      en: "Credit stress: 30% funding availability, 40% refinancing success, 12% borrowing rate and a 325 bp tightening assumption.",
      zh: "\u4fe1\u8d37\u538b\u529b\uff1a\u878d\u8d44\u53ef\u7528\u6027 30%\uff0c\u518d\u878d\u8d44\u6210\u529f\u7387 40%\uff0c\u501f\u6b3e\u5229\u7387 12%\uff0c\u4fe1\u7528\u6536\u7d27 325 \u4e2a\u57fa\u70b9\u3002"
    },
    gpu_haircut: {
      quarter: "2027Q2", haircut: 0.4,
      ocean: { fundingAvailability: 70, interestRate: 9.5, refiSuccessRate: 60, maxCapacity: 150, creditTighteningBps: 150 },
      en: "GPU collateral falls 40%, with 70% funding availability and 60% refinancing success.",
      zh: "GPU \u62b5\u62bc\u54c1\u8d2c\u503c 40%\uff0c\u878d\u8d44\u53ef\u7528\u6027 70%\uff0c\u518d\u878d\u8d44\u6210\u529f\u7387 60%\u3002"
    },
    rev_shock_50: {
      quarter: "2027Q2",
      overrides: { NVDA: { revGrowth: -0.5, revDecel: 0 }, CRWV: { revGrowth: -0.5, revDecel: 0 }, ORCL: { revGrowth: -0.35, revDecel: 0 } },
      en: "Revenue growth assumption: NVIDIA and CoreWeave -50%, Oracle -35%.",
      zh: "\u8425\u6536\u589e\u901f\u5047\u8bbe\uff1aNVIDIA \u548c CoreWeave -50%\uff0cOracle -35%\u3002"
    },
    round5_downside: {
      quarter: "2029Q4", round5Path: "downside",
      ocean: { fundingAvailability: 70, refiSuccessRate: 65, interestRate: 9, creditTighteningBps: 150 },
      en: "Round 5 downside: higher Amazon investment, slower NVIDIA growth, and tighter funding.",
      zh: "\u7b2c\u4e94\u8f6e\u4e0b\u884c\u60c5\u666f\uff1a\u4e9a\u9a6c\u900a\u6295\u8d44\u504f\u9ad8\uff0c\u82f1\u4f1f\u8fbe\u589e\u957f\u653e\u7f13\uff0c\u878d\u8d44\u6536\u7d27\u3002"
    },
    round5_severe: {
      quarter: "2029Q4", round5Path: "severe", haircut: 0.4,
      ocean: { fundingAvailability: 30, refiSuccessRate: 40, interestRate: 12, maxCapacity: 50, creditTighteningBps: 325 },
      en: "Round 5 severe stress: persistent investment, NVIDIA revenue contraction, restricted funding and a 40% GPU haircut.",
      zh: "\u7b2c\u4e94\u8f6e\u4e25\u91cd\u538b\u529b\uff1a\u6301\u7eed\u9ad8\u6295\u8d44\uff0c\u82f1\u4f1f\u8fbe\u8425\u6536\u6536\u7f29\uff0c\u878d\u8d44\u53d7\u9650\uff0cGPU \u62b5\u62bc\u54c1\u8d2c\u503c 40%\u3002"
    },
    funding_freeze: {
      quarter: "2027Q4",
      ocean: { fundingAvailability: 0, refiSuccessRate: 0, maxCapacity: 0 },
      en: "Market financing and rollover freeze, including OpenAI and Anthropic. Eligible committed draws and documented receipts remain available.",
      zh: "\u51bb\u7ed3\u5e02\u573a\u878d\u8d44\u548c\u503a\u52a1\u5c55\u671f\uff0c\u5305\u62ec OpenAI \u548c Anthropic\u3002\u7b26\u5408\u6761\u4ef6\u7684\u627f\u8bfa\u63d0\u6b3e\u548c\u6709\u8bb0\u5f55\u7684\u6536\u6b3e\u4ecd\u53ef\u7528\u3002"
    }
  };

  function round5Options() {
    return { lifecycle: true, financing: true, forecasts: true, path: state.round5Path ?? "base" };
  }

  function presetInputs() {
    return JSON.stringify([state.ocean, state.overrides, state.gpuCollateralHaircut, [...state.forcedDefaults]]);
  }

  function applyScenarioPreset(id) {
    const preset = scenarioPresets[id];
    state.ocean = { ...baselineCredit, ...preset.ocean };
    state.overrides = structuredClone(preset.overrides ?? {});
    state.gpuCollateralHaircut = preset.haircut ?? 0;
    state.round5Path = preset.round5Path ?? "base";
    state.researchOpeningAsOf = preset.researchOpeningAsOf;
    state.forcedDefaults.clear();
    if (preset.forceHighest) {
      const top = getFragilityRanking("2026Q3")[0];
      if (top) {
        state.forcedDefaults.add(top.entity.id);
        state.selectedNodeId = top.entity.id;
      }
    }
    state.currentQuarter = preset.quarter;
  }

  function observeNetworkSize() {
    const container = document.getElementById("networkContainer");
    const observer = new ResizeObserver(() => {
      const nextWidth = container.clientWidth;
      const nextHeight = container.clientHeight;
      if (!nextWidth || !nextHeight || (nextWidth === width && nextHeight === height)) return;
      const scale = Math.min(nextWidth, nextHeight) / Math.min(width, height);
      const zoom = d3.zoomTransform(svg.node());
      for (const position of Object.values(state.nodePositions)) {
        position.x = nextWidth / 2 + (position.x - width / 2) * scale;
        position.y = nextHeight / 2 + (position.y - height / 2) * scale;
      }
      const panX = (zoom.x + (zoom.k - 1) * width / 2) * scale;
      const panY = (zoom.y + (zoom.k - 1) * height / 2) * scale;
      width = nextWidth;
      height = nextHeight;
      svg.attr("viewBox", [0, 0, width, height]);
      svg.call(zoomBehavior.transform, d3.zoomIdentity.translate(
        panX + (1 - zoom.k) * width / 2, panY + (1 - zoom.k) * height / 2
      ).scale(zoom.k));
      renderNetwork();
    });
    observer.observe(container);
  }

function renderResearchObservations(observations, openingAsOf) {
  const table = document.getElementById("financialsTable");
  const rows = Object.values(observations ?? {});
  if (!rows.length) return;
  const zh = state.lang === "zh";
  const labels = zh ? {
    revenue: "\u8425\u6536", operatingIncome: "\u8425\u4e1a\u5229\u6da6", ocf: "\u7ecf\u8425\u73b0\u91d1\u6d41",
    capex: "\u8d44\u672c\u5f00\u652f", debt: "\u501f\u6b3e\u8d26\u9762\u4f59\u989d", cash: "\u73b0\u91d1", shortTermInvestments: "\u77ed\u671f\u6295\u8d44",
    fcf: "\u81ea\u7531\u73b0\u91d1\u6d41", grossProfit: "\u6bdb\u5229", interestExp: "\u5229\u606f\u8d39\u7528"
  } : {
    revenue: "Revenue", operatingIncome: "Operating income", ocf: "Operating cash flow",
    capex: "Cash CapEx", debt: "Borrowings at carrying value", cash: "Cash and equivalents", shortTermInvestments: "Short-term investments",
    fcf: "Free cash flow", grossProfit: "Gross profit", interestExp: "Interest expense"
  };
  const section = document.createElement("section");
  if (openingAsOf) section.dataset.researchOpening = "";
  else section.dataset.researchObservations = "";
  section.className = "py-2 text-xs text-slate-200";
  const heading = document.createElement("h3");
  heading.textContent = zh ? "\u622a\u81f3\u6240\u9009\u65f6\u70b9\u5df2\u62ab\u9732\u7684\u8d22\u52a1\u6570\u636e" : "Financial disclosures available by this quarter";
  if (openingAsOf) {
    heading.textContent = zh ? `\u6a21\u578b\u671f\u521d\u6821\u51c6\u6765\u6e90\uff08\u622a\u81f3 ${openingAsOf}）` : `Model opening calibration sources (as of ${openingAsOf})`;
  }
  section.append(heading);
  for (const row of rows) {
    const line = document.createElement("p");
    line.className = "py-1";
    const amount = new Intl.NumberFormat(zh ? "zh-CN" : "en-US").format(row.value);
    line.textContent = `${labels[row.metricId]} ${amount} ${zh ? "\u767e\u4e07\u7f8e\u5143" : "USD million"} · ${row.periodEnd} · `;
    const source = document.createElement("a");
    source.href = row.sourceUrl;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    source.className = "underline";
    source.textContent = `${row.sourceDocument} (${row.evidenceClass}, ${row.publicationDate})`;
    source.title = `${row.tableReference} · ${row.definition}`;
    line.append(source);
    section.append(line);
  }
  table.append(section);
}

function renderFacilityMaturities(ledger, entityId) {
  const facilities = Object.values(ledger ?? {}).filter(row => row.borrower === entityId)
    .sort((left, right) => (left.maturityDate ?? "9999").localeCompare(right.maturityDate ?? "9999") ||
      left.txId.localeCompare(right.txId));
  if (!facilities.length) return;
  const labels = state.lang === "zh"
    ? ["\u60c5\u666f\u503a\u52a1\u5230\u671f\u4e0e\u655e\u53e3", "\u878d\u8d44\u5de5\u5177", "\u5230\u671f\u65e5", "\u672a\u507f\u672c\u91d1", "\u5230\u671f\u672a\u4ed8"]
    : ["Scenario debt maturities and exposures", "Facility", "Maturity", "Principal outstanding", "Unpaid at maturity"];
  const fmt = value => value == null ? "\u2014" : fmtB(value);
  const section = document.createElement("section");
  section.dataset.facilityMaturities = "";
  section.className = "overflow-x-auto py-2 text-xs text-slate-200";
  const heading = document.createElement("h3");
  heading.textContent = labels[0];
  const table = document.createElement("table");
  table.className = "mt-1 w-full text-left";
  table.setAttribute("aria-label", labels[0]);
  const header = table.createTHead().insertRow();
  for (const label of labels.slice(1)) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.className = "py-1 pr-2";
    cell.textContent = label;
    header.append(cell);
  }
  const body = table.createTBody();
  for (const facility of facilities) {
    const row = body.insertRow();
    const values = [facility.txId, facility.maturityDate ?? "\u2014",
      fmt(facility.endingOutstanding), fmt(facility.unpaidMaturityPrincipal)];
    for (const value of values) {
      const cell = row.insertCell();
      cell.className = "py-1 pr-2";
      cell.textContent = value;
    }
  }
  section.append(heading, table);
  document.getElementById("financialsTable").append(section);
}

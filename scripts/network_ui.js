  const baselineCredit = { fundingAvailability: 100, interestRate: 7.5, refiSuccessRate: 85, maxCapacity: 250, creditTighteningBps: 0 };
  const scenarioPresets = {
    baseline: {
      quarter: "2027Q4",
      en: "Baseline assumptions: 100% modeled funding availability, 85% refinancing success, 7.5% borrowing rate.",
      zh: "\u57fa\u51c6\u5047\u8bbe\uff1a\u878d\u8d44\u53ef\u7528\u6027 100%\uff0c\u518d\u878d\u8d44\u6210\u529f\u7387 85%\uff0c\u501f\u6b3e\u5229\u7387 7.5%\u3002"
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
      overrides: Object.fromEntries(["OPENAI", "ANTHROPIC"].map(id => [id, {
        financing: { mode: "manual", capacity: 0, quarterlyLimit: 0 }
      }])),
      en: "Freezes scenario financing for OpenAI and Anthropic. Scheduled equity, credit draws and rollovers follow their own rules.",
      zh: "\u51bb\u7ed3 OpenAI \u548c Anthropic \u7684\u60c5\u666f\u878d\u8d44\u3002\u8ba1\u5212\u80a1\u6743\u3001\u6388\u4fe1\u63d0\u6b3e\u548c\u503a\u52a1\u5c55\u671f\u5206\u522b\u6309\u5404\u81ea\u89c4\u5219\u5904\u7406\u3002"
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

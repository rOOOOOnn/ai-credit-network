  function installContractRiskDashboard(labels) {
    const anchor = document.getElementById("openDataModalBtn");
    const button = document.createElement("button");
    button.id = "openContractRisk";
    button.className = anchor.className;
    button.textContent = labels.title;
    anchor.after(button);

    const dialog = document.createElement("dialog");
    dialog.id = "contractRiskDialog";
    dialog.className = "bg-[#111827] text-slate-100 border border-slate-600 rounded-lg p-5 w-[94vw] max-w-7xl max-h-[90vh] overflow-auto";
    document.body.append(dialog);

    const add = (parent, tag, value) => {
      const element = document.createElement(tag);
      if (value != null) element.textContent = value;
      parent.append(element);
      return element;
    };
    const heading = add(dialog, "h2", labels.title);
    heading.className = "text-xl font-semibold mb-3";
    const controls = add(dialog, "div");
    controls.className = "flex flex-wrap gap-3 mb-4";
    const select = (name, id) => {
      const label = add(controls, "label", name + " ");
      const input = add(label, "select");
      input.id = id;
      input.className = "bg-slate-800 border border-slate-600 rounded p-1";
      return input;
    };
    const scenario = select(labels.scenario, "contractRiskScenario");
    const comparison = select(labels.comparison, "contractRiskComparison");
    const proxy = select(labels.commercialExposure, "contractRiskCommercialExposure");
    const company = select(labels.company, "contractRiskCompany");
    company.setAttribute("aria-label", labels.company);
    const pickQuarter = select(labels.quarter, "contractRiskQuarter");
    const contractInput = select(labels.assumptionContract, "contractRiskAssumptionContract");
    const assumptionLabel = add(controls, "label", labels.assumptionAmount + " ");
    const cashInput = add(assumptionLabel, "input");
    cashInput.id = "contractRiskAssumptionCash";
    cashInput.type = "number";
    cashInput.min = "0";
    cashInput.step = "any";
    cashInput.className = "w-24 bg-slate-800 border border-slate-600 rounded p-1";
    const scenarioNumber = (name, id) => {
      const input = add(add(controls, "label", name + " "), "input");
      Object.assign(input, { id, type: "number", min: "0", step: "any", className: cashInput.className });
      return input;
    };
    const cancelAmount = scenarioNumber(labels.assumedCancelAmount, "contractRiskCancelAmount");
    const cancellationFee = scenarioNumber(labels.assumedCancellationFee, "contractRiskCancellationFee");
    const realization = scenarioNumber(labels.investmentRealization, "contractRiskInvestmentRealization");
    realization.max = "100";
    realization.value = "0";
    const option = (input, id, title) => { add(input, "option", title).value = id; };
    for (const [id, title] of Object.entries(labels.commercialExposureBases)) option(proxy, id, title);
    for (const [id, title] of Object.entries(labels.scenarios)) {
      option(scenario, id, title);
      option(comparison, id, title);
    }
    comparison.value = "systemic";
    const download = add(controls, "button", labels.download);
    download.type = "button";
    const close = add(controls, "button", labels.close);
    close.type = "button";
    close.addEventListener("click", () => dialog.close());
    const note = add(dialog, "p", labels.note);
    note.className = "text-sm text-slate-300 mb-3";
    const content = add(dialog, "div");
    content.id = "contractRiskOutput";
    const available = value => value == null ? labels.unavailable : String(value);
    let report;

    function table(title, columns, rows) {
      const subtitle = add(content, "h3", title);
      subtitle.className = "text-lg font-medium mt-4 mb-2";
      const wrap = add(content, "div");
      wrap.className = "overflow-auto max-h-80 mb-3 border border-slate-700 rounded";
      const table = add(wrap, "table");
      table.className = "w-full text-left text-sm";
      const header = add(add(table, "thead"), "tr");
      for (const name of columns) {
        const th = add(header, "th", name);
        th.className = "sticky top-0 bg-slate-800 px-2 py-1";
      }
      const body = add(table, "tbody");
      for (const values of rows) {
        const tr = add(body, "tr");
        tr.className = "border-t border-slate-800";
        for (const value of values) {
          const td = add(tr, "td");
          td.className = "px-2 py-1";
          if (typeof value === "string" && /^https:\/\//.test(value)) {
            const link = add(td, "a", labels.source);
            link.href = value;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.className = "text-blue-300 underline";
          } else {
            td.textContent = available(value);
          }
        }
      }
    }

    function render() {
      const { result, compared } = report;
      const primary = result.riskRanking.find(row => row.id === company.value);
      const other = compared.riskRanking.find(row => row.id === company.value);
      if (!primary || !other) return;
      const q = pickQuarter.value;
      content.replaceChildren();
      const c = labels.columns;
      note.textContent = [labels.note,
        report.comparisonOptions !== report.options ? labels.cancelComparisonNote : null,
        result.scenarioLimitations?.length || compared.scenarioLimitations?.length ? labels.renegotiationUnavailable : null
      ].filter(Boolean).join(" ");
      table(labels.liquidity, [c.scenario, c.rank, c.cash, c.gap, c.runway, c.warning, c.default, c.paymentShortfall],
        [[labels.scenarios[scenario.value], primary], [labels.scenarios[comparison.value], other]].map(([name, row]) =>
          [name, row.rank, row.closingCash, row.peakFundingGap, row.runwayMonths, row.firstLiquidityWarning, row.firstSimulatedDefault, row.firstModeledPaymentShortfall]));
      const quarterState = result.timeline[q].entities[primary.id];
      const capex = quarterState.capexComposition ?? {};
      const openingRange = primary.capexRigidityRange;
      const range = openingRange && [openingRange.lower, openingRange.upper]
        .map(value => new Intl.NumberFormat(document.documentElement.lang, { style: "percent", maximumFractionDigits: 2 }).format(value))
        .join("–");
      const amountRange = openingRange && [openingRange.lowerAmount, openingRange.upperAmount].join("–");
      table(labels.capex, [c.company, c.total, c.maintenance, c.replacement, c.committed, c.gpu, c.discretionary,
        c.deferrable, c.cut, c.unknown, c.evidence, c.openingAmountRange, c.openingRange, c.floorTopUp], [[primary.id, quarterState.capex, capex.maintenance, capex.replacement,
        capex.committed, capex.protectedGpuPurchases, capex.discretionary, capex.deferrable, capex.cut, capex.unknown, capex.evidenceStatus, amountRange, range,
        capex.committedFloorTopUp]]);
      table(labels.obligations, [c.company, c.mandatory, c.paid, c.commitment, c.incrementalLease, c.recognizedFinanceLease,
        c.lease, c.coveredRigid, c.coveredRigid36m, c.contractCoverage, c.credit, c.dscr, c.requiredRevenue,
        c.openingReceivables, c.newBillings, c.cashCollected, c.closingReceivables,
        c.openingPayables, c.newInvoices, c.cashSettled, c.closingPayables],
        [[primary.id, primary.mandatory4q, primary.contractCash12m, primary.scheduledCommitments36m,
          primary.incrementalLeaseCash12m, primary.recognizedFinanceLeaseCash12m, primary.leaseCash12m,
          primary.modeledMandatoryAndLease12m, primary.modeledMandatoryAndLease36m,
          primary.contractCoverage36m.scheduledContracts + " / " + primary.contractCoverage36m.visibleContracts,
          quarterState.undrawnCredit, quarterState.debtServiceCoverage, quarterState.requiredRevenue,
          quarterState.contractOpeningReceivables, quarterState.contractNewBillings,
          quarterState.contractCashCollected, quarterState.contractClosingReceivables,
          quarterState.contractOpeningPayables, quarterState.contractNewInvoices,
          quarterState.contractCashSettled, quarterState.contractClosingPayables]]);
      const rows = Object.values(result.timeline[q].contractPaymentLedger)
        .filter(row => row.payer === primary.id || row.receiver === primary.id);
      const termsById = new Map(state.transactions.map(tx => [tx.id, tx.contractTerms]));
      table(labels.ledger, [c.id, c.payer, c.receiver, c.disclosed, c.due, c.paid, c.received,
        c.unpaid, c.remaining, c.evidence, c.source, c.openingArrears, c.netArrearsChange, c.capacity, c.term, c.announcedCapacity,
        c.baseLeaseValue, c.leaseValueWithOptions, c.leaseValueSource, c.capacityMilestoneSource,
        c.newBilledPrincipal, c.releasedDeferredPrincipal, c.cashAppliedToOpeningArrears, c.cashAppliedToCurrentBill,
        c.cancelledCommitment, c.cancellationCost, c.serviceFeeWaiver, c.legalStatus, c.obligationClass, c.cashPosting],
        rows.map(row => {
          const terms = termsById.get(row.txId);
          const leaseValueSource = terms?.leaseValueSourceUrl;
          return [row.txId, row.payer, row.receiver,
          row.disclosedMinimum, row.mandatoryPaymentDue, row.actualCashPaid, row.actualCashReceived,
          row.unpaidObligations, row.remainingCommitment, row.evidenceStatus, row.sourceUrl, row.openingArrears,
          row.netArrearsChange, terms?.capacityMW, terms?.termYears, terms?.announcedDeploymentMW,
          leaseValueSource ? terms.disclosedContractValue : null, terms?.valueIncludingOptionalRenewals,
          leaseValueSource, terms?.capacityMilestoneSourceUrl, row.newBilledPrincipal, row.releasedDeferredPrincipal,
          row.cashAppliedToOpeningArrears, row.cashAppliedToCurrentBill, row.cancelledCommitment, row.cancellationCost, row.serviceFeeWaiver,
          labels.contractTerms[terms?.legalStatus], labels.contractTerms[row.obligationClass], labels.contractTerms[row.posting]];
        }));
      table(labels.timeline, [c.quarter, c.id, c.due, c.paid, c.remaining], result.allQuarters.flatMap(quarter =>
        Object.values(result.timeline[quarter].contractPaymentLedger ?? {}).filter(row => row.payer === primary.id)
          .map(row => [quarter, row.txId, row.mandatoryPaymentDue, row.actualCashPaid, row.remainingCommitment])));
      table(labels.riskDrivers, [c.metric, labels.scenarios[scenario.value], labels.scenarios[comparison.value]],
        Object.entries(labels.riskMetrics).map(([key, name]) => [name, ...[primary, other].map(row => row.dimensionRanks?.[key] == null ? row.metrics[key]
          : String(row.metrics[key]) + " (#" + row.dimensionRanks[key] + ")")]));
      const source = state.entities.find(row => row.id === primary.id)?.capexComposition;
      if (source?.sourceUrl) {
        table(labels.capexEvidence, [c.capitalCommitments, c.mixedCommitments, c.source],
          [[source.disclosedCapitalCommitments, source.materialPurchaseCommitments, source.sourceUrl]]);
        const disclosures = [
          [source.capitalCommitmentBuckets, c.capitalCommitments],
          [source.materialCommitmentBuckets, c.mixedCommitments]
        ].flatMap(([buckets, category]) => Object.entries(buckets ?? {}).map(([period, amount]) =>
          [period, category, amount, amount, source.evidenceStatus, source.sourceUrl]));
        for (const [guidance, category] of [[source.capexGuidance, c.capexGuidance],
          [source.recurringCapexGuidance, c.recurringCapexGuidance]]) {
          if (guidance) disclosures.push([guidance.period, category, guidance.low, guidance.high,
            guidance.evidenceStatus, guidance.sourceUrl ?? source.sourceUrl]);
        }
        if (disclosures.length) table(labels.periodDisclosures,
          [c.period, c.metric, c.low, c.high, c.evidence, c.source], disclosures);
        if (source.multiYearCommitmentBasis) table(labels.purchaseDisclosureScope, [c.metric, c.balance, c.source], [
          [c.purchasesDue12m, source.materialPurchaseCommitmentsDue12m],
          [c.multiYearMaximum, source.materialMultiYearMixedCommitments],
          [c.includedStandbyCredit, source.standbyLettersOfCreditIncludedInMultiYear],
          [c.separateGuaranteeMaximum, source.separatelyDisclosedFinancialGuaranteesMaximum]
        ].map(([name, amount]) => [name, amount, source.sourceUrl]));
        const procurement = source.procurementBalanceSheet;
        if (procurement) table(labels.procurementBalances, [c.period, c.metric, c.balance, c.source], [
          [c.ppePayable, procurement.ppeInAccountsPayable],
          [c.serverReceivables, procurement.currentServerComponentReceivables],
          [c.restrictedShortTerm, procurement.supplierRestrictedShortTermInvestments],
          [c.restrictedLongTerm, procurement.supplierRestrictedLongTermInvestments]
        ].map(([name, amount]) => [procurement.asOf, name, amount, procurement.sourceUrl]));
      }
      const facilities = Object.values(result.timeline[q].financingLedger ?? {})
        .filter(row => row.isRevolver && row.borrower === primary.id);
      if (facilities.length) {
        table(labels.creditFacilities, [c.id, c.lender, c.remaining, c.modeledDrawable, c.drawn],
          facilities.map(row => [row.txId, row.lender, row.remainingCommitment,
            row.undrawnCommitment == null ? null : Math.min(row.scenarioDrawLimit ?? Infinity, row.undrawnCommitment),
            row.newDrawdown]));
      }
      table(labels.ranking, [c.rank, c.company, c.warning, c.default, labels.riskMetrics.liquidityRisk, c.cash, c.evidence],
        result.riskRanking.map(row => [row.rank, row.id, row.firstLiquidityWarning,
          row.firstSimulatedDefault, row.metrics.liquidityRisk, row.closingCash, row.inputStatus]));
    }

    function recalculate() {
      const options = { ocean: state.ocean, overrides: state.overrides, forcedDefaults: [...state.forcedDefaults],
        gpuCollateralHaircut: state.gpuCollateralHaircut, commercialExposureBasis: proxy.value,
        openingInvestmentSaleFraction: Math.min(100, Math.max(0, realization.valueAsNumber || 0)) / 100 };
      let comparisonOptions = options;
      const incrementalCash = cashInput.valueAsNumber;
      const quarter = pickQuarter.value;
      if (contractInput.value && Number.isFinite(incrementalCash) && incrementalCash > 0 && quarter) {
        const schedule = {
          confirmedOutsideBaseCash: true,
          remainingObligation: incrementalCash,
          paymentSchedule: [{ quarter, mandatory: incrementalCash }]
        };
        options.contractRisk = { incrementalSchedules: { [contractInput.value]: schedule } };
        const optional = cancelAmount.valueAsNumber;
        const percent = cancellationFee.valueAsNumber;
        if (Number.isFinite(optional) && optional > 0 && Number.isFinite(percent) && percent >= 0) {
          schedule.remainingObligation += optional;
          schedule.paymentSchedule[0].variable = optional;
          schedule.assumedPartialCancellationConsent = true;
          schedule.partialCancellationPenaltyRate = percent / 100;
          const usage = { usage: 1 };
          comparisonOptions = { ...options, contractRisk: { ...options.contractRisk,
            byTransaction: { [contractInput.value]: { ...usage, cancel: false } } } };
          options.contractRisk.byTransaction = { [contractInput.value]: { ...usage, cancel: true, cancelQuarter: quarter, cancelAmount: optional } };
        }
      }
      const run = (id, inputs) => Engine.runContractRiskScenario(state.entities, state.transactions, id, inputs);
      report = { result: run(scenario.value, options), compared: run(comparison.value, comparisonOptions), options, comparisonOptions };
      const old = pickQuarter.value;
      pickQuarter.replaceChildren();
      for (const q of report.result.allQuarters.filter(q => report.result.timeline[q].contractPaymentLedger)) option(pickQuarter, q, q);
      if ([...pickQuarter.options].some(o => o.value === old)) pickQuarter.value = old;
      render();
    }
    scenario.addEventListener("change", recalculate);
    comparison.addEventListener("change", recalculate);
    proxy.addEventListener("change", recalculate);
    realization.addEventListener("change", recalculate);
    company.addEventListener("change", render);
    pickQuarter.addEventListener("change", recalculate);
    contractInput.addEventListener("change", recalculate);
    cashInput.addEventListener("change", recalculate);
    cancelAmount.addEventListener("change", recalculate);
    cancellationFee.addEventListener("change", recalculate);
    download.addEventListener("click", () => triggerDownload("contract_risk_ledger.json", JSON.stringify({
      currency: "USD billions", scenario: scenario.value, comparison: comparison.value,
      inputs: { entities: state.entities, transactions: state.transactions, options: report.options,
        comparisonOptions: report.comparisonOptions },
      result: report.result, compared: report.compared
    }, null, 2), "application/json"));
    button.addEventListener("click", () => {
      const old = company.value;
      company.replaceChildren();
      for (const row of state.entities) option(company, row.id, row.name ?? row.id);
      company.value = [...company.options].some(o => o.value === old) ? old : "ANTHROPIC";
      const oldContract = contractInput.value;
      contractInput.replaceChildren();
      option(contractInput, "", labels.unavailable);
      for (const tx of state.transactions) {
        const terms = tx.contractTerms;
        if (terms?.legalStatus === "executed" && terms.posting === "reference_only" &&
            ["operating_expense", "capital_expenditure"].includes(terms.cashFlowClass)) {
          option(contractInput, tx.id, tx.id + " " + tx.payer + " → " + tx.receiver);
        }
      }
      if ([...contractInput.options].some(o => o.value === oldContract)) contractInput.value = oldContract;
      recalculate();
      dialog.showModal();
    });
  }

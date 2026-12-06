/**
 * AI Credit Network — v3.0 Full Audit Remediated Cash Flow, Supply Chain & 4-Layer Contagion Engine
 * Remediations implemented on branch fix/audit-v3-remediation:
 * - P0-1: Strict Point-in-Time Financial Snapshot (disclosedDate <= cutoff on BOTH exact & fallback; chronological sort)
 * - P0-2: Separation of announcedDate, startQ, endQ (announced-not-yet-active commitments never generate active cash/op flows)
 * - P0-3: Full Basel-style EAD / LGD / Expected Loss accounting (Funded EAD, Undrawn CCF EAD, Guarantee EAD; strict 0 vs null)
 * - P0-4: Complete Layer 3 Operational Contagion across 7 service categories (incl. DELL, VERTIV, CEG, VST, CORZ)
 * - P0-5: Dynamic Phased Guarantee Exposure Schedule (TX11 NVIDIA $105B activates FY29 / 2028Q1+, amortizes with rent)
 * - P0-6: Parent / SPV Debt Reconciliation (Consolidated vs Standalone vs Recourse/Non-Recourse, zero double-counting)
 * - P1-1: Strict Insufficient Data Guard (partial overrides never bypass missing core financials)
 * - P1-2: Minimal Verifiable Layer 4 Secondary Contagion (secondary market spread widening & collateral tightening, zero double-count)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(() => require("./financial_observations"));
  } else {
    root.AICreditEngine = factory(() => root.AICreditObservations);
  }
})(typeof self !== 'undefined' ? self : this, function (getFinancialObservations) {
  const QUARTERS_HIST = [
    "2022Q1","2022Q2","2022Q3","2022Q4",
    "2023Q1","2023Q2","2023Q3","2023Q4",
    "2024Q1","2024Q2","2024Q3","2024Q4",
    "2025Q1","2025Q2","2025Q3","2025Q4",
    "2026Q1","2026Q2","2026Q3"
  ];
  const QUARTER_PARTIAL = "2026Q4";
  const QUARTERS_FORECAST = ["2027Q1","2027Q2","2027Q3","2027Q4","2028Q1","2028Q2","2028Q3","2028Q4"];
  const ALL_QUARTERS = [...QUARTERS_HIST, QUARTER_PARTIAL, ...QUARTERS_FORECAST];

  const DEBT_TX_TYPES = [
    "Direct Loan",
    "Corporate Bond",
    "Project Finance",
    "GPU-backed Financing",
    "Equipment Financing",
    "Convertible Debt"
  ];

  const OPERATIONAL_TX_TYPES = [
    "Cloud Computing Purchase",
    "Take-or-Pay Contract",
    "Data Center Lease",
    "Power Purchase Agreement",
    "GPU / Server Purchase",
    "Cooling / Electrical Infrastructure",
    "Critical Infrastructure"
  ];

  function parseQuarterNumber(q) {
    if (!q || typeof q !== "string" || q.length < 6) return -1;
    const y = parseInt(q.slice(0, 4), 10);
    const n = parseInt(q.slice(5), 10);
    if (Number.isNaN(y) || Number.isNaN(n)) return -1;
    return y * 4 + (n - 1);
  }

  function quarterEndDate(q) {
    const y = parseInt(q.slice(0, 4), 10);
    const n = parseInt(q.slice(5), 10);
    const ends = { 1: `${y}-03-31`, 2: `${y}-06-30`, 3: `${y}-09-30`, 4: `${y}-12-31` };
    return ends[n] || `${y}-12-31`;
  }

  function quarterStatus(q) {
    if (q === QUARTER_PARTIAL) return "PARTIAL";
    return parseQuarterNumber(q) > parseQuarterNumber(QUARTER_PARTIAL) ? "FORECAST" : "HISTORICAL";
  }

  function qIndex(q) {
    return ALL_QUARTERS.indexOf(q);
  }

  function compareQuarter(a, b) {
    if (!a || !b) return 0;
    const na = parseQuarterNumber(a);
    const nb = parseQuarterNumber(b);
    if (na >= 0 && nb >= 0) return na - nb;
    return a.localeCompare(b);
  }

  function isPoolId(id) {
    return id === "PRIVATE_CREDIT_OCEAN" || id === "EXTERNAL_EQUITY_POOL";
  }

  /**
   * P0-2: Transaction lifecycle classifier separating announcedDate, startQ, and endQ.
   * Returns { phase, isVisible, isActive }.
   */
  function getTransactionLifecycle(tx, quarter, options = {}) {
    const endDate = quarterEndDate(quarter);
    const isForecast = quarterStatus(quarter) === "FORECAST";

    if (!isForecast && tx.announcedDate && tx.announcedDate > endDate) {
      return { phase: "NOT_ANNOUNCED", isVisible: false, isActive: false };
    }

    if (tx.type === "Equity Investment" || tx.type === "Asset Acquisition") {
      const hasStarted = !tx.startQ || compareQuarter(quarter, tx.startQ) >= 0;
      return {
        phase: hasStarted ? "ACTIVE" : "ANNOUNCED_FUTURE",
        isVisible: true,
        isActive: hasStarted
      };
    }

    if (tx.convertedQ && compareQuarter(quarter, tx.convertedQ) >= 0) {
      return { phase: "CONVERTED", isVisible: false, isActive: false };
    }

    if (tx.endQ && compareQuarter(quarter, tx.endQ) > 0) {
      if (options.contractualMaturity !== false && !DEBT_TX_TYPES.includes(tx.type)) {
        return { phase: "EXPIRED", isVisible: false, isActive: false };
      }
      if (options.contractualMaturity !== false && DEBT_TX_TYPES.includes(tx.type)) {
        const funded = tx.principalOutstanding != null ? reportedPrincipalAt(tx, quarter)
          : nonnegative(tx.amountDrawn) - nonnegative(tx.amountRepaid);
        const hasExposure = funded == null || funded > 0 || tx.amountDrawn == null && tx.principalOutstanding == null;
        return { phase: hasExposure ? "MATURED_OUTSTANDING" : "EXPIRED",
          isVisible: hasExposure, isActive: false };
      }
      const rem = tx.remainingCommitment ?? 0;
      const unpaid = (tx.amountDrawn ?? 0) - (tx.amountRepaid ?? 0);
      if (rem <= 0 && unpaid <= 0) {
        return { phase: "EXPIRED", isVisible: false, isActive: false };
      }
    }

    if (tx.startQ && compareQuarter(quarter, tx.startQ) < 0) {
      return { phase: "ANNOUNCED_FUTURE", isVisible: true, isActive: false };
    }

    return { phase: "ACTIVE", isVisible: true, isActive: true };
  }

  function isTransactionActive(tx, quarter, options) {
    return getTransactionLifecycle(tx, quarter, options).isActive;
  }

  function getVisibleTransactions(transactions, quarter, layerFilter = null, opts = {}) {
    const activeOnly = Boolean(opts && opts.activeOnly);
    return transactions.filter(tx => {
      if (layerFilter && layerFilter !== "ALL" && tx.networkLayer && tx.networkLayer !== layerFilter) {
        return false;
      }
      const lc = getTransactionLifecycle(tx, quarter, opts);
      if (!lc.isVisible) return false;
      if (activeOnly && !lc.isActive) return false;
      return true;
    });
  }

  /**
   * P0-5: Dynamic Phased Guarantee Exposure Schedule
   * Returns active guarantee exposure ($B) in a given quarter (0 before activation/startQ).
   */
  function getActiveGuaranteeExposure(tx, quarter) {
    if (!tx || tx.type !== "Loan Guarantee") return 0;
    if (!isTransactionActive(tx, quarter)) return 0;

    const maxCap = Number(tx.totalCommitment || 0);
    const sched = tx.guaranteeSchedule;
    if (!sched) return maxCap;

    const actQ = sched.activationQuarter || tx.startQ;
    if (actQ && compareQuarter(quarter, actQ) < 0) return 0;

    const endQ = sched.endQuarter || tx.endQ;
    if (endQ && compareQuarter(quarter, endQ) > 0) return 0;

    if (sched.phases && sched.phases[quarter] !== undefined) {
      return Number(Math.min(maxCap, Math.max(0, sched.phases[quarter])).toFixed(4));
    }

    const peakQ = sched.peakQuarter || actQ;
    const qNum = parseQuarterNumber(quarter);
    const peakNum = parseQuarterNumber(peakQ);
    const endNum = parseQuarterNumber(endQ);

    if (peakNum >= 0 && qNum < peakNum && sched.phases) {
      const sortedPhaseQs = Object.keys(sched.phases).sort(compareQuarter);
      let prevVal = 0;
      for (const pq of sortedPhaseQs) {
        if (compareQuarter(pq, quarter) <= 0) prevVal = sched.phases[pq];
      }
      return Number(Math.min(maxCap, Math.max(0, prevVal)).toFixed(4));
    }

    if (peakNum >= 0 && endNum > peakNum && qNum > peakNum) {
      const peakVal = (sched.phases && sched.phases[peakQ] !== undefined) ? sched.phases[peakQ] : maxCap;
      const totalAmortQs = endNum - peakNum;
      const elapsed = qNum - peakNum;
      const remainingFrac = Math.max(0, 1 - elapsed / totalAmortQs);
      return Number(Math.min(maxCap, peakVal * remainingFrac).toFixed(4));
    }

    return maxCap;
  }

  /**
   * P0-3: Strict Basel-style EAD / LGD / Expected Loss calculator.
   * Explicitly distinguishes amountDrawn === 0 (never substitutes totalCommitment!) vs amountDrawn === null.
   */
  function reportedPrincipalAt(tx, quarter) {
    if (tx.principalOutstanding != null && compareQuarter(quarter, tx.principalAsOfQuarter) >= 0)
      return tx.principalOutstanding;
    return tx.priorPrincipalObservations?.find(observation =>
      compareQuarter(quarter, observation.quarter) >= 0)?.principal ?? null;
  }

  function computeTransactionEAD(tx, quarter, options = {}) {
    const defaultLgd = options.lgd ?? 0.45;
    const defaultPd = options.pd ?? 0.05;
    const defaultGuarCallRate = options.guaranteeCallRate ?? 0.25;
    const txLgd = tx.lgd !== undefined && tx.lgd !== null ? Number(tx.lgd) : defaultLgd;
    const txPd = tx.pd !== undefined && tx.pd !== null ? Number(tx.pd) : defaultPd;

    const lifecycle = getTransactionLifecycle(tx, quarter, options);
    if (!lifecycle.isActive && lifecycle.phase !== "MATURED_OUTSTANDING") {
      return {
        txId: tx.id, quarter, isActive: false,
        fundedEAD: 0, undrawnCommitment: 0, ccf: 0, undrawnEAD: 0, guaranteeEAD: 0,
        totalEAD: 0, lgd: txLgd, pd: txPd, expectedLoss: 0, creditLossAtDefault: 0,
        eadBasis: lifecycle.phase === "EXPIRED" ? "Expired" : "Not Yet Active"
      };
    }

    if (tx.type === "Loan Guarantee") {
      const guaranteeEAD = getActiveGuaranteeExposure(tx, quarter);
      const callRate = tx.guaranteeCallRate !== undefined && tx.guaranteeCallRate !== null
        ? Number(tx.guaranteeCallRate)
        : defaultGuarCallRate;
      const creditLossAtDefault = Number((guaranteeEAD * callRate).toFixed(4));
      const expectedLoss = Number((creditLossAtDefault * txPd).toFixed(4));
      return {
        txId: tx.id, quarter, isActive: true,
        fundedEAD: 0, undrawnCommitment: 0, ccf: 0, undrawnEAD: 0,
        guaranteeEAD, totalEAD: guaranteeEAD,
        lgd: callRate, pd: txPd, expectedLoss, creditLossAtDefault,
        eadBasis: tx.guaranteeSchedule ? "Dynamic Phased Guarantee Schedule" : "Active Guarantee Cap"
      };
    }

    if (DEBT_TX_TYPES.includes(tx.type)) {
      const commit = Number(tx.totalCommitment || 0);
      const repaid = Number(tx.amountRepaid || 0);
      const defaultCcf = tx.type === "Direct Loan" ? 0.40 : 0.25;
      const ccf = tx.ccf !== undefined && tx.ccf !== null ? Number(tx.ccf) : defaultCcf;

      let fundedEAD = 0;
      let undrawnCommitment = 0;
      let undrawnEAD = 0;
      let eadBasis = "";
      let principalKnown = tx.amountDrawn != null;

      if (tx.principalOutstanding != null) {
        const reportedPrincipal = reportedPrincipalAt(tx, quarter);
        principalKnown = reportedPrincipal !== null;
        fundedEAD = nonnegative(reportedPrincipal);
        undrawnCommitment = compareQuarter(quarter, tx.principalAsOfQuarter) >= 0
          ? tx.remainingCommitment ?? null : null;
        undrawnEAD = nonnegative(undrawnCommitment) * ccf;
        eadBasis = principalKnown ? "Reported principal; availability may be unknown" : "Principal unavailable as of quarter";
      } else if (tx.amountDrawn === 0) {
        // Strict P0-3: amountDrawn === 0 MUST NEVER substitute totalCommitment into fundedEAD
        fundedEAD = 0;
        undrawnCommitment = Number(Math.max(0, commit).toFixed(4));
        undrawnEAD = Number((undrawnCommitment * ccf).toFixed(4));
        eadBasis = "Undrawn Facility (amountDrawn=0, CCF Applied)";
      } else if (tx.amountDrawn !== null && tx.amountDrawn !== undefined && tx.amountDrawn > 0) {
        const drawn = Number(tx.amountDrawn);
        fundedEAD = Number(Math.max(0, drawn - repaid).toFixed(4));
        undrawnCommitment = Number(Math.max(0, commit - drawn).toFixed(4));
        undrawnEAD = Number((undrawnCommitment * (undrawnCommitment > 0 ? ccf : 0)).toFixed(4));
        eadBasis = undrawnCommitment > 0 ? "Funded + Undrawn CCF" : "Funded Principal";
      } else {
        // amountDrawn === null or undefined: unverified drawn amount -> conservative CCF only, never assume 100% funded
        principalKnown = false;
        fundedEAD = 0;
        undrawnCommitment = tx.totalCommitment == null ? null : money(Math.max(0, commit));
        undrawnEAD = Number((nonnegative(undrawnCommitment) * ccf).toFixed(4));
        eadBasis = "Unverified Drawn (amountDrawn=null, Conservative CCF)";
      }

      if (tx.drawEligibilityRequired && undrawnCommitment !== 0) {
        undrawnCommitment = null;
        undrawnEAD = 0;
        eadBasis = "Funded principal; eligible undrawn amount unavailable";
      }
      if ((tx.endQ && compareQuarter(quarter, tx.endQ) >= 0) ||
          (tx.commitmentTerminationDate && quarterEndDate(quarter) > tx.commitmentTerminationDate)) {
        undrawnCommitment = 0;
        undrawnEAD = 0;
        eadBasis += "; commitment expired";
      }

      const totalEAD = !principalKnown && undrawnCommitment == null ? null : money(fundedEAD + undrawnEAD);
      const creditLossAtDefault = totalEAD == null ? null : money(totalEAD * txLgd);
      const expectedLoss = totalEAD == null ? null : money(totalEAD * txPd * txLgd);
      return {
        txId: tx.id, quarter, isActive: lifecycle.isActive,
        fundedEAD: principalKnown ? fundedEAD : null, undrawnCommitment, ccf, undrawnEAD, guaranteeEAD: 0,
        totalEAD, lgd: txLgd, pd: txPd, expectedLoss, creditLossAtDefault, eadBasis,
        exposureCoverage: !principalKnown ? "PrincipalUnavailable" :
          undrawnCommitment == null ? "FundedOnly" : "FundedAndUndrawn"
      };
    }

    return {
      txId: tx.id, quarter, isActive: true,
      fundedEAD: 0, undrawnCommitment: 0, ccf: 0, undrawnEAD: 0, guaranteeEAD: 0,
      totalEAD: 0, lgd: 0, pd: 0, expectedLoss: 0, creditLossAtDefault: 0,
      eadBasis: "Non-Debt / Commercial"
    };
  }

  /**
   * P0-1: Point-in-Time Financial Snapshot
   * Strictly enforces (period <= target) AND (if pointInTimeBacktest: disclosedDate <= quarterEndDate(q))
   * on BOTH exact match and fallback, sorting chronologically rather than by JSON key insertion order.
   */
  function isRevolvingFacility(tx) {
    return DEBT_TX_TYPES.includes(tx.type) &&
      (tx.facilityKind != null ? tx.facilityKind === "Revolver" : /\bRCF\b/i.test(tx.collateral ?? ""));
  }

  function isKnownAt(date, cutoff) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > cutoff) return false;
    const parsed = new Date(date);
    return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date;
  }

  function getHistoricalSnapshot(entity, q, pointInTimeBacktest = false) {
    const targetNum = parseQuarterNumber(q);
    const qEnd = quarterEndDate(q);
    const financials = entity && entity.financials ? entity.financials : null;

    if (financials) {
      const eligible = [];
      for (const [fq, vals] of Object.entries(financials)) {
        if (!vals || typeof vals !== "object") continue;
        const fqNum = parseQuarterNumber(fq);
        if (fqNum < 0 || fqNum > targetNum) continue;
        if (pointInTimeBacktest) {
          const disclosure = vals.disclosedDate ?? vals.publicationDate;
          if (!isKnownAt(disclosure, qEnd) ||
              (vals.publicationDate != null && !isKnownAt(vals.publicationDate, qEnd)) ||
              (vals.periodEnd != null && !isKnownAt(vals.periodEnd, disclosure))) continue;
        }
        eligible.push({ fq, fqNum, vals });
      }

      // Sort strictly chronologically descending (latest eligible period first)
      eligible.sort((a, b) => b.fqNum - a.fqNum);

      if (eligible.length > 0) {
        const best = eligible[0];
        const isExact = best.fq === q;
        const origType = best.vals.dataType || (isExact ? "Actual" : "Estimated");
        const resolvedDataType = isExact
          ? origType
          : (origType === "Actual" ? "Carry-Forward (Prior Actual)" : origType);
        return Object.assign(
          {
            quarter: q,
            sourceQuarter: best.fq,
            hasActual: isExact && origType === "Actual",
            isCarryForward: !isExact,
            isSimulatedEvent: false,
            distressLevel: 0
          },
          best.vals,
          { dataType: resolvedDataType }
        );
      }
    }

    return {
      quarter: q,
      sourceQuarter: null,
      revenue: null, cash: null, debt: null, ocf: null, capex: null, fcf: null,
      rpo: null, interestExp: null, undrawnCredit: null,
      dataType: entity && entity.isOcean ? "System Pool" : "Unavailable",
      hasActual: false,
      isCarryForward: false,
      isSimulatedEvent: false,
      distressLevel: 0,
      insufficientData: Boolean(entity && !entity.isOcean && !entity.lossAbsorbingInvestor)
    };
  }

  /**
   * P0-6: Parent / SPV Debt Reconciliation (Consolidated vs Standalone vs Recourse/Non-Recourse)
   */
  function reconcileParentSpvDebt(entities, transactions, quarter = "2026Q3") {
    const byId = Object.fromEntries(entities.map(e => [e.id, e]));
    const spvs = entities.filter(e => e.parentEntity || e.consolidatedInParent || e.id.startsWith("SPV_"));
    const rows = [];

    spvs.forEach(spv => {
      const parentId = spv.consolidatedInParent || spv.parentEntity || null;
      const parent = parentId ? byId[parentId] : null;
      const pFin = (parent && parent.financials && parent.financials[quarter]) || {};
      const sFin = (spv.financials && spv.financials[quarter]) || {};
      const spvDebtTxs = transactions.filter(t => t.receiver === spv.id && DEBT_TX_TYPES.includes(t.type));

      const facilityCommitment = spvDebtTxs.length
        ? spvDebtTxs.some(tx => tx.totalCommitment == null) ? null : money(spvDebtTxs.reduce((sum, tx) => sum + tx.totalCommitment, 0))
        : sFin.facilityCommitment ?? null;
      const principalByFacility = spvDebtTxs.map(tx => tx.principalOutstanding != null
        ? reportedPrincipalAt(tx, quarter)
        : tx.amountDrawn == null ? null : Math.max(0, tx.amountDrawn - (tx.amountRepaid ?? 0)));
      const fundedDebt = principalByFacility.includes(null) ? null : principalByFacility.length
        ? Number(principalByFacility.reduce((sum, principal) => sum + principal, 0).toFixed(3))
        : sFin.fundedDebt ?? (sFin.dataType === "Actual" ? sFin.debt ?? null : null);
      const undrawnByFacility = spvDebtTxs.map((tx, index) => {
        if (tx.commitmentTerminationDate && quarterEndDate(quarter) > tx.commitmentTerminationDate) return 0;
        if (tx.principalOutstanding != null && compareQuarter(quarter, tx.principalAsOfQuarter) < 0) return null;
        if (tx.remainingCommitment != null && !isRevolvingFacility(tx)) return nonnegative(tx.remainingCommitment);
        if (tx.totalCommitment == null || tx.amountDrawn == null) return null;
        const used = isRevolvingFacility(tx)
          ? principalByFacility[index] + nonnegative(tx.lettersOfCredit) + nonnegative(tx.commercialPaperBackstop) : tx.amountDrawn;
        return Math.max(0, tx.totalCommitment - used);
      });
      const undrawnCommitment = undrawnByFacility.includes(null) ? null : undrawnByFacility.length
        ? Number(undrawnByFacility.reduce((sum, remaining) => sum + remaining, 0).toFixed(3))
        : sFin.undrawnCommitment ?? null;
      const isConsolidated = Boolean(spv.consolidatedInParent || spv.isConsolidatedSubsidiary);
      const parentConsolidatedDebt = pFin.debt !== undefined && pFin.debt !== null ? Number(pFin.debt) : null;
      const parentRecourseDebt = pFin.recourseDebt !== undefined && pFin.recourseDebt !== null ? Number(pFin.recourseDebt) : null;
      const parentNonRecourseDebt = pFin.nonRecourseDebt !== undefined && pFin.nonRecourseDebt !== null ? Number(pFin.nonRecourseDebt) : null;

      // Zero double-counting rule:
      // Consolidated SPV debt is ALREADY inside parentConsolidatedDebt -> elimination = fundedDebt
      // Unconsolidated SPV debt is off-parent balance sheet -> elimination = 0
      const consolidationElimination = isConsolidated ? fundedDebt : 0;
      const netSystemWideDebt = isConsolidated && parentConsolidatedDebt !== null ? parentConsolidatedDebt
        : fundedDebt === null ? null
        : parentConsolidatedDebt !== null ? Number((parentConsolidatedDebt + fundedDebt).toFixed(3)) : fundedDebt;

      rows.push({
        parentId,
        spvId: spv.id,
        spvName: spv.name,
        consolidationStatus: isConsolidated ? "Consolidated" : "Unconsolidated",
        parentConsolidatedDebt,
        parentRecourseDebt,
        parentNonRecourseDebt,
        parentConsolidatedPrincipal: pFin.borrowingPrincipal ?? null,
        parentRecoursePrincipal: pFin.recoursePrincipal ?? null,
        parentNonRecoursePrincipal: pFin.nonRecoursePrincipal ?? null,
        netSystemWidePrincipal: isConsolidated ? pFin.borrowingPrincipal ?? null
          : pFin.borrowingPrincipal == null || fundedDebt == null ? null : money(pFin.borrowingPrincipal + fundedDebt),
        spvFacilityCommitment: facilityCommitment,
        spvFundedDebt: fundedDebt,
        spvDebtSnapshot: sFin.debt ?? null,
        spvDebtSnapshotEvidence: sFin.dataType ?? "Unavailable",
        spvUndrawnCommitment: undrawnCommitment,
        consolidationElimination,
        netSystemWideDebt,
        txIds: spvDebtTxs.map(t => t.id)
      });
    });

    return rows;
  }

  function analyzeConnectivity(entities, activeTxs) {
    const nonOcean = entities.filter(e => !e.isOcean);
    const degree = {};
    const adj = {};
    nonOcean.forEach(e => { degree[e.id] = 0; adj[e.id] = new Set(); });

    activeTxs.forEach(tx => {
      if (degree[tx.payer] !== undefined) degree[tx.payer]++;
      if (degree[tx.receiver] !== undefined) degree[tx.receiver]++;
      if (adj[tx.payer] && adj[tx.receiver] && !isPoolId(tx.payer) && !isPoolId(tx.receiver)) {
        adj[tx.payer].add(tx.receiver);
        adj[tx.receiver].add(tx.payer);
      }
    });

    const connectedIds = new Set(nonOcean.filter(e => adj[e.id] && adj[e.id].size > 0).map(e => e.id));
    const unconnectedIds = nonOcean.filter(e => !connectedIds.has(e.id)).map(e => e.id);

    const visited = new Set();
    const components = [];
    Array.from(connectedIds).forEach(nid => {
      if (visited.has(nid)) return;
      const queue = [nid];
      const comp = [];
      visited.add(nid);
      while (queue.length > 0) {
        const u = queue.shift();
        comp.push(u);
        (adj[u] || []).forEach(v => {
          if (connectedIds.has(v) && !visited.has(v)) {
            visited.add(v);
            queue.push(v);
          }
        });
      }
      components.push(comp);
    });
    components.sort((a, b) => b.length - a.length);

    return { connectedIds, unconnectedIds, components, degree };
  }

  function getEdgeVisual(tx, selectedNodeId, quarter) {
    const isForecastQ = quarterStatus(quarter) === "FORECAST";
    const lc = getTransactionLifecycle(tx, quarter);
    let color = "url(#grad-out-in)";
    let role = "neutral";
    if (selectedNodeId) {
      if (tx.payer === selectedNodeId) {
        color = "#EF4444";
        role = "outflow";
      } else if (tx.receiver === selectedNodeId) {
        color = "#10B981";
        role = "inflow";
      } else {
        color = "#334155";
        role = "dimmed";
      }
    }

    const amt = tx.totalCommitment;
    let dashArray = "";
    let opacity = role === "dimmed" ? 0.14 : 0.85;
    let lineKind = "Actual";

    if (lc.phase === "ANNOUNCED_FUTURE") {
      dashArray = "8,4";
      opacity = role === "dimmed" ? 0.10 : 0.62;
      lineKind = "Committed";
    } else if (amt === null || amt === undefined || Number.isNaN(Number(amt))) {
      dashArray = "2,4";
      opacity = role === "dimmed" ? 0.08 : 0.55;
      lineKind = "Unknown";
    } else if (tx.status === "Estimated") {
      dashArray = "4,3";
      opacity = role === "dimmed" ? 0.10 : 0.65;
      lineKind = "Estimated";
    } else if (isForecastQ && tx.status !== "Actual") {
      dashArray = "3,3";
      opacity = role === "dimmed" ? 0.10 : 0.65;
      lineKind = "Forecast";
    } else if (tx.status === "Committed" || tx.amountDrawn === 0) {
      dashArray = "8,4";
      lineKind = "Committed";
    } else {
      dashArray = "";
      lineKind = "Actual";
    }

    const strokeWidth = amt ? Math.max(1.4, Math.min(8.5, 1.2 + Math.log10(1 + amt) * 2.8)) : 1.2;
    return { color, role, dashArray, opacity, strokeWidth, lineKind, lifecyclePhase: lc.phase, isActive: lc.isActive };
  }

  function computeFragilityScore(entity, st, ocean, entityTxs = []) {
    if (!entity || entity.isOcean || entity.lossAbsorbingInvestor || st.insufficientData) return { score: 0, drivers: [] };
    const p = entity.defaults || {};
    const cash = st.cash !== null && st.cash !== undefined ? st.cash : (p.minCash ? p.minCash * 2 : 1.0);
    const undrawn = st.undrawnCredit !== null && st.undrawnCredit !== undefined ? st.undrawnCredit : 0;
    const liq = Math.max(0.2, cash + undrawn);
    const debt = Math.max(0, st.debt ?? 0);
    const fcf = st.fcf !== null && st.fcf !== undefined ? st.fcf : -((p.capex || 0) * 0.4);
    const rev = Math.max(0.05, st.revenue !== null && st.revenue !== undefined ? st.revenue : 0.5);
    const gm = Math.max(0.1, (st.auditedFixedCashObligations != null ? st.grossMargin : null) ?? p.grossMargin ?? 0.5);
    const refi = st.auditedRefinancingFactor ?? Math.max(0.1,
      (p.refiSuccess ?? 0.85) * ((ocean?.refiSuccessRate ?? 85) / 100));
    const avail = (ocean?.fundingAvailability ?? 100) / 100;

    const levScore = Math.min(30, (debt / liq) * 3.8);
    const burnScore = Math.min(25, (fcf < 0 ? Math.abs(fcf) / liq : 0) * 26);
    const debtNeed = st.auditedRefinancingPrincipalDue ?? (p.newDebt || 0);
    const refiScore = Math.min(25, Math.max(0, ((1 - refi) * 30) + (debtNeed / liq) * 10 * (1.2 - avail * 0.5)));
    const fixedOblig = st.auditedFixedCashObligations ??
      ((st.interestExp || (debt * (p.interestRate || 0.06) / 4)) + (p.debtRepay || 0) + (p.computePay || 0));
    const covScore = Math.min(20, (fixedOblig / Math.max(0.15, rev * gm)) * 8);

    let marketStress = 0;
    let hasDiscount = false;
    let hasForceMajeure = false;
    entityTxs.forEach(tx => {
      if (tx.receiver === entity.id) {
        if (tx.secondaryPriceCents && tx.secondaryPriceCents < 95) {
          marketStress += (100 - tx.secondaryPriceCents) * 1.1;
          hasDiscount = true;
        }
        if (tx.forceMajeureActive) {
          marketStress += 8;
          hasForceMajeure = true;
        }
      }
    });

    let distressBoost = 0;
    if (st.distressLevel === 3) distressBoost = 30;
    else if (st.distressLevel === 2) distressBoost = 18;
    else if (st.distressLevel === 1) distressBoost = 8;

    const minimumCash = st.minCash ?? 0;
    const bufferStress = st.auditedFixedCashObligations != null && !st.distressLevel && minimumCash > 0
      ? 8 * Math.max(0, Math.min(1, 2 - cash / minimumCash)) : 0;
    const score = Math.round(Math.min(100, Math.max(4,
      levScore + burnScore + refiScore + covScore + marketStress + distressBoost + bufferStress)));
    const drivers = [];
    if (levScore >= 14) drivers.push("High Leverage");
    if (bufferStress > 0 || (st.auditedFixedCashObligations != null && st.distressLevel === 1 && cash < minimumCash))
      drivers.push("Low Operating Cash Buffer");
    if (burnScore >= 10) drivers.push("Cash Burn / CapEx");
    if (refiScore >= 10) drivers.push("Refinancing Dependency");
    if (covScore >= 10) drivers.push("Fixed Obligation Load");
    if (hasDiscount || hasForceMajeure) drivers.push("Force Majeure / Secondary Discount");
    return { score, drivers };
  }

  function computeEntityMetrics(entities, visibleTxs, stateByEntity) {
    const flowMap = {}, degreeMap = {}, commitMap = {};
    entities.forEach(e => { flowMap[e.id] = 0; degreeMap[e.id] = new Set(); commitMap[e.id] = 0; });

    visibleTxs.forEach(tx => {
      const amt = Number(tx.totalCommitment) || 0;
      if (flowMap[tx.payer] !== undefined) {
        flowMap[tx.payer] += amt;
        degreeMap[tx.payer].add(tx.receiver);
        if (tx.status === "Committed") commitMap[tx.payer] += amt;
      }
      if (flowMap[tx.receiver] !== undefined) {
        flowMap[tx.receiver] += amt;
        degreeMap[tx.receiver].add(tx.payer);
        if (tx.status === "Committed") commitMap[tx.receiver] += amt;
      }
    });

    const metrics = {};
    entities.forEach(e => {
      const st = stateByEntity[e.id] || {};
      const rev = st.revenue ?? 0;
      const debt = st.debt ?? 0;
      const cash = st.cash ?? 0;
      const rpo = Math.max(st.rpo ?? 0, commitMap[e.id] || 0);
      const flows = flowMap[e.id] || 0;
      const deg = degreeMap[e.id] ? degreeMap[e.id].size : 0;
      const infra = e.infraRole || 50;

      const systemic = e.isOcean ? 100 : Math.round(
        Math.min(35, Math.log10(1 + flows) * 12) +
        Math.min(20, Math.log10(1 + debt) * 8) +
        Math.min(20, Math.log10(1 + rpo) * 7) +
        Math.min(15, deg * 2.2) +
        (infra * 0.25)
      );

      metrics[e.id] = { systemic, revenue: rev, debt, liquidity: cash + (st.undrawnCredit ?? 0), commitments: rpo, networkExposure: flows, degree: deg };
    });
    return metrics;
  }

  // Scenario amounts are in USD billions. No missing historical amount is imputed.
  const FINANCING_SOURCES = ["equity", "debt", "strategic", "prepayment", "assetBacked", "other"];
  const nonnegative = value => Number.isFinite(value) ? Math.max(0, value) : 0;
  const money = value => Number(value.toFixed(4));

  function financingForecast(config, year) {
    const elapsed = year - (config.startYear ?? 2027);
    if (elapsed < 0 || (config.mode !== "manual" && elapsed >= (config.horizon ?? 6))) {
      return { amounts: {}, status: "Outside Horizon" };
    }
    if (config.mode === "manual") return { amounts: config.annual?.[year] ?? {}, status: "Assumption" };
    const curve = config.curve ?? "linear";
    if (curve === "historical") {
      const entries = Object.entries(config.history ?? {}).filter(([y, record]) =>
        Number(y) < (config.startYear ?? 2027) && record?.dataType === "Actual" && record.fullYear === true)
        .sort(([a], [b]) => Number(a) - Number(b));
      const amounts = {};
      const historyBySource = {};
      for (const source of FINANCING_SOURCES) {
        const records = entries.filter(([, record]) =>
          Number.isFinite(record.amounts?.[source]) && record.amounts[source] >= 0);
        if (records.length < 2) continue;
        const [latestYear, latest] = records.at(-1);
        let start = records.length - 1;
        while (start > 0 && Number(records[start][0]) === Number(records[start - 1][0]) + 1 &&
          records[start - 1][1].amounts[source] > 0) start--;
        const run = records.slice(start);
        if (run.length < 2) continue;
        const [firstYear, first] = run[0];
        const growthFactor = (latest.amounts[source] / first.amounts[source]) ** (1 / (latestYear - firstYear));
        const forecast = latest.amounts[source] * growthFactor ** (year - latestYear);
        if (!Number.isFinite(forecast)) continue;
        amounts[source] = forecast;
        historyBySource[source] = {
          years: run.map(([recordYear]) => recordYear),
          amounts: run.map(([, record]) => record.amounts[source])
        };
      }
      const missingHistorySources = FINANCING_SOURCES.filter(source => !historyBySource[source]);
      return { amounts, historyBySource, missingHistorySources,
        status: missingHistorySources.length === FINANCING_SOURCES.length ? "Insufficient Historical Data" : "Assumption" };
    }
    const amounts = {};
    for (const source of FINANCING_SOURCES) {
      const floor = Math.max(-1, config.minimumGrowth ?? 0);
      const initial = config.initialGrowth ?? 0;
      const decline = nonnegative(config.annualDecline ?? 0.2);
      let amount = nonnegative(config.base?.[source]);
      for (let offset = 0; offset <= elapsed; offset++) {
        let growth = initial - decline * offset;
        if (curve === "exponential") growth = floor + (initial - floor) * Math.exp(-decline * offset);
        if (curve === "logistic") {
          const midpoint = Math.max(1, (config.horizon ?? 6) / 2);
          growth = floor + (initial - floor) * (1 + Math.exp(-decline * midpoint)) /
            (1 + Math.exp(decline * (offset - midpoint)));
        }
        amount *= 1 + Math.max(floor, growth);
      }
      amounts[source] = amount;
    }
    return { amounts, status: "Assumption" };
  }

  function scenarioFunding(config, quarter, remaining, availability, debtFactor) {
    const forecast = financingForecast(config, Number(quarter.slice(0, 4)));
    const quarterIndex = Number(quarter.slice(-1)) - 1;
    const weights = config.quarterWeights ?? [1, 1, 1, 1];
    const totalWeight = weights.reduce((sum, value) => sum + nonnegative(value), 0);
    const share = totalWeight > 0 ? nonnegative(weights[quarterIndex]) / totalWeight : 0;
    const companyAvailability = Math.min(1, nonnegative(config.availability ?? 1));
    const amounts = Object.fromEntries(FINANCING_SOURCES.map(source => [
      source, nonnegative(forecast.amounts[source]) * share * availability * companyAvailability *
        (["debt", "assetBacked"].includes(source) ? debtFactor : 1)
    ]));
    const requested = Object.values(amounts).reduce((sum, value) => sum + value, 0);
    const budget = Math.min(requested, remaining, nonnegative(config.quarterlyLimit));
    return { ...forecast, amounts: allocateFunding(amounts, budget) };
  }

  function allocateFunding(amounts, budget) {
    const total = Object.values(amounts).reduce((sum, value) => sum + value, 0);
    const units = Math.floor(Math.min(total, nonnegative(budget)) * 10000 + 1e-8);
    const entries = Object.entries(amounts).map(([source, value]) => {
      const share = total > 0 ? units * value / total : 0;
      const whole = Math.floor(share);
      return { source, whole, fraction: share - whole };
    });
    let remaining = units - entries.reduce((sum, entry) => sum + entry.whole, 0);
    entries.sort((a, b) => b.fraction - a.fraction || a.source.localeCompare(b.source));
    for (const entry of entries) {
      if (remaining > 0 && entry.fraction > 0) {
        entry.whole++;
        remaining--;
      }
    }
    return Object.fromEntries(entries.map(({ source, whole }) => [source, whole / 10000]));
  }

  function hasGpuUnitBasis(cohort) {
    return Number.isSafeInteger(cohort.quantity) && cohort.quantity > 0 &&
      Number.isFinite(cohort.unitCostUsd) && cohort.unitCostUsd >= 0;
  }

  function gpuCohortCost(cohort) {
    return hasGpuUnitBasis(cohort) ? cohort.quantity * cohort.unitCostUsd / 1e9 : nonnegative(cohort.cost);
  }

  function gpuPerformanceUnits(cohort) {
    return Number.isFinite(cohort.performanceUnitsPerGpu) && cohort.performanceUnitsPerGpu > 0
      ? cohort.performanceUnitsPerGpu : 1;
  }

  function fleetRefresh(cohorts, quarter, config) {
    let replacementCapex = 0;
    let disposalProceeds = 0;
    let disposedCost = 0;
    let disposedBookValue = 0;
    const next = [];
    for (const cohort of cohorts) {
      const age = parseQuarterNumber(quarter) - parseQuarterNumber(cohort.acquired);
      const counted = hasGpuUnitBasis(cohort);
      const cost = gpuCohortCost(cohort);
      const physicallyRetired = config.physicalLife != null && age >= 4 * config.physicalLife;
      const eligible = !cohort.lowTier && age >= 4 * (config.economicLife ?? 5);
      const share = physicallyRetired ? 1 : eligible ? Math.min(1, nonnegative(config.replacementRatio ?? 0.25)) : 0;
      const residual = physicallyRetired ? config.physicalResidualValue ?? 0 : config.residualValue;
      const retainedShare = physicallyRetired ? 0 : Math.min(1, nonnegative(config.repurposeShare));
      const replacedUnits = counted ? Math.floor(cohort.quantity * share) : null;
      const repurposedUnits = counted ? Math.floor(replacedUnits * retainedShare) : null;
      const replaced = counted ? replacedUnits * cohort.unitCostUsd / 1e9 : cost * share;
      const repurposed = counted ? repurposedUnits * cohort.unitCostUsd / 1e9 : replaced * retainedShare;
      const disposed = replaced - repurposed;
      const priceFactor = Math.max(0, 1 - (config.priceDecline ?? 0));
      const newUnitCost = counted ? nonnegative(config.replacementUnitCostUsd ?? cohort.unitCostUsd * priceFactor) : null;
      const sameGeneration = config.replacementGeneration != null && config.replacementGeneration === cohort.generation;
      const performanceRatio = !sameGeneration && Number.isFinite(config.replacementPerformanceRatio)
        ? Math.max(0.1, config.replacementPerformanceRatio) : 1;
      const newUnits = counted ? Math.ceil(replacedUnits / performanceRatio) : null;
      const newCost = cohort.lowTier ? 0 : counted ? newUnits * newUnitCost / 1e9 : replaced * priceFactor;
      replacementCapex += newCost;
      disposedCost += disposed;
      if (config.accountingLife > 0) {
        disposedBookValue += disposed * (1 - Math.min(1, Math.max(0, age) / (4 * config.accountingLife)));
      }
      disposalProceeds += disposed * Math.min(1, nonnegative(residual)) *
        (1 - Math.min(1, nonnegative(config.disposalHaircut)));
      if (counted) {
        if (cohort.quantity > replacedUnits) next.push({
          ...cohort, quantity: cohort.quantity - replacedUnits, cost: cost - replaced
        });
        if (repurposedUnits > 0) next.push({ ...cohort, quantity: repurposedUnits, cost: repurposed, lowTier: true });
        if (!cohort.lowTier && replacedUnits > 0) next.push({
          acquired: quarter, cost: newCost, quantity: newUnits, unitCostUsd: newUnitCost,
          generation: config.replacementGeneration ?? cohort.generation,
          ...(performanceRatio !== 1 || cohort.performanceUnitsPerGpu != null
            ? { performanceUnitsPerGpu: gpuPerformanceUnits(cohort) * performanceRatio } : {})
        });
      } else {
        if (cost > replaced) next.push({ ...cohort, cost: cost - replaced });
        if (repurposed > 0) next.push({ ...cohort, cost: repurposed, lowTier: true });
        if (newCost > 0) next.push({ acquired: quarter, cost: newCost });
      }
    }
    return {
      cohorts: next,
      replacementCapex: money(replacementCapex),
      disposalProceeds: money(disposalProceeds),
      grossCostDisposed: money(disposedCost),
      netBookValueDisposed: disposedCost > 0 && !(config.accountingLife > 0) ? null : money(disposedBookValue),
      disposalGainLoss: disposedCost > 0 && !(config.accountingLife > 0) ? null : money(disposalProceeds - disposedBookValue)
    };
  }

  const ORACLE_LEASE_SCENARIO = [2027, 2028, 2029].map(year => ({
    startQuarter: year + "Q1", termQuarters: 68, commitment: 96
  }));
  const SB_ENERGY_SCENARIO = Array.from({ length: 9 }, (_, index) => {
    const quarter = (2028 + Math.floor(index / 4)) + "Q" + (index % 4 + 1);
    return { readyQuarter: quarter, leaseStartQuarter: quarter, termQuarters: 80, cap: 105 / 9 };
  });

  function incrementalLeaseSchedule(tranches, quarter, delay = 0) {
    let payment = 0;
    let uncommencedCommitment = 0;
    let commencedRemainingPayments = 0;
    let financeInterest = 0;
    let financePrincipal = 0;
    let financeDepreciation = 0;
    let classifiedFinanceLiability = 0;
    let openingFinanceLiability = 0;
    let newlyRecognizedFinanceLiability = 0;
    let unclassifiedPayment = 0;
    for (const tranche of tranches) {
      const age = parseQuarterNumber(quarter) - parseQuarterNumber(tranche.startQuarter) - Math.max(0, Math.trunc(delay));
      const term = Math.trunc(nonnegative(tranche.termQuarters));
      if (!term || parseQuarterNumber(tranche.startQuarter) < 0) continue;
      const installment = tranche.quarterlyPayment == null ? nonnegative(tranche.commitment) / term : nonnegative(tranche.quarterlyPayment);
      if (age < 0) uncommencedCommitment += installment * term;
      if (age >= 0 && age < term) {
        payment += installment;
        const remainingAfter = term - age - 1;
        commencedRemainingPayments += installment * remainingAfter;
        const rate = tranche.annualDiscountRate;
        if (tranche.type === "finance" && Number.isFinite(rate) && rate >= 0) {
          const effectiveRate = (1 + rate) ** 0.25 - 1;
          const pv = periods => effectiveRate > 1e-10
            ? installment * -Math.expm1(-periods * Math.log1p(effectiveRate)) / effectiveRate
            : installment * periods;
          const prePaymentLiability = pv(remainingAfter + 1);
          if (age === 0) newlyRecognizedFinanceLiability += prePaymentLiability;
          else openingFinanceLiability += prePaymentLiability;
          const interest = prePaymentLiability * effectiveRate;
          financeInterest += interest;
          financePrincipal += installment - interest;
          financeDepreciation += pv(term) / term;
          classifiedFinanceLiability += pv(remainingAfter);
        } else if (tranche.type !== "operating") {
          unclassifiedPayment += installment;
        }
      }
    }
    const postedPayment = money(payment);
    const postedPrincipal = money(financePrincipal);
    const postedOpening = money(openingFinanceLiability);
    const postedNewLiability = money(newlyRecognizedFinanceLiability);
    const postedClosing = money(classifiedFinanceLiability);
    const financeLiabilityBridge = {
      opening: postedOpening, newlyRecognized: postedNewLiability, principalPaid: postedPrincipal,
      rounding: money(postedClosing - postedOpening - postedNewLiability + postedPrincipal), closing: postedClosing
    };
    return { payment: postedPayment, ocfCashPayment: money(postedPayment - postedPrincipal),
      financePrincipal: postedPrincipal, financeInterest: money(financeInterest),
      financeDepreciation: money(financeDepreciation), classifiedFinanceLiability: postedClosing, financeLiabilityBridge,
      unclassifiedPayment: money(unclassifiedPayment), uncommencedCommitment: money(uncommencedCommitment),
      commencedRemainingPayments: money(commencedRemainingPayments), dataType: "Assumption" };
  }

  function financeLeaseQuarter(filing, quarter, previousBalance) {
    if (!filing?.financeLeasePaymentBuckets) return null;
    const elapsed = parseQuarterNumber(quarter);
    const bucket = filing.financeLeasePaymentBuckets.find(entry => {
      const start = parseQuarterNumber(entry.startQuarter);
      return elapsed >= start && elapsed < start + entry.quarters;
    });
    const opening = previousBalance ?? filing.financeLeaseLiability;
    if (!bucket) return { opening, ending: opening, payment: null, principal: null, interest: null,
      dataType: "Unavailable beyond disclosed dated buckets" };
    const interest = money(opening * ((1 + filing.financeLeaseDiscountRate) ** 0.25 - 1));
    const units = Math.round(bucket.payment * 10000);
    const position = elapsed - parseQuarterNumber(bucket.startQuarter);
    const installment = (Math.floor(units / bucket.quarters) + Number(position < units % bucket.quarters)) / 10000;
    const payment = money(Math.min(installment, opening + interest));
    const principal = money(payment - interest);
    return { opening, ending: money(opening - principal), payment, principal, interest,
      dataType: "Assumption: equal quarterly installments within the disclosed fiscal-year bucket" };
  }

  function oracleCommencedFinanceLeaseQuarter(filing, quarter) {
    const payments = filing?.commencedLeaseMaturities?.financePayments;
    if (!payments || !Number.isFinite(filing.financeLeaseRateProxy)) return null;
    const paymentMonths = payments.slice(0, -1).flatMap((bucket, index) =>
      Array(index === 0 ? 9 : 12).fill(bucket / (index === 0 ? 9 : 12)));
    const start = 1 + (parseQuarterNumber(quarter) - parseQuarterNumber(QUARTER_PARTIAL)) * 3;
    const monthlyRate = (1 + filing.financeLeaseRateProxy) ** (1 / 12) - 1;
    let balance = filing.financeLeaseLiability;
    let opening = balance;
    let interest = 0;
    let payment = 0;
    for (let month = 0; month < Math.min(start + 3, paymentMonths.length); month++) {
      if (month === start) opening = balance;
      const monthInterest = balance * monthlyRate;
      const monthPayment = Math.min(paymentMonths[month], balance + monthInterest);
      if (month >= start) {
        interest += monthInterest;
        payment += monthPayment;
      }
      balance = balance + monthInterest - monthPayment;
    }
    if (start >= paymentMonths.length) return { opening: money(balance), ending: money(balance),
      payment: null, principal: null, interest: null, dataType: "Unavailable beyond disclosed dated buckets" };
    return { opening: money(opening), ending: money(balance), payment: money(payment), principal: money(payment - interest),
      interest: money(interest), historicalInterestEmbedded: true,
      dataType: "Assumption: equal monthly payments with the prior fiscal-year rate proxy" };
  }

  function phasedGuarantee(projects, quarter, maximum, called = 0) {
    const previouslyCalled = typeof called === "number" ? null : called;
    const rows = projects.map((project, index) => {
      const ready = parseQuarterNumber(project.readyQuarter);
      const starts = parseQuarterNumber(project.leaseStartQuarter);
      const activation = ready < 0 || starts < 0 ? -1 : Math.max(ready, starts);
      const age = parseQuarterNumber(quarter) - activation;
      const cap = nonnegative(project.cap);
      const term = nonnegative(project.termQuarters);
      const release = [
        ["Scheduled termination", project.terminationQuarter],
        ["Qualifying credit rating", project.qualifyingCreditRatingQuarter],
        ["Qualifying replacement support", project.qualifyingReplacementQuarter]
      ].filter(([, releaseQuarter]) => releaseQuarter && parseQuarterNumber(releaseQuarter) >= 0)
        .sort((left, right) => compareQuarter(left[1], right[1]))[0];
      const terminated = release != null && compareQuarter(quarter, release[1]) >= 0;
      const contingent = !terminated && (activation < 0 || age < 0);
      const active = !terminated && activation >= 0 && age >= 0 && age < term;
      const scheduledEnd = release ? parseQuarterNumber(release[1]) : Infinity;
      const lastPaymentQuarter = Math.min(parseQuarterNumber(quarter), activation + term - 1, scheduledEnd - 1);
      const rentPaid = activation < 0 || lastPaymentQuarter < activation ? 0 : project.paymentsByQuarter
        ? Object.entries(project.paymentsByQuarter).reduce((sum, [q, amount]) => {
          const paidIn = parseQuarterNumber(q);
          return paidIn >= activation && paidIn <= lastPaymentQuarter ? sum + nonnegative(amount) : sum;
        }, 0)
        : cap * (lastPaymentQuarter - activation) / term;
      return {
        projectIndex: index, phase: active ? "Active" : contingent ? "Contingent" : "Expired",
        scenarioCap: cap, readyQuarter: project.readyQuarter ?? null, leaseStartQuarter: project.leaseStartQuarter ?? null,
        terminationQuarter: project.terminationQuarter ?? null,
        scenarioReleaseQuarter: release?.[1] ?? null, releaseReason: terminated ? release[0] : null,
        effectiveExposure: active ? Math.max(0, cap - rentPaid) : 0,
        contingentExposure: contingent ? cap : 0, rentPaid: money(rentPaid),
        ...(Number.isFinite(project.replacementLeaseOrSaleProceeds)
          ? { replacementLeaseOrSaleProceeds: money(nonnegative(project.replacementLeaseOrSaleProceeds)) } : {}),
        calledGuarantee: previouslyCalled?.[index] ?? 0, calledThisQuarter: 0
      };
    });
    const active = rows.reduce((sum, row) => sum + row.effectiveExposure, 0);
    const effective = Math.min(maximum, active);
    const exposure = allocateFunding(Object.fromEntries(rows.map(row => [row.projectIndex, row.effectiveExposure])), effective);
    const contingentByProject = Object.fromEntries(rows.map(row => [row.projectIndex, row.contingentExposure]));
    const contingentTotal = Math.min(Math.max(0, maximum - effective),
      Object.values(contingentByProject).reduce((sum, value) => sum + value, 0));
    const contingent = allocateFunding(contingentByProject, contingentTotal);
    for (const row of rows) {
      row.effectiveExposure = exposure[row.projectIndex];
      row.contingentExposure = contingent[row.projectIndex];
      row.remainingGuaranteeLiability = money(Math.max(0, row.effectiveExposure - row.calledGuarantee));
    }
    const totalCalled = previouslyCalled ? rows.reduce((sum, row) => sum + row.calledGuarantee, 0) : called;
    if (previouslyCalled) {
      const remainingByProject = Object.fromEntries(rows.map(row => [row.projectIndex, row.remainingGuaranteeLiability]));
      const remainingBudget = Math.min(Math.max(0, maximum - totalCalled),
        Object.values(remainingByProject).reduce((sum, value) => sum + value, 0));
      const allocation = allocateFunding(remainingByProject, remainingBudget);
      for (const row of rows) row.remainingGuaranteeLiability = allocation[row.projectIndex];
    }
    const remaining = previouslyCalled ? rows.reduce((sum, row) => sum + row.remainingGuaranteeLiability, 0) : Math.max(0, effective - called);
    return { disclosedMaximum: maximum, effectiveExposure: money(effective),
      contingentExposure: money(Object.values(contingent).reduce((sum, value) => sum + value, 0)),
      calledGuarantee: money(totalCalled), remainingGuaranteeLiability: money(remaining), projects: rows,
      dataType: "Assumption" };
  }

  function auditCashFlowObservation(bridge) {
    if (bridge?.quarter !== "2026Q3") return null;
    const { direct, nineMonths, sixMonths, quarter } = bridge;
    const ocf = direct?.ocf ?? money(nineMonths.ocf - sixMonths.ocf);
    const capex = direct?.capex ?? money(nineMonths.capex - sixMonths.capex);
    return {
      quarter, ocf, capex, grossCashFcf: money(ocf - capex),
      propertySaleAndIncentiveProceeds: direct?.propertySaleAndIncentiveProceeds ?? null,
      capitalizedSoftware: direct?.capitalizedSoftware ?? null,
      basis: direct ? "Reported quarter" : "Nine months less first six months"
    };
  }

  function contractPaymentDue(tx, quarter, previous, policy = {}) {
    const terms = tx.contractTerms;
    if (!terms || terms.posting !== "incremental" || terms.legalStatus !== "executed" ||
        !Number.isFinite(terms.remainingObligation) || !tx.startQ || !tx.endQ) return null;
    if (compareQuarter(quarter, tx.startQ) < 0 || (!previous && compareQuarter(quarter, tx.endQ) > 0) ||
        (tx.announcedDate && tx.announcedDate > quarterEndDate(quarter))) return null;
    const openingCommitment = previous?.remainingCommitment ?? 0;
    const newCommitment = previous ? 0 : money(nonnegative(terms.remainingObligation));
    const outstanding = previous?.unpaidObligations ?? 0;
    const pending = previous?.deferredBalance ?? 0;
    const scheduled = !policy.stopNewServiceBilling && compareQuarter(quarter, tx.endQ) <= 0
      ? (terms.paymentSchedule ?? []).find(row => row.quarter === quarter) : null;
    const freeCommitment = money(Math.max(0, openingCommitment + newCommitment - outstanding - pending));
    const notice = terms.noticePeriodMonths;
    const noticeSatisfied = notice === 0 || (Number.isFinite(notice) && notice > 0 &&
      typeof policy.noticeQuarter === "string" && /^\d{4}Q[1-4]$/.test(policy.noticeQuarter) &&
      compareQuarter(policy.noticeQuarter, tx.startQ) >= 0 &&
      parseQuarterNumber(quarter) - parseQuarterNumber(policy.noticeQuarter) >= Math.ceil(notice / 3));
    const canCancel = policy.cancel === true && terms.cancellationAllowed === true && noticeSatisfied &&
      compareQuarter(quarter, tx.endQ) <= 0 && freeCommitment > 0;
    const partial = policy.cancelAmount != null;
    const feeRate = terms.partialCancellationPenaltyRate;
    const canCancelPart = canCancel && partial && policy.cancelQuarter === quarter &&
      terms.partialCancellationAllowed === true && Number.isFinite(policy.cancelAmount) &&
      Number.isFinite(feeRate) && feeRate >= 0;
    const scheduledMandatory = canCancelPart ? (terms.paymentSchedule ?? []).reduce((total, entry) =>
      compareQuarter(entry.quarter, quarter) >= 0 && compareQuarter(entry.quarter, tx.endQ) <= 0
        ? total + nonnegative(entry.mandatory) : total, 0) : 0;
    const optionalCommitment = money(Math.max(0, freeCommitment - scheduledMandatory));
    const cancelledCommitment = canCancelPart ? money(Math.min(optionalCommitment, nonnegative(policy.cancelAmount)))
      : canCancel && !partial && Number.isFinite(terms.cancellationPenalty) ? freeCommitment : 0;
    const newPenalty = cancelledCommitment > 0
      ? money(partial ? cancelledCommitment * feeRate : nonnegative(terms.cancellationPenalty)) : 0;
    const retainedCommitment = money(freeCommitment - cancelledCommitment);
    const scheduledMinimum = money(Math.min(retainedCommitment, nonnegative(scheduled?.mandatory)));
    const usage = Math.min(1, nonnegative(policy.usage ?? 1));
    const scheduledVariable = money(Math.min(retainedCommitment - scheduledMinimum,
      nonnegative(nonnegative(scheduled?.variable) * usage + (policy.variableAdjustment ?? 0)),
      nonnegative(scheduled?.variable)));
    const outage = policy.serviceOutageRelief?.[quarter];
    const reliefThreshold = terms.serviceOutageReliefThresholdBusinessDays;
    const serviceFeeWaiver = outage?.eligibilityConfirmed === true && Number.isFinite(reliefThreshold) &&
      reliefThreshold > 0 && Number.isFinite(outage.consecutiveBusinessDays) &&
      outage.consecutiveBusinessDays >= reliefThreshold && Number.isFinite(outage.unperformedFees)
      ? money(Math.min(scheduledMinimum + scheduledVariable, nonnegative(outage.unperformedFees))) : 0;
    const minimumWaived = Math.min(serviceFeeWaiver, scheduledMinimum);
    const mandatory = money(scheduledMinimum - minimumWaived);
    const variable = money(scheduledVariable - (serviceFeeWaiver - minimumWaived));
    const release = previous?.deferredUntil && compareQuarter(quarter, previous.deferredUntil) >= 0;
    const canDefer = !pending && mandatory + variable > 0 && terms.deferralAllowed === true &&
      typeof policy.deferUntil === "string" && /^\d{4}Q[1-4]$/.test(policy.deferUntil) &&
      compareQuarter(policy.deferUntil, quarter) > 0;
    const deferredPayment = canDefer ? money(mandatory + variable) : 0;
    const due = money(outstanding + mandatory + variable - deferredPayment + (release ? pending : 0));
    return {
      txId: tx.id, payer: tx.payer, receiver: tx.receiver, quarter, openingCommitment,
      newCommitment, mandatoryPaymentDue: mandatory, variablePaymentDue: variable, serviceFeeWaiver,
      newBilledPrincipal: money(mandatory + variable - deferredPayment + (release ? pending : 0)),
      releasedDeferredPrincipal: release ? pending : 0,
      due, deferredPayment, deferredUntil: canDefer ? policy.deferUntil : release ? null : previous?.deferredUntil ?? null,
      deferredBalance: money((release ? 0 : pending) + deferredPayment), cancelledCommitment,
      cancellationCost: newPenalty, penaltyDue: money((previous?.unpaidPenalty ?? 0) + newPenalty),
      evidenceStatus: terms.evidenceStatus, sourceUrl: terms.sourceUrl ?? null
    };
  }

  function capexFlexibility(base, replacement, maintenance, purchases, composition, cutShare, assumedFlexShare = 0) {
    const attributable = Math.min(base, money(nonnegative(purchases)));
    const baseMaintenance = money(Math.min(base - attributable, nonnegative(composition?.maintenance)));
    const otherCommitted = money(Math.min(base - attributable - baseMaintenance, nonnegative(composition?.committed)));
    const adjustable = money(Math.max(0, base - attributable - baseMaintenance - otherCommitted));
    const forecast = money(Math.min(adjustable, nonnegative(composition?.forecast)));
    const identifiedDiscretionary = money(Math.min(adjustable - forecast, nonnegative(composition?.discretionary)));
    const deferrable = money(Math.min(adjustable - forecast - identifiedDiscretionary, nonnegative(composition?.deferrable)));
    const unclassified = money(adjustable - forecast - identifiedDiscretionary - deferrable);
    const assumedDiscretionary = money(unclassified * Math.min(1, nonnegative(assumedFlexShare)));
    const discretionary = money(identifiedDiscretionary + assumedDiscretionary);
    const fraction = Math.min(1, nonnegative(cutShare));
    const cut = money((forecast + discretionary) * fraction);
    return { maintenance: money(maintenance + baseMaintenance), replacement,
      committed: composition?.committed == null ? null : otherCommitted,
      protectedGpuPurchases: attributable, forecast, discretionary, assumedDiscretionary, deferrable, cut,
      remainingDiscretionary: money(discretionary * (1 - fraction)),
      unknown: money(adjustable - forecast - discretionary - deferrable),
      evidenceStatus: assumedDiscretionary > 0 ? "Assumption" : composition?.evidenceStatus ?? "Unavailable" };
  }

  function substituteContractUsage(transactions, quarter, policy, balances) {
    const adjustments = new Map();
    if (!policy.renegotiate) return adjustments;
    const byId = new Map(transactions.map(tx => [tx.id, tx]));
    for (const transfer of policy.procurementTransfers?.[quarter] ?? []) {
      const from = byId.get(transfer.from);
      const to = byId.get(transfer.to);
      if (!from || !to || !OPERATIONAL_TX_TYPES.includes(from.type) || !OPERATIONAL_TX_TYPES.includes(to.type) ||
          from.type === "Data Center Lease" || to.type === "Data Center Lease" ||
          from.payer !== to.payer || from.receiver === to.receiver ||
          from.contractTerms?.substitutionAllowed !== true ||
          from.contractTerms.cashFlowClass !== to.contractTerms?.cashFlowClass ||
          adjustments.has(from.id) || adjustments.has(to.id) ||
          policy.byTransaction?.[from.id] || policy.byTransaction?.[to.id] ||
          policy.renegotiationActions?.[from.id] || policy.renegotiationActions?.[to.id]) continue;
      const usage = 1 - Math.min(1, nonnegative(policy.demandShock) *
        nonnegative(policy.demandExposure?.[from.payer]));
      const source = contractPaymentDue(from, quarter, balances.get(from.id), { usage });
      const target = contractPaymentDue(to, quarter, balances.get(to.id), { usage });
      const maximum = contractPaymentDue(to, quarter, balances.get(to.id), { usage: 1 });
      if (!source?.variablePaymentDue || !target || !maximum) continue;
      const amount = money(Math.min(nonnegative(transfer.amount), source.variablePaymentDue,
        maximum.variablePaymentDue - target.variablePaymentDue));
      if (amount <= 0) continue;
      adjustments.set(from.id, { delta: -amount, otherContract: to.id });
      adjustments.set(to.id, { delta: amount, otherContract: from.id });
    }
    return adjustments;
  }

  const CONTRACT_RISK_SCENARIOS = {
    baseline: {}, demand25: { demandShock: 0.25 }, demand50: { demandShock: 0.5 },
    demand75: { demandShock: 0.75 }, rigid: { demandShock: 0.5 },
    flexible: { demandShock: 0.5, discretionaryCut: 1 },
    flexible10: { demandShock: 0.5, discretionaryCut: 1, assumedFlexShare: 0.10 },
    flexible25: { demandShock: 0.5, discretionaryCut: 1, assumedFlexShare: 0.25 },
    fullUnallocatedCut: { demandShock: 0.5, discretionaryCut: 1, assumedFlexShare: 1 },
    renegotiation: { renegotiate: true },
    funding100: { spread: 100, availability: 75, refi: 65, bankCredit: 0.75, collateral: 0.1 },
    funding200: { spread: 200, availability: 50, refi: 40, bankCredit: 0.5, collateral: 0.25 },
    funding300: { spread: 300, availability: 25, refi: 15, bankCredit: 0.25, collateral: 0.4 },
    spread100: { spread: 100 },
    spread200: { spread: 200 },
    spread300: { spread: 300 },
    bankTightening: { bankCredit: 0.5, bankOnly: true },
    privateCreditStress: { privateCredit: 0.5, availability: 50, refi: 40 },
    collateralStress: { collateral: 0.4 },
    refinancingStress: { refi: 40 },
    rolloverFailure: { refi: 0 },
    systemic: { demandShock: 0.5, discretionaryCut: 1, spread: 300, availability: 25, disposalHaircut: 0.4,
      refi: 15, bankCredit: 0.25, collateral: 0.4, modelCompanyFundingStress: true, renegotiate: true }
  };

  function runContractRiskScenario(entities, transactions, id, options = {}) {
    const scenario = CONTRACT_RISK_SCENARIOS[id];
    if (!scenario) throw new RangeError("Unknown contract risk scenario: " + id);
    const demandExposure = {};
    for (const entity of entities) {
      if (entity.isCloudOrNeocloud || entity.isHardwareSupplier) demandExposure[entity.id] = 0.25;
    }
    Object.assign(demandExposure, { OPENAI: 1, ANTHROPIC: 1, SPCX_XAI: 0.75, CRWV: 0.75, NBIS: 0.75,
      LAMBDA: 0.75, COHERE: 1, MISTRAL: 1, CRUSOE: 0.5, IREN: 0.5, APLD: 0.5 });
    const overrides = { ...options.overrides };
    if (scenario.modelCompanyFundingStress) {
      for (const company of ["OPENAI", "ANTHROPIC"]) {
        overrides[company] = { ...overrides[company], financing: {
          mode: "manual", capacity: 0, quarterlyLimit: 0
        } };
      }
    }
    return runSimulation(entities, transactions, {
      ...options, overrides, audit4Contracts: true, forecastThrough: options.forecastThrough ?? 2029,
      gpuCollateralHaircut: scenario.collateral ?? options.gpuCollateralHaircut,
      ocean: { ...options.ocean,
        ...(scenario.spread != null ? { creditTighteningBps: scenario.spread } : {}),
        ...(scenario.availability != null ? { fundingAvailability: scenario.availability } : {}),
        ...(scenario.refi != null ? { refiSuccessRate: scenario.refi } : {}) },
      contractRisk: { ...scenario, demandExposure, ...options.contractRisk }
    });
  }

  // Illustrative stress inputs. Dollar amounts are USD billions and growth rates are quarterly.
  const ROUND5_PATHS = {
    base: { amazonCapex: [72, 65, 62, 60], nvidiaGrowth: [0.08, 0.04, 0.025, 0.02] },
    downside: { amazonCapex: [72, 72, 70, 65], amazonCashConversionMultiplier: 0.95, nvidiaGrowth: [0.08, 0.005, 0, 0.01] },
    severe: { amazonCapex: [75, 75, 75, 75], amazonCashConversionMultiplier: 0.9, nvidiaGrowth: [0.08, -0.05, -0.06, -0.02] }
  };


  function round5PathValue(annualAnchors, quarterIndex) {
    const yearIndex = Math.floor(quarterIndex / 4);
    if (yearIndex >= annualAnchors.length - 1) return annualAnchors.at(-1);
    return annualAnchors[yearIndex] +
      (annualAnchors[yearIndex + 1] - annualAnchors[yearIndex]) * (quarterIndex % 4) / 4;
  }

  function usesCommercialExposureProxy(tx) {
    return tx.contractTerms?.round5CommercialProxy?.evidenceStatus === "Assumption";
  }

  function commercialQuarterlyProxy(tx, referenceBasis) {
    const runRate = nonnegative(tx.quarterlyPayment);
    if (usesCommercialExposureProxy(tx)) {
      if (referenceBasis === "excluded") return 0;
      if (referenceBasis === "quarterly-spending") return runRate;
    }
    if (!(runRate > 0) || !tx.startQ || !tx.endQ || !(tx.totalCommitment > 0)) return runRate;
    // An aggregate reference bounds modeled exposure over the service window.
    // It does not create a payment schedule or imply that the amount is binding.
    const serviceQuarters = parseQuarterNumber(tx.endQ) - parseQuarterNumber(tx.startQ) + 1;
    return serviceQuarters > 0 ? Math.min(runRate, tx.totalCommitment / serviceQuarters) : 0;
  }

  const DIVERSIFIED_CLOUD = new Set(["MSFT", "GOOGL", "AMZN", "META", "ORCL"]);

  function creditPeerGroup(entity) {
    if (entity.creditPeerGroup) return entity.creditPeerGroup;
    if (entity.sector === "Cloud & Neocloud") {
      return DIVERSIFIED_CLOUD.has(entity.id) ? "Diversified cloud" : "Neocloud";
    }
    if (entity.sector === "Data Center & SPV") {
      return entity.id.startsWith("SPV_") ? "Project SPV" : "Data center operator";
    }
    if (entity.sector === "Capital Provider") return null;
    return entity.sector ?? null;
  }

  function runSimulation(entities, transactions, options = {}) {
    entities = [...entities].sort((a, b) => a.id.localeCompare(b.id));
    const entityIds = new Set(entities.map(entity => entity.id));
    const consolidatedParents = new Map(entities
      .filter(entity => entity.consolidatedInParent && entity.consolidatedInParent !== entity.id &&
        entityIds.has(entity.consolidatedInParent))
      .map(entity => [entity.id, entity.consolidatedInParent]));
    const originalTransactions = transactions;
    transactions = transactions.map(tx => {
      const parent = consolidatedParents.get(tx.receiver);
      return parent && DEBT_TX_TYPES.includes(tx.type)
        ? { ...tx, receiver: parent, legalBorrower: tx.receiver,
          principalRepaymentRequiresSchedule: tx.principalRepaymentRequiresSchedule ?? true }
        : tx;
    }).sort((a, b) => a.id.localeCompare(b.id));
    const ocean = Object.assign({
      fundingAvailability: 100,
      interestRate: 7.5,
      refiSuccessRate: 85,
      maxCapacity: 250,
      creditTighteningBps: 0
    }, options.ocean || {});

    const overrides = options.overrides || {};
    const commercialExposureBasis = options.commercialExposureBasis ?? "term-average";
    if (!["term-average", "quarterly-spending", "excluded"].includes(commercialExposureBasis)) {
      throw new RangeError("Unknown commercial exposure basis: " + commercialExposureBasis);
    }
    const commercialExposure = tx => commercialQuarterlyProxy(tx, commercialExposureBasis);
    const round5 = { lifecycle: true, financing: true, forecasts: true, ...options.round5 };
    const lifecycle = { contractualMaturity: round5.lifecycle !== false };
    const txById = new Map();
    const forecastPath = ROUND5_PATHS[round5.path ?? "base"];
    if (!forecastPath) throw new RangeError("Unknown Round 5 forecast path: " + round5.path);
    const financingRemaining = {};
    const commercialLosses = new Map();
    const defaultEvents = [];
    const commercialEvents = [];
    const borrowerDefaults = new Map();
    const lenderFacilityStates = new Map();
    let unattributedPoolAssets = 0;
    const rateResets = new WeakMap();
    const secondaryPairs = new Set();
    const oceanOpeningCapacity = nonnegative(ocean.cumulativeCapacity ?? ocean.maxCapacity);
    let oceanFundingRemaining = oceanOpeningCapacity;
    let oceanCumulativeDraws = 0;
    let oceanCumulativeRepayments = 0;
    let oceanCumulativeInterest = 0;
    let oceanCumulativeCapitalImpact = 0;
    const originationCapitalBudget = Number.isFinite(ocean.originationCapitalBudget)
      ? nonnegative(ocean.originationCapitalBudget) : Infinity;
    let privateCapitalHeadroom = originationCapitalBudget;
    let equityFundingRemaining = nonnegative(options.equityPoolCapacity ?? 6);
    const cumulativeScenarioEquity = {};
    const equityOwnershipRetention = {};
    const fleets = {};
    const scenarioSummary = {};
    const contractPolicy = options.contractRisk ??
      (transactions.some(tx => tx.contractTerms?.posting === "incremental") ? {} : null);
    const contractBalances = new Map();
    const deferredCapex = new Map();
    const facilityBalances = {};
    const sbEnergyCalls = {};
    const sbEnergySettlementQueue = new Map();
    const sbEnergySettlementLag = Math.max(0, Math.trunc(nonnegative(options.sbEnergySettlementLagQuarters)));
    let deferredRevenue = [];
    const useAudit4Contracts = options.audit4Contracts !== false;
    if (useAudit4Contracts) {
      const disclosedFacilities = entities.flatMap(entity => entity.audit4Facilities ?? []);
      const supersededFacilities = new Set(disclosedFacilities.flatMap(facility => facility.supersedesFacilityIds ?? []));
      transactions = transactions.filter(tx => !supersededFacilities.has(tx.id));
      transactions = [...transactions, ...disclosedFacilities.filter(facility => !transactions.some(tx => tx.id === facility.id))];
    }
    transactions = transactions.map(tx => {
      const extension = options.facilityExtensions?.[tx.id];
      const canExtend = isRevolvingFacility(tx) || (useAudit4Contracts || options.audit4DebtLedger === true) &&
        DEBT_TX_TYPES.includes(tx.type) && !tx.drawTenorQuarters;
      return canExtend && /^\d{4}Q[1-4]$/.test(extension ?? "") &&
        /^\d{4}Q[1-4]$/.test(tx.endQ ?? "") && compareQuarter(extension, tx.endQ) > 0
        ? { ...tx, originalMaturityQuarter: tx.endQ, endQ: extension } : { ...tx };
    });
    transactions.sort((a, b) => a.id.localeCompare(b.id));
    const reportedAnthropic = entities.find(e => e.id === "ANTHROPIC")?.audit4Observations;
    for (const tx of transactions) txById.set(tx.id, tx);
    const trackTermDebt = options.audit4DebtLedger ?? useAudit4Contracts;
    const forcedDefaults = new Set(options.forcedDefaults || []);
    const defaultHaircut = options.defaultHaircut ?? 0.75;
    const crisisCapExCut = options.crisisCapExCut ?? 0.40;
    const lgd = options.lgd ?? 0.45;
    const guaranteeCallRate = options.guaranteeCallRate ?? 0.25;
    const gpuShareOfAiCapex = options.gpuShareOfAiCapex ?? 0.45;
    const capexElasticity = options.capexElasticity ?? 0.35;
    const maxCapexCutShare = options.maxCapexCutShare ?? 0.65;
    const gpuCollateralHaircut = options.gpuCollateralHaircut ?? 0.0;
    const pointInTimeBacktest = Boolean(options.pointInTimeBacktest);
    const financialObservations = options.researchObservations ? getFinancialObservations() : null;
    const enableSecondaryContagion = options.enableSecondaryContagion !== false;

    const entityById = Object.fromEntries(entities.map(e => [e.id, e]));
    const timeline = {};

    // Global cross-quarter deduplication trackers
    const defaultedTxIds = new Set();        // Guarantees each defaulted debt/guarantee fires ONCE
    const cumCreditLossByTx = {};
    const creditEvents = [];                 // Structured credit event ledger (EAD, LGD, Recovery, Remaining)
    const arWrittenOffPairs = new Set();
    const equityImpairedTxIds = new Set();
    const operationalMigPairs = new Set();
    const operationalStartQByTx = {};        // Tracks when operational outage began for each active supplier tx
    const nextQGrowthPenalty = {};
    const secondarySpreadBpsById = {};       // P1-2: Layer 4 secondary spread widening (bps)

    // Pre-compute historical baseline OCF calibration & insufficient-data flags
    const openingFiscal = new Map(entities.map(entity => {
      const fiscal = entity.audit4FiscalCashFlow;
      const observedEnd = entity.financials?.["2026Q3"]?.periodEnd;
      return [entity.id, useAudit4Contracts && fiscal && (!observedEnd || fiscal.periodEnd >= observedEnd) ? fiscal : null];
    }));
    const openingLiquidity = new Map(entities.map(entity => {
      const liquidity = entity.audit4Liquidity;
      const observedEnd = entity.financials?.["2026Q3"]?.periodEnd;
      return [entity.id, (useAudit4Contracts || entity.id === "ANTHROPIC") && liquidity && (!observedEnd || liquidity.asOf >= observedEnd) ? liquidity : null];
    }));
    const researchOpening = new Map();
    if (options.researchOpeningAsOf != null) {
      const date = options.researchOpeningAsOf;
      const openingQuarter = QUARTERS_HIST.at(-1);
      if (!financialObservations || !financialObservations.isDate(date) ||
          date < quarterEndDate(openingQuarter) || date > quarterEndDate(QUARTER_PARTIAL)) {
        throw new RangeError("Research opening requires observations and a date within the forecast opening window");
      }
      for (const entity of entities) {
        const anchor = financialObservations.openingAtDate(options.researchObservations, entity.id, openingQuarter, date);
        if (anchor) researchOpening.set(entity.id, anchor);
      }
    }
    const ocfCalibById = {};
    const hasCoreFinancials = {};
    entities.forEach(e => {
      const fiscal = openingFiscal.get(e.id);
      const historicalQ3 = e.financials?.["2026Q3"];
      const legacyCalibration = useAudit4Contracts ? null : e.legacyForecastOpening;
      const originalQ3 = useAudit4Contracts && e.audit4ForecastOpeningUnavailable
        ? null
        : legacyCalibration ? { ...historicalQ3, ...legacyCalibration } : historicalQ3;
      const existingQ3 = fiscal?.calendarBucket === "2026Q3" && (originalQ3 || e.audit4Liquidity)
        ? { ...originalQ3, cash: openingLiquidity.get(e.id)?.cashAndEquivalents ?? originalQ3?.cash, revenue: fiscal.revenue, ocf: money(fiscal.ocf - (fiscal.financingComponentPrepayments ?? 0)) }
        : originalQ3;
      const bridge = useAudit4Contracts ? e.audit4CashFlowBridge : null;
      const quarterlyCash = auditCashFlowObservation(bridge);
      const baselineQ3 = existingQ3 && quarterlyCash
        ? { ...existingQ3, ocf: quarterlyCash.ocf, ...e.audit4ForecastCalibration }
        : existingQ3;
      const anchor = researchOpening.get(e.id);
      const q3 = anchor ? { ...baselineQ3,
        cash: anchor.cash.value / 1000, revenue: anchor.revenue.value / 1000, ocf: anchor.ocf.value / 1000
      } : baselineQ3;
      const p = e.defaults || {};
      const hasCashAndRev = Boolean(q3 && q3.cash !== null && q3.cash !== undefined && q3.revenue !== null && q3.revenue !== undefined);
      hasCoreFinancials[e.id] = hasCashAndRev;
      if (q3 && q3.ocf !== null && q3.ocf !== undefined && q3.revenue !== null && q3.revenue !== undefined) {
        const gm = Math.max(0.05, Math.min(0.98, p.grossMargin ?? 0.55));
        const cc = Math.max(0.3, Math.min(1.0, p.cashConv ?? 0.88));
        const q3Int = q3.interestExp ?? 0;
        const q3GrossCash = q3.revenue * gm * cc;
        const taxEvidence = overrides[e.id]?.cashTax?.historicalQuarterCashTax ?? q3.cashTaxesPaid;
        const calibrationRate = Math.max(0, Math.min(.95, overrides[e.id]?.cashTax?.effectiveRate ?? e.cashTax?.effectiveRate ?? .15));
        const historicalTax = Number.isFinite(taxEvidence) ? nonnegative(taxEvidence) :
          money(Math.max(0, q3.ocf) * calibrationRate / (1 - calibrationRate));
        const workingCapitalEvidence = overrides[e.id]?.historicalQuarterWorkingCapitalCashUse ?? q3.workingCapitalCashUse;
        const historicalWorkingCapital = Number.isFinite(workingCapitalEvidence) ? workingCapitalEvidence : null;
        const impliedFixedOpCash = q3GrossCash - (q3.ocf + q3Int + historicalTax + (historicalWorkingCapital ?? 0));
        ocfCalibById[e.id] = {
          hasCalib: true,
          impliedFixedOpCash, historicalTax, historicalWorkingCapital,
          historicalTaxSource: Number.isFinite(taxEvidence) ? "Specified observation" : "Inferred cash-tax sensitivity proxy",
          baseRev: q3.revenue,
          baseOcfMargin: q3.revenue > 0 ? q3.ocf / q3.revenue : 0
        };
      } else {
        ocfCalibById[e.id] = { hasCalib: false };
      }
    });

    // 1. Historical Quarters (strict P0-1 PIT)
    QUARTERS_HIST.forEach(q => {
      const visible = getVisibleTransactions(transactions, q);
      const cutoff = quarterEndDate(q);
      const visTxs = pointInTimeBacktest ? visible.filter(tx => isKnownAt(tx.announcedDate, cutoff)).map(tx => ({
        ...tx,
        secondaryPriceCents: isKnownAt(tx.secondaryPriceDate, cutoff) ? tx.secondaryPriceCents : null,
        forceMajeureActive: isKnownAt(tx.forceMajeureDate, cutoff) && tx.forceMajeureActive
      })) : visible;
      const states = {};
      entities.forEach(e => {
        const snap = getHistoricalSnapshot(e, q, pointInTimeBacktest);
        if (options.researchObservations) {
          snap.researchObservations = financialObservations.atDate(options.researchObservations, e.id, quarterEndDate(q));
        }
        snap.distressLevel = 0;
        snap.distressLabel = e.isOcean ? "External Pool (Non-Defaulting)" : (snap.insufficientData ? "Insufficient Data" : "Normal");
        snap.creditLoss = 0;
        snap.equityImpairment = 0;
        snap.lostReceipts = 0;
        snap.arCashHit = 0;
        snap.operationalCostHit = 0;
        snap.operationalRevDelay = 0;
        snap.secondaryFinancingHit = 0;
        snap.inducedCapexCut = 0;
        snap.rcfDraw = 0;
        snap.requiredRevenue = null;
        const frag = computeFragilityScore(e, snap, ocean, visTxs);
        snap.fragilityScore = frag.score;
        snap.fragilityDrivers = frag.drivers;
        states[e.id] = snap;
      });
      timeline[q] = { quarter: q, status: "HISTORICAL", entities: states, contagionLog: [] };
    });

    // 2. Forward Simulation
    let lastYear = Math.trunc(options.forecastThrough ?? 2028);
    if (Number.isInteger(options.forecastQuarters) && options.forecastQuarters > 0) {
      lastYear = Math.max(lastYear, 2026 + Math.ceil((options.forecastQuarters - 1) / 4));
    }
    if (options.includeFirstGpuRefresh) {
      for (const override of Object.values(options.overrides ?? {})) {
        const refresh = override.gpuRefresh;
        if (!refresh) continue;
        const acquired = (refresh.cohorts ?? []).filter(cohort => gpuCohortCost(cohort) > 0).map(cohort => cohort.acquired);
        const purchases = Object.entries(refresh.gpuPurchasesByQuarter ?? {})
          .filter(([, purchase]) => (typeof purchase === "object" && purchase != null
            ? gpuCohortCost(purchase) : nonnegative(purchase)) > 0).map(([quarter]) => quarter);
        for (const quarter of [...acquired, ...purchases]) {
          const start = parseQuarterNumber(quarter);
          if (start >= 0) lastYear = Math.max(lastYear, Math.floor((start + Math.ceil(4 * Math.min(refresh.economicLife ?? 5, refresh.physicalLife ?? Infinity))) / 4));
        }
      }
    }
    lastYear = Math.max(2028, Math.min(2040, lastYear));
    const forwardQs = [QUARTER_PARTIAL, ...QUARTERS_FORECAST];
    for (let year = 2029; year <= lastYear; year++) {
      for (let quarter = 1; quarter <= 4; quarter++) forwardQs.push(`${year}Q${quarter}`);
    }
    if (Number.isInteger(options.forecastQuarters) && options.forecastQuarters > 0) {
      forwardQs.splice(options.forecastQuarters);
    }
    let prevStates = timeline["2026Q3"].entities;

    forwardQs.forEach((q, stepIdx) => {
      const status = q === QUARTER_PARTIAL ? "PARTIAL" : "FORECAST";
      const forcedThisQuarter = new Set([...forcedDefaults, ...(options.forcedDefaultsByQuarter?.[q] ?? [])]);
      for (const action of options.commercialActions?.[q] ?? []) {
        const previous = commercialLosses.get(action.txId);
        const tx = txById.get(action.txId);
        if (!tx || !OPERATIONAL_TX_TYPES.includes(tx.type) || !isTransactionActive(tx, q, lifecycle) ||
            typeof action.reason !== "string" || !action.reason.trim() || previous?.status === "Terminated") continue;
        const restores = ["Reinstate", "Replace", "Partial recovery"].includes(action.kind);
        if (restores && !previous) continue;
        if (!restores && !["Terminate", "Suspend"].includes(action.kind)) continue;
        const restoreFraction = action.kind === "Partial recovery" ? Math.max(0, Math.min(1, action.fraction ?? 0)) : restores ? 1 : 0;
        const updated = { originalLoss: previous?.originalLoss ?? commercialExposure(tx) * defaultHaircut,
          status: action.kind === "Terminate" ? "Terminated" : action.kind === "Suspend" ? "Suspended"
            : restoreFraction === 1 ? "Restored" : "Partially restored", restoreFraction, actionQuarter: q };
        commercialLosses.set(tx.id, updated);
        commercialEvents.push({ quarter: q, txId: tx.id, payer: tx.payer, kind: action.kind, reason: action.reason,
          previousStatus: previous?.status ?? null, ...updated });
      }
      const visibleTxs = getVisibleTransactions(transactions, q, null, lifecycle);
      const activeTxs = lifecycle.contractualMaturity
        ? transactions.filter(tx => {
          if (!DEBT_TX_TYPES.includes(tx.type)) return isTransactionActive(tx, q, lifecycle);
          const dynamic = facilityBalances[tx.id];
          return tx.endQ && compareQuarter(q, tx.endQ) > 0 && dynamic
            ? dynamic.endingOutstanding > 0 && !dynamic.defaulted
            : getTransactionLifecycle(tx, q, lifecycle).phase === "MATURED_OUTSTANDING" || isTransactionActive(tx, q, lifecycle);
        })
        : visibleTxs.filter(tx => isTransactionActive(tx, q));
      const states = {};
      let oceanUsedThisQ = 0;
      let privateFacilityDraws = 0;
      const fundingRequests = [];
      const pendingRollovers = new Map();
      let marketRolloverAllocations;
      let marketDebtAllocations;
      let marketEquityAllocations;
      const financingLedger = {};
      const refinancingOriginations = [];
      const guaranteeLedger = {};
      const contagionLog = [];
      if (useAudit4Contracts) {
        const tx = transactions.find(item => item.id === "TX11");
        if (tx && getTransactionLifecycle(tx, q).isVisible) {
          guaranteeLedger[tx.id] = phasedGuarantee(options.sbEnergyProjects ??
            overrides[tx.payer]?.sbEnergyProjects ?? SB_ENERGY_SCENARIO, q,
            tx.totalCommitment, sbEnergyCalls);
        }
      }
      const revolving = transactions.filter(tx => isRevolvingFacility(tx));
      const facilityByBorrower = {};
      const instruments = trackTermDebt ? transactions.filter(tx => DEBT_TX_TYPES.includes(tx.type)) : revolving;
      for (const tx of instruments) {
        const isRevolver = revolving.includes(tx);
        const lender = useAudit4Contracts && tx.lenderAllocationVerified === false ? null : tx.payer;
        const knowsPrincipal = tx.amountDrawn != null || (tx.principalOutstanding != null &&
          compareQuarter(q, tx.principalAsOfQuarter) >= 0);
        if (!isRevolver && !knowsPrincipal) {
          if (isTransactionActive(tx, q)) financingLedger[tx.id] = {
            txId: tx.id, borrower: tx.receiver, lender, instrumentType: tx.type,
            beginningOutstanding: null, newDrawdown: 0, principalRepayment: 0,
            endingOutstanding: null, cumulativeDrawdown: null, remainingCommitment: null,
            undrawnCommitment: null, accruedInterest: null, defaultExposure: null,
            dataType: "Unavailable"
          };
          continue;
        }
        const phase = getTransactionLifecycle(tx, q, lifecycle);
        const active = phase.isActive;
        if (!active && phase.phase !== "MATURED_OUTSTANDING" && !facilityBalances[tx.id]) continue;
        const previous = facilityBalances[tx.id];
        const observed = computeTransactionEAD(tx, q, { ...options, ...lifecycle });
        const beginning = previous?.endingOutstanding ?? observed.fundedEAD ?? 0;
        const nonCashConversion = money(Math.min(beginning, nonnegative(tx.nonCashConversionByQuarter?.[q])));
        const cumulativeDrawdown = previous ? previous.cumulativeDrawdown : tx.amountDrawn ?? null;
        const remainingCommitment = cumulativeDrawdown === null ? tx.remainingCommitment ?? null
          : money(Math.max(0, nonnegative(tx.totalCommitment) - cumulativeDrawdown));
        const borrowerDefaultBlocksDraw = tx.drawEligibilityRequired === true &&
          (prevStates[tx.receiver]?.distressLevel === 3 || scenarioSummary[tx.receiver]?.defaultQuarter != null);
        const beforeMaturity = !tx.endQ || compareQuarter(q, tx.endQ) < 0;
        const canDraw = active && beforeMaturity &&
          !previous?.defaulted && !borrowerDefaultBlocksDraw &&
          (!tx.commitmentTerminationDate || quarterEndDate(q) <= tx.commitmentTerminationDate);
        const row = {
          txId: tx.id, borrower: tx.receiver, lender, instrumentType: tx.type, isRevolver,
          beginningOutstanding: beginning, dataType: "Forecast", exposureBasis: tx.exposureBasis ?? observed.eadBasis,
          newDrawdown: 0, principalRepayment: 0, nonCashConversion, endingOutstanding: money(beginning - nonCashConversion),
          remainingCommitment, cumulativeDrawdown, lettersOfCredit: tx.lettersOfCredit ?? null,
          canDraw,
          ...(round5.lifecycle ? { contractuallyMaturesThisQuarter: tx.endQ === q } : {}),
          undrawnCommitment: canDraw
            ? isRevolver ? money(Math.max(0, nonnegative(tx.totalCommitment) - beginning - nonnegative(tx.lettersOfCredit) - nonnegative(tx.commercialPaperBackstop))) : remainingCommitment
            : 0,
          defaultExposure: previous?.defaultExposure ?? 0,
          defaulted: previous?.defaulted ?? false,
          unpaidMaturityPrincipal: previous?.unpaidMaturityPrincipal ?? 0,
          originalMaturedPrincipal: previous?.originalMaturedPrincipal ?? 0,
          workoutRecoveredPrincipal: previous?.workoutRecoveredPrincipal ?? 0,
          restructuredPrincipal: previous?.restructuredPrincipal ?? 0,
          writtenOffPrincipal: previous?.writtenOffPrincipal ?? 0,
          accruedInterest: 0
        };
        if (tx.commercialPaperBackstop != null) row.commercialPaperBackstop = tx.commercialPaperBackstop;
        if (tx.issuer) row.issuer = tx.issuer;
        if (tx.maturityDate) row.maturityDate = tx.maturityDate;
        if (tx.principalSchedule) row.principalSchedule = { ...tx.principalSchedule };
        if (tx.principalRepaymentRequiresSchedule) row.principalRepaymentRequiresSchedule = true;
        if (tx.legalBorrower) row.legalBorrower = tx.legalBorrower;
        if (tx.lettersOfCreditDataType) row.lettersOfCreditDataType = tx.lettersOfCreditDataType;
        if (tx.originalMaturityQuarter) {
          row.originalMaturityQuarter = tx.originalMaturityQuarter;
          row.maturityQuarter = tx.endQ;
          row.maturityExtensionDataType = "Assumption";
        }
        if (tx.drawTenorQuarters) {
          row.drawTenorQuarters = tx.drawTenorQuarters;
          row.drawEligibilityRequired = tx.drawEligibilityRequired === true;
          row.borrowerDefaultBlocksDraw = borrowerDefaultBlocksDraw;
          row.trancheBalances = (previous?.trancheBalances ?? []).map(tranche => ({ ...tranche }));
        }
        financingLedger[tx.id] = row;
        (facilityByBorrower[tx.receiver] ??= []).push(row);
      }

      const poolLender = "PRIVATE_CREDIT_OCEAN";
      const privateReserve = () => Object.values(financingLedger).reduce((sum, row) =>
        sum + (row.lender === poolLender ? nonnegative(row.undrawnCommitment) : 0), 0);

      const committedPrivateLimits = allocateFunding(Object.fromEntries(Object.values(financingLedger)
        .filter(row => row.lender === poolLender)
        .map(row => [row.txId, nonnegative(row.undrawnCommitment)])), oceanFundingRemaining);
      const drawableFacility = row => {
        const contractual = Math.min(nonnegative(row.undrawnCommitment), row.scenarioDrawLimit ?? Infinity);
        return row.lender === poolLender
          ? Math.min(contractual, committedPrivateLimits[row.txId] ?? 0, oceanFundingRemaining) : contractual;
      };
      const chargePrivateDraw = (row, amount) => {
        committedPrivateLimits[row.txId] = money((committedPrivateLimits[row.txId] ?? 0) - amount);
        privateFacilityDraws = money(privateFacilityDraws + amount);
        oceanFundingRemaining = money(oceanFundingRemaining - amount);
      };

      function drawFacilities(borrower, requested) {
        const rows = facilityByBorrower[borrower]?.filter(row => row.isRevolver);
        if (!rows?.length) return money(requested);
        const available = Object.fromEntries(rows.map(row =>
          [row.txId, drawableFacility(row)]));
        const allocation = allocateFunding(available, requested);
        for (const row of rows) {
          const draw = row.lender === poolLender ? Math.min(allocation[row.txId], oceanFundingRemaining) : allocation[row.txId];
          allocation[row.txId] = draw;
          if (row.lender === poolLender) chargePrivateDraw(row, draw);
          row.newDrawdown = money(row.newDrawdown + draw);
          row.endingOutstanding = money(row.endingOutstanding + draw);
          if (row.cumulativeDrawdown !== null) row.cumulativeDrawdown = money(row.cumulativeDrawdown + draw);
          if (row.remainingCommitment !== null) row.remainingCommitment = money(Math.max(0, row.remainingCommitment - draw));
          row.undrawnCommitment = money(row.undrawnCommitment - draw);
          if (row.scenarioDrawLimit != null) row.scenarioDrawLimit = money(row.scenarioDrawLimit - draw);
        }
        return money(Object.values(allocation).reduce((sum, draw) => sum + draw, 0));
      }

      // Decay prior growth penalties & secondary spreads by 50% each quarter
      Object.keys(nextQGrowthPenalty).forEach(id => {
        nextQGrowthPenalty[id] = Number((nextQGrowthPenalty[id] * 0.5).toFixed(4));
        if (Math.abs(nextQGrowthPenalty[id]) < 0.002) nextQGrowthPenalty[id] = 0;
      });
      Object.keys(secondarySpreadBpsById).forEach(id => {
        secondarySpreadBpsById[id] = Math.round(secondarySpreadBpsById[id] * 0.5);
        if (secondarySpreadBpsById[id] < 5) secondarySpreadBpsById[id] = 0;
      });

      // Step 2A: Standalone Quarterly Cash Flow Projection
      entities.forEach(e => {
        const prev = useAudit4Contracts && e.audit4ForecastOpeningUnavailable && q === QUARTER_PARTIAL
          ? {} : (prevStates[e.id] || {});
        if (e.isOcean) {
          states[e.id] = {
            quarter: q, revenue: null, cash: ocean.maxCapacity, debt: 0, ocf: null, capex: 0, fcf: null,
            rpo: 0, interestExp: 0, undrawnCredit: ocean.maxCapacity,
            dataType: "System Pool", distressLevel: 0, distressLabel: "External Pool (Non-Defaulting)",
            isSimulatedEvent: false, creditLoss: 0, equityImpairment: 0, lostReceipts: 0, arCashHit: 0,
            operationalCostHit: 0, operationalRevDelay: 0, secondaryFinancingHit: 0,
            inducedCapexCut: 0, rcfDraw: 0,
            requiredRevenue: null, fragilityScore: 0, fragilityDrivers: []
          };
          return;
        }

        // P1-1: Strict Insufficient Data protection!
        // Partial overrides (e.g. only revGrowth) MUST NOT bypass missing core financials.
        const ov = overrides[e.id];
        const overrideSuppliesCore = Boolean(ov && ov.cash !== undefined && ov.cash !== null && ov.revenue !== undefined && ov.revenue !== null);
        const consolidatedParent = consolidatedParents.get(e.id);
        const isInsufficient = consolidatedParent ||
          (!e.lossAbsorbingInvestor && !hasCoreFinancials[e.id] && !overrideSuppliesCore);

        if (isInsufficient) {
          const forced = forcedDefaults.has(e.id);
          states[e.id] = {
            quarter: q, mode: "N/A", revenue: null, requiredRevenue: null,
            begCash: null, cash: null, debt: consolidatedParent ? null : prev.debt ?? null, ocf: null, capex: null, fcf: null,
            interestExp: consolidatedParent ? null : prev.interestExp ?? null, principalRepay: 0, gpuMarginCall: 0, computePay: 0,
            newDebt: 0, rcfDraw: 0, equityInflow: 0, undrawnCredit: prev.undrawnCredit ?? 0,
            rpo: prev.rpo ?? null, ar: null, minCash: 0, grossMargin: 0.5, cashConv: 0.85,
            dataType: "Unavailable", insufficientData: true, consolidatedParent: consolidatedParent ?? null,
            distressLevel: forced ? 3 : 0,
            distressLabel: forced ? "Level 3: Forced Simulated Default" : "Insufficient Data (Non-Simulated)",
            isSimulatedEvent: forced,
            creditLoss: 0, equityImpairment: 0, lostReceipts: 0, arCashHit: 0,
            operationalCostHit: 0, operationalRevDelay: 0, secondaryFinancingHit: 0,
            inducedCapexCut: 0,
            fragilityScore: 0, fragilityDrivers: []
          };
          return;
        }

        const p = Object.assign({}, e.defaults || {}, ov || {});
        const inWorkout = borrowerDefaults.get(e.id)?.active === true || prev.distressLevel === 3;
        if (round5.forecasts && e.id === "AMZN" && ov?.cashConv == null && forecastPath.amazonCashConversionMultiplier != null) {
          p.cashConv = (p.cashConv ?? 0.85) * forecastPath.amazonCashConversionMultiplier;
        }
        const disclosedOpening = e.id === "ANTHROPIC" && q === QUARTER_PARTIAL ? reportedAnthropic : null;
        const liquidityOpening = q === QUARTER_PARTIAL ? openingLiquidity.get(e.id) : null;
        const eligibleInvestments = liquidityOpening ? Math.max(0,
          liquidityOpening.knownRestrictedWithinCurrentInvestments == null
            ? liquidityOpening.verifiedMarketableDebtSecurities ?? 0
            : liquidityOpening.currentInvestments - liquidityOpening.knownRestrictedWithinCurrentInvestments) : 0;
        const investmentSale = money(eligibleInvestments * Math.min(1,
          nonnegative(ov?.openingInvestmentSaleFraction ?? options.openingInvestmentSaleFraction)));
        const legacyOpening = !useAudit4Contracts && q === QUARTER_PARTIAL ? e.legacyForecastOpening : null;
        const researchAnchor = q === QUARTER_PARTIAL ? researchOpening.get(e.id) : null;
        const begCash = (researchAnchor ? researchAnchor.cash.value / 1000 : null) ?? legacyOpening?.cash ?? (liquidityOpening ? liquidityOpening.cashAndEquivalents : disclosedOpening ? disclosedOpening.cashAtQ3 : prev.cash !== null && prev.cash !== undefined ? prev.cash : (ov && ov.cash !== undefined ? Number(ov.cash) : (p.minCash ? p.minCash * 2 : 1.0)));
        const fiscalOpening = q === QUARTER_PARTIAL ? openingFiscal.get(e.id) : null;
        const verifiedOpeningPrincipal = useAudit4Contracts && q === QUARTER_PARTIAL &&
          e.audit4BalanceSheetEvidence?.asOf === "2026-09-30" ? e.audit4BalanceSheetEvidence.borrowingsPrincipal : null;
        const begDebt = legacyOpening?.debt ?? verifiedOpeningPrincipal ?? (fiscalOpening ? money(fiscalOpening.borrowingsPrincipal ?? (fiscalOpening.currentBorrowings + fiscalOpening.nonCurrentBorrowings))
          : disclosedOpening ? disclosedOpening.principalAtQ3 : prev.debt !== null && prev.debt !== undefined ? prev.debt : (ov && ov.debt !== undefined ? Number(ov.debt) : 0));
        const auditedOpeningRevenue = useAudit4Contracts && q === QUARTER_PARTIAL ? e.audit4ForecastCalibration?.revenue : null;
        const priorQuarterRevenue = (researchAnchor ? researchAnchor.revenue.value / 1000 : null) ?? fiscalOpening?.revenue ?? auditedOpeningRevenue ?? legacyOpening?.revenue ?? prev.operationalBaselineRevenue ?? (prev.revenue !== null && prev.revenue !== undefined ? prev.revenue : (ov && ov.revenue !== undefined ? Number(ov.revenue) : Math.max(0.2, (p.opex || 0.2) * 1.6)));
        const prevRev = Math.max(0, (prev.commercialNeutralRevenue ?? priorQuarterRevenue) - (prev.gpuUtilizationRevenueAdjustment ?? 0) -
          (prev.workoutInvestment?.revenueAdjustment ?? 0) +
          (prev.contractDemandRevenueLoss ?? 0) + (prev.scenarioCapacityRevenueLoss ?? 0));
        const facilities = facilityByBorrower[e.id];
        const revolvers = facilities?.filter(row => row.isRevolver);
        const hasNamedFacility = revolving.some(tx => tx.receiver === e.id && compareQuarter(q, tx.startQ) >= 0);
        let undrawn = hasNamedFacility
          ? money((revolvers ?? []).reduce((sum, row) => sum + row.undrawnCommitment, 0))
          : legacyOpening?.undrawnCredit ?? prev.undrawnCredit ?? 0;
        const loanPrincipal = tx => financingLedger[tx.id]?.beginningOutstanding ?? computeTransactionEAD(tx, q, options).fundedEAD;

        // Floating-rate debt share + Ocean base rate + L4 secondary spread wiring (strictly on ACTIVE debt txs!)
        const myDebtTxs = activeTxs.filter(tx => tx.receiver === e.id && DEBT_TX_TYPES.includes(tx.type));
        const floatingShare = tx => {
          const tranches = useAudit4Contracts ? tx.reportedRateTranches : null;
          if (tranches && tranches.date <= quarterEndDate(q)) {
            const floating = nonnegative(tranches.floatingPrincipalRounded);
            const fixed = nonnegative(tranches.fixedPrincipalRounded);
            if (floating + fixed > 0) return floating / (floating + fixed);
          }
          return tx.isFloatingRate ? 1 : 0;
        };
        const overdue = (facilities ?? []).filter(row => row.unpaidMaturityPrincipal > 0 && !myDebtTxs.some(tx => tx.id === row.txId))
          .map(row => txById.get(row.txId)).filter(Boolean);
        const pricedDebtTxs = [...myDebtTxs, ...overdue];
        const totalTxPrincipal = pricedDebtTxs.reduce((sum, tx) => sum + nonnegative(loanPrincipal(tx)), 0);
        const namedScale = totalTxPrincipal > 0 ? Math.min(1, begDebt / totalTxPrincipal) : 1;
        const residualDebt = Math.max(0, begDebt - totalTxPrincipal);
        const baseFixedRate = p.interestRate ?? 0.06;
        const oceanBaseRate = (ocean.interestRate ?? 7.5) / 100;
        const companySpreadBps = Math.min(2500, nonnegative(ov?.companyCreditSpreadBps));
        const spread = ((ocean.creditTighteningBps ?? 0) + (secondarySpreadBpsById[e.id] || 0) + companySpreadBps) / 10000;
        const rateShock = (options.floatingRateShockBps ?? 0) / 10000;
        const blendedRate = (share, fixedRate = baseFixedRate) =>
          (1 - share) * fixedRate + share * Math.max(0, oceanBaseRate + spread + rateShock);
        const rateFor = pricing => {
          const last = rateResets.get(pricing);
          const elapsed = last ? parseQuarterNumber(q) - parseQuarterNumber(last.quarter) : 0;
          if (last && (q < (pricing.nextRepricingQuarter ?? q) ||
              elapsed < (pricing.resetFrequencyQuarters ?? 1))) return last.rate;
          const index = options.referenceRates?.[pricing.index];
          const reference = typeof index === "number" ? index : index?.[q];
          const base = reference ?? ({ SOFR: 0.04, EURIBOR: 0.025 })[pricing.index] ?? oceanBaseRate;
          const low = pricing.spreadLow ?? pricing.spread ?? 0;
          const high = pricing.spreadHigh ?? low;
          const margin = low + (high - low) *
            Math.max(0, Math.min(1, ov?.couponRangePosition ?? 0.5));
          const rate = Math.min(pricing.cap ?? Infinity, Math.max(pricing.floor ?? 0, base + margin + rateShock));
          rateResets.set(pricing, { quarter: q, rate });
          return rate;
        };
        const debtProfile = e.audit6DebtProfile;
        const fixedNotes = debtProfile?.fixedNoteCohorts ?? [];
        const floatingNotes = debtProfile?.floatingNoteCohorts ?? [];
        const face = [...fixedNotes, ...floatingNotes].reduce((sum, note) => sum + note.facePrincipal, 0);
        const noteScale = face > 0 ? Math.min(1, residualDebt / face) : 0;
        const residualFloatingShare = Math.max(0, Math.min(1, ov?.unclassifiedFloatingShare ?? 0));
        const unmapped = residualDebt - face * noteScale;
        const fixedInterest = fixedNotes.reduce((sum, note) => sum + note.facePrincipal * noteScale *
          (note.couponLow + (note.couponHigh - note.couponLow) * Math.max(0, Math.min(1, ov?.couponRangePosition ?? 0.5))) / 4, 0);
        const floatingNoteInterest = floatingNotes.reduce((sum, note) => sum + note.facePrincipal * noteScale * rateFor(note) / 4, 0);
        const namedFloating = pricedDebtTxs.reduce((sum, tx) => sum +
          nonnegative(loanPrincipal(tx)) * namedScale * floatingShare(tx), 0);
        const floatingPrincipal = namedFloating + unmapped * residualFloatingShare +
          floatingNotes.reduce((sum, note) => sum + note.facePrincipal * noteScale, 0);
        const spreadSensitivePrincipal = unmapped * residualFloatingShare + pricedDebtTxs.reduce((sum, tx) =>
          sum + (tx.pricing || Number.isFinite(tx.reportedCashCoupon) ? 0 :
            nonnegative(loanPrincipal(tx)) * namedScale * floatingShare(tx)), 0);
        const disclosedCoupon = tx => useAudit4Contracts && Number.isFinite(tx?.reportedCashCoupon)
          ? tx.reportedCashCoupon : null;
        const couponBasis = (tx, principal) => principal / (tx?.couponPrincipalRatio ?? 1);
        const modeledInstallments = new Map();
        for (const tx of myDebtTxs) {
          const monthsAtOpening = tx.amortizationRemainingMonthsAtOpening;
          const coupon = disclosedCoupon(tx);
          const row = financingLedger[tx.id];
          if (!useAudit4Contracts || !monthsAtOpening || coupon == null || !row || row.defaulted) continue;
          const remainingMonths = monthsAtOpening - 3 * (parseQuarterNumber(q) - parseQuarterNumber(QUARTER_PARTIAL));
          if (remainingMonths <= 0) continue;
          const monthlyRate = coupon / 12;
          const opening = row.beginningOutstanding;
          const payment = monthlyRate > 0 ? opening * monthlyRate / (1 - (1 + monthlyRate) ** -remainingMonths)
            : opening / remainingMonths;
          let balance = opening;
          let interest = 0;
          for (let month = 0; month < Math.min(3, remainingMonths); month++) {
            const monthlyInterest = balance * monthlyRate;
            interest += monthlyInterest;
            balance = Math.max(0, balance + monthlyInterest - payment);
          }
          modeledInstallments.set(tx.id, { remainingMonths, principal: money(opening - balance), interest });
        }
        const instrumentInterest = (tx, principal) => {
          const coupon = disclosedCoupon(tx);
          const projectFixedRate = tx?.legalBorrower ? entityById[tx.legalBorrower]?.defaults?.interestRate : undefined;
          return modeledInstallments.get(tx?.id)?.interest ?? (coupon != null
            ? couponBasis(tx, principal) * coupon / 4
            : principal * (tx?.pricing ? rateFor(tx.pricing) : blendedRate(tx ? floatingShare(tx) : 0, projectFixedRate)) / 4);
        };
        const namedInterest = pricedDebtTxs.reduce((sum, tx) => sum + instrumentInterest(tx, nonnegative(loanPrincipal(tx))) * namedScale, 0);
        const residualInterest = fixedInterest + floatingNoteInterest + unmapped * blendedRate(residualFloatingShare) / 4;
        const interestPaid = money(namedInterest + residualInterest);
        const secondaryIntAdd = money(spreadSensitivePrincipal * (secondarySpreadBpsById[e.id] ?? 0) / 40000);

        // Case H: GPU Collateral Haircut & LTV Trigger
        const gpuDebtTxs = myDebtTxs.filter(tx => tx.type === "GPU-backed Financing" || tx.type === "Equipment Financing");
        let gpuMarginCall = 0;
        let marginCashAvailable = nonnegative(begCash);
        const gpuMarginByFacility = {};
        let gpuRefiPenalty = 1.0;
        const openingFleet = fleets[e.id] ?? ov?.gpuRefresh?.cohorts ?? [];
        const gpuUtilization = Math.min(1, nonnegative(ov?.gpuRefresh?.utilizationRate ?? 1));
        const valueGpuCohort = cohort => {
          const age = Math.max(0, parseQuarterNumber(q) - parseQuarterNumber(cohort.acquired));
          const life = Math.max(1, 4 * (ov?.gpuRefresh?.economicLife ?? 5));
          const physicalLife = ov?.gpuRefresh?.physicalLife;
          const residual = Math.min(1, nonnegative(ov?.gpuRefresh?.residualValue));
          const valuation = physicalLife != null && age >= physicalLife * 4
            ? Math.min(1, nonnegative(ov.gpuRefresh.physicalResidualValue))
            : (1 - (1 - residual) * Math.min(1, age / life)) * gpuUtilization *
              Math.min(1, nonnegative(cohort.marketValueFactor ?? 1));
          return gpuCohortCost(cohort) * valuation;
        };
        const fleetCollateral = openingFleet.reduce((sum, cohort) => sum + valueGpuCohort(cohort), 0);
        const fleetOriginalCost = openingFleet.reduce((sum, cohort) => sum + gpuCohortCost(cohort), 0);
        const gpuUsageMaintenanceCash = money(fleetOriginalCost * gpuUtilization *
          nonnegative(ov?.gpuRefresh?.annualUsageMaintenanceRate) / 4);
        for (const tx of gpuDebtTxs) {
          const terms = { ...tx.collateralTerms, ...options.collateralTerms?.[tx.id] };
          const principal = nonnegative(loanPrincipal(tx));
          if (!principal) continue;
          const pledged = openingFleet.filter(cohort => cohort.pledgedTo === tx.id);
          const baseValue = pledged.length ? pledged.reduce((sum, cohort) => sum + valueGpuCohort(cohort), 0)
            : Number.isFinite(terms.eligibleCollateralValue) ? nonnegative(terms.eligibleCollateralValue)
            : Number.isFinite(terms.openingLtv) && terms.openingLtv > 0 && terms.openingLtv <= 1
              ? nonnegative(terms.openingPrincipal ?? tx.principalOutstanding ?? tx.amountDrawn) / terms.openingLtv : null;
          if (baseValue === null) {
            gpuMarginByFacility[tx.id] = { basis: "Collateral value unavailable", principal, stressedLtv: null, marginCall: 0 };
            continue;
          }
          const haircut = Math.min(1, nonnegative(gpuCollateralHaircut));
          const collateral = money(baseValue * (1 - haircut));
          const previous = prev.gpuMarginByFacility?.[tx.id];
          const openingPosted = nonnegative(previous?.postedCash);
          const value = collateral + openingPosted;
          const stressedLtv = value > 0 ? money(principal / value) : null;
          const threshold = terms.maintenanceLtv;
          const cureThreshold = terms.cureLtv ?? threshold;
          const triggered = threshold > 0 && threshold <= 1 && principal > value * threshold;
          const cureAmount = triggered && cureThreshold > 0 && cureThreshold <= threshold
            ? money(Math.max(0, principal / cureThreshold - value)) : 0;
          // An issued call is not itself a cash payment. Scenario postings move cash into restricted collateral.
          const requested = nonnegative(options.marginCures?.[tx.id]?.[q]);
          const marginCall = money(Math.min(cureAmount, requested, marginCashAvailable));
          marginCashAvailable = money(marginCashAvailable - marginCall);
          const refinancingFactor = triggered ? Math.min(1, value * threshold / principal) : 1;
          gpuMarginCall += marginCall;
          gpuRefiPenalty = Math.min(gpuRefiPenalty, refinancingFactor);
          gpuMarginByFacility[tx.id] = { basis: pledged.length ? "Attributed pledge" : "Facility valuation input",
            principal, eligibleCollateralValue: collateral, effectiveHaircut: haircut, stressedLtv,
            maintenanceLtv: threshold ?? null, cureLtv: cureThreshold ?? null, triggered, cureAmount, marginCall,
            postedCash: money(openingPosted + marginCall), remainingBreach: money(cureAmount - marginCall),
            firstBreachQuarter: triggered ? previous?.firstBreachQuarter ?? q : null,
            cureDeadlineQuarter: triggered ? terms.cureDeadlineQuarter ?? null : null, refinancingFactor };
        }
        for (const [txId, previous] of Object.entries(prev.gpuMarginByFacility ?? {})) {
          if (!gpuMarginByFacility[txId] && previous.postedCash > 0) {
            gpuMarginByFacility[txId] = { basis: "Restricted cash pending settlement",
              postedCash: previous.postedCash, stressedLtv: null, marginCall: 0, triggered: false };
          }
        }
        gpuMarginCall = money(gpuMarginCall);

        const availFactor = Math.max(0, Math.min(1, ocean.fundingAvailability / 100));
        const secRefiPenalty = Math.max(0.70, 1 - ((secondarySpreadBpsById[e.id] ?? 0) + companySpreadBps) / 1000);
        const refiFactor = Math.max(0, Math.min(1, (p.refiSuccess ?? 0.85) * (ocean.refiSuccessRate / 100) * gpuRefiPenalty * secRefiPenalty));

        // 100% Maturity Wall with Refinancing Rollover (strictly on fundedEAD of maturing ACTIVE debt)
        const maturityByFacility = Object.fromEntries(myDebtTxs.map(tx => {
          const row = financingLedger[tx.id];
          const due = tx.endQ === q ? loanPrincipal(tx) :
            (row?.trancheBalances ?? []).filter(tranche => tranche.maturityQuarter === q)
              .reduce((sum, tranche) => sum + tranche.principal, 0);
          return [tx.id, money(due)];
        }));
        const maturingPrincipal = money(Object.values(maturityByFacility).reduce((sum, due) => sum + due, 0));
        const refinancingEligible = Object.entries(maturityByFacility).reduce((sum, [id, due]) => sum + (financingLedger[id]?.defaulted ? 0 : due), 0);
        const refiRollover = inWorkout ? 0 : money(refinancingEligible * availFactor * refiFactor);
        const scheduledFacilityRepayments = Object.fromEntries((facilities ?? []).map(row => {
          const tx = transactions.find(item => item.id === row.txId);
          const equalPrincipalMonths = tx.principalSchedule?.equalPrincipalMonthsAtOpening ?? 0;
          const remainingMonths = equalPrincipalMonths - 3 * (parseQuarterNumber(q) - parseQuarterNumber(QUARTER_PARTIAL));
          const equalPrincipalPayment = remainingMonths > 0
            ? money((row.beginningOutstanding - row.nonCashConversion) * Math.min(3, remainingMonths) / remainingMonths) : 0;
          const manualRepayment = options.facilityRepayments?.[tx.id]?.[q];
          const scheduledRepayment = manualRepayment == null
            ? modeledInstallments.get(tx.id)?.principal ?? equalPrincipalPayment : nonnegative(manualRepayment);
          const afterScheduled = Math.max(0, row.beginningOutstanding - row.nonCashConversion - scheduledRepayment);
          const event = ov?.facilitySweepEvents?.[tx.id]?.[q];
          const ratioTarget = tx.eventSweepRatioTarget;
          let eventSweep = 0;
          if (ratioTarget > 0 && event?.triggered === true && Number.isFinite(event.projectedContractValue) &&
              event.projectedContractValue >= 0 && Number.isFinite(event.collateralCash) &&
              compareQuarter(q, tx.endQ) < 0 && !row.defaulted && afterScheduled > 0) {
            const thresholdPrincipal = event.projectedContractValue / ratioTarget;
            const required = afterScheduled < thresholdPrincipal ? 0
              : Math.min(afterScheduled, (Math.floor((afterScheduled - thresholdPrincipal) * 1e4 + 1e-8) + 1) / 1e4);
            eventSweep = money(Math.min(required, Math.floor(nonnegative(event.collateralCash) * 1e4 + 1e-8) / 1e4));
            row.assumedEventSweep = { projectedContractValue: event.projectedContractValue, ratioTarget,
              requiredPrincipalRepayment: money(required), requested: eventSweep };
          }
          const availableForSweep = ov?.facilitySweepCash?.[tx.id]?.[q];
          const sweep = Number.isFinite(availableForSweep) && tx.cashSweepFloor != null &&
            quarterEndDate(q) > tx.commitmentTerminationDate && compareQuarter(q, tx.endQ) < 0 && !row.defaulted
            ? money(Math.min(nonnegative(availableForSweep),
              Math.max(0, afterScheduled - eventSweep - tx.cashSweepFloor))) : 0;
          if (sweep > 0) row.assumedCashSweepRequested = sweep;
          const requested = tx.endQ === q ? row.beginningOutstanding :
            (maturityByFacility[tx.id] ?? 0) + scheduledRepayment + eventSweep + sweep;
          return [row.txId, Math.min(row.beginningOutstanding - row.nonCashConversion, row.defaulted ? maturityByFacility[tx.id] ?? 0 : requested)];
        }));
        const explicitRepayments = (facilities ?? []).reduce((sum, row) => {
          const tx = transactions.find(item => item.id === row.txId);
          return sum + Math.max(0, scheduledFacilityRepayments[row.txId] - (maturityByFacility[tx.id] ?? 0));
        }, 0);
        const nonCashDebtConversion = money((facilities ?? []).reduce((sum, row) => sum + row.nonCashConversion, 0));
        const namedOpening = (facilities ?? []).reduce((sum, row) => sum + row.beginningOutstanding, 0);
        const unidentifiedOpening = Math.max(0, begDebt - namedOpening);
        const performingPrincipal = (facilities ?? []).reduce((sum, row) => row.defaulted ? sum :
          sum + (row.trancheBalances || row.principalRepaymentRequiresSchedule || modeledInstallments.has(row.txId) ? 0 : Math.max(0, row.beginningOutstanding - row.nonCashConversion - scheduledFacilityRepayments[row.txId])), 0);
        const genericRepayment = useAudit4Contracts && facilities?.length
          ? Math.min(p.debtRepay ?? 0, unidentifiedOpening + performingPrincipal) : p.debtRepay ?? 0;
        const principalRepay = money(Math.min(Math.max(0, begDebt - nonCashDebtConversion),
          genericRepayment + maturingPrincipal + explicitRepayments));
        let repaymentRoom = principalRepay;
        for (const row of facilities ?? []) {
          const tx = txById.get(row.txId);
          const instrumentShare = tx ? floatingShare(tx) : 0;
          row.modeledFloatingPrincipal = money(row.beginningOutstanding * instrumentShare);
          const coupon = disclosedCoupon(tx);
          const installment = modeledInstallments.get(row.txId);
          row.accruedInterest = pricedDebtTxs.includes(tx)
            ? money(instrumentInterest(tx, row.beginningOutstanding) * namedScale) : 0;
          if (installment) row.amortization = { basis: "Modeled equal monthly payments",
            openingRemainingMonths: installment.remainingMonths, quarterlyScheduledPrincipal: installment.principal };
          if (coupon !== null) row.reportedCashCoupon = coupon;
          row.principalRepayment = money(Math.min(scheduledFacilityRepayments[row.txId], repaymentRoom));
          row.maturityPaidThisQuarter = money(Math.min(maturityByFacility[row.txId] ?? 0, row.principalRepayment));
          row.originalMaturedPrincipal = money(row.originalMaturedPrincipal + (maturityByFacility[row.txId] ?? 0));
          if (row.assumedCashSweepRequested != null) {
            const otherPrincipal = scheduledFacilityRepayments[row.txId] - row.assumedCashSweepRequested;
            row.assumedCashSweepPaid = money(Math.max(0, row.principalRepayment - otherPrincipal));
          }
          repaymentRoom = money(repaymentRoom - row.principalRepayment);
          row.endingOutstanding = money(row.beginningOutstanding - row.nonCashConversion - row.principalRepayment);
          if (row.assumedEventSweep) {
            const event = row.assumedEventSweep;
            const otherPrincipal = scheduledFacilityRepayments[row.txId] - event.requested -
              (row.assumedCashSweepRequested ?? 0);
            event.paid = money(Math.min(event.requested, Math.max(0, row.principalRepayment - otherPrincipal)));
            const afterEvent = money(row.endingOutstanding + (row.assumedCashSweepPaid ?? 0));
            event.ratioAfter = afterEvent > 0 ? money(event.projectedContractValue / afterEvent) : null;
            event.targetMet = afterEvent === 0 || event.projectedContractValue > afterEvent * event.ratioTarget;
          }
          let trancheRepayment = row.principalRepayment;
          for (const tranche of row.trancheBalances ?? []) {
            const paid = Math.min(tranche.principal, trancheRepayment);
            tranche.principal = money(tranche.principal - paid);
            trancheRepayment = money(trancheRepayment - paid);
          }
          if (row.trancheBalances) row.trancheBalances = row.trancheBalances.filter(tranche => tranche.principal > 0);
          if (row.isRevolver && row.canDraw) {
            row.undrawnCommitment = money(row.undrawnCommitment + row.principalRepayment);
          }
        }

        if (useAudit4Contracts && repaymentRoom > 0 && facilities?.length) {
          const namedBudget = money(Math.max(0, repaymentRoom - unidentifiedOpening));
          const eligible = facilities.filter(row => !row.defaulted && !row.trancheBalances && !row.principalRepaymentRequiresSchedule && !modeledInstallments.has(row.txId) && row.endingOutstanding > 0);
          const inferredRepayments = allocateFunding(Object.fromEntries(eligible.map(row =>
            [row.txId, row.endingOutstanding])), namedBudget);
          for (const row of eligible) {
            const repayment = inferredRepayments[row.txId];
            if (repayment <= 0) continue;
            row.inferredPrincipalRepayment = repayment;
            row.principalRepayment = money(row.principalRepayment + repayment);
            row.endingOutstanding = money(row.endingOutstanding - repayment);
            if (row.isRevolver && row.canDraw) row.undrawnCommitment = money(row.undrawnCommitment + repayment);
          }
        }

        if (hasNamedFacility) {
          let scenarioAvailable = 0;
          for (const row of revolvers ?? []) {
            const lenderId = revolving.find(tx => tx.id === row.txId)?.payer;
            const lender = entityById[lenderId];
            const bankLender = lenderId === "JPM" || lenderId === "MS";
            const privateLender = lenderId === "PRIVATE_CREDIT_OCEAN" ||
              (!bankLender && lender?.sector === "Capital Provider" && lender.lossAbsorbingInvestor);
            const factor = privateLender ? contractPolicy?.privateCredit : bankLender && contractPolicy?.bankOnly
              ? contractPolicy.bankCredit : null;
            if (Number.isFinite(factor)) row.scenarioDrawLimit = money(row.undrawnCommitment * Math.max(0, Math.min(1, factor)));
            scenarioAvailable += drawableFacility(row);
          }
          undrawn = money(scenarioAvailable);
        }
        if (Number.isFinite(contractPolicy?.bankCredit) && !contractPolicy.bankOnly && (hasNamedFacility || stepIdx === 0)) {
          undrawn = money(undrawn * Math.max(0, Math.min(1, contractPolicy.bankCredit)));
        }
        let contractualTermDraw = 0;
        for (const row of facilities ?? []) {
          if (row.isRevolver || row.undrawnCommitment == null || row.undrawnCommitment <= 0) continue;
          const requestedDraw = ov?.facilityDrawdowns?.[row.txId]?.[q] ?? options.facilityDrawdowns?.[row.txId]?.[q];
          const availability = row.lender === "PRIVATE_CREDIT_OCEAN"
            ? Math.min(1, nonnegative(contractPolicy?.privateCredit ?? 1)) : 1;
          const eligible = ov?.eligibleEquipmentPurchases?.[row.txId]?.[q] ?? options.eligibleEquipmentPurchases?.[row.txId]?.[q];
          const documentedLimit = txById.get(row.txId)?.requiresEligiblePurchaseEvidence ? nonnegative(eligible) : Infinity;
          const requested = money(Math.min(drawableFacility(row) * availability, nonnegative(requestedDraw), documentedLimit));
          const draw = row.lender === poolLender ? Math.min(requested, oceanFundingRemaining) : requested;
          if (row.lender === poolLender) chargePrivateDraw(row, draw);
          row.newDrawdown = draw;
          row.endingOutstanding = money(row.endingOutstanding + draw);
          if (row.cumulativeDrawdown !== null) row.cumulativeDrawdown = money(row.cumulativeDrawdown + draw);
          row.remainingCommitment = money(row.remainingCommitment - draw);
          row.undrawnCommitment = money(row.undrawnCommitment - draw);
          if (row.drawTenorQuarters && draw > 0) {
            const maturity = parseQuarterNumber(q) + row.drawTenorQuarters;
            row.trancheBalances.push({ drawQuarter: q, maturityQuarter: Math.floor(maturity / 4) + "Q" + (maturity % 4 + 1), principal: draw });
          }
          contractualTermDraw = money(contractualTermDraw + draw);
        }
        const configuredForecast = ov?.financing ?? options.financingPlans?.[e.id] ?? { mode: "manual", capacity: 0 };
        const defaultPlanBlocked = inWorkout && configuredForecast.stopOnDefault !== false;
        const forecastConfig = configuredForecast?.curve === "historical" && configuredForecast.history == null
          ? { ...configuredForecast, history: e.verifiedFinancingHistory } : configuredForecast;
        const remaining = forecastConfig.frozen ? 0 : financingRemaining[e.id] ?? nonnegative(forecastConfig.capacity);
        const funding = scenarioFunding(forecastConfig, q, remaining, defaultPlanBlocked ? 0 : availFactor, refiFactor);
        fundingRequests.push({ id: e.id, refi: refiRollover, debt: funding.amounts.debt + funding.amounts.assetBacked,
          equity: funding.amounts.equity, settle() {
        const fundedRollover = marketRolloverAllocations[e.id];
        const debt = allocateFunding({ debt: funding.amounts.debt, assetBacked: funding.amounts.assetBacked },
          marketDebtAllocations[e.id]);
        Object.assign(funding.amounts, debt);
        const fundedScenarioDebt = money(debt.debt + debt.assetBacked);
        const allowedDebt = money(fundedRollover + fundedScenarioDebt);
        if (fundedRollover > 0) pendingRollovers.set(e.id, () => {
          if (!trackTermDebt) return;
          const realizedRollover = fundedRollover;
          const principalByFacility = Object.fromEntries(Object.entries(maturityByFacility)
            .filter(([, due]) => due > 0)
            .map(([txId, due]) => [txId, financingLedger[txId]?.defaulted ? 0 : Math.min(due, financingLedger[txId]?.principalRepayment ?? 0)]));
          const allocation = allocateFunding(principalByFacility, realizedRollover);
          for (const [txId, amount] of Object.entries(allocation)) {
            if (amount <= 0) continue;
            financingLedger[txId].refinancingCashApplied = amount;
            const terms = options.refinancingTerms?.[txId];
            const validMaturity = /^\d{4}Q[1-4]$/.test(terms?.maturityQuarter ?? "") &&
              compareQuarter(terms.maturityQuarter, q) > 0;
            const lender = validMaturity && entityById[terms.lender] && terms.lender !== e.id ? terms.lender : null;
            const replacementTxId = validMaturity ? `REFI-${txId}-${q}` : null;
            refinancingOriginations.push({ borrower: e.id, lender, fundingSource: poolLender, replacesTxId: txId,
              replacementTxId, newDrawdown: amount, principalAtOrigination: amount, dataType: "Assumption" });
            if (replacementTxId === null || transactions.some(tx => tx.id === replacementTxId)) continue;
            const replacement = {
              id: replacementTxId, payer: lender, receiver: e.id, type: "Direct Loan",
              startQ: q, endQ: terms.maturityQuarter, fundingSource: poolLender, totalCommitment: amount, amountDrawn: amount, amountRepaid: 0,
              remainingCommitment: 0, networkLayer: "Financial", isFloatingRate: terms.isFloatingRate === true,
              exposureBasis: "Modeled replacement facility with scenario terms"
            };
            transactions.push(replacement);
            txById.set(replacementTxId, replacement);
            activeTxs.push(replacement);
            financingLedger[replacementTxId] = {
              txId: replacementTxId, borrower: e.id, lender, instrumentType: replacement.type, isRevolver: false,
              beginningOutstanding: 0, newDrawdown: amount, principalRepayment: 0, nonCashConversion: 0,
              endingOutstanding: amount, remainingCommitment: 0, cumulativeDrawdown: amount, lettersOfCredit: null,
              canDraw: false, undrawnCommitment: 0, defaultExposure: 0, defaulted: false, accruedInterest: 0,
              dataType: "Assumption", exposureBasis: replacement.exposureBasis
            };
            (facilityByBorrower[e.id] ??= []).push(financingLedger[replacementTxId]);
          }
          const unallocated = money(realizedRollover - Object.values(allocation).reduce((sum, amount) => sum + amount, 0));
          if (unallocated > 0) refinancingOriginations.push({ borrower: e.id, lender: null, replacesTxId: null,
            newDrawdown: unallocated, principalAtOrigination: unallocated, dataType: "Assumption" });
        });
        oceanUsedThisQ += allowedDebt;
        oceanFundingRemaining = money(oceanFundingRemaining - allowedDebt);
        funding.amounts.equity = marketEquityAllocations[e.id];
        equityFundingRemaining = money(equityFundingRemaining - funding.amounts.equity);

        const observedRoundReceipt = useAudit4Contracts && q === QUARTER_PARTIAL && ov?.includeObservedRoundReceipt === true
          ? e.audit4RoundReconciliation?.verifiedAdditionalOctoberPayment?.SOFTBANK : null;
        const excludeEquity = ov?.includeScheduledEquity === false ||
          (e.id === "ANTHROPIC" && ov?.includeScheduledEquity !== true);
        const offeringClose = disclosedOpening?.equityOfferingClose;
        const finalIssuerProceeds = Number.isFinite(offeringClose?.finalIssuerNetCashProceedsUsd)
          ? money(offeringClose.finalIssuerNetCashProceedsUsd / 1e9) : null;
        const scheduledEq = finalIssuerProceeds != null && ov?.includeScheduledEquity !== false
          ? finalIssuerProceeds
          : excludeEquity ? 0 : disclosedOpening?.estimatedNetProceeds ?? observedRoundReceipt ?? e.scheduledEquityInflows?.[q] ?? 0;
        const scheduledEquityStatus = finalIssuerProceeds != null && ov?.includeScheduledEquity !== false
          ? "Final issuer net proceeds" : excludeEquity ? "Excluded by scenario"
          : observedRoundReceipt != null ? "Investor-confirmed payment; scenario assumes opening cash excludes it"
          : disclosedOpening ? "Issuer estimate; full option exercise confirmed"
          : e.id === "ANTHROPIC" && q === "2026Q4" ? "Unverified legacy input" : "Scheduled model input";
        const assumedNonDebt = funding.amounts.equity + funding.amounts.strategic + funding.amounts.prepayment + funding.amounts.other;
        const equityInflow = money(scheduledEq + assumedNonDebt);
        const scenarioEquityIssued = funding?.amounts.equity ?? 0;
        if (round5.financing) cumulativeScenarioEquity[e.id] = money(
          (cumulativeScenarioEquity[e.id] ?? 0) + scenarioEquityIssued);
        const equityValuation = nonnegative(p.equityPreMoneyValuation);
        const scenarioEquityDilution = scenarioEquityIssued === 0 ? 0
          : equityValuation > 0 ? scenarioEquityIssued / (equityValuation + scenarioEquityIssued) : null;
        const priorRetention = Object.hasOwn(equityOwnershipRetention, e.id) ? equityOwnershipRetention[e.id] : 1;
        const retention = priorRetention === null || scenarioEquityDilution === null ? null : priorRetention * (1 - scenarioEquityDilution);
        equityOwnershipRetention[e.id] = retention;
        financingRemaining[e.id] = money(Math.max(0, remaining - fundedScenarioDebt - assumedNonDebt));

        const fleetConfig = ov?.gpuRefresh;
        const suspendCapitalExpansion = inWorkout && ov?.continueCapitalExpansionInWorkout !== true;
        const refresh = fleetConfig
          ? suspendCapitalExpansion
            ? { cohorts: openingFleet, replacementCapex: 0, disposalProceeds: 0, grossCostDisposed: 0, netBookValueDisposed: 0 }
            : fleetRefresh(fleets[e.id] ?? fleetConfig.cohorts ?? [], q, {
              ...fleetConfig, disposalHaircut: contractPolicy?.disposalHaircut ?? fleetConfig.disposalHaircut
            })
          : { replacementCapex: 0, disposalProceeds: 0 };
        const unadjustedCapex = money(round5.forecasts && e.id === "AMZN" && ov?.capex == null && ov?.capexGrowth == null
          ? round5PathValue(forecastPath.amazonCapex, stepIdx)
          : nonnegative(p.capex) * (1 + Math.max(-1, p.capexGrowth ?? 0)) ** stepIdx);
        const capexInput = ov?.capexComposition ?? e.capexComposition;
        const committedCapex = capexInput?.committedByQuarter?.[q] ?? capexInput?.committed;
        const sectorCapex = options.sectorCapex?.[e.sector];
        const terminalCapexShare = p.terminalCapexRevenueShare ?? sectorCapex?.terminalCapexRevenueShare;
        const capexRetention = 2 ** (-stepIdx / Math.max(1, p.capexHalfLifeQuarters ?? sectorCapex?.capexHalfLifeQuarters ?? 8));
        const normalizedCapex = Number.isFinite(terminalCapexShare)
          ? unadjustedCapex * capexRetention + nonnegative(terminalCapexShare) * prevRev * (1 - capexRetention)
          : unadjustedCapex;
        const plannedCapex = money(nonnegative(p.capexByQuarter?.[q] ?? normalizedCapex));
        // Dated commitments are protected. Any retained share of unclassified spend is a scenario assumption.
        const investmentPolicy = ov?.workoutInvestment ?? options.workoutInvestment;
        const protectedCapex = money(nonnegative(capexInput?.maintenance) + nonnegative(committedCapex));
        const retainedShare = Math.min(1, nonnegative(investmentPolicy?.retainedUnclassifiedShareByQuarter?.[q] ??
          investmentPolicy?.retainedUnclassifiedShare));
        const baseCapex = suspendCapitalExpansion
          ? money(protectedCapex + Math.max(0, plannedCapex - protectedCapex) * retainedShare)
          : plannedCapex;
        const purchase = suspendCapitalExpansion ? null : fleetConfig?.gpuPurchasesByQuarter?.[q];
        const countedPurchase = purchase && hasGpuUnitBasis(purchase) && purchase.unitCostUsd > 0;
        const purchaseUnits = countedPurchase
          ? Math.min(purchase.quantity, Math.floor((baseCapex * 1e9 + 1e-6) / purchase.unitCostUsd)) : 0;
        const gpuPurchases = countedPurchase ? purchaseUnits * purchase.unitCostUsd / 1e9
          : Math.min(baseCapex, nonnegative(purchase));
        if (fleetConfig) {
          fleets[e.id] = [...refresh.cohorts];
          if (gpuPurchases > 0) fleets[e.id].push(countedPurchase
            ? { acquired: q, cost: gpuPurchases, quantity: purchaseUnits, unitCostUsd: purchase.unitCostUsd,
                generation: purchase.generation,
                ...(purchase.performanceUnitsPerGpu != null ? { performanceUnitsPerGpu: gpuPerformanceUnits(purchase) } : {}) }
            : { acquired: q, cost: gpuPurchases });
        }
        const closingFleet = fleets[e.id] ?? [];
        const pledgedGpuValues = Object.fromEntries((fleetConfig?.cohorts ?? [])
          .filter(cohort => gpuDebtTxs.some(tx => tx.id === cohort.pledgedTo))
          .map(cohort => [cohort.pledgedTo, 0]));
        for (const cohort of closingFleet) {
          if (!gpuDebtTxs.some(tx => tx.id === cohort.pledgedTo)) continue;
          pledgedGpuValues[cohort.pledgedTo] = (pledgedGpuValues[cohort.pledgedTo] ?? 0) +
            valueGpuCohort(cohort) * (1 - Math.min(1, nonnegative(gpuCollateralHaircut)));
        }
        const countedFleet = closingFleet.filter(hasGpuUnitBasis);
        const gpuFleetQuantities = countedFleet.length === 0 ? null : {
          countedDevices: countedFleet.reduce((sum, cohort) => sum + cohort.quantity, 0),
          primaryCapacityUnits: money(countedFleet.filter(cohort => !cohort.lowTier)
            .reduce((sum, cohort) => sum + cohort.quantity * gpuPerformanceUnits(cohort), 0)),
          includesEveryModeledCohort: countedFleet.length === closingFleet.length
        };
        let gpuBookValueBridge = null;
        if (Number.isFinite(fleetConfig?.accountingLife) && fleetConfig.accountingLife > 0) {
          const lifeQuarters = fleetConfig.accountingLife * 4;
          const remainingBookValue = (cohort, periodsAgo) => {
            const age = Math.max(0, parseQuarterNumber(q) - parseQuarterNumber(cohort.acquired) - periodsAgo);
            return gpuCohortCost(cohort) * Math.max(0, 1 - age / lifeQuarters);
          };
          const opening = openingFleet.reduce((sum, cohort) => sum + remainingBookValue(cohort, 1), 0);
          const depreciated = openingFleet.reduce((sum, cohort) => sum + remainingBookValue(cohort, 0), 0);
          const closing = closingFleet.reduce((sum, cohort) => sum + remainingBookValue(cohort, 0), 0);
          gpuBookValueBridge = { opening: money(opening), additions: money(gpuPurchases + refresh.replacementCapex),
            depreciation: money(opening - depreciated), disposedNetBookValue: refresh.netBookValueDisposed,
            closing: money(closing) };
        }
        const closingFleetCost = closingFleet.reduce((sum, cohort) => sum + gpuCohortCost(cohort), 0);
        const gpuGrossCostBridge = fleetConfig ? {
          opening: money(fleetOriginalCost), basePurchases: money(gpuPurchases),
          replacements: refresh.replacementCapex, disposals: refresh.grossCostDisposed,
          closing: money(closingFleetCost)
        } : null;
        const gpuFleetAgeYears = closingFleetCost > 0 ? money(closingFleet.reduce((sum, cohort) =>
          sum + cohort.cost * (parseQuarterNumber(q) - parseQuarterNumber(cohort.acquired)) / 4, 0) / closingFleetCost) : null;
        const gpuMaintenanceCapex = money(nonnegative(fleetConfig?.quarterlyMaintenanceCapex));
        // A disclosed equipment bucket can overlap modeled GPU purchases.
        const quarterCommitment = capexInput?.committedByQuarter?.[q];
        const committedFloor = Number.isFinite(quarterCommitment) ? money(nonnegative(quarterCommitment)) : 0;
        const adjustedBaseCapex = Math.max(baseCapex, committedFloor);
        // Reserve the verified floor before assigning any other protected purchases within the same base CapEx.
        const floorAvailableForMaintenance = Math.max(0, adjustedBaseCapex - Math.max(committedFloor, gpuPurchases));
        const capexBasis = Number.isFinite(quarterCommitment) ? { ...capexInput,
          maintenance: Math.min(nonnegative(capexInput.maintenance), floorAvailableForMaintenance),
          committed: Math.max(capexInput.committed ?? 0, quarterCommitment - gpuPurchases) } : capexInput;
        const capexComposition = (contractPolicy || capexBasis) ? capexFlexibility(adjustedBaseCapex, refresh.replacementCapex,
          gpuMaintenanceCapex, gpuPurchases, capexBasis,
          contractPolicy?.discretionaryCut, contractPolicy?.assumedFlexShare) : null;
        let capexTimingAdjustment = 0;
        if (capexComposition) {
          const plan = contractPolicy?.capexDeferrals?.[e.id]?.[q];
          const schedule = deferredCapex.get(e.id) ?? new Map();
          deferredCapex.set(e.id, schedule);
          const due = schedule.get(q) ?? 0;
          schedule.delete(q);
          const valid = contractPolicy?.renegotiate && typeof plan?.dueQuarter === "string" &&
            /^\d{4}Q[1-4]$/.test(plan.dueQuarter) && compareQuarter(plan.dueQuarter, q) > 0 &&
            Number.isFinite(plan.cost) && plan.cost >= 0;
          const deferral = valid ? money(Math.min(capexComposition.deferrable, nonnegative(plan.amount))) : 0;
          const cost = deferral > 0 ? money(plan.cost) : 0;
          if (deferral > 0) schedule.set(plan.dueQuarter, money((schedule.get(plan.dueQuarter) ?? 0) + deferral + cost));
          capexTimingAdjustment = money(due - deferral);
          Object.assign(capexComposition, { committedFloorTopUp: money(adjustedBaseCapex - baseCapex),
            deferredThisQuarter: deferral, priorDeferralsDue: due,
            deferralCost: cost, outstandingDeferrals: money([...schedule.values()].reduce((sum, amount) => sum + amount, 0)) });
        }
        const capex = money(adjustedBaseCapex + refresh.replacementCapex + gpuMaintenanceCapex -
          (capexComposition?.cut ?? 0) + capexTimingAdjustment);
        const legacyLease = ov?.incrementalLease;
        const disclosedLeaseBuckets = useAudit4Contracts && e.id === "NVDA" && ov?.includeNvidiaLeaseBuckets
          ? e.audit4LeaseDisclosure?.uncommencedLeasePayments.slice(1, 5).map((commitment, index) => ({
              commitment, termQuarters: 4, startQuarter: (2027 + index) + "Q2", type: "operating"
            })) : null;
        const amazonLeaseBuckets = useAudit4Contracts && e.id === "AMZN" && ov?.includeAmazonLeaseBuckets
          ? e.audit4LeaseDisclosure?.uncommencedPaymentBuckets.flatMap(({ year, quarters, amount }) =>
              quarters.map((quarter, index) => ({
                startQuarter: year + "Q" + quarter, termQuarters: 1, type: "unclassified",
                commitment: money(money(amount * (index + 1) / quarters.length) -
                  money(amount * index / quarters.length))
              }))) : null;
        const leaseStressYears = ov?.disclosedLeaseStressYears;
        const stressStartYears = e.audit4LeaseDisclosure?.scenarioCalendarStartYears;
        const validLeaseStress = stressStartYears
          ? (e.audit4LeaseDisclosure.scenarioTermYears ?? [10, 20]).includes(leaseStressYears) :
          e.id === "ANTHROPIC" ? leaseStressYears === 10 : e.id === "CRWV" && [7, 17].includes(leaseStressYears);
        const leaseStress = useAudit4Contracts && validLeaseStress && e.audit4LeaseDisclosure ? (() => {
          const [first, last] = stressStartYears ?? [2026, 2026];
          const phases = last - first + 1;
          const financeShare = Math.min(1, nonnegative(ov?.disclosedLeaseFinanceShare));
          const disclosure = e.audit4LeaseDisclosure;
          const firstYearPayments = Math.min(disclosure.uncommencedUndiscountedPayments,
            nonnegative(disclosure.remainingNextTwelveMonths));
          const phaseCommitment = (disclosure.uncommencedUndiscountedPayments - firstYearPayments) / phases;
          const startQuarter = disclosure.scenarioStartQuarterOfYear ?? (stressStartYears ? 1 : 4);
          const phaseStart = (year, offset) => {
            const index = parseQuarterNumber(year + "Q" + startQuarter) + offset;
            return Math.floor(index / 4) + "Q" + (index % 4 + 1);
          };
          const initialCash = firstYearPayments > 0 ? Array.from({ length: 4 }, (_, index) => ({
            startQuarter: phaseStart(first, index), termQuarters: 1,
            commitment: money(money(firstYearPayments * (index + 1) / 4) - money(firstYearPayments * index / 4)),
            type: "operating"
          })) : [];
          const annualDiscountRate = nonnegative(ov?.disclosedLeaseFinanceRate ?? 0.05);
          const laterTranches = Array.from({ length: phases }, (_, index) => {
            const offset = firstYearPayments > 0 && index === 0 ? 4 : 0;
            const phase = { termQuarters: leaseStressYears * 4 - offset,
              startQuarter: phaseStart(first + index, offset) };
            return [
              { ...phase, commitment: phaseCommitment * (1 - financeShare), type: "operating" },
              { ...phase, commitment: phaseCommitment * financeShare, type: "finance", annualDiscountRate }
            ].filter(tranche => tranche.commitment > 0);
          }).flat();
          return [...initialCash, ...laterTranches];
        })() : null;
        const oracleLeaseScenario = useAudit4Contracts && e.id === "ORCL" && ov?.includeOracleUncommencedLeaseScenario
          ? ORACLE_LEASE_SCENARIO : null;
        const tranches = ov?.incrementalLeaseTranches ?? (legacyLease ? [legacyLease]
          : disclosedLeaseBuckets ?? amazonLeaseBuckets ?? leaseStress ?? oracleLeaseScenario ?? []);
        const leaseSchedule = incrementalLeaseSchedule(tranches, q, ov?.leaseDelayQuarters ?? 0);
        const leasePayment = leaseSchedule.payment;
        const leaseOperatingCash = leaseSchedule.ocfCashPayment;
        const recognizedFinanceLease = useAudit4Contracts && ov?.includeExistingFinanceLease !== false
          ? (e.id === "ORCL" && ov?.includeOracleCommencedFinanceLease
            ? oracleCommencedFinanceLeaseQuarter(e.audit4FiscalCashFlow, q)
            : financeLeaseQuarter(e.audit4FiscalCashFlow, q, prev.recognizedFinanceLease?.ending))
          : null;
        const leasePrincipal = money((recognizedFinanceLease?.principal ?? 0) + leaseSchedule.financePrincipal);
        const hasEmbeddedLeaseInterest = ocfCalibById[e.id]?.hasCalib && ov?.opex === undefined &&
          !Number.isFinite(ov?.ocfMarginBeforeFinancing);
        const leaseInterestAdjustment = recognizedFinanceLease?.interest == null ? 0 :
          recognizedFinanceLease.interest - (hasEmbeddedLeaseInterest
            ? (recognizedFinanceLease.historicalInterestEmbedded ? recognizedFinanceLease.interest :
              e.audit4FiscalCashFlow.financeLeaseInterestPaid) : 0);
        const grossMargin = Math.max(0.05, Math.min(0.98, p.grossMargin ?? 0.55));
        const cashConv = Math.max(0.3, Math.min(1.0, p.cashConv ?? 0.88));
        const minCash = p.minCash ?? 1.0;

        // Revenue Forecast: Mode A (strictly ACTIVE contracts!) vs Mode B
        const growthPen = nextQGrowthPenalty[e.id] || 0;
        const sectorGrowth = options.sectorGrowth?.[e.sector];
        const initialGrowth = p.revGrowth ?? 0.05;
        const equilibrium = ov?.longRunGrowth ?? sectorGrowth?.longRunGrowth ?? options.longRunGrowth ?? 0;
        const halfLife = Math.max(1, ov?.growthHalfLifeQuarters ?? sectorGrowth?.growthHalfLifeQuarters ?? 4);
        const useNvidiaPath = round5.forecasts && e.id === "NVDA" && round5.path && ov?.revGrowth == null;
        const pathLastStep = (forecastPath.nvidiaGrowth.length - 1) * 4;
        const standaloneGrowth = useNvidiaPath && stepIdx <= pathLastStep
          ? round5PathValue(forecastPath.nvidiaGrowth, stepIdx)
          : equilibrium + ((useNvidiaPath ? forecastPath.nvidiaGrowth.at(-1) : initialGrowth) - equilibrium) *
            2 ** (-(stepIdx - (useNvidiaPath ? pathLastStep : 0)) / halfLife);
        const rawG = standaloneGrowth + growthPen;
        const boundedG = Math.max(-0.85, rawG);

        let projRev;
        if (p.mode === "A") {
          const incomingContractQ = activeTxs
            .filter(tx => tx.receiver === e.id && ["Cloud Computing Purchase","Take-or-Pay Contract","Data Center Lease","GPU / Server Purchase"].includes(tx.type))
            .reduce((s, tx) => s + commercialExposure(tx), 0);
          const rpoConversion = (prev.rpo || 0) * 0.02;
          const contractAnchor = incomingContractQ > 0 ? Math.max(incomingContractQ, rpoConversion) : prevRev * (1 + boundedG);
          projRev = Number(Math.max(0, 0.55 * contractAnchor + 0.45 * prevRev * (1 + boundedG)).toFixed(4));
        } else {
          projRev = Number(Math.max(0, prevRev * (1 + boundedG)).toFixed(4));
        }

        const demandExposure = contractPolicy?.demandExposure?.[e.id] ?? 0;
        const contractDemandRevenueLoss = money(projRev * Math.min(1, nonnegative(demandExposure)) *
          Math.min(1, nonnegative(contractPolicy?.demandShock)));
        projRev = money(projRev - contractDemandRevenueLoss);
        const disruption = ov?.capacityDisruptions?.[q];
        const scenarioCapacityRevenueLoss = disruption
          ? money(projRev * Math.min(1, nonnegative(disruption.revenueShareUnavailable))) : 0;
        if (scenarioCapacityRevenueLoss > 0) {
          projRev = money(projRev - scenarioCapacityRevenueLoss);
          contagionLog.push({
            hop: 0, layer: "L3_OPERATIONAL", from: disruption.sourceEntityId ?? null, to: e.id,
            txId: null, channel: "Scenario capacity disruption", operationalCategory: disruption.category,
            revenueImpact: scenarioCapacityRevenueLoss, impactB: scenarioCapacityRevenueLoss,
            evidenceStatus: "Assumption"
          });
        }
        const gpuRevenueShare = fleetOriginalCost > 0 ? Math.min(1, nonnegative(fleetConfig?.utilizationRevenueShare)) : 0;
        const referenceUtilization = fleetConfig?.referenceUtilizationRate ?? 1;
        const gpuUtilizationRevenueAdjustment = referenceUtilization > 0
          ? money(projRev * gpuRevenueShare * (gpuUtilization / Math.min(1, referenceUtilization) - 1)) : 0;
        projRev = money(projRev + gpuUtilizationRevenueAdjustment);
        let workoutInvestment;
        if (investmentPolicy) {
          const fraction = value => Math.min(1, nonnegative(value));
          const openingCapacityFactor = prev.workoutInvestment?.closingCapacityFactor ?? 1;
          const unspentShare = plannedCapex > 0 ? Math.max(0, plannedCapex - adjustedBaseCapex) / plannedCapex : 0;
          const closingCapacityFactor = money(unspentShare > 0
            ? openingCapacityFactor * (1 - unspentShare * fraction(investmentPolicy.capacityAttrition))
            : plannedCapex > 0 ? openingCapacityFactor + (1 - openingCapacityFactor) * fraction(investmentPolicy.reinvestmentRecovery)
              : openingCapacityFactor);
          const revenueAdjustment = money(-projRev * (1 - openingCapacityFactor) *
            fraction(investmentPolicy.capacitySensitiveRevenueShare));
          workoutInvestment = { plannedCapex, protectedCapex, retainedShare, openingCapacityFactor,
            closingCapacityFactor, revenueAdjustment, evidence: "Scenario assumption" };
          projRev = money(projRev + revenueAdjustment);
        }

        // Calibrated OCF
        const calib = ocfCalibById[e.id];
        const grossProfitCash = projRev * grossMargin * cashConv;
        let ocf;
        const incrementalCompute = ov?.computePay !== undefined ? Number(ov.computePay) : 0;
        const calibrated = Boolean(calib?.hasCalib && ov?.opex === undefined);
        const operatingCashCosts = (calibrated ? calib.impliedFixedOpCash : money(p.opex ?? 0)) + incrementalCompute + interestPaid;
        const marginOverride = Number.isFinite(p.ocfMarginBeforeFinancing) ? p.ocfMarginBeforeFinancing : null;
        const tax = ov?.cashTax ?? e.cashTax;
        const legacyTaxThreshold = calibrated ? calib.baseRev * grossMargin * cashConv - calib.impliedFixedOpCash : 0;
        const standalonePreTax = marginOverride === null ? grossProfitCash - operatingCashCosts
          : projRev * marginOverride - incrementalCompute - interestPaid;
        const taxModeled = Boolean(tax || (calibrated && marginOverride === null));
        const rate = Math.max(0, Math.min(0.95, tax?.effectiveRate ?? (calibrated ? .15 : .18)));
        const taxable = standalonePreTax + (tax?.taxableIncomeAdjustmentByQuarter?.[q] ?? 0);
        const openingNol = nonnegative(prev.cashTaxLedger?.closingNol ?? tax?.openingNol);
        const nolUsed = Math.min(openingNol, Math.max(0, taxable) * Math.max(0, Math.min(1, tax?.nolUseFraction ?? 1)));
        const credit = nonnegative(tax?.creditsByQuarter?.[q]);
        const liability = taxModeled ? money(Math.max(0, (taxable - nolUsed) * rate - credit))
          : marginOverride !== null ? 0 : money(Math.max(0, standalonePreTax - legacyTaxThreshold) * rate);
        const openingTaxPayable = nonnegative(prev.cashTaxLedger?.closingUnpaidTax);
        const paymentFraction = Math.max(0, Math.min(1, tax?.paymentFractionByQuarter?.[q] ?? 1));
        const taxCash = money((openingTaxPayable + liability) * paymentFraction);
        const cashTaxLedger = { taxableIncomeProxy: money(taxable), effectiveRate: rate, openingNol: money(openingNol),
          nolUsed: money(nolUsed), closingNol: money(openingNol - nolUsed + Math.max(0, -taxable)),
          cashTaxPaid: taxCash, currentLiability: liability, closingUnpaidTax: money(openingTaxPayable + liability - taxCash),
          basis: taxModeled ? "Scenario taxable cash proxy" : "Uncalibrated operating margin proxy", historicalTaxCalibration: calib?.historicalTax ?? null, historicalTaxSource: calib?.historicalTaxSource ?? null };
        const taxThreshold = taxModeled ? 0 : legacyTaxThreshold;
        const marginalTaxRate = rate;
        ocf = money(standalonePreTax - taxCash);
        const researchCashCost = nonnegative(p.incrementalResearchCashCost);
        const workingCapitalCashUse = Number.isFinite(p.workingCapitalCashUse) ? p.workingCapitalCashUse : 0;
        const operatingCashBridge = {
          cashBeforeIncrementalResearchWorkingCapitalAndLease: money(ocf),
          incrementalComputeCashCost: money(incrementalCompute), interestPaid,
          researchCashCost, workingCapitalCashUse, historicalWorkingCapitalCashUse: calib?.historicalWorkingCapital ?? null,
          gpuUsageMaintenanceCash, gpuUtilizationRevenueAdjustment,
          leaseOperatingCash, leaseInterestAdjustment
        };
        ocf = money(ocf - researchCashCost - workingCapitalCashUse - gpuUsageMaintenanceCash - leaseOperatingCash - leaseInterestAdjustment);
        const fcf = Number((ocf - capex).toFixed(4));
        const ocfBeforeLeaseTarget = capex + researchCashCost + workingCapitalCashUse + gpuUsageMaintenanceCash + leaseOperatingCash + leaseInterestAdjustment;
        const preTaxTarget = ocfBeforeLeaseTarget <= taxThreshold ? ocfBeforeLeaseTarget
          : (ocfBeforeLeaseTarget - marginalTaxRate * taxThreshold) / (1 - marginalTaxRate);
        const fcfBreakEvenRevenue = marginOverride === null
          ? money(Math.max(0, (preTaxTarget + operatingCashCosts) / (grossMargin * cashConv)))
          : marginOverride > 0 ? money(Math.max(0, (ocfBeforeLeaseTarget + incrementalCompute + interestPaid) / marginOverride)) : null;
        const minimumRequiredRevenueGrowth = priorQuarterRevenue > 0 && fcfBreakEvenRevenue !== null
          ? money(fcfBreakEvenRevenue / priorQuarterRevenue - 1) : null;
        const totalCashOblig = (p.opex ?? 0) + incrementalCompute + capex + interestPaid + principalRepay + gpuMarginCall + leaseOperatingCash + leasePrincipal + leaseInterestAdjustment;
        const assetSaleCash = refresh.disposalProceeds + investmentSale;
        const revenueCashNeed = totalCashOblig + researchCashCost + workingCapitalCashUse + gpuUsageMaintenanceCash + minCash - begCash - allowedDebt - contractualTermDraw - equityInflow - assetSaleCash - undrawn * 0.5;
        const marginCashNeed = revenueCashNeed - (p.opex ?? 0);
        const requiredRev = marginOverride === null ? Math.max(0, revenueCashNeed / Math.max(0.1, grossMargin * cashConv))
          : marginOverride > 0 ? Math.max(0, marginCashNeed / marginOverride) : null;

        // Exact Accounting Conservation + Auto-RCF Drawdown
        const preDrawCash = Number((begCash + ocf - capex + allowedDebt + contractualTermDraw + equityInflow - principalRepay - leasePrincipal - gpuMarginCall + assetSaleCash).toFixed(4));
        let rcfDraw = 0;
        let endCash = preDrawCash;
        let undrawnAfter = undrawn;
        if (preDrawCash < 0 && undrawn > 0) {
          rcfDraw = drawFacilities(e.id, Math.min(-preDrawCash, undrawn));
          endCash = Number((preDrawCash + rcfDraw).toFixed(4));
          undrawnAfter = Number(Math.max(0, undrawn - rcfDraw).toFixed(4));
        }
        const endDebt = Number(Math.max(0, begDebt + allowedDebt + contractualTermDraw + rcfDraw - principalRepay - nonCashDebtConversion).toFixed(4));

        states[e.id] = {
          quarter: q,
          mode: p.mode || "B",
          revenue: projRev,
          ...(scenarioCapacityRevenueLoss > 0 ? { scenarioCapacityRevenueLoss } : {}),
          requiredRevenue: requiredRev === null ? null : Number(requiredRev.toFixed(2)),
          ...(contractPolicy ? { contractRevenueBridge: {
            openingCashNeed: marginOverride === null ? revenueCashNeed : marginCashNeed,
            revenueCashRate: marginOverride ?? Math.max(0.1, grossMargin * cashConv)
          } } : {}),
          fcfBreakEvenRevenue,
          minimumRequiredRevenueGrowth,
          priorQuarterRevenue,
          begCash: Number(begCash.toFixed(4)),
          cash: endCash,
          debt: endDebt,
          ocf,
          capex,
          ...(inWorkout ? { workoutCapitalPolicy: {
            capitalExpansionSuspended: suspendCapitalExpansion,
            suspendedBaseCapex: suspendCapitalExpansion ? money(Math.max(0, plannedCapex - baseCapex)) : 0,
            capacityTreatment: investmentPolicy ? "Lagged scenario sensitivity" : "Capacity held constant in archived convention"
          } } : {}),
          ...(workoutInvestment ? { workoutInvestment } : {}),
          fcf,
          interestExp: interestPaid,
          principalRepay,
          nonCashDebtConversion,
          gpuMarginCall, cashTaxLedger,
          restrictedMarginCash: money(Object.values(gpuMarginByFacility).reduce((sum, row) => sum + (row.postedCash ?? 0), 0)),
          gpuMarginByFacility,
          computePay: incrementalCompute,
          operatingCashBridge,
          newDebt: money(allowedDebt + contractualTermDraw),
          contractualTermDraw,
          financingCashSources: {
            scheduledEquity: scheduledEq,
            scenarioEquity: funding?.amounts.equity ?? 0,
            strategicInvestment: funding?.amounts.strategic ?? 0,
            customerPrepayment: funding?.amounts.prepayment ?? 0,
            otherFinancing: funding?.amounts.other ?? 0,
            legacyNonDebtFinancing: 0,
            scenarioDebt: funding?.amounts.debt ?? 0,
            assetBackedFinancing: funding?.amounts.assetBacked ?? 0,
            debtRollover: fundedRollover,
            legacyNewDebt: 0,
            contractualTermDraw
          },
          assumedNewDebt: fundedScenarioDebt,
          ...(round5.forecasts ? { standaloneRevenueGrowthAssumption: standaloneGrowth, baseCapexAssumption: plannedCapex } : {}),
          ...(round5.financing && funding ? { scenarioCapitalAccounting: {
            cumulativeEquityIssued: cumulativeScenarioEquity[e.id],
            unallocatedNewDebt: fundedScenarioDebt, lender: null, evidenceStatus: "Assumption"
          } } : {}),
          ...((round5.lifecycle || round5.financing || round5.forecasts) && disclosedOpening ? {
            ipoLiquidityBridge: {
              openingCashBeforeOffering: begCash, currentInvestments: eligibleInvestments,
              issuerNetProceedsEstimate: disclosedOpening.estimatedNetProceeds,
              issuerFinalNetProceeds: finalIssuerProceeds,
              issuerGrossProceeds: offeringClose ? money((offeringClose.issuerIpoShares + offeringClose.issuerPrivatePlacementShares) *
                offeringClose.offerPriceUsd / 1e9) : null,
              offeringCashIncluded: scheduledEq, cashAfterOfferingBeforeOtherFlows: money(begCash + scheduledEq)
            }
          } : {}),
          financingForecast: funding ? { ...funding, fundedDebt: fundedScenarioDebt, remainingCapacity: financingRemaining[e.id], scheduledEquity: scheduledEq, scheduledEquityStatus, fundedRollover, rcfDraw } : null,
          replacementCapex: refresh.replacementCapex,
          ...(capexComposition ? { capexComposition, contractDemandRevenueLoss } : {}),
          disposalProceeds: refresh.disposalProceeds,
          gpuNetBookValueDisposed: refresh.netBookValueDisposed ?? null,
          gpuBookValueBridge,
          gpuGrossCostBridge,
          gpuDisposalGainLoss: refresh.disposalGainLoss ?? null,
          netGpuReplacementCashOutflow: money(refresh.replacementCapex - refresh.disposalProceeds),
          gpuFleetAgeYears,
          gpuFleetQuantities,
          gpuUtilizationRevenueAdjustment,
          gpuUtilizationRate: closingFleetCost > 0 ? gpuUtilization : null,
          openingInvestmentSale: investmentSale,
          ...(researchAnchor ? { researchOpening: { asOf: options.researchOpeningAsOf, inputs: researchAnchor } } : {}),
          openingLiquidityDisclosure: liquidityOpening || null,
          openingFiscalCashFlowDisclosure: fiscalOpening || null,
          laterFiscalDisclosure: useAudit4Contracts && e.audit4LaterFiscalDisclosure?.disclosedDate <= quarterEndDate(q) ? e.audit4LaterFiscalDisclosure : null,
          openingQuarterCashFlow: useAudit4Contracts && q === QUARTER_PARTIAL ? auditCashFlowObservation(e.audit4CashFlowBridge) : null,
          incrementalLeasePayment: leasePayment,
          leaseSchedule,
          recognizedFinanceLease,
          leasePrincipal,
          leaseInterestAdjustment,
          gpuPurchases,
          gpuMaintenanceCapex,
          gpuClosingCohorts: fleetConfig ? closingFleet : null,
          pledgedGpuValues,
          gpuCollateralValue: fleetOriginalCost > 0 ? money(fleetCollateral) : null,
          gpuAccountingLife: fleetConfig?.accountingLife ?? null,
          gpuPhysicalLife: fleetConfig?.physicalLife ?? null,
          gpuEconomicLife: fleetConfig?.economicLife ?? null,
          rcfDraw,
          equityInflow,
          scenarioEquityIssued,
          scenarioEquityDilution: scenarioEquityDilution === null ? null : money(scenarioEquityDilution),
          cumulativeScenarioEquityDilution: retention === null ? null : money(1 - retention),
          undrawnCredit: undrawnAfter,
          rpo: prev.rpo ?? 0,
          ar: prev.ar !== undefined ? prev.ar : (e.financials?.["2026Q3"]?.ar ?? null),
          minCash,
          grossMargin,
          cashConv,
          dataType: status === "PARTIAL" ? "Partial / Est." : "Forecast",
          insufficientData: false,
          distressLevel: 0,
          distressLabel: "Normal",
          defaultCause: null,
          isSimulatedEvent: false,
          creditLoss: 0,
          equityImpairment: 0,
          lostReceipts: 0,
          arCashHit: 0,
          operationalCostHit: 0,
          operationalRevDelay: 0,
          secondaryFinancingHit: secondaryIntAdd,
          secondaryOpeningSpreadBps: secondarySpreadBpsById[e.id] ?? 0,
          secondaryClosingSpreadBps: secondarySpreadBpsById[e.id] ?? 0,
          secondaryFloatingPrincipal: money(spreadSensitivePrincipal),
          interestBreakdown: { openingDebt: begDebt, namedPrincipal: money(totalTxPrincipal * namedScale),
            floatingPrincipal: money(floatingPrincipal), unidentifiedPrincipal: money(unmapped),
            namedInterest: money(namedInterest), fixedNoteInterest: money(fixedInterest),
            floatingNoteInterest: money(floatingNoteInterest), residualInterest: money(residualInterest) },
          secondaryRefinancingMultiplier: secRefiPenalty,
          auditedRefinancingFactor: useAudit4Contracts ? refiFactor : null,
          auditedRefinancingPrincipalDue: useAudit4Contracts ? maturingPrincipal : null,
          inducedCapexCut: 0
        };
        } });
      });

      const marketBudget = Math.max(0, Math.min(ocean.maxCapacity, oceanFundingRemaining - privateReserve(),
        privateCapitalHeadroom));
      const requests = key => Object.fromEntries(fundingRequests.map(row => [row.id, row[key]]));
      marketRolloverAllocations = allocateFunding(requests("refi"), marketBudget);
      const rolloverTotal = Object.values(marketRolloverAllocations).reduce((sum, amount) => sum + amount, 0);
      marketDebtAllocations = allocateFunding(requests("debt"), marketBudget - rolloverTotal);
      marketEquityAllocations = allocateFunding(requests("equity"), equityFundingRemaining);
      for (const request of fundingRequests) request.settle();

      function applyCashDelta(id, ocfDelta, capexDelta = 0) {
        const st = states[id];
        if (!st || isPoolId(id) || st.insufficientData) return;
        const previousFcf = st.fcf;
        st.ocf = money(st.ocf + ocfDelta);
        st.capex = money(Math.max(st.replacementCapex ?? 0, st.capex + capexDelta));
        st.fcf = money(st.ocf - st.capex);
        adjustCash(id, money(st.fcf - previousFcf));
      }

      function adjustCash(id, delta) {
        const st = states[id];
        let newCash = money(st.cash + delta);
        if (newCash < 0 && st.undrawnCredit > 0) {
          const extraDraw = drawFacilities(id, Math.min(-newCash, st.undrawnCredit));
          st.rcfDraw = Number((st.rcfDraw + extraDraw).toFixed(4));
          st.debt = Number((st.debt + extraDraw).toFixed(4));
          st.undrawnCredit = Number(Math.max(0, st.undrawnCredit - extraDraw).toFixed(4));
          newCash = Number((newCash + extraDraw).toFixed(4));
        }
        st.cash = newCash;
      }

      function settleSbEnergyGuarantee(guarantor, amount) {
        const state = states[guarantor];
        state.projectGuaranteeCashPaid = money((state.projectGuaranteeCashPaid ?? 0) + amount);
        adjustCash(guarantor, -amount);
      }

      function evaluateDistress(entityId) {
        const e = entityById[entityId];
        const st = states[entityId];
        if (!e || !st || e.isOcean || st.insufficientData) return;
        if (e.lossAbsorbingInvestor) {
          st.distressLevel = st.creditLoss > 5 ? 1 : 0;
          st.distressLabel = st.creditLoss > 5 ? "Level 1: Fund NAV Drawdown" : "Normal";
          st.defaultCause = null;
          st.isSimulatedEvent = false;
          return;
        }
        const rows = facilityByBorrower[entityId] ?? [];
        const provisionalRollover = st.financingCashSources?.debtRollover ?? 0;
        if (pendingRollovers.has(entityId) && (forcedThisQuarter.has(entityId) ||
          borrowerDefaults.get(entityId)?.active ||
          (st.cash < 0 && rows.some(row => row.maturityPaidThisQuarter > 0 || row.unpaidMaturityPrincipal > 0)))) {
          pendingRollovers.delete(entityId);
          oceanUsedThisQ = money(oceanUsedThisQ - provisionalRollover);
          oceanFundingRemaining = money(oceanFundingRemaining + provisionalRollover);
          st.cash = money(st.cash - provisionalRollover);
          st.debt = money(st.debt - provisionalRollover);
          st.newDebt = money(st.newDebt - provisionalRollover);
          st.financingCashSources.debtRollover = 0;
          st.financingForecast.fundedRollover = 0;
        }

        if (st.cash < 0) {
          for (const row of rows) {
            if (!(row.maturityPaidThisQuarter > 0)) continue;
            const uninsuredMaturity = Math.max(0, row.maturityPaidThisQuarter - (row.refinancingCashApplied ?? 0));
            const unpaid = money(Math.min(-st.cash, uninsuredMaturity));
            if (unpaid <= 0) continue;
            row.unpaidMaturityPrincipal = money(row.unpaidMaturityPrincipal + unpaid);

            row.maturityPaidThisQuarter = money(row.maturityPaidThisQuarter - unpaid);
            defaultEvents.push({ quarter: q, entityId, txId: row.txId, kind: "Missed principal",
              amount: unpaid, outstanding: row.unpaidMaturityPrincipal });
            row.principalRepayment = money(row.principalRepayment - unpaid);
            row.endingOutstanding = money(row.endingOutstanding + unpaid);
            st.principalRepay = money(st.principalRepay - unpaid);
            st.debt = money(st.debt + unpaid);
            st.cash = money(st.cash + unpaid);

          }
        }
        st.unpaidMaturityPrincipal = money(rows.reduce((sum, row) => sum + (row.unpaidMaturityPrincipal ?? 0), 0));
        const priorDefault = borrowerDefaults.get(entityId);
        const liquidityExhausted = st.cash + (st.undrawnCredit ?? 0) < 0;
        if (st.unpaidMaturityPrincipal > 0 || forcedThisQuarter.has(entityId) || liquidityExhausted) {
          if (!priorDefault?.active) {
            const kind = forcedThisQuarter.has(entityId) ? "Forced default"
              : st.unpaidMaturityPrincipal > 0 ? "Payment default" : "Simulated liquidity default";
            borrowerDefaults.set(entityId, { active: true, since: q, kind });
            defaultEvents.push({ quarter: q, entityId, kind });
          }
        }
        const activeDefault = borrowerDefaults.get(entityId);
        const nextIndex = parseQuarterNumber(q) + 1;
        const nextQuarter = Math.floor(nextIndex / 4) + "Q" + (nextIndex % 4 + 1);
        const nextPrincipal = (facilityByBorrower[entityId] ?? []).reduce((sum, row) => {
          if (row.defaulted) return sum;
          if (row.trancheBalances) return sum + row.trancheBalances.reduce((due, tranche) =>
            due + (tranche.maturityQuarter === nextQuarter ? tranche.principal : 0), 0);
          const tx = txById.get(row.txId);
          if ((row.maturityQuarter ?? tx?.endQ) === nextQuarter) return sum + (row.endingOutstanding ?? 0);
          return sum + Math.min(row.endingOutstanding ?? 0, nonnegative(options.facilityRepayments?.[row.txId]?.[nextQuarter]));
        }, 0);
        st.nextQuarterMaturityPrincipal = money(nextPrincipal);
        const mandatoryNextQ = (st.interestExp || 0) + nextPrincipal + (st.leasePrincipal ?? 0) + (st.recognizedFinanceLease?.interest ?? 0) + (st.leaseSchedule?.financeInterest ?? 0);
        const totalLiq = (st.cash || 0) + (st.undrawnCredit || 0) - (st.unpaidMaturityPrincipal ?? 0);

        if (forcedThisQuarter.has(entityId)) {
          st.distressLevel = 3;
          st.distressLabel = "Level 3: Simulated Default";
          st.defaultCause = "Forced Scenario Default";
          st.isSimulatedEvent = true;
        } else if (activeDefault?.active || totalLiq < 0) {
          st.distressLevel = 3;
          st.distressLabel = "Level 3: Simulated Default";
          st.defaultCause = st.unpaidMaturityPrincipal > 0
            ? `Modeled Maturity Payment Shortfall (${st.unpaidMaturityPrincipal.toFixed(2)}B unpaid)`
            : liquidityExhausted ? `Liquidity Exhausted (Cash+RCF=${totalLiq.toFixed(2)}B < 0)`
              : `Unresolved ${activeDefault.kind.toLowerCase()} from ${activeDefault.since}`;
          st.isSimulatedEvent = true;
        } else if (totalLiq < mandatoryNextQ && mandatoryNextQ > 0) {
          st.distressLevel = 2;
          st.distressLabel = "Level 2: Liquidity Crisis";
          st.defaultCause = `Debt Service Shortfall (Liq=${totalLiq.toFixed(2)}B < Oblig=${mandatoryNextQ.toFixed(2)}B)`;
          st.isSimulatedEvent = true;
        } else if (st.cash < st.minCash) {
          st.distressLevel = 1;
          st.distressLabel = "Level 1: Liquidity Warning";
          st.defaultCause = null;
          st.isSimulatedEvent = false;
        } else {
          st.distressLevel = 0;
          st.distressLabel = "Normal";
          st.defaultCause = null;
          st.isSimulatedEvent = false;
        }
        st.defaultStatus = {
          active: Boolean(activeDefault?.active),
          state: activeDefault?.active ? activeDefault.kind : st.distressLevel > 0 ? "Financial distress"
            : activeDefault?.curedAt ? "Cured" : "Normal",
          since: activeDefault?.since ?? null, curedAt: activeDefault?.curedAt ?? null,
          unpaidPrincipal: st.unpaidMaturityPrincipal
        };
      }

      if (useAudit4Contracts) {
        for (const entity of entities) {
          const disclosure = entity.audit4GuaranteeDisclosure;
          const state = states[entity.id];
          if (!disclosure || !state || state.insufficientData || disclosure.disclosedDate > quarterEndDate(q)) continue;
          for (const category of disclosure.categories) {
            if (transactions.some(tx => tx.id === category.id)) continue;
            const previouslyCalled = cumCreditLossByTx[category.id] ?? 0;
            const remaining = money(category.maximum - previouslyCalled);
            const requested = nonnegative(overrides[entity.id]?.unallocatedGuaranteeCalls?.[category.id]?.[q]);
            const calledThisQuarter = money(Math.min(remaining, requested));
            const calledGuarantee = money(previouslyCalled + calledThisQuarter);
            cumCreditLossByTx[category.id] = calledGuarantee;
            guaranteeLedger[category.id] = {
              guarantor: entity.id, label: category.label, counterparty: null,
              disclosedMaximum: category.maximum, effectiveExposure: null, contingentExposure: null,
              calledThisQuarter, calledGuarantee, remainingDisclosedCap: money(category.maximum - calledGuarantee),
              sourceUrl: disclosure.sourceUrl, asOf: disclosure.asOf, dataType: "Disclosed cap; assumed calls"
            };
            if (calledThisQuarter <= 0) continue;
            adjustCash(entity.id, -calledThisQuarter);
            state.creditLoss = money(state.creditLoss + calledThisQuarter);
            state.unallocatedGuaranteeCashPaid = money((state.unallocatedGuaranteeCashPaid ?? 0) + calledThisQuarter);
            contagionLog.push({ hop: 0, layer: "L1_FINANCIAL", from: null, to: entity.id, txId: category.id,
              channel: "Assumed cash call on unallocated guarantee", impactB: calledThisQuarter });
          }
        }
      }
      if (useAudit4Contracts) {
        for (const tx of transactions) {
          const terms = tx.residualSupportTerms;
          const guarantor = states[tx.payer];
          if (!terms || !guarantor || guarantor.insufficientData || !getTransactionLifecycle(tx, q).isActive) continue;
          const input = overrides[tx.payer]?.residualSupportScenarios?.[tx.id]?.[q];
          const previouslyCalled = cumCreditLossByTx[tx.id] ?? 0;
          const remainingCap = money(Math.max(0, terms.maximumUndiscounted - previouslyCalled));
          const hasValuation = Number.isFinite(input?.coveredOutstanding) && Number.isFinite(input?.rackSaleValue);
          const effectiveExposure = hasValuation ? money(Math.min(remainingCap, Math.max(0,
            terms.leaseObligationShare * nonnegative(input.coveredOutstanding) - nonnegative(input.rackSaleValue)))) : null;
          const cashCall = input?.customerLeaseDefault === true ? effectiveExposure ?? 0 : 0;
          cumCreditLossByTx[tx.id] = money(previouslyCalled + cashCall);
          guaranteeLedger[tx.id] = {
            guarantor: tx.payer, disclosedMaximum: terms.maximumUndiscounted, effectiveExposure,
            calledThisQuarter: cashCall, remainingDisclosedCap: money(remainingCap - cashCall),
            remainingGuaranteeLiability: effectiveExposure == null ? null : money(effectiveExposure - cashCall),
            customerLeaseDefault: input?.customerLeaseDefault === true,
            sourceUrl: terms.sourceUrl, dataType: hasValuation ? "Assumption" : "Disclosed maximum only"
          };
          if (cashCall === 0) continue;
          adjustCash(tx.payer, -cashCall);
          guarantor.creditLoss = money(guarantor.creditLoss + cashCall);
          guarantor.projectGuaranteeCashPaid = money((guarantor.projectGuaranteeCashPaid ?? 0) + cashCall);
          contagionLog.push({ hop: 0, layer: "L1_FINANCIAL", from: terms.leaseCustomer, to: tx.payer, txId: tx.id,
            channel: "Residual support paid after assumed customer lease default", impactB: cashCall });
          creditEvents.push({ quarter: q, txId: tx.id, borrower: terms.leaseCustomer, lender: tx.payer,
            type: tx.type, fundedEAD: 0, undrawnEAD: 0, guaranteeEAD: effectiveExposure, totalEAD: effectiveExposure,
            lgd: 1, recognizedLoss: cashCall, expectedRecovery: 0, remainingExposure: 0,
            eadBasis: "Assumed covered lease balance and rack sale recovery" });
        }
      }
      const sbEnergyLedger = guaranteeLedger.TX11;
      if (sbEnergyLedger?.projects) {
        const settlement = sbEnergySettlementQueue.get(q);
        sbEnergyLedger.cashSettledThisQuarter = settlement?.amount ?? 0;
        if (settlement) {
          settleSbEnergyGuarantee(settlement.guarantor, settlement.amount);
          sbEnergySettlementQueue.delete(q);
        }
      }
      const contractPaymentLedger = {};
      if (contractPolicy) {
        // Incoming settlements cannot fund another payment in the same quarterly batch.
        const paymentCash = Object.fromEntries(entities.map(entity => [entity.id,
          money(Math.max(0, states[entity.id]?.cash ?? 0))]));
        const substitutions = substituteContractUsage(transactions, q, contractPolicy, contractBalances);
        const postingOrder = [...transactions].sort((left, right) => left.id.localeCompare(right.id));
        for (const tx of postingOrder) {
          const baseTerms = tx.contractTerms;
          if (!OPERATIONAL_TX_TYPES.includes(tx.type) || !baseTerms) continue;
          const scenarioSchedule = contractPolicy.incrementalSchedules?.[tx.id];
          // A scenario schedule is the portion outside existing cash projections.
          // It does not replace the disclosed agreement terms or infer the unused floor.
          const supplemental = baseTerms.legalStatus === "executed" && baseTerms.posting === "reference_only" &&
            scenarioSchedule?.confirmedOutsideBaseCash === true &&
            Number.isFinite(scenarioSchedule.remainingObligation) && Array.isArray(scenarioSchedule.paymentSchedule);
          const terms = supplemental ? { ...baseTerms, posting: "incremental", evidenceStatus: "Assumption",
            remainingObligation: scenarioSchedule.remainingObligation, paymentSchedule: scenarioSchedule.paymentSchedule,
            ...(scenarioSchedule.assumedPartialCancellationConsent === true ? {
              cancellationAllowed: true, partialCancellationAllowed: true, noticePeriodMonths: 0,
              partialCancellationPenaltyRate: scenarioSchedule.partialCancellationPenaltyRate
            } : {}) } : baseTerms;
          const canPost = tx.type !== "Data Center Lease" &&
            ["operating_expense", "capital_expenditure"].includes(terms.cashFlowClass);
          const explicitAction = contractPolicy.byTransaction?.[tx.id];
          const usage = 1 - Math.min(1, nonnegative(contractPolicy.demandShock) *
            nonnegative(contractPolicy.demandExposure?.[tx.payer]));
          const actions = contractPolicy.renegotiate ? contractPolicy.renegotiationActions?.[tx.id] : null;
          const substitution = substitutions.get(tx.id);
          const commercialStatus = commercialLosses.get(tx.id)?.status;
          const policy = { usage, ...actions, ...explicitAction, variableAdjustment: substitution?.delta ?? 0,
            stopNewServiceBilling: commercialStatus === "Terminated" };
          const prior = contractBalances.get(tx.id);
          const row = canPost ? contractPaymentDue({ ...tx, contractTerms: terms }, q, prior, policy) : null;
          if (!row) {
            if (getTransactionLifecycle(tx, q).isActive) {
              contractPaymentLedger[tx.id] = {
                txId: tx.id, payer: tx.payer, receiver: tx.receiver, quarter: q,
                posting: terms.posting, obligationClass: terms.obligationClass,
                evidenceStatus: terms.evidenceStatus, sourceUrl: terms.sourceUrl,
                disclosedMinimum: terms.minimumPayment, openingCommitment: null, newCommitment: null,
                mandatoryPaymentDue: null, variablePaymentDue: null, actualCashPaid: null,
                newBilledPrincipal: null, releasedDeferredPrincipal: null, serviceFeeWaiver: null,
                cashAppliedToOpeningArrears: null, cashAppliedToCurrentBill: null,
                actualCashReceived: null, unpaidObligations: null, remainingCommitment: null,
                deferredPayment: null, cancelledCommitment: null, cancellationCost: null,
                settlementStatus: "Schedule unavailable in contract ledger"
              };
            }
            continue;
          }
          const payer = states[tx.payer];
          const receiver = states[tx.receiver];
          const settleable = payer && receiver && !payer.insufficientData && !receiver.insufficientData &&
            !isPoolId(tx.payer) && !isPoolId(tx.receiver);
          let available = settleable ? paymentCash[tx.payer] : 0;
          if (settleable && payer.undrawnCredit > 0 && row.due + row.penaltyDue > available) {
            const draw = drawFacilities(tx.payer, Math.min(payer.undrawnCredit, money(row.due + row.penaltyDue - available)));
            payer.rcfDraw = money((payer.rcfDraw ?? 0) + draw);
            payer.debt = money(payer.debt + draw);
            payer.cash = money(payer.cash + draw);
            payer.undrawnCredit = money(payer.undrawnCredit - draw);
            available = money(available + draw);
          }
          const paid = money(Math.min(available, row.due));
          const penaltyPaid = money(Math.min(available - paid, row.penaltyDue));
          const settlement = money(paid + penaltyPaid);
          const cashAppliedToOpeningArrears = money(Math.min(paid, prior?.unpaidObligations ?? 0) +
            Math.min(penaltyPaid, prior?.unpaidPenalty ?? 0));
          if (settleable) paymentCash[tx.payer] = money(available - settlement);
          if (payer?.contractRevenueBridge) {
            payer.contractCashDue = money((payer.contractCashDue ?? 0) + row.due + row.penaltyDue);
          }
          if (settleable) {
            const billed = money(row.newBilledPrincipal + row.cancellationCost);
            const openingArrears = money((prior?.unpaidObligations ?? 0) + (prior?.unpaidPenalty ?? 0));
            const closingArrears = money(row.due + row.penaltyDue - settlement);
            payer.contractNewInvoices = money((payer.contractNewInvoices ?? 0) + billed);
            payer.contractOpeningPayables = money((payer.contractOpeningPayables ?? 0) + openingArrears);
            payer.contractClosingPayables = money((payer.contractClosingPayables ?? 0) + closingArrears);
            payer.contractCashSettled = money((payer.contractCashSettled ?? 0) + settlement);
            receiver.contractCashCollected = money((receiver.contractCashCollected ?? 0) + settlement);
            receiver.contractNewBillings = money((receiver.contractNewBillings ?? 0) + billed);
            receiver.contractOpeningReceivables = money((receiver.contractOpeningReceivables ?? 0) + openingArrears);
            receiver.contractClosingReceivables = money((receiver.contractClosingReceivables ?? 0) + closingArrears);
          }
          if (settlement > 0) {
            const capital = tx.contractTerms.cashFlowClass === "capital_expenditure";
            applyCashDelta(tx.payer, capital ? -penaltyPaid : -settlement, capital ? paid : 0);
            applyCashDelta(tx.receiver, settlement);
          }
          Object.assign(row, {
            posting: "incremental", obligationClass: terms.obligationClass,
            procurementTransfer: substitution ?? null,
            disclosedMinimum: terms.minimumPayment ?? null,
            actualCashPaid: settleable ? settlement : null, actualCashReceived: settleable ? settlement : null,
            principalPayment: settleable ? paid : null,
            cashAppliedToOpeningArrears: settleable ? cashAppliedToOpeningArrears : null,
            cashAppliedToCurrentBill: settleable ? money(settlement - cashAppliedToOpeningArrears) : null,
            unpaidObligations: money(row.due - paid), unpaidPenalty: money(row.penaltyDue - penaltyPaid),
            remainingCommitment: money(row.openingCommitment + row.newCommitment - row.cancelledCommitment - row.serviceFeeWaiver - paid),
            settlementStatus: !settleable ? "Unavailable" : paid < row.due || penaltyPaid < row.penaltyDue ? "Unpaid" : "Settled"
          });
          contractBalances.set(tx.id, row);
          contractPaymentLedger[tx.id] = row;
          if (row.settlementStatus === "Unpaid") {
            payer.contractPaymentShortfall = money((payer.contractPaymentShortfall ?? 0) + row.unpaidObligations + row.unpaidPenalty);
            receiver.contractReceivableAtRisk = money((receiver.contractReceivableAtRisk ?? 0) + row.unpaidObligations + row.unpaidPenalty);
            const previouslyObserved = prior?.settlementStatus === "Unpaid"
              ? prior.unpaidObligations + prior.unpaidPenalty : 0;
            const newShortfall = money(row.unpaidObligations + row.unpaidPenalty - previouslyObserved);
            if (newShortfall > 0) contagionLog.push({
              hop: 0, layer: "L2_COMMERCIAL", from: tx.payer, to: tx.receiver, txId: tx.id,
              channel: "New modeled contract arrears", impactB: newShortfall
            });
          }
          row.openingArrears = money((prior?.unpaidObligations ?? 0) + (prior?.unpaidPenalty ?? 0));
          row.netArrearsChange = settleable ? money(row.unpaidObligations + row.unpaidPenalty - row.openingArrears) : null;
        }
        for (const state of Object.values(states)) {
          const bridge = state.contractRevenueBridge;
          if (!bridge || bridge.revenueCashRate <= 0 ||
              !(state.contractCashDue > 0 || state.contractCashCollected > 0)) continue;
          const cashNeeded = bridge.openingCashNeed + (state.contractCashDue ?? 0) - (state.contractCashCollected ?? 0);
          state.requiredRevenue = Number(Math.max(0, cashNeeded / bridge.revenueCashRate).toFixed(2));
        }
      }
      for (const action of options.workoutEvents?.[q] ?? []) {
        if (typeof action.reason !== "string" || !action.reason.trim()) continue;
        const row = financingLedger[action.txId];
        const tx = txById.get(action.txId);
        const entityId = row?.borrower ?? action.entityId;
        const state = states[entityId];
        if (!state || state.insufficientData) continue;
        const prior = borrowerDefaults.get(entityId);
        const outstanding = row?.unpaidMaturityPrincipal ?? 0;
        let settled = 0;
        if (action.kind === "Interest repayment" && row) {
          const available = nonnegative(lenderFacilityStates.get(row.txId)?.closingInterestReceivable) -
            (row.interestArrearsReceived ?? 0);
          settled = money(Math.min(available, nonnegative(action.amount), nonnegative(state.cash)));
          if (settled > 0) {
            row.interestArrearsReceived = money((row.interestArrearsReceived ?? 0) + settled);
            applyCashDelta(entityId, -settled);
            defaultEvents.push({ quarter: q, entityId, txId: row.txId, kind: action.kind, amount: settled, reason: action.reason });
          }
          continue;
        } else if (action.kind === "Repayment" && outstanding > 0) {
          settled = money(Math.min(outstanding, nonnegative(action.amount), nonnegative(state.cash)));
          state.cash = money(state.cash - settled);
          state.principalRepay = money(state.principalRepay + settled);
          row.principalRepayment = money(row.principalRepayment + settled);
          row.workoutRecoveredPrincipal = money(row.workoutRecoveredPrincipal + settled);
        } else if (action.kind === "Waiver" && outstanding > 0) {
          settled = money(Math.min(outstanding, nonnegative(action.amount)));
          row.writtenOffPrincipal = money(row.writtenOffPrincipal + settled);
          row.nonCashConversion = money(row.nonCashConversion + settled);
          state.nonCashDebtConversion = money(state.nonCashDebtConversion + settled);
        } else if (action.kind === "Restructure" && outstanding > 0 && tx &&
            /^\d{4}Q[1-4]$/.test(action.maturityQuarter ?? "") && action.maturityQuarter > q && !row.trancheBalances) {
          settled = outstanding;
          row.restructuredPrincipal = money(row.restructuredPrincipal + settled);
          row.defaulted = false;
          tx.endQ = action.maturityQuarter;
          row.maturityQuarter = action.maturityQuarter;
        } else if (action.kind === "Cure" && prior?.active && !forcedThisQuarter.has(entityId) &&
            !(facilityByBorrower[entityId] ?? []).some(item => item.unpaidMaturityPrincipal > 0 ||
              (lenderFacilityStates.get(item.txId)?.closingInterestReceivable ?? 0) > (item.interestArrearsReceived ?? 0))) {
          borrowerDefaults.set(entityId, { ...prior, active: false, curedAt: q });
          defaultEvents.push({ quarter: q, entityId, kind: "Cure", reason: action.reason });
          continue;
        } else if (action.kind === "Workout" && prior?.active) {
          prior.kind = "Workout";
          defaultEvents.push({ quarter: q, entityId, kind: action.kind, reason: action.reason });
          continue;
        } else {
          continue;
        }
        if (!(settled > 0)) continue;
        row.unpaidMaturityPrincipal = money(outstanding - settled);
        if (action.kind !== "Restructure") {
          row.endingOutstanding = money(row.endingOutstanding - settled);
          state.debt = money(state.debt - settled);
        }
        defaultEvents.push({ quarter: q, entityId, txId: row.txId, kind: action.kind,
          amount: settled, outstanding: row.unpaidMaturityPrincipal, reason: action.reason });
        if (prior?.active && !forcedThisQuarter.has(entityId) &&
            !(facilityByBorrower[entityId] ?? []).some(item => item.unpaidMaturityPrincipal > 0 ||
              (lenderFacilityStates.get(item.txId)?.closingInterestReceivable ?? 0) > (item.interestArrearsReceived ?? 0))) {
          borrowerDefaults.set(entityId, { ...prior, active: false, curedAt: q });
          defaultEvents.push({ quarter: q, entityId, kind: "Cure", reason: action.reason });
        }
      }
      entities.forEach(e => evaluateDistress(e.id));

      // Step 2B: Dynamic Multi-Hop 4-Layer Contagion (strictly on activeTxs!)
      const propagatedDefaults = new Set();
      const propagatedCrisisCuts = new Set();
      const cloudRevLossThisQ = {};
      const directHwCutByCloudThisQ = {};
      const crisisCutByTransaction = {};

      function applyCustomerLoss(tx, defId, hop) {
        const supId = tx.receiver;
        if (isPoolId(supId) || !states[supId] || states[supId].insufficientData) return;
        const qPay = commercialExposure(tx);
        const sup = states[supId];
        const supBaseRev = (entityById[supId]?.financials?.["2026Q3"]?.revenue) || (sup.revenue + 1);
        const preCommercialRevenue = sup.revenue + (sup.commercialRevenueLoss ?? 0);
        const macroScale = Math.min(1, preCommercialRevenue / Math.max(1, supBaseRev));
        const prior = commercialLosses.get(tx.id);
        const openingLoss = prior?.originalLoss ?? money(qPay * defaultHaircut * macroScale);
        const relapsed = hop > 0 && prior && ["Restored", "Partially restored"].includes(prior.status);
        const firstLoss = !prior || relapsed;
        if (firstLoss) {
          commercialLosses.set(tx.id, { originalLoss: openingLoss, status: "Default interruption", restoreFraction: 0 });
          commercialEvents.push({ quarter: q, txId: tx.id, payer: defId, kind: relapsed ? "Second default" : "Customer default",
            originalLoss: openingLoss });
        }
        const relationship = commercialLosses.get(tx.id);
        const contractualRunRateLoss = money(relationship.originalLoss * (1 - relationship.restoreFraction));
        const grossLoss = Math.min(sup.revenue, contractualRunRateLoss);
        const loss = money(Math.max(0, grossLoss - (round5.lifecycle ? crisisCutByTransaction[tx.id] ?? 0 : 0)));
        if (loss > 0) {
          sup.commercialRevenueLoss = money((sup.commercialRevenueLoss ?? 0) + loss);
          sup.lostReceipts = Number((sup.lostReceipts + loss).toFixed(4));
          sup.revenue = Number(Math.max(0, sup.revenue - loss).toFixed(4));
          applyCashDelta(supId, -(loss * sup.grossMargin * sup.cashConv), 0);
          if (entityById[supId]?.isCloudOrNeocloud) {
            cloudRevLossThisQ[supId] = (cloudRevLossThisQ[supId] || 0) + loss;
          }
          if (tx.type === "GPU / Server Purchase") {
            directHwCutByCloudThisQ[defId] = (directHwCutByCloudThisQ[defId] || 0) + loss;
          }
          // Layer 1 (Direct Financial): One-Time AR Bad-Debt Write-Off with AR balance decrement
          const arKey = `${defId}->${supId}`;
          if (firstLoss && sup.ar > 0 && entityById[supId]?.isHardwareSupplier && !arWrittenOffPairs.has(arKey) &&
              !(round5.lifecycle && usesCommercialExposureProxy(tx))) {
            arWrittenOffPairs.add(arKey);
            const baseAr = sup.ar;
            const share = Math.min(0.25, Math.max(0.03, qPay / Math.max(1, sup.revenue + loss)));
            const arHit = Number((baseAr * share * lgd).toFixed(4));
            if (arHit > 0) {
              sup.arWriteOff = money((sup.arWriteOff ?? 0) + arHit);
              if (sup.ar !== null) sup.ar = Number(Math.max(0, sup.ar - arHit).toFixed(4));
              contagionLog.push({ hop, layer: "L1_FINANCIAL", from: defId, to: supId, txId: tx.id, channel: `L1 Direct Financial: AR Bad-Debt Write-Off`, impactB: arHit });
            }
          }
          evaluateDistress(supId);
          contagionLog.push({ hop, layer: "L2_COMMERCIAL", from: defId, to: supId, txId: tx.id, channel: `L2 Commercial: ${tx.type} Cut (-${Math.round(defaultHaircut * 100)}%)`,
            impactB: loss, exposureEvent: firstLoss ? "INITIAL_LOSS" : "ONGOING_REVENUE_LOSS" });
      }
      }

      for (const tx of activeTxs) {
        const relationship = commercialLosses.get(tx.id);
        if (relationship && relationship.restoreFraction < 1) applyCustomerLoss(tx, tx.payer, 0);
      }

      for (let hop = 1; hop <= 5; hop++) {
        const newDefaulters = entities
          .map(e => e.id)
          .filter(id => !isPoolId(id) && !entityById[id].lossAbsorbingInvestor && states[id].distressLevel === 3 && !propagatedDefaults.has(id));

        const newCrisisBuyers = entities
          .map(e => e.id)
          .filter(id => !isPoolId(id) && !entityById[id].lossAbsorbingInvestor && states[id].distressLevel === 2 && !propagatedCrisisCuts.has(id));

        if (newDefaulters.length === 0 && newCrisisBuyers.length === 0) break;

        // Layer 2 (Commercial): L2 Crisis Defensive Hardware Cut
        newCrisisBuyers.forEach(buyerId => {
          propagatedCrisisCuts.add(buyerId);
          activeTxs.forEach(tx => {
            if (tx.payer === buyerId && !commercialLosses.has(tx.id) && tx.type === "GPU / Server Purchase" && (!contractPolicy ||
                tx.contractTerms?.cancellationAllowed === true && contractPaymentLedger[tx.id]?.posting !== "incremental")) {
              const supId = tx.receiver;
              if (isPoolId(supId) || !states[supId] || states[supId].insufficientData) return;
              const qPay = commercialExposure(tx);
              const sup = states[supId];
              const cut = money(round5.lifecycle ? Math.min(sup.revenue, qPay * crisisCapExCut) : qPay * crisisCapExCut);
              if (cut > 0) {
                crisisCutByTransaction[tx.id] = cut;
                sup.commercialRevenueLoss = money((sup.commercialRevenueLoss ?? 0) + cut);
                sup.lostReceipts = Number((sup.lostReceipts + cut).toFixed(4));
                sup.revenue = Number(Math.max(0, sup.revenue - cut).toFixed(4));
                applyCashDelta(supId, -(cut * sup.grossMargin * sup.cashConv), 0);
                directHwCutByCloudThisQ[buyerId] = (directHwCutByCloudThisQ[buyerId] || 0) + cut;
                evaluateDistress(supId);
                contagionLog.push({ hop, layer: "L2_COMMERCIAL", from: buyerId, to: supId, txId: tx.id, channel: `L2 Commercial: Crisis Hardware Cut (-${Math.round(crisisCapExCut * 100)}%)`, impactB: cut });
              }
            }
          });
        });

        // Level 3 Defaults across Layers 1, 2, 3, and 4
        newDefaulters.forEach(defId => {
          propagatedDefaults.add(defId);

          activeTxs.forEach(tx => {
            // Layer 2 (Commercial) + Layer 1 (AR Bad-Debt): Defaulter is PAYER (Customer Defaults -> Supplier Loses Revenue & AR)
            if (tx.payer === defId && OPERATIONAL_TX_TYPES.includes(tx.type) &&
                contractPaymentLedger[tx.id]?.posting !== "incremental") {
              const relationship = commercialLosses.get(tx.id);
              if (!relationship || ((relationship.status === "Restored" || relationship.status === "Partially restored") &&
                  relationship.actionQuarter !== q && (forcedThisQuarter.has(defId) ||
                    borrowerDefaults.get(defId)?.since === q || prevStates[defId]?.distressLevel < 3))) {
                applyCustomerLoss(tx, defId, hop);
              }
            }

            // P0-4 Layer 3 (Operational Contagion): Defaulter is RECEIVER (Supplier/OEM/Cooling/DC/Power Defaults -> Downstream Customer!)
            // Covers ALL 7 service categories, including undisclosed-value contracts via operationalExposureShare
            if (tx.receiver === defId && OPERATIONAL_TX_TYPES.includes(tx.type) && commercialLosses.get(tx.id)?.status !== "Terminated") {
              const custId = tx.payer;
              if (isPoolId(custId) || !states[custId] || states[custId].insufficientData) return;
              const cust = states[custId];
              const opCat = tx.operationalCategory || tx.type;
              const operationalScenario = overrides[custId] ?? {};
              const scenarioSubstitution = operationalScenario.operationalSubstitutionAvailability;
              const subAvail = Number.isFinite(scenarioSubstitution)
                ? Math.min(1, nonnegative(scenarioSubstitution)) : tx.substitutionAvailability ?? 0.60;
              const switchWks = tx.switchingTimeWeeks ?? 12;
              const costPrem = tx.replacementCostPremium ?? 0.25;
              const disruptionMult = tx.disruptionMode === "FULL" ? 1.0 : 0.70;
              const friction = Number.isFinite(scenarioSubstitution)
                ? 1 - subAvail : Math.max(0.05, 1 - subAvail);

              // Anchor operational exposure: disclosed quarterlyPayment if > 0; else operationalExposureShare * customer CapEx/Rev
              const qPay = commercialExposure(tx);
              const opBase = qPay > 0
                ? qPay
                : Number(Math.max(0.05, ((cust.capex > 0 ? cust.capex : cust.revenue * 0.25) || 0.5) * (tx.operationalExposureShare || 0.04)).toFixed(4));

              if (operationalStartQByTx[tx.id] === undefined) {
                operationalStartQByTx[tx.id] = stepIdx;
              }

              // One-time migration / switching cost cash outflow (strictly L3_OPERATIONAL, never double-counted with L1)
              const migKey = `${defId}->${custId}:${tx.id}`;
              if (opBase > 0 && !operationalMigPairs.has(migKey)) {
                operationalMigPairs.add(migKey);
                const migCost = Number((opBase * costPrem * friction).toFixed(4));
                if (migCost > 0) {
                  cust.operationalCostHit = Number((cust.operationalCostHit + migCost).toFixed(4));
                  applyCashDelta(custId, -migCost, 0);
                  contagionLog.push({
                    hop, layer: "L3_OPERATIONAL", operationalCategory: opCat,
                    from: defId, to: custId, txId: tx.id,
                    channel: `L3 Operational (${opCat}): Switching/Migration Cost (Sub ${Math.round(subAvail * 100)}%)`,
                    migrationCashCost: migCost, impactB: migCost
                  });
                }
              }

              // Temporary revenue/capacity disruption during switching window (decays 50%/qtr, recovers after switchQuarters)
              const quartersElapsed = stepIdx - operationalStartQByTx[tx.id];
              const switchQuarters = Math.min(4, Math.max(1, Math.ceil(switchWks / 13)));
              if (opBase > 0 && quartersElapsed < switchQuarters) {
                const decay = Math.pow(0.5, quartersElapsed);
                const revDelay = Number((opBase * Math.min(1, switchWks / 13) * friction * 0.45 * disruptionMult * decay).toFixed(4));
                if (revDelay > 0) {
                  const lostCapacityRevenue = money(Math.min(cust.revenue, revDelay));
                  const recoveryRate = Math.min(1, nonnegative(operationalScenario.operationalRecoveryRate ?? 0.75));
                  const deferred = money(lostCapacityRevenue * recoveryRate);
                  const cashFactor = cust.grossMargin * cust.cashConv;
                  cust.operationalRevDelay = money(cust.operationalRevDelay + deferred);
                  cust.operationalPermanentRevenueLoss = money((cust.operationalPermanentRevenueLoss ?? 0) + lostCapacityRevenue - deferred);
                  cust.operationalCapacityRevenueImpact = money((cust.operationalCapacityRevenueImpact ?? 0) + lostCapacityRevenue);
                  cust.operationalBaselineRevenue = money((cust.operationalBaselineRevenue ?? (cust.revenue + (cust.commercialRevenueLoss ?? 0))) - (lostCapacityRevenue - deferred));
                  cust.revenue = money(cust.revenue - lostCapacityRevenue);
                  applyCashDelta(custId, -lostCapacityRevenue * cashFactor);
                  if (deferred > 0) {
                    const firstDue = operationalStartQByTx[tx.id] + switchQuarters +
                      Math.trunc(nonnegative(operationalScenario.operationalRecoveryDelayQuarters));
                    const installments = Math.min(12, Math.max(1,
                      Math.trunc(nonnegative(operationalScenario.operationalRecoveryInstallments))));
                    if (installments === 1) {
                      deferredRevenue.push({ txId: tx.id, customer: custId, originated: stepIdx,
                        due: firstDue, amount: deferred, cashFactor });
                    } else {
                      const weights = Object.fromEntries(Array.from({ length: installments }, (_, index) => [index, deferred]));
                      const amounts = allocateFunding(weights, deferred);
                      const cashAmounts = allocateFunding(weights, money(deferred * cashFactor));
                      for (const [index, amount] of Object.entries(amounts)) {
                        if (amount <= 0) continue;
                        deferredRevenue.push({ txId: tx.id, customer: custId, originated: stepIdx,
                          due: firstDue + Number(index), amount, cashFactor, cashAmount: cashAmounts[index] });
                      }
                    }
                  }
                  contagionLog.push({
                    hop, layer: "L3_OPERATIONAL", operationalCategory: opCat,
                    from: defId, to: custId, txId: tx.id,
                    channel: `L3 Operational (${opCat}): Capacity/Service Disruption (${switchWks}w switch)`,
                    deferredRevenue: deferred, permanentRevenueLoss: money(lostCapacityRevenue - deferred),
                    impactB: lostCapacityRevenue
                  });
                }
              }
              evaluateDistress(custId);
            }

            // P0-3 Layer 1 (Direct Financial): TRUE ONE-TIME Debt Credit Loss using computeTransactionEAD
            if ((tx.receiver === defId || tx.legalBorrower === defId) && DEBT_TX_TYPES.includes(tx.type)) {
              if (defaultedTxIds.has(tx.id)) return;
              const row = financingLedger[tx.id];
              // Consolidated cash services project debt, but a parent default alone does not accelerate it.
              if (tx.legalBorrower && defId !== tx.legalBorrower && !(row?.unpaidMaturityPrincipal > 0)) return;
              const lenderId = row ? row.lender : tx.payer;
              const eadInfo = row && row.endingOutstanding !== null
                ? computeTransactionEAD({ ...tx, principalOutstanding: row.endingOutstanding,
                    principalAsOfQuarter: q, remainingCommitment: row.isRevolver ? 0 : row.undrawnCommitment },
                    q, { lgd, guaranteeCallRate })
                : computeTransactionEAD(tx, q, { lgd, guaranteeCallRate });
              if (row && row.endingOutstanding !== null) {
                row.defaultExposure = eadInfo.totalEAD;
                row.defaulted = true;
                row.undrawnCommitment = 0;
              }
              const collateralRow = states[defId]?.gpuMarginByFacility?.[tx.id];
              const pricedCollateral = states[tx.receiver]?.pledgedGpuValues?.[tx.id] ?? collateralRow?.eligibleCollateralValue;
              const liquidation = { ...tx.collateralTerms, ...options.collateralTerms?.[tx.id] };
              const liquidationHaircut = Math.min(1, nonnegative(liquidation.liquidationHaircut));
              const recoveryDelayQuarters = nonnegative(liquidation.recoveryDelayQuarters);
              const recoveryDiscountRate = nonnegative(liquidation.recoveryDiscountRate);
              const netSaleValue = pricedCollateral == null ? null : pricedCollateral * (1 - liquidationHaircut);
              const collateralValue = netSaleValue == null ? null :
                netSaleValue / (1 + recoveryDiscountRate) ** (recoveryDelayQuarters / 4) + (collateralRow?.postedCash ?? 0);
              const collateralRecovery = collateralValue == null ? null :
                money(Math.min(eadInfo.fundedEAD, collateralValue));
              const cLoss = collateralRecovery == null ? eadInfo.creditLossAtDefault :
                money((eadInfo.totalEAD - collateralRecovery) * eadInfo.lgd);
              if (cLoss > 0 || collateralRecovery > 0 || (useAudit4Contracts && eadInfo.totalEAD > 0)) {
                defaultedTxIds.add(tx.id);
                cumCreditLossByTx[tx.id] = cLoss;
                creditEvents.push({
                  defaultEventId: `DEF-${q}-${tx.id}`,
                  quarter: q,
                  txId: tx.id,
                  borrower: tx.legalBorrower ?? defId,
                  lender: lenderId,
                  type: tx.type,
                  fundedEAD: eadInfo.fundedEAD,
                  undrawnEAD: eadInfo.undrawnEAD,
                  undrawnCommitment: eadInfo.undrawnCommitment,
                  exposureCoverage: eadInfo.exposureCoverage,
                  guaranteeEAD: 0,
                  totalEAD: eadInfo.totalEAD,
                  lgd: eadInfo.lgd,
                  recognizedLoss: cLoss,
                  collateralRecovery,
                  ...(netSaleValue != null && recoveryDelayQuarters > 0 ? {
                    collateralRecoveryAssumption: { netSaleValue: money(netSaleValue), recoveryDelayQuarters,
                      annualDiscountRate: recoveryDiscountRate }
                  } : {}),
                  expectedRecovery: Number((eadInfo.totalEAD - cLoss).toFixed(4)),
                  remainingExposure: 0,
                  eadBasis: eadInfo.eadBasis
                });
                if (cLoss === 0 && !(collateralRecovery > 0)) return;
                if (states[lenderId]) {
                  states[lenderId].creditLoss = money(states[lenderId].creditLoss + cLoss);
                  evaluateDistress(lenderId);
                }
                contagionLog.push({
                  hop, layer: "L1_FINANCIAL", from: defId, to: lenderId ?? null, txId: tx.id,
                  channel: `L1 Direct Financial: ${tx.type} Credit Loss (EAD $${eadInfo.totalEAD.toFixed(2)}B with ${Math.round(eadInfo.lgd * 100)}% residual LGD)`,
                  impactB: cLoss
                });
              }
            }

            // P0-5 Layer 1 (Direct Financial): Dynamic Phased Guarantee Call (fires ONCE when active!)
            if (tx.receiver === defId && tx.type === "Loan Guarantee" && !tx.residualSupportTerms) {
              const scenario = guaranteeLedger[tx.id];
              if (!scenario?.projects && defaultedTxIds.has(tx.id)) return;
              const guarId = tx.payer;
              if (isPoolId(guarId) || !states[guarId] || states[guarId].insufficientData) return;
              const eligibleProjects = scenario?.projects?.filter(project => project.calledGuarantee === 0);
              const exposure = eligibleProjects
                ? money(eligibleProjects.reduce((sum, project) => sum + project.remainingGuaranteeLiability, 0)) : undefined;
              const projectClaims = eligibleProjects?.some(project => project.replacementLeaseOrSaleProceeds != null)
                ? Object.fromEntries(eligibleProjects.map(project => [project.projectIndex,
                  project.replacementLeaseOrSaleProceeds == null
                    ? project.remainingGuaranteeLiability * guaranteeCallRate
                    : Math.max(0, project.remainingGuaranteeLiability - project.replacementLeaseOrSaleProceeds)]))
                : null;
              const eadInfo = exposure === undefined
                ? computeTransactionEAD(tx, q, { lgd, guaranteeCallRate })
                : { guaranteeEAD: exposure, totalEAD: exposure, lgd: guaranteeCallRate,
                    creditLossAtDefault: money(projectClaims
                      ? Object.values(projectClaims).reduce((sum, claim) => sum + claim, 0)
                      : exposure * guaranteeCallRate),
                    eadBasis: projectClaims ? "Project phase scenario with assumed recovery" : "Project phase scenario" };
              const callAmt = eligibleProjects
                ? money(Math.min(eadInfo.creditLossAtDefault, Math.max(0, scenario.disclosedMaximum - scenario.calledGuarantee)))
                : eadInfo.creditLossAtDefault;
              if (callAmt > 0) {
                if (eligibleProjects) {
                  const allocation = allocateFunding(projectClaims ?? Object.fromEntries(eligibleProjects.map(project =>
                    [project.projectIndex, project.remainingGuaranteeLiability])), callAmt);
                  for (const project of eligibleProjects) {
                    project.calledThisQuarter = allocation[project.projectIndex];
                    if (!project.calledThisQuarter) continue;
                    project.calledGuarantee = sbEnergyCalls[project.projectIndex] = project.calledThisQuarter;
                    project.remainingGuaranteeLiability = money(project.remainingGuaranteeLiability - project.calledThisQuarter);
                  }
                  scenario.remainingGuaranteeLiability = money(scenario.projects.reduce((sum, row) =>
                    sum + row.remainingGuaranteeLiability, 0));
                } else {
                  defaultedTxIds.add(tx.id);
                }
                cumCreditLossByTx[tx.id] = money((cumCreditLossByTx[tx.id] ?? 0) + callAmt);
                creditEvents.push({
                  defaultEventId: `GUAR-${q}-${tx.id}`,
                  projectCalls: eligibleProjects?.filter(project => project.calledThisQuarter > 0)
                    .map(project => ({ projectIndex: project.projectIndex, amount: project.calledThisQuarter })) ?? null,
                  quarter: q,
                  txId: tx.id,
                  borrower: defId,
                  lender: guarId,
                  type: tx.type,
                  fundedEAD: 0,
                  undrawnEAD: 0,
                  guaranteeEAD: eadInfo.guaranteeEAD,
                  totalEAD: eadInfo.totalEAD,
                  lgd: eadInfo.lgd,
                  recognizedLoss: callAmt,
                  expectedRecovery: Number((eadInfo.guaranteeEAD - callAmt).toFixed(4)),
                  remainingExposure: 0,
                  eadBasis: eadInfo.eadBasis
                });
                states[guarId].creditLoss = Number((states[guarId].creditLoss + callAmt).toFixed(4));
                if (eligibleProjects && sbEnergySettlementLag > 0) {
                  const settlementIndex = parseQuarterNumber(q) + sbEnergySettlementLag;
                  const settlementQuarter = Math.floor(settlementIndex / 4) + "Q" + (settlementIndex % 4 + 1);
                  const amount = sbEnergySettlementQueue.get(settlementQuarter)?.amount ?? 0;
                  sbEnergySettlementQueue.set(settlementQuarter, { guarantor: guarId, amount: money(amount + callAmt) });
                  creditEvents.at(-1).scenarioCashSettlementQuarter = settlementQuarter;
                } else {
                  if (eligibleProjects) {
                    settleSbEnergyGuarantee(guarId, callAmt);
                    scenario.cashSettledThisQuarter = money(scenario.cashSettledThisQuarter + callAmt);
                    creditEvents.at(-1).scenarioCashSettlementQuarter = q;
                  } else {
                    applyCashDelta(guarId, -callAmt, 0);
                  }
                }
                evaluateDistress(guarId);
                contagionLog.push({
                  hop, layer: "L1_FINANCIAL", from: defId, to: guarId, txId: tx.id,
                  channel: `L1 Direct Financial: Guarantee Call (Active Exposure $${eadInfo.guaranteeEAD.toFixed(2)}B x ${Math.round(eadInfo.lgd * 100)}%)`,
                  impactB: callAmt
                });
              }
            }

            // Layer 1 (Direct Financial): Non-Cash Equity Impairment (One-Time)
            if (tx.receiver === defId && tx.type === "Equity Investment" && !equityImpairedTxIds.has(tx.id)) {
              const invId = tx.payer;
              if (!isPoolId(invId) && states[invId]) {
                const eqAmt = nonnegative(tx.amountDrawn);
                if (eqAmt > 0) {
                  equityImpairedTxIds.add(tx.id);
                  const imp = Number((eqAmt * 0.80).toFixed(4));
                  states[invId].equityImpairment = Number((states[invId].equityImpairment + imp).toFixed(4));
                  contagionLog.push({ hop, layer: "L1_FINANCIAL", from: defId, to: invId, txId: tx.id, channel: `L1 Direct Financial: Non-Cash Equity Impairment`, impactB: imp });
                }
              }
            }
          });

          // P1-2 Layer 4 (Secondary Market Contagion):
          // Default of a leveraged AI infra/lab/cloud issuer widens secondary spreads for leveraged peers
          // (bounded +100 bps next-quarter refinancing spread, zero double-counting of L1/L2/L3 losses)
          if (enableSecondaryContagion) {
            const defEnt = entityById[defId];
            entities.forEach(peer => {
              if (peer.id === defId || peer.isOcean || peer.lossAbsorbingInvestor) return;
              const pair = defId + "->" + peer.id;
              if (secondaryPairs.has(pair)) return;
              const pst = states[peer.id];
              if (!pst || pst.insufficientData || pst.debt <= 1.0) return;
              const defGroup = creditPeerGroup(defEnt);
              const sameTier = defGroup !== null && defGroup === creditPeerGroup(peer);
              const peerLiq = Math.max(0.5, (pst.cash || 0) + (pst.undrawnCredit || 0));
              const highLeverage = (pst.debt / peerLiq) >= 1.5;
              if (sameTier && highLeverage) {
                secondaryPairs.add(pair);
                const priorBps = secondarySpreadBpsById[peer.id] ?? 0;
                const spreadWideningBps = Math.min(100, 250 - priorBps);
                secondarySpreadBpsById[peer.id] = Math.min(250, priorBps + spreadWideningBps);
                pst.secondaryClosingSpreadBps = secondarySpreadBpsById[peer.id];
                const exposedPrincipal = pst.secondaryFloatingPrincipal;
                const quarterlySpreadCost = money(exposedPrincipal * spreadWideningBps / 40000);
                if (quarterlySpreadCost > 0) {
                  pst.secondaryFinancingHit = Number((pst.secondaryFinancingHit + quarterlySpreadCost).toFixed(4));
                  pst.interestExp = money(pst.interestExp + quarterlySpreadCost);
                  applyCashDelta(peer.id, -quarterlySpreadCost, 0);
                  evaluateDistress(peer.id);
                }
                if (spreadWideningBps > 0) {
                  contagionLog.push({
                    hop: Math.min(5, hop + 1),
                    layer: "L4_SECONDARY",
                    from: defId,
                    to: peer.id,
                    txId: "L4_SPREAD",
                    channel: `L4 Secondary Contagion: Peer Credit Spread Widening (+${spreadWideningBps} bps)`,
                    impactB: quarterlySpreadCost,
                    spreadWideningBps, floatingPrincipal: exposedPrincipal
                  });
                }
              }
            });
          }
        });

        // Layer 2 (Commercial): Deduplicated Induced Cloud CapEx Contraction -> Upstream Hardware Demand Shock
        const netIncrementalHwShock = Object.entries(cloudRevLossThisQ).reduce((acc, [cloudId, lostRev]) => {
          const cst = states[cloudId];
          if (!cst || cst.insufficientData || lostRev <= 0 || cst.inducedCapexCut > 0) return acc;
          const cuttable = cst.capexComposition?.remainingDiscretionary ?? 0;
          const cut = Number(Math.min(cuttable * maxCapexCutShare, lostRev * capexElasticity).toFixed(4));
          if (cut > 0) {
            cst.inducedCapexCut = cut;
            applyCashDelta(cloudId, 0, -cut);
            evaluateDistress(cloudId);
            const rawHwPortion = cut * gpuShareOfAiCapex;
            const alreadyDirect = directHwCutByCloudThisQ[cloudId] || 0;
            const netHw = Math.max(0, rawHwPortion - alreadyDirect);
            return acc + netHw;
          }
          return acc;
        }, 0);

        if (netIncrementalHwShock > 0) {
          entities.filter(e => e.isHardwareSupplier && e.hardwareSupplyShare > 0).forEach(hw => {
            const hst = states[hw.id];
            if (!hst || hst.insufficientData) return;
            const revHit = money(Math.min(hst.revenue, netIncrementalHwShock * hw.hardwareSupplyShare));
            if (revHit > 0) {
              const prevHwRev = Math.max(1, hst.revenue);
              hst.lostReceipts = Number((hst.lostReceipts + revHit).toFixed(4));
              hst.revenue = money(Math.max(0, hst.revenue - revHit));
              hst.commercialRevenueLoss = money((hst.commercialRevenueLoss ?? 0) + revHit);
              applyCashDelta(hw.id, -(revHit * hst.grossMargin * hst.cashConv), 0);


              const pctHit = revHit / prevHwRev;
              nextQGrowthPenalty[hw.id] = Math.max(-0.25, (nextQGrowthPenalty[hw.id] || 0) - pctHit * 0.85);

              evaluateDistress(hw.id);
              contagionLog.push({ hop: Math.min(5, hop + 1), layer: "L2_COMMERCIAL", from: "CLOUD_CAPEX_CUT", to: hw.id, txId: "A3_CAPEX", channel: `L2 Commercial: Induced Cloud CapEx Cut (Net of A1)`, impactB: revHit });
            }
          });
        }
      }

      const operationalRecoverySchedule = {};
      const operationalRevenueLedger = deferredRevenue.map(entry => {
        const customer = states[entry.customer];
        const canRecover = entry.due <= stepIdx && customer && !customer.insufficientData;
        const recovered = canRecover ? entry.amount : 0;
        const cashRecovered = canRecover ? entry.cashAmount ?? money(recovered * entry.cashFactor) : 0;
        if (canRecover) {
          customer.operationalRecoveryRevenue = money((customer.operationalRecoveryRevenue ?? 0) + recovered);
          customer.operationalRecoveryCash = money((customer.operationalRecoveryCash ?? 0) + cashRecovered);
          customer.operationalBaselineRevenue ??= customer.revenue + (customer.commercialRevenueLoss ?? 0);
          customer.revenue = money(customer.revenue + recovered);
          applyCashDelta(entry.customer, entry.cashAmount ?? recovered * entry.cashFactor);
          evaluateDistress(entry.customer);
          entry.settled = true;
        }
        const due = parseQuarterNumber(QUARTER_PARTIAL) + entry.due;
        const dueQuarter = `${Math.floor(due / 4)}Q${due % 4 + 1}`;
        if (!entry.settled) {
          const byQuarter = operationalRecoverySchedule[entry.customer] ??= {};
          const pending = byQuarter[dueQuarter] ??= { revenue: 0, cash: 0 };
          pending.revenue = money(pending.revenue + entry.amount);
          pending.cash = money(pending.cash + (entry.cashAmount ?? money(entry.amount * entry.cashFactor)));
        }
        return { txId: entry.txId, customer: entry.customer, originQuarter: forwardQs[entry.originated],
          dueQuarter,
          beginning: entry.originated === stepIdx ? 0 : entry.amount,
          added: entry.originated === stepIdx ? entry.amount : 0,
          recovered, cashRecovered, ending: money(entry.amount - recovered), dataType: "Forecast" };
      });
      deferredRevenue = deferredRevenue.filter(entry => !entry.settled);
      for (const settle of pendingRollovers.values()) settle();
      const lenderLedger = {};
      const lenderTotals = {};
      const interestSettlements = {};
      for (const [borrower, rows] of Object.entries(facilityByBorrower)) {
        const borrowerDefault = borrowerDefaults.get(borrower);
        const newLiquidityDefault = borrowerDefault?.kind === "Simulated liquidity default" &&
          borrowerDefault.since === q;
        const paysCurrentInterest = row => !row.defaulted ||
          (newLiquidityDefault && !facilityBalances[row.txId]?.defaulted);
        const scheduled = Object.fromEntries(rows.filter(paysCurrentInterest)
          .map(row => [row.txId, nonnegative(row.accruedInterest)]));
        const scheduledTotal = Object.values(scheduled).reduce((sum, amount) => sum + amount, 0);
        const onNonaccrual = rows.filter(row => !paysCurrentInterest(row))
          .reduce((sum, row) => sum + nonnegative(row.accruedInterest), 0);
        const shortfall = Math.max(0, -(states[borrower]?.cash ?? 0) - onNonaccrual);
        Object.assign(interestSettlements, allocateFunding(scheduled, scheduledTotal - shortfall));
      }
      for (const row of Object.values(financingLedger)) {
        const tx = txById.get(row.txId);
        const lender = tx?.fundingSource ?? row.lender;
        if (!Number.isFinite(row.endingOutstanding)) continue;
        const previous = lenderFacilityStates.get(row.txId);
        const defaultEvent = creditEvents.find(event => event.quarter === q && event.txId === row.txId);
        const openingAllowance = previous?.closingAllowance ?? 0;
        const impairment = defaultEvent ? Math.min(row.endingOutstanding, nonnegative(defaultEvent.recognizedLoss)) : 0;
        const cashPrincipal = nonnegative(row.principalRepayment);
        const cashRecovery = money(Math.max(0, (row.workoutRecoveredPrincipal ?? 0) - (previous?.cumulativeRecovery ?? 0)));
        const writeOff = money(Math.max(0, (row.writtenOffPrincipal ?? 0) - (previous?.cumulativeWriteOff ?? 0)));
        const closingAllowance = money(Math.max(0, Math.min(row.endingOutstanding,
          openingAllowance + impairment - writeOff)));
        const accruedInterest = nonnegative(row.accruedInterest);
        const interestReceived = interestSettlements[row.txId] ?? 0;
        const openingInterestReceivable = previous?.closingInterestReceivable ?? 0;
        const interestArrearsReceived = row.interestArrearsReceived ?? 0;
        const closingInterestReceivable = money(openingInterestReceivable + accruedInterest - interestReceived - interestArrearsReceived);
        if (states[row.borrower] && !states[row.borrower].insufficientData) {
          const borrower = states[row.borrower];
          borrower.interestPayable = money((borrower.interestPayable ?? 0) + closingInterestReceivable);
          borrower.interestArrearsCashPaid = money((borrower.interestArrearsCashPaid ?? 0) + interestArrearsReceived);
        }
        if (accruedInterest > interestReceived && states[row.borrower] && !states[row.borrower].insufficientData) {
          const unpaid = money(accruedInterest - interestReceived);
          const borrower = states[row.borrower];
          borrower.unpaidInterestThisQuarter = money((borrower.unpaidInterestThisQuarter ?? 0) + unpaid);
          applyCashDelta(row.borrower, unpaid);
        }
        const cashShortfall = money((row.unpaidMaturityPrincipal ?? 0) + accruedInterest - interestReceived);
        const netLoanAsset = money(row.endingOutstanding - closingAllowance);
        const allowanceRelease = money(Math.max(0, openingAllowance + impairment - writeOff - closingAllowance));
        const uncoveredWriteOff = money(Math.max(0, writeOff - openingAllowance - impairment));
        const earningsImpact = money(interestReceived + interestArrearsReceived - impairment - uncoveredWriteOff + allowanceRelease);
        const record = { lender, borrower: row.legalBorrower ?? row.borrower, openingFundedExposure: row.beginningOutstanding,
          draws: row.newDrawdown, principalReceived: cashPrincipal, interestReceived, accruedUnpaidInterest: money(accruedInterest - interestReceived),
          cumulativeUnpaidInterest: money((previous?.cumulativeUnpaidInterest ?? 0) + accruedInterest - interestReceived),
          openingInterestReceivable, interestArrearsReceived, closingInterestReceivable,
          cashShortfall, defaultedPrincipal: row.defaulted ? row.endingOutstanding : 0, expectedRecovery: row.defaulted ? netLoanAsset : null,
          realizedRecovery: cashRecovery, creditImpairment: impairment, writeOff, openingAllowance, closingAllowance,
          closingGrossExposure: row.endingOutstanding, remainingEad: row.endingOutstanding, netLoanAsset,
          earningsImpact, capitalImpact: money(-impairment - uncoveredWriteOff + allowanceRelease),
          cumulativeRecovery: row.workoutRecoveredPrincipal ?? 0, cumulativeWriteOff: row.writtenOffPrincipal ?? 0 };
        lenderFacilityStates.set(row.txId, record);
        lenderLedger[row.txId] = record;
        if (!lender) continue;
        const totals = lenderTotals[lender] ??= { fundedLoanAssets: 0, allowance: 0, principalReceived: 0, interestReceived: 0,
          realizedRecovery: 0, impairment: 0, writeOff: 0, earningsImpact: 0, capitalImpact: 0 };
        totals.fundedLoanAssets = money(totals.fundedLoanAssets + netLoanAsset);
        totals.allowance = money(totals.allowance + closingAllowance);
        totals.principalReceived = money(totals.principalReceived + cashPrincipal);
        totals.interestReceived = money(totals.interestReceived + interestReceived + interestArrearsReceived);
        totals.realizedRecovery = money(totals.realizedRecovery + cashRecovery);
        totals.impairment = money(totals.impairment + impairment);
        totals.writeOff = money(totals.writeOff + writeOff);
        totals.earningsImpact = money(totals.earningsImpact + earningsImpact);
        totals.capitalImpact = money(totals.capitalImpact + record.capitalImpact);
      }
      const modeledReplacements = refinancingOriginations.reduce((sum, row) => sum + (row.replacementTxId ? row.newDrawdown : 0), 0);
      unattributedPoolAssets = money(unattributedPoolAssets + oceanUsedThisQ - modeledReplacements);
      const receivableLedger = {};
      for (const entity of entities) {
        const st = states[entity.id];
        if (!st || st.insufficientData || !Number.isFinite(st.ar)) continue;
        const prior = prevStates[entity.id];
        const opening = nonnegative(prior?.ar ?? st.ar + (st.arWriteOff ?? 0));
        const action = options.receivableCashFlows?.[entity.id]?.[q] ?? {};
        const creditSales = nonnegative(action.creditSales);
        const impairment = money(Math.min(nonnegative(action.impairment), opening + creditSales));
        const openingAllowance = nonnegative(prior?.receivableAllowance);
        const writeOff = money(Math.min(opening + creditSales, nonnegative(action.writeOff) + (st.arWriteOff ?? 0)));
        const collections = money(Math.min(opening + creditSales - writeOff, nonnegative(action.collections)));
        const cumulativeWriteOff = money((prior?.cumulativeArWriteOff ?? 0) + writeOff);
        const openingRecovered = nonnegative(prior?.cumulativeArRecoveries);
        const recoveries = money(Math.min(cumulativeWriteOff - openingRecovered, nonnegative(action.recoveries)));
        const closing = money(opening + creditSales - collections - writeOff);
        const allowance = money(Math.max(0, Math.min(closing, openingAllowance + impairment - writeOff)));
        st.ar = closing;
        st.receivableAllowance = allowance;
        st.cumulativeArWriteOff = cumulativeWriteOff;
        st.cumulativeArRecoveries = money(openingRecovered + recoveries);
        // Historic calibrated OCF already includes ordinary collections. Only incremental scenario receipts enter cash.
        const incrementalCash = money((action.incrementalCollections === true ? collections : 0) + recoveries);
        if (incrementalCash) applyCashDelta(entity.id, incrementalCash);
        receivableLedger[entity.id] = { opening, creditSales, collections, overdue: action.overdue ?? null, impairment,
          writeOff, recoveries, closing, closingAllowance: allowance, netReceivables: money(closing - allowance), incrementalCash };
      }
      for (const [id, totals] of Object.entries(lenderTotals)) {
        const st = states[id];
        if (!st) continue;
        const prior = prevStates[id]?.lenderPosition;
        st.lenderPosition = { ...totals,
          cumulativeCashCollections: money((prior?.cumulativeCashCollections ?? 0) + totals.principalReceived + totals.interestReceived),
          cumulativeEarningsImpact: money((prior?.cumulativeEarningsImpact ?? 0) + totals.earningsImpact),
          cumulativeCapitalImpact: money((prior?.cumulativeCapitalImpact ?? 0) + totals.capitalImpact) };
      }
      oceanCumulativeDraws = money(oceanCumulativeDraws + oceanUsedThisQ + privateFacilityDraws);
      const privateRepayments = money(Object.values(financingLedger).reduce((sum, row) =>
        sum + ((txById.get(row.txId)?.fundingSource ?? row.lender) === poolLender ? row.principalRepayment : 0), 0));
      oceanCumulativeRepayments = money(oceanCumulativeRepayments + privateRepayments);
      const privateInterest = lenderTotals[poolLender]?.interestReceived ?? 0;
      oceanCumulativeInterest = money(oceanCumulativeInterest + privateInterest);
      oceanFundingRemaining = money(oceanFundingRemaining + privateRepayments + privateInterest);
      const trackedPrivateAssets = lenderTotals[poolLender]?.fundedLoanAssets ?? 0;
      const modeledNav = money(oceanFundingRemaining + trackedPrivateAssets + unattributedPoolAssets);
      // A scenario loss budget can impose a tighter origination limit than available cash.
      oceanCumulativeCapitalImpact = money(oceanCumulativeCapitalImpact + (lenderTotals[poolLender]?.capitalImpact ?? 0));
      privateCapitalHeadroom = Number.isFinite(originationCapitalBudget)
        ? money(Math.max(0, originationCapitalBudget - Math.max(0, -oceanCumulativeCapitalImpact) -
          Math.max(0, oceanCumulativeDraws - oceanCumulativeRepayments)))
        : Infinity;
      if (states[poolLender]) {
        states[poolLender].cash = oceanFundingRemaining;
        states[poolLender].undrawnCredit = money(Math.max(0,
          Math.min(oceanFundingRemaining - privateReserve(), privateCapitalHeadroom)));
        states[poolLender].modeledNav = modeledNav;
      }
      for (const row of Object.values(financingLedger)) {
        if (row.endingOutstanding === null) continue;
        const prior = facilityBalances[row.txId]?.forecastPrincipalMovements;
        row.forecastPrincipalMovements = {
          openingPrincipal: prior?.openingPrincipal ?? row.beginningOutstanding,
          cumulativeDrawdown: money((prior?.cumulativeDrawdown ?? 0) + row.newDrawdown),
          cumulativeRepayment: money((prior?.cumulativeRepayment ?? 0) + row.principalRepayment),
          cumulativeNonCashConversion: money((prior?.cumulativeNonCashConversion ?? 0) + (row.nonCashConversion ?? 0))
        };
        facilityBalances[row.txId] = row;
      }
      for (const [id, guarantee] of Object.entries(guaranteeLedger)) {
        guarantee.calledGuarantee = cumCreditLossByTx[id] ?? 0;
        if (!guarantee.projects && guarantee.customerLeaseDefault === undefined) {
          guarantee.remainingGuaranteeLiability = guarantee.effectiveExposure == null ? null
            : money(Math.max(0, guarantee.effectiveExposure - guarantee.calledGuarantee));
        }
        if (id === "TX11" && guarantee.projects) {
          guarantee.cashSettlementPending = money([...sbEnergySettlementQueue.values()]
            .reduce((sum, settlement) => sum + settlement.amount, 0));
          guarantee.cashSettledCumulative = money(guarantee.calledGuarantee - guarantee.cashSettlementPending);
        }
      }

      entities.forEach(e => {
        const state = states[e.id];
        if (state.commercialRevenueLoss > 0) {
          state.commercialNeutralRevenue = money(state.operationalBaselineRevenue ??
            (state.revenue + state.commercialRevenueLoss));
        }
        if (!state.insufficientData && Number.isFinite(state.cash) && Number.isFinite(state.fcf)) {
          const minimumCash = overrides[e.id]?.minCash ?? e.defaults?.minCash ?? 1;
          const burn = Math.max(0, -state.fcf);
          state.quarterlyCashBurn = burn;
          state.monthlyCashBurn = money(burn / 3);
          state.availableLiquidity = money(Math.max(0, state.cash + (state.undrawnCredit ?? 0)));
          state.cashOnHand = money(Math.max(0, state.cash));
          state.unfundedCashDeficit = money(Math.max(0, -state.cash));
          if (state.distressLevel === 3 && state.unpaidInterestThisQuarter > 0 &&
            state.defaultCause?.startsWith("Liquidity Exhausted")) {
            state.defaultCause = `Modeled Interest Payment Shortfall (${state.unpaidInterestThisQuarter.toFixed(2)}B unpaid)`;
          }
          state.undrawnCommittedFacilities = money(state.undrawnCredit ?? 0);
          state.unfundedMaturityObligations = money(state.unpaidMaturityPrincipal ?? 0);
          state.grossCashShortfall = money(Math.max(0, minimumCash - state.cash + state.unfundedMaturityObligations));
          state.netFundingRequirement = money(Math.max(0, state.grossCashShortfall - state.undrawnCommittedFacilities));
          state.requiredFinancing = state.netFundingRequirement;
          const newFinancing = (state.newDebt ?? 0) + (state.rcfDraw ?? 0) + (state.equityInflow ?? 0);
          if (state.financingCashSources) {
            state.financingCashSources.rcfDraw = state.rcfDraw ?? 0;
            state.totalFinancingCashInflow = money(newFinancing);
          }
          const leaseInterest = (state.recognizedFinanceLease?.interest ?? 0) + (state.leaseSchedule?.financeInterest ?? 0);
          const obligations = (state.principalRepay ?? 0) + (state.unpaidMaturityPrincipal ?? 0) + (state.interestExp ?? 0) + (state.leasePrincipal ?? 0) + leaseInterest;
          if (useAudit4Contracts) state.auditedFixedCashObligations = money(obligations +
            (state.computePay ?? 0) + (state.leaseSchedule?.ocfCashPayment ?? 0) -
            (state.leaseSchedule?.financeInterest ?? 0));
          const cashInterest = Math.max(0, (state.interestExp ?? 0) - (state.unpaidInterestThisQuarter ?? 0)) + leaseInterest +
            (state.interestArrearsCashPaid ?? 0);
          const cashBeforeDebtService = state.ocf + cashInterest;
          state.debtServiceCoverage = obligations > 0 ? money(cashBeforeDebtService / obligations) : null;
          state.cashInterestPaid = money(cashInterest);
          state.cashInterestCoverage = cashInterest > 0 ? money(cashBeforeDebtService / cashInterest) : null;
          const cashUses = burn + (state.principalRepay ?? 0) + (state.leasePrincipal ?? 0) + (state.gpuMarginCall ?? 0) + (state.unallocatedGuaranteeCashPaid ?? 0) + (state.projectGuaranteeCashPaid ?? 0);
          state.financingDependency = cashUses > 0 ? money(newFinancing / cashUses) : null;
          state.revenueGrowth = state.priorQuarterRevenue > 0 ? money(state.revenue / state.priorQuarterRevenue - 1) : null;
          state.cashRunwayMonths = burn > 0 ? money(3 * Math.max(0, state.cash - minimumCash) / burn) : null;
          state.fundingGap = state.grossCashShortfall;
          const summary = scenarioSummary[e.id] ??= { defaultQuarter: null, breakEvenQuarter: null };
          if (state.distressLevel === 3) summary.defaultQuarter ??= q;
          if (state.fcf >= 0) summary.breakEvenQuarter ??= q;
        }
        const frag = computeFragilityScore(e, states[e.id], ocean, visibleTxs);
        states[e.id].fragilityScore = frag.score;
        states[e.id].fragilityDrivers = frag.drivers;
      });

      const debtReconciliation = {};
      for (const entity of entities) {
        const state = states[entity.id];
        if (!Number.isFinite(state.debt) || entity.isOcean || state.insufficientData) continue;
        const rows = facilityByBorrower[entity.id] ?? [];
        const namedRevolverPrincipal = money(rows.filter(row => row.isRevolver)
          .reduce((sum, row) => sum + row.endingOutstanding, 0));
        const namedTermPrincipal = money(rows.filter(row => !row.isRevolver)
          .reduce((sum, row) => sum + row.endingOutstanding, 0));
        const unattributedDebt = money(state.debt - namedRevolverPrincipal - namedTermPrincipal);
        debtReconciliation[entity.id] = {
          modeledDebt: state.debt, namedRevolverPrincipal, namedTermPrincipal, unattributedDebt,
          coverage: unattributedDebt < 0 ? "Overallocated: review debt classification"
            : unattributedDebt > 0 ? "Partial instrument coverage" : "Reconciled"
        };
      }
      const projectDebtReconciliation = Object.fromEntries([...consolidatedParents].map(([project, parent]) => {
        const facilities = Object.values(financingLedger).filter(row => row.legalBorrower === project);
        const fundedBalances = facilities.map(row => row.endingOutstanding);
        const fundedPrincipal = fundedBalances.length && fundedBalances.every(Number.isFinite)
          ? money(fundedBalances.reduce((sum, balance) => sum + balance, 0)) : null;
        return [project, { project, parent, fundedPrincipal,
          parentConsolidatedModeledDebt: states[parent]?.debt ?? null,
          facilities: facilities.map(row => row.txId) }];
      }));
      timeline[q] = { quarter: q, status, entities: states, contagionLog, financingLedger, refinancingOriginations, guaranteeLedger, debtReconciliation, operationalRevenueLedger, operationalRecoverySchedule, commercialExposureBasis,
        lenderLedger, lenderTotals, receivableLedger, projectDebtReconciliation,
        scenarioFundingPools: {
          PRIVATE_CREDIT_OCEAN: { openingCapacity: oceanOpeningCapacity, issuanceThisQuarter: money(oceanUsedThisQ),
            committedDrawsThisQuarter: privateFacilityDraws, repaymentsThisQuarter: privateRepayments,
            interestReceivedThisQuarter: privateInterest, trackedFundedLoanAssets: trackedPrivateAssets,
            unattributedPoolAssets, modeledNav, loanAllowance: lenderTotals[poolLender]?.allowance ?? 0,
            cumulativeDrawdowns: oceanCumulativeDraws, cumulativeRepayments: oceanCumulativeRepayments, cumulativeInterest: oceanCumulativeInterest,
            reservedUndrawn: money(privateReserve()), remainingScenarioCapacity: oceanFundingRemaining,
            originationCapitalHeadroom: Number.isFinite(privateCapitalHeadroom) ? privateCapitalHeadroom : null,
            availableForNewIssuance: money(Math.max(0, Math.min(oceanFundingRemaining - privateReserve(), privateCapitalHeadroom))) },
          EXTERNAL_EQUITY_POOL: { remainingScenarioCapacity: equityFundingRemaining }
        },
        commercialRelationships: Object.fromEntries([...commercialLosses].map(([id, relationship]) =>
          [id, { ...relationship, expired: !isTransactionActive(txById.get(id), q, lifecycle),
            contractualArrears: contractBalances.get(id)?.unpaidObligations ?? null }])),
        ...(contractPolicy ? { contractPaymentLedger } : {}) };
      prevStates = states;
    });

    const parentSpvReconciliation = reconcileParentSpvDebt(entities, originalTransactions);
    const riskRanking = rankContractRisk(entities, timeline, forwardQs, scenarioSummary, overrides);
    const openingQuarter = QUARTER_PARTIAL;
    const openingAnchor = "2026Q3";
    const anchorCoverage = Object.fromEntries(entities.map(entity => {
      const observation = entity.financials?.[openingAnchor];
      const periodEnd = observation?.periodEnd ?? null;
      const disclosedDate = observation?.disclosedDate ?? null;
      return [entity.id, { periodEnd, disclosedDate, evidenceStatus: observation?.dataType ?? "Unavailable",
        calendarOffsetDays: periodEnd ? Math.round((Date.parse(periodEnd) - Date.parse(quarterEndDate(openingAnchor))) / 86400000) : null,
        disclosedByOpeningQuarterEnd: disclosedDate ? disclosedDate <= quarterEndDate(openingQuarter) : null }];
    }));
    return { timeline, allQuarters: [...QUARTERS_HIST, ...forwardQs], scenarioSummary, cumCreditLossByTx, creditEvents, parentSpvReconciliation,
      riskRanking, defaultEvents, commercialEvents, anchorCoverage,
      modelStatus: { creditCalibration: "Deterministic scenario assumptions",
        balanceSheet: "Partial cash, debt, receivables and facility ledgers", commercialExposureBasis },
      scenarioLimitations: contractPolicy?.renegotiate &&
        !Object.keys(contractPolicy.renegotiationActions ?? {}).length &&
        !Object.keys(contractPolicy.capexDeferrals ?? {}).length
        ? ["No approved contract amendments or deferral assumptions supplied"] : [] };
  }

  function rankContractRisk(entities, timeline, quarters, summary, overrides) {
    const ratio = (numerator, denominator) => Number.isFinite(numerator) && denominator > 0
      ? money(numerator / denominator) : null;
    const entityIds = new Set(entities.map(entity => entity.id));
    const rows = entities.map(entity => {
      const id = entity.id;
      const series = quarters.map(q => timeline[q].entities[id]);
      const first = series[0];
      const last = series.at(-1);
      const usable = !first.insufficientData && !entity.isOcean && Number.isFinite(first.cash) &&
        Number.isFinite(first.fcf) && Number.isFinite(last.cash);
      const minCash = overrides[id]?.minCash ?? entity.defaults?.minCash ?? 1;
      const payments = quarters.map(q => Object.values(timeline[q].contractPaymentLedger ?? {}).filter(row => row.payer === id));
      const sumPayments = (count, field) => {
        const rows = payments.slice(0, count).flat().filter(row => Number.isFinite(row[field]));
        return rows.length ? money(rows.reduce((sum, row) => sum + row[field], 0)) : null;
      };
      const sumModeledLeaseCash = (count, field) => {
        const amounts = series.slice(0, count).map(state => state[field]?.payment)
          .filter(value => Number.isFinite(value) && value > 0);
        return amounts.length ? money(amounts.reduce((sum, value) => sum + value, 0)) : null;
      };
      const knownSum = (...values) => values.some(Number.isFinite)
        ? money(values.reduce((sum, value) => sum + (value ?? 0), 0)) : null;
      const incrementalLeaseCash12m = sumModeledLeaseCash(4, "leaseSchedule");
      const recognizedFinanceLeaseCash12m = sumModeledLeaseCash(4, "recognizedFinanceLease");
      const leaseCash12m = knownSum(incrementalLeaseCash12m, recognizedFinanceLeaseCash12m);
      const mandatory4q = sumPayments(4, "mandatoryPaymentDue");
      const modeledMandatoryAndLease12m = knownSum(mandatory4q, leaseCash12m);
      const scheduledCommitments36m = sumPayments(12, "mandatoryPaymentDue");
      const modeledMandatoryAndLease36m = knownSum(scheduledCommitments36m,
        sumModeledLeaseCash(12, "leaseSchedule"), sumModeledLeaseCash(12, "recognizedFinanceLease"));
      const visibleContractIds = new Set(payments.slice(0, 12).flat().map(row => row.txId));
      const scheduledContractIds = new Set(payments.slice(0, 12).flat()
        .filter(row => row.posting === "incremental").map(row => row.txId));
      const capex = first.capexComposition ?? null;
      const knownProtectedCapex = capex && (capex.committed != null || capex.maintenance > 0 || capex.replacement > 0 ||
        capex.protectedGpuPurchases > 0) ? money(capex.maintenance + capex.replacement + capex.protectedGpuPurchases +
        (capex.committed ?? 0)) : null;
      const classifiedCapex = capex ? money((knownProtectedCapex ?? 0) + capex.discretionary +
        capex.forecast + capex.deferrable + capex.unknown) : 0;
      const protectedCapexLower = knownProtectedCapex ?? 0;
      const protectedCapexUpper = capex ? money(protectedCapexLower + capex.unknown) : null;
      const capexRigidityRange = classifiedCapex > 0 ? {
        lower: ratio(protectedCapexLower, classifiedCapex),
        upper: ratio(protectedCapexUpper, classifiedCapex),
        lowerAmount: protectedCapexLower,
        upperAmount: protectedCapexUpper
      } : null;
      const peakFundingGap = usable ? money(Math.max(...series.map(row => row.fundingGap ?? 0))) : null;
      const concentration = entity.audit4ContractAndDebtEvidence?.quarterRevenueConcentration;
      const incoming = quarters.flatMap(q => timeline[q].contagionLog.filter(event => event.to === id && event.from !== id && entityIds.has(event.from)));
      const outgoing = quarters.flatMap(q => timeline[q].contagionLog.filter(event => event.from === id && event.to !== id && entityIds.has(event.to)));
      const refinancingDue = money(series.slice(0, 4).reduce((sum, state) =>
        sum + (state.auditedRefinancingPrincipalDue ?? 0), 0));
      const marginCalls = series.filter(state => state.gpuCollateralValue != null || state.gpuMarginCall > 0)
        .map(state => state.gpuMarginCall ?? 0);
      return {
        id, corporateRankEligible: !first.consolidatedParent && !entity.isOcean && !entity.lossAbsorbingInvestor && !isPoolId(id),
        inputStatus: usable ? first.dataType ?? "Forecast" : "Unavailable",
        metrics: {
          liquidityRisk: usable ? ratio(Math.max(...series.slice(0, 4).map(state => minCash - state.cash -
            (state.undrawnCredit ?? 0) + (state.unpaidMaturityPrincipal ?? 0))), first.revenue * 4) : null,
          leverageRisk: usable ? ratio(first.debt, first.revenue * 4) : null,
          debtServiceRisk: usable ? first.debtServiceCoverage : null,
          contractualObligationRisk: usable ? ratio(modeledMandatoryAndLease12m, first.availableLiquidity) : null,
          capexRigidity: ratio(knownProtectedCapex, first.capex + (capex?.cut ?? 0)),
          customerConcentrationRisk: entity.financials?.["2026Q3"]?.customerConcentration ??
            (concentration && Object.keys(concentration).length ? Math.max(...Object.values(concentration)) : null),
          refinancingDependency: usable && refinancingDue > 0 ? ratio(refinancingDue, first.availableLiquidity) : null,
          assetImpairmentRisk: usable && marginCalls.length ? ratio(Math.max(...marginCalls), first.availableLiquidity) : null,
          networkContagionRisk: usable ? new Set(incoming.map(event => event.from)).size : null
        },
        systemicFootprint: {
          affectedCounterparties: new Set(outgoing.map(event => event.to)).size
        },
        liquidityRankQuarters: Math.min(4, series.length),
        peakFundingGap, capex, capexRigidityRange, totalCapex: usable ? first.capex : null, mandatory4q,
        contractCash12m: sumPayments(4, "actualCashPaid"),
        scheduledCommitments36m, modeledMandatoryAndLease36m,
        contractCoverage36m: { visibleContracts: visibleContractIds.size, scheduledContracts: scheduledContractIds.size },
        leaseCash12m, incrementalLeaseCash12m, recognizedFinanceLeaseCash12m, modeledMandatoryAndLease12m,
        openingCash: usable ? first.begCash : null, closingCash: usable ? last.cash : null,
        undrawnCredit: usable ? first.undrawnCredit : null,
        runwayMonths: usable ? last.cashRunwayMonths : null,
        firstLiquidityWarning: usable ? quarters.find(q => timeline[q].entities[id].cash < minCash) ?? null : null,
        firstModeledPaymentShortfall: usable ? quarters.find(q => timeline[q].entities[id].contractPaymentShortfall > 0 ||
          timeline[q].entities[id].unpaidMaturityPrincipal > 0) ?? null : null,
        firstSimulatedDefault: usable ? summary[id]?.defaultQuarter ?? null : null,
        covenantBreach: null, legalDefault: null
      };
    });
    const eligible = rows.filter(row => row.corporateRankEligible && row.inputStatus !== "Unavailable");
    const dimensions = Object.keys(rows[0]?.metrics ?? {});
    for (const row of rows) row.dimensionRanks = {};
    for (const dimension of dimensions) {
      const direction = dimension === "debtServiceRisk" ? 1 : -1;
      const observed = eligible.filter(row => Number.isFinite(row.metrics[dimension]));
      observed.sort((left, right) => direction * (left.metrics[dimension] - right.metrics[dimension]) ||
        left.id.localeCompare(right.id));
      for (const row of rows) row.dimensionRanks[dimension] = null;
      observed.forEach((row, index) => {
        const previous = observed[index - 1];
        row.dimensionRanks[dimension] = previous?.metrics[dimension] === row.metrics[dimension]
          ? previous.dimensionRanks[dimension] : index + 1;
      });
    }
    for (const row of rows) {
      row.rank = row.dimensionRanks.liquidityRisk;
      row.observedRiskDimensions = dimensions.filter(key => Number.isFinite(row.metrics[key])).length;
    }
    return rows.sort((left, right) => (left.rank ?? Infinity) - (right.rank ?? Infinity) ||
      left.id.localeCompare(right.id));
  }

  return {
    QUARTERS_HIST,
    QUARTER_PARTIAL,
    QUARTERS_FORECAST,
    ALL_QUARTERS,
    DEBT_TX_TYPES,
    OPERATIONAL_TX_TYPES,
    quarterEndDate,
    quarterStatus,
    compareQuarter,
    getTransactionLifecycle,
    isTransactionActive,
    getVisibleTransactions,
    getActiveGuaranteeExposure,
    computeTransactionEAD,
    getHistoricalSnapshot,
    reconcileParentSpvDebt,
    analyzeConnectivity,
    getEdgeVisual,
    computeFragilityScore,
    computeEntityMetrics,
    financingForecast,
    fleetRefresh,
    incrementalLeaseSchedule,
    phasedGuarantee,
    contractPaymentDue,
    capexFlexibility,
    CONTRACT_RISK_SCENARIOS,
    runContractRiskScenario,
    runSimulation
  };
});

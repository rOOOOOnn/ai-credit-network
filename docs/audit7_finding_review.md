# Audit 7 independent evidence review

The audit target and the local branch base are `126846db8c9a7e57c4977e5e7a67afe63cef89f5`. The review covers the independent report, finding register, scenario results, calculation script, contagion analysis, and readiness assessment. The finding register controls severity. The narrative priority table lists F7-13 as P2 despite its P1 classification in the register.

## Findings and verification checklist

| ID | Severity | Source location | Required verification |
| --- | --- | --- | --- |
| F7-01 | P0 | Engine `runSimulation`, L1 debt default, `evaluateDistress`, funding ledger | Reconcile impairment, collection and recovery cash, lender capital and pool lending capacity separately. Verify a funding-contraction feedback case. |
| F7-02 | P0 | Engine `runSimulation`, quarterly financing allocations | Reverse and shuffle borrowers and transactions with scarce debt and equity. Verify allocations, cash, and defaults by ID. |
| F7-03 | P0 | Engine `runSimulation`, maturity and rollover origination, `evaluateDistress`, pool recycling | Trace failed and successful refinancing to actual settled principal and lender capacity. Verify failed borrowers have no same-quarter replacement debt. |
| F7-04 | P0 | Engine `runSimulation`, GPU collateral and cure ledger | Recalculate 14.88% LTV independently. Verify no call on that loan and matched borrower/lender balances on a genuine cure. |
| F7-05 | P0 | Engine `applyCustomerLoss`, AR events and collections | Reconcile receivables and collection shortfalls through default. Verify the write-off has zero independent cash effect. |
| F7-06 | P0 | Engine `auditCashFlowObservation`, opening calibration and forecast OCF | Reconcile cash-tax timing and working capital and exercise positive income, losses, and recovery. |
| F7-07 | P1 | Engine `reconcileParentSpvDebt`, `runSimulation`, `rankContractRisk`; `data/entities.json` CRWV and SPV_CRWV8 | Eliminate duplicate corporate simulation and ranking while preserving external project debt, lender EAD and guarantees. |
| F7-08 | P1 | Engine `commercialQuarterlyProxy`, `contractPaymentDue`; `data/transactions.json` TX25 and TX58–TX63 | Separate spending observations from binding terms. Reproduce $62.10B vs $15.77B and test the disclosed, bounded scenario bases. |
| F7-09 | P1 | Engine `runSimulation`, investment sales and lease bucket selection; `incrementalLeaseSchedule` | Apply the same policy for equivalent data across entities and make entity-specific overrides visible. |
| F7-10 | P1 | Engine `runSimulation`, L1 equity impairment | Verify explicit zero, unavailable funded amount, and positive investment basis separately. Verify no cash posting. |
| F7-11 | P1 | Engine `runSimulation`, revenue and CapEx paths | Compare 1-, 3-, 5-, and 10-year outcomes under symmetric terminal assumptions and explicit reinvestment sensitivities. |
| F7-12 | P1 | Engine `evaluateDistress`, post-default cash and CapEx | Separate unfunded obligations from available cash and model a bounded post-default operating policy. |
| F7-13 | P1 | `data/entities.json`, `data/transactions.json`; engine data-eligibility and exposure functions | Verify coverage counts and identify incomplete intermediary and contract data. Exercise bounded sensitivities without imputing undisclosed balances. |
| F7-14 | P1 | `tests/`, engine and browser coverage | Verify all five mutations individually with financial assertions and run all suites. |
| F7-15 | P1 | Engine `rankContractRisk`, `computeFragilityScore` | Verify missingness, dimension ranks, horizon sensitivity, treatment of maturity arrears, and separation of systemic importance. |
| F7-16 | P2 | Engine `getHistoricalSnapshot`, `quarterEndDate`, opening calibration; `data/entities.json` | Verify disclosed dates and report anchor lags without relabeling issuer periods. |
| F7-17 | P2 | Engine `computeTransactionEAD`, scenario credit parameters, and UI labels | Verify scenario parameters are identified as assumptions. Empirical calibration requires independent historical data. |
| F7-18 | P2 | Engine `runSimulation`, `fleetRefresh`, `capexFlexibility` | Test capacity-linked sensitivities where evidence exists. Disclose missing balance-sheet and physical-capacity inputs. |

| Mutation | Baseline anchor | Required distinguishing assertion |
| --- | --- | --- |
| M7-02 | GPU maintenance LTV 0.85 → 0.99 | Pledged LTV strictly between thresholds triggers a correctly sized cure. |
| M7-05 | Equity impairment fraction 0.80 → 0.10 | Funded exposure impairment amount changes, with no cash effect. |
| M7-06 | AR write-off zeroed | A positive aged receivable is written down once with no duplicate cash effect. |
| M7-07 | OCF incremental tax rate 0.15 → 0.00 | Taxable forecast activity has positive cash taxes and downside relief subject to floors and timing. |
| M7-15 | Growth-penalty retention 0.5 → 1.0 | An isolated growth penalty decays over multiple quarters with no repeat shock. |

The independent Python calculations were replayed against a clean archive of the base commit with the working path redirected. They reproduced $7.651B and $9.542B NVIDIA and Amazon tax sensitivities at the audit's illustrative 21% rate, 14.88% true GPU LTV versus 96.73% in the old proxy, $62.10B versus $15.77B quarterly commercial exposure, 50 nodes and 82 edges, and the long-run NVIDIA/MSFT revenue ratio rising from 1.26 to 3.08 in the simplified projection. The six provided files describe intermediate JavaScript probes and a mutation runner that were absent from the delivery. Those cases require independent reconstruction.

The clean engine replay reproduced eight 2028Q4 defaults and nine by 2031Q4. It ranked SPV_CRWV8 15th in 2028Q4 and projected $16.0609B subsidiary cash in 2036Q4 versus negative $94.0162B at CRWV. Oracle's 2036Q4 negative cash reached $349.6835B in magnitude while quarterly CapEx stayed at $19.5B. NVIDIA and Microsoft 2036Q4 revenue reached $375.3177B and $121.9899B per quarter respectively.

## Working-tree verification

- F7-09 removes automatic Amazon securities liquidation and automatic Oracle uncommenced lease phasing. Realization and lease phasing are scenario assumptions. A test exercises both opt-ins against the common baseline.
- F7-10 uses funded equity only. The regression covers explicit zero, unknown basis, and funded equity and checks that impairment does not change cash.
- F7-11 now uses a shared zero terminal-growth default, with model-wide, sector, and entity overrides. Forward CapEx and capacity calibration remain open.
- The replacement rollover test checks cancellation of provisional origination when scheduled principal cannot be serviced, plus a solvent control that funds and repays in the same quarter.

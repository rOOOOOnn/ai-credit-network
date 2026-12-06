# Audit 7.1 remediation report

Starting commit: `a13b9cd64fea1ab8022933ad24046af03ee4f5d6`. The remote Audit 7 branch and the published 48-case, 55-point replay matched this baseline before edits.

| Finding | Severity | Status | Verification and remaining scope |
| --- | --- | --- | --- |
| A · Default persistence | P0 | Fixed | Cash recovery alone cannot clear a recorded liquidity default. The controlled case goes from a $2B deficit to positive cash, then stays in default until an explicit workout/cure. Forced and principal default cases retain the existing documented workout pathways. Status is simulated and does not establish a legal event of default. |
| B · Unpaid coupons | P0 | Partially fixed | Interest payable and receivable match across quarters, separate from principal EAD. Full, partial and zero payments, three missed coupons, and partial settlement are tested. No undisclosed capitalization, default coupon, priority, or impairment rate for arrears is assumed. Arrears collectibility remains unresolved. |
| C · Funding gap | P1 | Fixed | Gross cash shortfall, drawable committed credit, post-credit financing requirement and maturity arrears reconcile in controlled fixtures. The two prior fields are compatibility aliases. |
| D · Replay classification | P1 | Fixed | The legacy aggregate is preserved. Identified lenders' facility impairment is separate from the full credit-event total; a $2B guarantee plus $4B debt fixture tests both. |
| E · CI omission | P1 | Fixed in workflow | Ubuntu, Windows and macOS matrices now invoke Audit 7 and 7.1. Local execution and remote job outcomes are separate evidence. |
| F7-13 / F7-16 / F7-17 / F7-18 | P1 / P2 / P2 / P2 | Unresolved | Missing contract and intermediary data, asynchronous fiscal anchors, empirical credit calibration, and full financial statements/physical capacity are structural limits. |

## Common nine-quarter replay

| Measure in USD billions except counts | Audited Audit 6 | Published Audit 7 | Audit 7.1 |
| --- | ---: | ---: | ---: |
| Corporate defaults | 8 | 8 | 8 |
| Closing corporate gross cash shortfall | 276.3946 | 72.2323 | 56.9394 |
| Closing corporate debt | 825.6025 | 821.8912 | 821.0045 |
| Cumulative corporate free cash flow | 1,099.5451 | 1,333.5701 | 1,614.2455 |
| Debt credit losses at default | 38.6181 | 40.8037 | 40.8037 |
| L2 commercial impacts | 116.2914 | 125.1525 | 125.1525 |
| Affected nodes / max logged hop | 19 / 3 | 19 / 2 | 19 / 2 |

The Audit 7 baseline replay and report both display 40.8037. The value 40.8039 in the request was not reproduced from the pinned repository. Credit-event loss is distinct from the cash shortage and can increase when a new default occurs earlier or on a different exposure. Audit 7 changed comparable population through SPV consolidation and changed financing, loan loss, spending and cash-recognition policies. At the pinned Audit 7 engine, disabling only workout CapEx suspension raises the shortfall from 72.2323 to 313.6008 and lowers FCF from 1,333.5701 to 1,081.3870. Keeping accrued unpaid interest in OCF instead of giving back the unspent cash raises that same shortfall to 75.6480. These are one-at-a-time diagnostics with interacting defaults, not additive attributions.

In the Audit 7.1 control, removing only liquidity-default persistence restores the published Audit 7 baseline shortfall and FCF. Nine-quarter CapEx falls from 2,038.4500 to 1,757.6500 with persistence enabled. Longer workout coverage explains the major FCF movement. Borrower interest timing and lower indebtedness contribute to the remaining movements. The first defaults remain CRWV and NBIS in 2027Q1 and all eight first-default dates are unchanged. Financing allocation and the no-circular-rollover policy were retained. Identified accrued interest payable closes at 8.3482, outside funded principal.

See the [finding review](audit7_1_finding_review.md), [independent evidence](audit7_1_independent_evidence.json), [financial reconciliation](audit7_1_financial_reconciliation.md), [contagion validation](audit7_1_contagion_validation.md), [test quality](audit7_1_test_quality_report.md), [scenario results](audit7_1_model_results.json) and [research assessment](audit7_1_research_readiness_assessment.md).

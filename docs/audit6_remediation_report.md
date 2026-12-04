# Audit 6 remediation

## Executive summary

Audit 6 started from the clean GitHub branch `fix/round5-model-integrity` at `b3957b939b582e77f6982200fbac0485868a17e3`. The Audit 5 results and reports are retained. The replay also carries the prior baseline as a separate reference. The changes are on `fix/audit6-financial-integrity`.

Replacing Amazon's company-wide floating-rate extrapolation moves the baseline Level 3 trigger from 2028Q1 in the paired counterfactual to 2028Q2. CoreWeave and Nebius both reach Level 3 in 2027Q1 when the model grants no default discretionary fundraising. Giving CoreWeave the former 2027 plan as a disclosed scenario moves its trigger to 2028Q3. The relative timing is financing-sensitive.

| Finding | Root cause and remedy | Verification and remaining limits | Status |
| --- | --- | --- | --- |
| A6-01 Amazon interest | The engine extrapolated the funded term loan's floating share over corporate debt. It now accrues identified facilities, disclosed note cohorts and an explicitly priced residual separately. Amazon's equipment financing requires a separate eligible-purchases input. | Hand calculation, floors, caps, rate resets, three rate shocks, coupon-range controls, delayed draws and maturity control. Fixed coupons within reported ranges, settlement dates, hedge terms and the reference path remain approximate. | FIXED, PARTIALLY VERIFIED |
| A6-02 Default erasure | The borrower snapshot previously dropped unpaid matured principal. Carry-forward lender ledgers now preserve it, and the borrower records a persistent payment state until an explicit cure. | Fixtures cover two missed maturities, positive cash during default, restructuring, partial and full payment, waiver, and repeated quarter processing. Workout timing and effects outside the modeled ledger remain assumptions. | FIXED AND VERIFIED |
| A6-03 Ranking | An ordering by default date and peak gap hid most diagnostics. Nine independently oriented ranks now accompany the raw values. The primary ordering is explicitly liquidity vulnerability, and outbound reach is separate. | Two ranking mutations, size-inversion control, missing data and excluded funds. No composite PD, weighting scheme or empirical ratings fit. | FIXED AND VERIFIED |
| A6-04 Preferential financing | General engine code silently created a CoreWeave-specific projection. All issuers now use the same explicit plan inputs and facility rules. The shared pool reserves known commitments, charges draws and recycles traced cash repayments. | Multi-borrower exhaustion and repayment tests. Public evidence cannot establish the pool's total investable capacity, unidentified lender allocations, or future fundraising probabilities. | FIXED, PARTIALLY VERIFIED |
| A6-05 Commercial recovery | The first exposure shock was stored as a bare scalar. A relationship ledger now records default, suspension, termination, reinstatement, replacement and partial recovery. Outstanding modeled contract arrears remain separately traceable. | Fixtures cover cure without reinstatement, asynchronous recovery, expiry, second default and single application to a neutral revenue base. Bilateral cure and replacement terms stay scenario inputs. | FIXED AND VERIFIED |
| A6-06 Offline dependencies | The three pages still requested remote font styles and preconnections. These are removed and system font fallbacks take their place. D3, Chart.js and Tailwind remain local. | Static checks reject remote scripts and styles. See the test report for browser coverage. | FIXED AND VERIFIED |
| A6-07 Mutation coverage | The original suite could accept wrong ranking, recurring credit reuse and unbounded spread logic. The new harness runs isolated one-site mutations and requires an assertion failure for every mutant. | Fifteen detected. The deliberately targeted set is not exhaustive. | FIXED AND VERIFIED |

The principal changes are in `engine/contagion_engine.js`, `data/entities.json`, the contract risk dashboard, and all three HTML entry points. The research matrix contains 31 scenarios with inputs, quarterly company outputs, pool movements and decision ledgers. Run `node scripts/replay_audit6.cjs` to reproduce it.

## Research questions

1. **Amazon.** The corrected 2028Q1 forecast still flags liquidity pressure, with zero closing cash after facility draws and about $11.25B negative FCF. The paired old-interest run has $3.48B negative closing cash and triggers Level 3 that quarter. In the corrected run the Level 3 event occurs in 2028Q2, at approximately $8.57B negative cash and $9.48B negative FCF. The remaining pressure is sensitive to CapEx, operating cash conversion and available facilities.
2. **Nebius and CoreWeave.** Both fail the baseline and committed-only cases in 2027Q1. Nebius has negative opening OCF and weaker opening coverage. CoreWeave has positive opening OCF and still burns cash after CapEx. Restoring the former CoreWeave assumption reproduces the earlier ordering. These observations establish scenario vulnerability, with substantial uncertainty about issuer-specific funding and project economics.
3. **NVIDIA.** FY2027 Q3 shows a 14% largest disclosed direct customer and two other customers at 11% each. The scorecard uses 14% independently of bilateral network links. The risk from a named buyer's default depends on exposure proxies. The company's contract guarantees, correlated buyers, collateral and valuation shocks are separate from direct customer concentration. Simulation default absence does not establish low tail exposure. [NVIDIA supplemental financial information](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/supplementalfinancialinfor.htm)
4. **Shared private credit.** The model can enforce a constrained budget across simultaneous borrowers. It cannot establish actual systemwide deployable capital or reproduce the lenders' allocation choices. Baseline ends with capacity remaining. With a $2B opening pool and $4.22B of 2027Q1 known reserves, there is no capacity for new issuance that quarter. The modeled default count stays at nine, while L2 event magnitudes increase from $305.9237B to $325.0974B over the five-year horizon. These are scenario event totals. The additional deterioration comes through constrained refinancing and cash-funded activity, with no claim that the pool is an observable market aggregate.

## Deliverables

- [Financial validation](audit6_financial_validation_report.md)
- [Reproducible model results](audit6_model_results.json)
- [Test quality and mutation results](audit6_test_quality_report.md)
- [Research readiness](audit6_research_readiness_assessment.md)
- [Audit 6 regression suite](../tests/audit6_remediation.cjs)

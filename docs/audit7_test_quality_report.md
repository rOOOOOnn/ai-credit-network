# Audit 7 testing and reproducibility

- `node tests/audit7_remediation.cjs` runs 12 test groups covering lender accounting, the pool, funding permutations, rollover, GPU collateral, receivables, equity basis, investment and lease policy, SPV consolidation, workout and growth, proxy coverage, taxes and decay.
- `node tests/audit7_mutations.cjs` runs the clean suite, then introduces each Audit 7 mutation in an isolated temporary engine file. Each changed model must fail a financial assertion.
- `node tests/audit6_mutations.cjs` preserves the 15 inherited mutations, including liquidity-rank dimensionality and pooled funding oversubscription. Its oversubscription mutation now targets the staged allocator.
- `node scripts/replay_audit7.cjs --write` recreates the model results. It uses Git only for the historical engine at the pinned audit revision; the Audit 7 test and mutation files can run outside a Git worktree.
- `node tests/audit4_browser.cjs` runs Chromium through Playwright on all three pages. Requests for checked-in HTML and vendored script files are fulfilled locally; external requests are recorded and rejected. `AI_CREDIT_OFFLINE_SMOKE=1` limits the same suite to charts and contract controls.

| Mutation | Test distinguishes |
| --- | --- |
| M7-02 | A facility with 90% LTV breaches 85% but would pass 99%; the test checks required and paid cure amounts. |
| M7-05 | $5B funded equity books $4B noncash impairment; zero and unavailable basis book none. |
| M7-06 | Customer default writes off $0.9B from the receivable balance, while supplier cash changes only for lost revenue collections. |
| M7-07 | A calibrated taxable issuer has a positive tax liability and a smaller cash tax charge after adverse revenue. |
| M7-15 | A one-quarter hardware demand shock decays in the two subsequent quarters without a repeated event. |

All five reconstructed Audit 7 mutations fail a behavioral assertion. These represent the five missing coverage cases identified in the supplied evidence. The independent auditor's other ten mutation implementations and intermediate probes were referenced in the report but were absent from the six supplied files. No equivalent count is claimed for those ten.

The local validation completed 13 Node suites, browser interaction checks on all three standalone pages, all 15 Audit 6 mutations and all five reconstructed Audit 7 mutations. The replay checks 25,590 entity-quarter cash bridges, 51,084 facility balance bridges and 853 fund cash bridges across 48 cases. No post-expiry TX59 event appears. The 55 reverse-stress grid points are reported separately.

# Audit 6 test quality

## Node suites

All nine existing non-browser suites passed. These include the Audit 2 regression, Audit 4 foundations and archived report replay, Audit 5 remediation, contract risk, Round 5 integrity, the standard functional suite, v3 independent audit tests, and schema/data validation.

The added `node tests/audit6_remediation.cjs` suite passes eight independently constructed groups covering interest, default state, ranking, capacity, commercial recovery, spread, expiry and offline assets. Interest fixtures derive period accruals from principal, coupon, rate change, floors, caps and reset dates. The test borrower and pool fixtures reconcile cash and principal independently of the corresponding engine summaries. The ranking tests use a size-inversion case and verify order and coverage on all nine dimensions. The earlier Audit 5 assertions for TX59, NVIDIA freshness, one-time commercial and spread loss handling, Anthropic IPO status and conservation remain in the suite.

## Mutation results

`node tests/audit6_mutations.cjs` detected 15 of 15 mutations. Zero survived. Mutants run as temporary source or static-page copies. The harness requires each isolated behavioral test to fail with an assertion error. A syntax or startup error does not count as a detection.

| Controlled change | Result |
| --- | --- |
| Entity-wide floating-rate extrapolation | Detected |
| Erase unpaid maturity principal in the next period | Detected |
| Cure solely because cash improves | Detected |
| M9 discard eight financial dimensions | Detected |
| M10 rank by absolute-dollar gap | Detected |
| Restore hidden CoreWeave fundraising | Detected |
| Reset private capacity each quarter | Detected |
| Oversubscribe one shared pool | Detected |
| Irreversible customer loss | Detected |
| Recursively deduct L2 from already impaired revenue | Detected |
| Repeat L4 for the same default and peer | Detected |
| Transmit L4 across sectors | Detected |
| Keep expired contracts active | Detected |
| Restore remote fonts | Detected |
| Remove the L4 spread cap | Detected |

Coverage is targeted to the documented Audit 6 defects and important Audit 5 invariants. The suite has no claim of exhaustive mutation or empirical calibration. Pricing, cure, refinancing and capital-allocation inputs need independent confirmation when applied to actual counterparties.

## Browser and offline results

Playwright 1.58.2 with installed Microsoft Edge passed full interaction tests on all three entry points. The test server served local assets only, trapped cross-origin requests, and asserted the external request list and page errors were empty. The separate offline smoke run passed for the same three pages and checked chart libraries, localized contract controls and the renegotiation limitation. The English UI also passes the repository's language and embedding checks.

The 31-scenario replay matches the committed JSON when parsed and compared structurally. JavaScript syntax and Git whitespace checks passed.

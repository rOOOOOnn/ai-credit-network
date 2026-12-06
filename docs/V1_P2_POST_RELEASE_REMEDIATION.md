# V1.0 post-release P2 remediation

Baseline is main commit `3095e6f2f2c30941a6bed795712209f616af1c3c` (PR #2). The maintenance branch fixes three legacy fiscal dates and unallocated lender attribution. The V1.0 final release report and normalized research catalog retain the original release evidence.

## P2-1 · Historical period ends

The legacy calendar bucket had supplied June 30 as the period end for three off-cycle issuers. Because the reports came out before June 30, the point-in-time guard excluded all three observations. The dates below follow the fiscal closes in the issuer reports cited by the corresponding normalized catalog records. Each keeps its calendar bucket, original disclosure date and financial amounts.

| Entity | Legacy quarter | Treatment | Source basis |
| --- | --- | --- | --- |
| AVGO | 2026Q2 | June 30 → May 3, 2026 | [Broadcom fiscal-quarter observations](../data/research/broadcom-history.json) |
| MU | 2026Q2 | June 30 → May 28, 2026 | [Micron fiscal-quarter observations](../data/research/micron-history.json) |
| DELL | 2026Q2 | June 30 → May 1, 2026 | [Dell fiscal-quarter observations](../data/research/dell-history.json) |
| VANTAGE | 2026Q3 | Retain September 30 and exclude from PIT | TX36 is a securitization presale, while this unavailable company entry has no reported financial period. |
| SPV_BEIGNET | 2026Q3 | Retain September 30 and exclude from PIT | TX37–39 document the Hyperion investment and JV announcement. They give no common as-of date for the modeled quarterly cash, revenue and spending. |
| SPV_JUPITER | 2026Q3 | Retain September 30 and exclude from PIT | TX32–34 cite project financing and subsequent contract developments. They give no standalone fiscal-period snapshot. |
| SPV_ABILENE | 2026Q3 | Retain September 30 and exclude from PIT | TX29–31 support the project, financing facilities and JV. Facility announcements do not date the estimated operating snapshot. |
| SPV_CRWV8 | 2026Q3 | Retain September 30 and exclude from PIT | CoreWeave’s September 10-Q Note 10 supports TX26 principal at September 30. That one fact does not date the standalone estimated balances and flows or make the quarter-end data knowable by March 31. |
| SPV_XPV | 2026Q3 | Retain September 30 and exclude from PIT | TX18–20 cite the June strategic platform announcement. It supplies transaction and capacity context rather than standalone quarterly financials. |
| SPV_VALOR | 2026Q3 | Retain September 30 and exclude from PIT | TX41–42 cite the announced capital solution and compute transaction. Their announcement date does not establish a standalone reporting date for the modeled balances and flows. |
| SPV_SOPAIPILLA | 2026Q3 | Retain September 30 and exclude from PIT | TX40B–D cite lease and financing evidence. Those amounts and dates do not establish a common operating snapshot for the modeled quarter. |

The transaction source references are recorded in the [transaction inventory](../data/transactions.json). The PIT guard still requires disclosure by the query cutoff and a period end no later than disclosure. A before-and-after check covered 950 entity-quarter PIT selections. The four changed selections comprise the three corrected actuals and one subsequent carry-forward. The eight legacy estimates or unavailable rows remain excluded.

## P2-2 · Unallocated lender events

The engine records a null destination for an unallocated lender. The L1 loss event retains its borrower, facility, channel and impact. All three simulator pages show Unknown or 未知 for the destination and omit the navigation control for that row. Incoming and outgoing counterparty counts require a distinct entity in the network.

In the nine-quarter baseline, incoming/outgoing counts changed from 5/8 to 4/7 for CoreWeave, 2/7 to 1/6 for Amazon, and 3/5 to 2/4 for Oracle. Known lender events still point to the identified counterparty. Liquidity ranking is identical across all 24 full scenarios.

## Verification and release boundaries

The regenerated V1 stress JSON differs from the saved baseline only in 612 L1 event destinations, each changed from the borrower’s own ID to null. The complete engine outputs of the 24 cases also match the released baseline after allowing the three fiscal dates, corrected destinations and associated auxiliary counterparty values and ranks. Defaults, default quarters, recognized credit losses, cash flow, funding gaps, EAD, LGD, lender impairment, pool NAV and issuance headroom are identical. The 63 reverse stress results are unchanged.

The dedicated fixture checks legacy PIT eligibility, retained exclusions, known and unallocated lender paths, and the related loss and funding metrics. The browser suite checks the unallocated destination in each page. CI keeps the exact historical Audit 7.1 and 7.2 replay assertions and runs them from the released Git revision. Their published artifacts contain pre-remediation counterparty counts. The other regression tests and the current V1 stress replay run against the maintenance branch. [CI workflow](../.github/workflows/ci.yml)

The remaining limitation is the absence of a verified common as-of date for eight legacy snapshots and of bilateral lender allocations for affected L1 events.

All 30 workflow Node commands passed locally on Linux, including the Chromium interaction tests for all three pages.

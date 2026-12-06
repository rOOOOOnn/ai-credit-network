# Audit 5 data validation

## Dataset coverage and observation dates

The repository contains 50 entities, 82 edges and 19 historical calendar buckets. For the 48 non-pool entities, 63 historical entity-quarters have populated Actual revenue and 13 have Estimated revenue. The other 836 are unavailable. These counts measure revenue coverage from the generated entity matrix. The labels do not imply that all other fields in a row share that evidence level.

The forecast uses financial anchors available by the modeled opening review date. Historical point-in-time backtests apply the filing-date cutoff. NVIDIA is a fiscal/calendar mapping exception. Its fiscal quarter ended October 25 and was published November 17, 2026, while the model uses a 2026Q3 comparison bucket. The distinction between fiscal period, calendar bucket, period end and filing date is essential. Oracle uses an August 31 quarter end and Micron a September 3 end for their respective calendar comparison buckets.

## Reconciled observations

| Entity | Evidence and model treatment |
| --- | --- |
| NVIDIA | FY2027 Q3 revenue 115.844, cash 29.089, debt 32.371, A/P 21.074, OCF 48.253, gross asset purchases 4.422 and asset financing principal 0.054. Issuer FCF equals 43.777. Current marketable debt and equity were 24.423 and 44.219. The optional sale calculation uses the identified debt securities when the restrictions on the full portfolio are unknown. The default sale is zero. [October earnings release](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/q3fy27pr.htm) |
| Amazon | Cash 55.783 and current marketable securities 58.443. Restricted cash of 2.931 remains separate. Gross cash CapEx 77.259 and OCF 42.422 imply gross-basis FCF of -34.837. The scenario posts 0%, 50% or 100% of verified eligible investments once and includes cash paid for capital assets separately. The Q4 13.955 protected commitment floor follows an aggregate disclosure. It cannot establish named vendor or maintenance amounts. [September 10-Q](https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm) |
| Micron | $43.973B OCF less $11.110B gross asset purchases yields $32.863B gross-basis FCF. The issuer's $33.199B adjusted FCF adds $0.009B equipment sale proceeds and $0.327B government incentives. Both values and their bases are preserved. [FY26 Q4 release](https://www.sec.gov/Archives/edgar/data/723125/000072312526000018/a2026q4ex991-pressrelease.htm) |
| Anthropic | Disclosed September cash and investments were $95.6B and $36.3B. The IPO-close cash bridge distinguishes derived issuer gross proceeds of $117.5782B, unavailable final net proceeds and the $117B opt-in estimate. Gross proceeds exclude selling shareholders. The new notes data retains $2.186B and $4.017B September principal for the two Amazon agreements. Google’s 2023 facility was fully converted by January 2026. The post-IPO allocation across AWS agreements and the surviving 2024 maturity tranches are unavailable. Applying the two published conversion prices to the prospectus share count gives an illustrative $0.613B–$1.478B aggregate conversion interval before any change in final allocation or ownership-cap terms. [Final prospectus](https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm) |
| JPM and Morgan Stanley | JPM reports $21.259B cash and due from banks and $305.012B deposits with banks. Morgan Stanley reports $138.669B cash and equivalents and $33.169B restricted cash. The node reference observations do not infer project lending, bank-specific liquidity at risk, undrawn funding or corporate cash burn. [JPM 10-Q](https://www.sec.gov/Archives/edgar/data/19617/000162828026069523/jpm-20260930.htm), [Morgan Stanley 10-Q](https://www.sec.gov/Archives/edgar/data/895421/000089542126000293/ms-20260930.htm) |
| SoftBank | Consolidated cash was JPY 7,432.165B, interest-bearing debt including leases was JPY 33,719.282B and six-month OCF was JPY -527.298B. These figures remain in their disclosed currency and group perimeter. Vision Fund deployable cash remains unavailable. [SoftBank six-month report](https://group.softbank/en/media/Project/sbg/sbg/pdf/ir/financials/financial_reports/financial-report_q2fy2026_01_en.pdf) |

## Schedule reconciliation

The static transaction dataset has no populated bilateral `paymentSchedule` rows. Contract cash fixtures and explicit scenario amendments can populate schedules in the engine. Existing lease components, term debt and reported fiscal maturity buckets have dedicated ledgers. The validator checks that scheduled entries have valid quarters, nonnegative cash components and remain within stated service dates.

| Edges | Legacy quarterly inputs and reference amounts | Reconciled interpretation |
| --- | --- | --- |
| TX58–TX63 | 14.5/72, 13/64, 9.5/48, 10.5/52, 7.5/38, 6/30 | The original quarterly figures are heuristic spending signals. The reference amounts and modeled 18–20 quarter service windows cap the modeled revenue at risk. The caps are 3.6, 3.2, 2.4, 2.6, about 2.1111 and 1.5 per quarter. They do not authorize contractual cash settlement. |
| TX24 | 2.2 per quarter against 18 over 12 quarters | $1.5B modeled exposure cap per quarter. Binding volume, order timing and invoice cadence unavailable. |
| TX25 | 1.1 per quarter against 10 over 28 quarters | $0.3571B modeled exposure cap per quarter. The executed master agreement leaves economics to individual order forms. |
| TX37, TX38, TX40C | Missing facility commitments, balances and allocations | An estimated Beignet or Sopaipilla entity debt snapshot cannot identify the funded share of either lender edge. Commitment and lender principal remain unavailable. |
| TX65 | Vertiv infrastructure relationship | Cooling and electrical equipment with operational substitution assumptions. No modeled bilateral cash schedule. |

Across the 33 operational edges, expiration applies at the end of the modeled service window. Where both a positive run-rate proxy and a positive aggregate reference exist, the model uses the lower of the two compatible quarterly caps. Where only a headline amount exists, the model leaves the run rate unavailable. Access after expiration is restricted to mechanisms such as outstanding debt or settlement of accrued arrears. Modeled customer losses can persist across active quarters and sum to a flow over the service window.

## Missing coverage and scenario assumptions

- Only CRWV, DLR, EQIX, APLD and the estimated SPV_SOPAIPILLA snapshot have populated 2026Q3 entity-level maturity buckets. The facility ledger adds identified maturities. Annual data, consolidated debt, reported carrying amounts and lender principal are separate concepts. Complete allocation by quarter remains unavailable.
- Project-vehicle reconciliation retains CoreWeave's $46.873B consolidated carrying debt. The $4.583B SPV_CRWV8 instrument is already within the consolidated perimeter. The legacy estimated Beignet and Sopaipilla debt snapshots are visible as references and excluded from the verified lender totals.
- Debt and equity budgets are assumed scenario supply. CoreWeave's modeled 2027 request cap is $24.8B of debt and $6B equity. Baseline market budget inputs are $250B cumulative debt and $6B cumulative equity. Committed facilities, documented receipts and other financing sources have a separate basis. Scarce discretionary funding is allocated in input order.
- Long-run growth, spending trajectories, proceeds realization, recoveries, utilization and refinancing are scenario assumptions. The model cannot source private bilateral schedules, GPU serial cohorts, lender waterfalls or empirical PD/LGD from this dataset.
- Run `node tests/audit5_remediation.cjs`, `node tests/validate_schema_and_data.cjs` and `node scripts/replay_audit5.cjs` to check the validation and sensitivity outputs.

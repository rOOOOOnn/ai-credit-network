# Audit 5.0 remediation and research readiness

## Scope and reproduction

The working branch was `fix/round5-model-integrity` at `5c4c79c7cddb17341aba66505e4b88be6f221410`. The starting tree was clean. The audit named `7780f014d80b720e16971e3c5956431f89b56006`. One intervening commit added an optional lifecycle, financing and forecast profile and selected it on the main network pages. The previous default API and contract dashboard could still take the divergent path. No commits were pushed or merged.

The inputs contain 50 entities and 82 transactions. The comparison runs 2026Q4 through 2033Q4 and includes disclosed-facility overlays where the source revision supported them. All figures use USD billions. Run `node scripts/replay_audit5.cjs` for the current model. Pass either full historical commit hash to replay that revision from Git. The saved JSON includes every named stress preset, Amazon liquidity and CapEx sensitivities, CoreWeave financing restrictions, GPU haircuts and Anthropic estimated proceeds opt-in. The pre-edit Round 5 replay is also retained.

## Findings register

| Finding | Root cause and change | Verification and remaining limitation | Status |
| --- | --- | --- | --- |
| P0-01 Transaction lifecycle | The prior default path allowed residual commitments to keep expired contracts active. The engine now ends service on the modeled end quarter, preserves separately identifiable funded debt and closes undrawn capacity. Known completed conversions have a separate phase. | Tests cover every dated operational edge, TX59 in 2029Q1 and 2035Q1, TX06A/B, both AWS agreements and the converted Google note. The schedule is still a modeled window when legal dates are unavailable. | FIXED AND VERIFIED |
| P0-02 Repeated L2 loss | Revenue losses were fed back into the next revenue base. The engine stores first-hit transaction run rates and rebuilds the commercial-neutral revenue base each quarter. Ongoing lost revenue is identifiable separately from the first default event and ceases on expiry. | Independent fixtures test two customers, three active quarters, expiry, recovery and consistent cash effects. Buyer, supplier and industry stress channels retain separate mechanisms. | FIXED AND VERIFIED |
| P0-03 Payment reconciliation | Transaction headline and run-rate proxies were treated as if they described one payment schedule. Positive run rates are bounded by the reference amount over the modeled term and the engine no longer invents a rate from a headline amount alone. TX24, TX25 and TX58–TX63 are explicitly reference-only. | Schedule date and component checks pass. Verified invoice schedules and termination economics for these transactions remain unavailable. | FIXED, PARTIALLY VERIFIED |
| P0-04 Amazon liquidity and CapEx | A peak outlay was extrapolated and securities were absent from the baseline liquidity bridge. Amazon uses the inherited declining scenario path, the identified commitment floor and a one-time, configurable opening sale. Restricted cash remains separate. | Zero, half and full sale sensitivities and a flat CapEx case ran. The composition of actual maintenance and discretionary outlays remains incomplete. Baseline L3 remains assumption-sensitive. | FIXED, PARTIALLY VERIFIED |
| P0-05 Revenue growth | Linear subtraction could drive persistent extreme contraction. Growth now converges geometrically to configurable entity or sector equilibrium. Explicit demand, capacity and credit shocks have their own channels. | The 1-, 3-, 5- and 10-year cases pass. Four-quarter half-life and terminal growth are scenario assumptions. | FIXED AND VERIFIED |
| P1-01 Financing capacity | An absent financing override reused quarterly default borrowing and equity inflows. Default discretionary capacity is now zero where unavailable except for the dated CoreWeave scenario. Assumed issuance and rollover use shared finite budgets. Committed draws, modeled refinancing, equity and other funding are recorded separately. | Baseline, restricted issuance, freeze and refinancing failure were replayed. Allocation follows model entity order. Budgets represent scenario supply, and disclosed instruments follow their own caps. Aggregate actual private capital capacity is unavailable. | FIXED, PARTIALLY VERIFIED |
| P1-02 Unrelated L4 contagion | Legacy matching compared undefined types. Both paths now use explicit economic peer groups. Diversified cloud, neocloud, AI labs, hardware, utilities, infrastructure operators and project vehicles are distinct. | T19 and a hand-built fixture assert no unrelated-sector hits. Financial firms lack a separately calibrated peer spread model. | FIXED AND VERIFIED |
| P1-03 Corporate risk ranking | Absolute gaps made large companies look riskier. Ranking uses first modeled L3 followed by peak gap divided by annualized opening forecast revenue. Non-operating funds and pools are unranked. The nine diagnostics sit alongside a distinct outbound counterparty count. | Tests check rank ordering and fund exclusion. Ratio coverage and forecast quality differ by firm. The ranking is a conditional scenario ordering. | FIXED AND VERIFIED |
| P1-04 Stress presets | Private stress had limited visibility in the prior version, and renegotiation inherited the same demand shock. Private credit now cuts eligible private draws, scenario funding availability and refinancing success. Renegotiation takes explicit consent and cash amendments without an implicit demand shock. | The private credit case differs from baseline. Contract fixtures verify executed changes and cash conservation. With no supplied amendments the preset exposes the limitation in both languages. | FIXED AND VERIFIED |
| P1-05 NVIDIA freshness | July FY27 Q2 audit fields overrode the October FY27 Q3 release. Opening fields now use the October observation and ignore older ancillary opening anchors when a newer period exists. | Revenue, cash, debt and FCF reconcile to the cited release and supplemental financials. Current marketable equity realizability is unverified. | FIXED AND VERIFIED |
| P1-06 Convertible notes | The legacy overlay placed aggregate AWS exposure on one edge. September principal is now separately recorded for the AWS 2023 and 2024 NPAs, and the converted Google tranches have zero remaining exposure. | The AWS post-close split of the partial IPO conversion is unresolved. The forecast retains the September amounts as conservative per-agreement exposure ceilings, so the summed post-close AWS EAD can overstate actual principal. | UNRESOLVED DATA LIMITATION |
| P1-07 Anthropic IPO cash | Estimated net proceeds were automatically posted and the legacy opening differed from the prospectus. The baseline opens with $95.6B cash and leaves the $36.3B investment balance separate. Estimated $117B net cash posts only when explicitly requested. | Independent boot and cash bridge checks verify exclusion and exactly one optional receipt. Final net issuer cash remains unavailable. | FIXED AND VERIFIED |
| P1-08 Repeated L4 shock | A persistent default could repeatedly shock the same peer. The engine records the pair and applies a capped spread increment once, with a quarterly half-life. | Tests verify one event per pair and 50% next-quarter decay. The spread magnitudes remain scenario assumptions. | FIXED AND VERIFIED |
| P2-01 Guarantee cash | Direct cash mutation bypassed credit draws. Both residual and unallocated guarantee calls now use the shared cash and revolver function. | Cash bridge and existing guarantee fixtures pass. Exact call timing and project-level financing remain scenario inputs. | FIXED AND VERIFIED |
| P2-02 Secondary interest | The hit-quarter spread cost was inconsistently classified. Interest, cash and cash-based interest coverage and DSCR use the same recognized spread costs. | Peer shock test reconciles the interest increase and the existing conservation suite checks cash. | FIXED AND VERIFIED |
| P2-03 Maturity lookahead | Distress reused current-quarter principal as next-quarter obligations. The engine now reads known next maturities and scheduled repayments, and retains unpaid fixed maturity debt in the exposure ledger. | Fixed maturity and known tranche dates are covered. The warning still uses current interest and lease payments as next-quarter proxies and cannot time unallocated annual maturities. | FIXED, PARTIALLY VERIFIED |
| P2-04 Offline UI | Tailwind, D3 and Chart.js required a CDN. All three versions now load pinned assets and licenses from `vendor/`. | Playwright blocked external requests and exercised chart setup, the localized contract controls and the renegotiation limitation in all three pages. See verification below for the broader browser suite. | FIXED AND VERIFIED |
| P2-05 Data integrity | Mixed fiscal periods, FCF scopes and capital-provider data gaps reduced comparability. The data report reconciles current NVIDIA and Micron figures, preserves source currencies, and documents debt coverage. | JPM, Morgan Stanley and SoftBank now have source-backed reference observations. Historical coverage and complete maturity timing remain incomplete. | FIXED, PARTIALLY VERIFIED |
| P2-06 TX65 and SPV debt | TX65 was labeled GPU purchasing. Missing ledger balances were aggregated as zero. TX65 now carries cooling/electrical classification and SPV reconciliation surfaces unknown lender amounts alongside estimated entity-level debt. | CoreWeave consolidation is independently checked. Beignet and Sopaipilla allocations remain unavailable. | FIXED, PARTIALLY VERIFIED |
| P3 Structural limits | Private statements, granular commercial terms, collateral cohorts and calibrated PD/LGD are unavailable or incomplete. The model uses conditional scenarios and exposes source and assumption limitations. No separate P3 IDs were provided in the request. | Institutional validation would require point-in-time histories, verified contractual ledgers and external calibration. | UNRESOLVED DATA LIMITATION |

The principal implementation is in `engine/contagion_engine.js`. Source and classification changes are in `data/`. UI changes are in the HTML pages, the contract dashboard scripts and `vendor/`. The current-model regression is `tests/audit5_remediation.cjs`. Companion tests cover leases, guarantees, amortization, RCF, named debt and reconciliation. Historical report tables retain their original revisions.

## Replayed baseline comparison

| Metric | Audit-named commit API | Starting checkout UI profile | Remediated |
| --- | ---: | ---: | ---: |
| First modeled L3 | AMZN 2027Q4 | AMZN and DLR 2028Q1 | NBIS 2027Q1 |
| Total modeled L3 entities | 9 | 8 | 9 |
| Terminal aggregate funding gap | 598.2392 | 227.2207 | 915.0395 |
| Recognized lender and guarantee losses | 34.8654 | 31.6227 | 71.8358 |
| L2 event impacts | 106.4426 | 10.7258 | 340.2708 |
| Terminal gross entity debt | 1,139.4919 | 1,043.8193 | 512.2069 |
| Terminal quarterly FCF | -22.8626 | 119.6173 | 272.4951 |
| Horizon cumulative FCF | 2,276.6552 | 4,538.4987 | 5,663.4505 |
| Affected entities | 23 | 22 | 19 |
| Maximum reported hop | 2 | 2 | 2 |
| NVIDIA terminal revenue | 0.0008 | 215.4234 | 295.3110 |
| TX59 events after service window | 23 | 0 | 0 |

The gross debt sum includes separately modeled entities when they have balances. Use the SPV reconciliation for consolidated principal. The L2 totals mix lost revenue and other dollar-valued commercial scenario entries. For the new model, default-stream losses are identified separately. The prior model lacked these event tags. A higher L2 total can result when realistic supplier revenue persists and stressed customer streams remain active over a long horizon. The new total measures foregone cash-generating activity across quarters rather than repeated write-downs to a shrinking revenue base. Net FCF of the whole network can rise while vulnerable entities experience larger individual funding gaps.

CoreWeave first L3 is 2028Q3 in the new baseline, 2027Q4 with restricted assumed issuance, 2028Q1 with 40% refinancing availability, and 2027Q1 with a market financing freeze. Named facilities follow their own documented or modeled availability. The prior contract dashboard ranked AMZN, DLR, CORZ, NBIS, SMCI, APLD, NVDA and CRWV first. The new baseline first eight corporate ranks are NBIS, DLR, OPENAI, ORCL, AMZN, APLD, CRWV and CORZ. Rank emphasizes timing and size-adjusted liquidity. The individual diagnostics cover liquidity, leverage, debt service, contractual fixed cash, CapEx rigidity, customer concentration, refinancing, GPU impairment and incoming contagion. Outgoing reach describes scenario systemic footprint.

Amazon first L3 shifts from 2027Q2 with zero securities sales to 2027Q4 at 50% and 2028Q1 at 100% under the declining CapEx path. Flat $72B quarterly CapEx with full realization gives 2027Q4 and a $456.77B peak gap. The base case gives $166.57B peak gap despite $58.443B opening monetization. The result still depends on persistent capital spending, cash conversion, liquidity realization and post-distress extrapolation. The simulation alone does not establish that Amazon would default.

## Stress results

| Case | First modeled L3 | Count | Terminal funding gap | Lender and guarantee losses |
| --- | --- | ---: | ---: | ---: |
| Baseline | NBIS 2027Q1 | 9 | 915.0395 | 71.8358 |
| Financing freeze | CRWV and NBIS 2027Q1 | 10 | 928.5180 | 75.7745 |
| AI demand -50% | NBIS 2027Q1 | 12 | 1526.3542 | 82.9760 |
| GPU haircut 30% | NBIS 2027Q1 | 9 | 922.7808 | 72.3484 |
| GPU haircut 40% | NBIS 2027Q1 | 10 | 931.2088 | 73.8739 |
| GPU haircut 50% | CRWV and NBIS 2027Q1 | 10 | 935.7899 | 74.0212 |
| Spread +100 bp | NBIS 2027Q1 | 9 | 931.2153 | 71.8525 |
| Spread +200 bp | NBIS 2027Q1 | 9 | 947.3847 | 71.8696 |
| Spread +300 bp | NBIS 2027Q1 | 9 | 963.6076 | 71.8871 |
| Systemic | CRWV 2026Q4 | 14 | 1615.6710 | 75.4481 |
| Renegotiation without amendments | NBIS 2027Q1 | 9 | 915.0395 | 71.8358 |
| Private credit stress | CRWV and NBIS 2027Q1 | 10 | 937.2064 | 74.3471 |

## Verification

- All nine non-browser Node suites passed, including the archived Audit 4 table reproduction and the independent Audit 5 test.
- The full Playwright interaction suite passed in Edge for all three pages with external requests blocked. The offline smoke test also checked both languages, local chart assets and the missing-renegotiation-terms message.
- The independent tests reconcile FCF and quarterly cash to $0.0001B over the 1-, 3-, 5- and 10-year forecast cases. They also check debt maturity, shared pool exhaustion and response to stale observations.
- The replay outputs contain 41 cases per snapshot. JavaScript syntax and Git whitespace checks passed. Ruff was unavailable in the local Python environment.

## Research readiness

| Use | Assessment |
| --- | --- |
| Exploratory AI infrastructure credit research | Suitable for reproducible hypothesis and sensitivity analysis with explicit assumption disclosure. |
| Company-level credit risk comparison | Conditional. Compare firms with sufficiently similar cash-flow and maturity coverage. Credit rankings are scenario-dependent. |
| Contractual exposure analysis | Suitable for reviewed disclosed exposures and scenario ranges. Unavailable bilateral terms prevent portfolio-complete EAD or cash-flow claims. |
| Multi-layer contagion analysis | Suitable for mechanism testing and scenario comparisons. Network magnitudes are experimental. |
| Institutional-quality quantitative credit risk research | Research prototype. Requires audited point-in-time data, exposure and maturity completeness, independently benchmarked cash-flow forecasts and empirical calibration. |

The default triggers, probabilities and loss severities are modeling assumptions. They carry no legal default determination or statistically calibrated probability of default.

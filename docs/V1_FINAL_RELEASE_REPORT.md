# AI Credit Network V1.0 research release

V1.0 is scoped to conditional research use under section 13 of the release specification. It reproduces the modeled network and shows where published evidence supports the inputs. It is based on Audit 7.2 commit `12feaaf5b6fc36f98c062b5a21ee47385ddf25cb`. The historical audit documents and prior scenario artifacts are retained. Source profiles use each disclosure’s information date.

- [Historical findings register](V1_HISTORICAL_FINDINGS.md)
- [Financial model methodology](V1_FINANCIAL_MODEL_METHODOLOGY.md)
- [Credit network methodology](V1_CREDIT_NETWORK_METHODOLOGY.md)
- [Data dictionary](V1_DATA_DICTIONARY.md)
- [Data provenance](V1_DATA_PROVENANCE_REPORT.md)
- [Data coverage](V1_DATA_COVERAGE_REPORT.md)
- [Independent validation](V1_INDEPENDENT_VALIDATION_REPORT.md)
- [Stress results](V1_STRESS_TEST_REPORT.md)
- [Research readiness](V1_RESEARCH_READINESS_ASSESSMENT.md)

## Release acceptance evidence

Publication is tied to the exact commit on `release/ai-credit-network-v1.0`. The release check requires successful verification and browser jobs on Ubuntu, Windows and macOS and the cross-platform evidence comparison. [Branch CI](https://github.com/rOOOOOnn/ai-credit-network/actions/workflows/ci.yml?branch=release%2Fai-credit-network-v1.0)

| Acceptance item | Evidence | Remaining work or boundary |
| --- | --- | --- |
| Historical material findings and preserved fixes | [Finding-by-finding register](V1_HISTORICAL_FINDINGS.md) and archived and current regression replays | The register identifies partially verified findings and links each unresolved institutional use to the missing lender allocations, settlement details, or other external evidence. |
| Financial reconciliation and invariants | [Independent calculations](V1_INDEPENDENT_VALIDATION_REPORT.md), 756 default-event rows, 6,480 entity-quarter rows and 12,912 facility-quarter rows reconciled across 24 scenarios | The full network has yet to be independently reconciled against a complete historical input panel. |
| Sources, assumptions and private-company missingness | [Source and evidence rules](V1_DATA_PROVENANCE_REPORT.md) and [entity coverage](V1_DATA_COVERAGE_REPORT.md) | Several public company histories are partial. Private financial statements, facility allocations, covenant terms and GPU collateral inventories remain incomplete. |
| Point-in-time integrity | [Observation and importer regression](../tests/v1_financial_observations.cjs) checks publication dates and earlier filing inputs for derived quarters | The normalized catalog, financing disclosures and the contract disclosure view honor dated queries. Legacy facility, relationship and asset inventories are repository snapshots. Point-in-time issuer coverage is limited to records with dated evidence. |
| Operational data pipeline and normalized model inputs | [Snapshot importer](../scripts/import_sec_companyfacts.cjs), [coverage export](../scripts/build_v1_coverage.cjs) and the source-calibrated browser and replay scenarios | The release uses checked-in evidence and offline SEC snapshots. The SEC endpoint returned HTTP 403 in the release environment. The explicit calibration covers eligible cash, revenue and operating cash flow. |
| Independent L1–L4 validation | [Four-layer fixture](../tests/v1_integrated_contagion.cjs) independently reconciles an endogenous default and checks input order invariance | The passing fixture establishes the modeled transmission mechanism under controlled inputs. |
| Historical and V1 scenario reproducibility | [Stress report](V1_STRESS_TEST_REPORT.md) links V1 results, historical cases, reverse stresses and liquidation controls | The V1 reverse stress compares 63 tested points and identifies the first tested shock that meets the documented severity thresholds. Values between tested points remain unresolved. |
| Cross-platform and browser CI | [GitHub Actions workflow](../.github/workflows/ci.yml), including comparison of coverage and stress artifact hashes | Verify all jobs and the evidence comparison at the final commit. |
| Release documentation and remote branch | The nine documents above and the [GitHub release branch](https://github.com/rOOOOOnn/ai-credit-network/tree/release/ai-credit-network-v1.0) | Verify the remote ref again after final acceptance. |

## Evidence boundaries

Unknown contracted balances, lender shares, collateral schedules and private-company financial fields remain unknown. These gaps can change the timing of defaults, private-credit capacity, and the amount and allocation of losses. Contract values and financing commitments retain their reported basis and do not imply receipts. The deterministic scenarios use documented assumptions for these exposures. The research release supports sensitivity analysis and reconciliation of the modeled ledgers. Institutional underwriting or forecasts validated against actual workouts require the missing evidence described in the [readiness assessment](V1_RESEARCH_READINESS_ASSESSMENT.md) and [historical findings register](V1_HISTORICAL_FINDINGS.md).

## Data and model status

The release source catalog has 1,465 normalized observations from twenty-three issuers. The generated inventory includes 77 facility records, eight modeled funding nodes, 33 commercial or operational relationships and nine hardware disclosures inherited from the baseline. Inventory totals include records with unverified terms and superseded facilities. The renderer distinguishes published observations from forecast facility balances.

The live SEC acquisition route returned HTTP 403. The snapshot importer has a local fixture. The [source-calibration candidate run](https://github.com/rOOOOOnn/ai-credit-network/actions/runs/47622311077) passed all six Ubuntu, Windows and macOS verification and browser jobs at commit `20addcf5ebdec5e2d00cb7cbb8af256d39c1255d`. Check the [release-branch run history](https://github.com/rOOOOOnn/ai-credit-network/actions/workflows/ci.yml?branch=release%2Fai-credit-network-v1.0) for each subsequent exact commit. Successful verification jobs archive coverage at the December 6, 2026 release evidence cutoff and the reproducible scenario outputs.

Audit 4 report tables are replayed at their original commit by `tests/audit4_report.cjs`. The legacy standalone cohort assertion expects a refresh that later workout rules can suspend, so the archived check remains pinned to the original engine. The V1 temporary outage fixture runs on the release engine.

A source-calibrated replay uses same-period cash, revenue and operating cash flow published by December 6, 2026 where the catalog has a coherent set. The remaining opening fields and issuers without a coherent set retain documented baseline inputs. All three simulator pages expose this scenario and link to each applied opening source in the 2026Q4 financial profile.

Amazon covers twelve consecutive quarters for net sales, operating income, operating cash flow and gross cash CapEx, with calculated FCF on the same basis. Cash balances are available for a smaller set of periods.

Alphabet now covers twelve quarters for revenue, operating income, operating cash flow, cash CapEx and calculated FCF. Some older quarters are sourced from comparative columns and carry the date of the disclosure used.

Meta now covers twelve quarters for revenue, operating income, operating cash flow, cash purchases of property and equipment and calculated FCF. The calculated metric uses cash capex and therefore excludes principal payments on finance leases, which Meta includes in its separately defined non-GAAP FCF.

NVIDIA covers twelve consecutive calendar-quarter buckets for revenue, GAAP operating income and operating cash flow. Records retain the fiscal quarter and actual period ends, including off-cycle closes. Standalone cash CapEx remains unfilled where the issuer groups property and equipment with intangible asset purchases.

CoreWeave quarterly revenue, operating income, reported operating cash flow and cash CapEx cover Q4 2024 through Q3 2026. Cash CapEx includes capitalized internal-use software as disclosed. The 2026Q3 operating cash flow includes reported working-capital effects.

Nebius has nine consecutive quarters of reported revenue, operating income or loss, and total operating cash flow from Q3 2024 through Q3 2026. Older quarters use comparative disclosures and retain the filing dates and the reported consolidation scopes. Operating cash flow includes discontinued operations where reported. All nine quarters also include cash purchases of property, equipment and intangible assets and calculated free cash flow.

Applied Digital GAAP revenue and operating income or loss cover eight consecutive calendar-quarter buckets through Q3 2026. The records retain off-cycle fiscal close dates and the source’s reporting scope. Quarterly operating cash flow and reported cash capital spending cover nine consecutive calendar-quarter buckets from Q3 2024 through Q3 2026. The spending measure and calculated free cash flow use the consolidated cash-flow line for purchases of property, equipment and other assets, which the filings report as a combined amount.

Core Scientific covers ten consecutive quarters for GAAP revenue and operating income or loss from Q2 2024 through Q3 2026. The series starts after its January 2024 emergence from Chapter 11. Comparative and amended figures retain the disclosure date used. Quarterly operating cash flow, cash purchases of property, plant and equipment, and calculated free cash flow cover Q1 2024 through Q3 2026. The 2025 cash-flow series uses the March 2026 amendments and annual report.

Constellation Energy and Vistra each have nine consecutive quarters of operating revenue and operating income and eight consecutive quarters of operating cash flow, reported cash capital expenditures and calculated free cash flow through Q3 2026. Constellation uses the parent company consolidated statements. Vistra cash capital expenditures include nuclear fuel purchases and long-term service agreement prepayments.

IREN has nine consecutive quarters of revenue, operating income or loss, operating cash flow, cash capital expenditures and calculated free cash flow through Q3 2026. Capital spending includes separately disclosed cash payments for computer hardware. The September 2026 filing presents its financial statements in whole USD millions.

Oracle covers twelve consecutive quarters for GAAP revenue and operating income and thirteen for operating cash flow, gross cash capital expenditures and calculated free cash flow through Q3 2026. The earlier cash-flow releases retain their publication dates and the two reported fiscal-year-to-date values used for each derived quarter. Gross capital spending precedes financing offsets. Oracle also has ten quarters of current marketable securities and combined current and noncurrent borrowings at their disclosed carrying values.

AMD covers twelve consecutive quarters for GAAP revenue, gross profit, operating income, operating cash flow and cash CapEx, with calculated free cash flow. The source references identify periods that use operating cash flow from continuing operations. Comparative columns retain the dates of the releases used. Cash and short-term investments are included for September 2026.

Micron covers twelve consecutive calendar-quarter buckets for GAAP revenue, gross profit, operating income, quarterly operating cash flow and gross cash CapEx. Calculated FCF deducts gross property, plant and equipment purchases before government incentives and sale proceeds. The panel preserves the fiscal reporting dates, including the September 3 close of fiscal Q4 2026.

Broadcom covers twelve consecutive calendar-quarter buckets for GAAP revenue, gross profit, operating income, quarterly operating cash flow and cash CapEx. The issuer disclosures also supply cash and cash equivalents for the August 2, 2026 fiscal close.

Digital Realty covers twelve consecutive quarters for consolidated operating revenues and operating income as presented in the cited releases. Later comparative presentations retain their publication dates and include property gains in operating income where the issuer presents them there.

Digital Realty operating cash flow and cash improvements to real estate cover twelve consecutive quarters. Derived quarters retain both SEC filing inputs, including the annual and nine-month inputs for fourth-quarter calculations. Calculated FCF deducts improvements to real estate and excludes separately reported acquisitions.

Equinix covers twelve consecutive quarters of consolidated GAAP revenue, gross profit and operating income. Comparative columns retain the publication dates of the cited earnings releases.

Equinix now also covers twelve consecutive quarters for operating cash flow and purchases of other property, plant and equipment. This cash CapEx basis excludes separately reported real estate purchases. Calculated FCF uses that same basis and derived quarters retain the underlying filing inputs.

Dell covers thirteen consecutive fiscal quarters, including all twelve target historical calendar-quarter buckets, for GAAP revenue, gross profit, operating income and operating cash flow, plus cash capital expenditures including capitalized software before dispositions. Calculated FCF uses that same basis. Cash is included at the July 31, 2026 fiscal close. Earlier comparative periods use Dell’s revised presentation where the issuer corrected the timing of supplier credits.

Hewlett Packard Enterprise covers thirteen consecutive fiscal quarters, including all twelve target historical calendar-quarter buckets, of GAAP revenue, gross profit, operating income and operating cash flow plus cash investments in property, plant and equipment and software assets. Calculated FCF uses gross cash spending before sale proceeds and exchange-rate effects.

Supermicro covers twelve consecutive target quarters for GAAP revenue, gross profit, operating income, operating cash flow and cash purchases of property, plant and equipment. The cash flow rows preserve filing inputs for derived quarters. The September 2026 balance sheet supplies cash and cash equivalents.

Vertiv covers twelve consecutive quarters for GAAP net sales, operating profit, operating cash flow and cash capital expenditures. Gross profit deducts the reported cost of sales from net sales. The September 2026 balance sheet supplies cash and cash equivalents.

# V1 data coverage

The [coverage generator](../scripts/build_v1_coverage.cjs) reports all network entities and target metrics, including explicit missing quarters and baseline estimate periods. Microsoft covers twelve consecutive quarters for revenue, operating income, operating cash flow, cash CapEx, cash and calculated free cash flow, with original earnings release dates retained. The complete catalog contains 1,498 observations across twenty-three issuers, including cash-flow and balance-sheet disclosures for Microsoft and Meta and fiscal-period coverage for Applied Digital. The earlier [historical entity matrix](entity_data_coverage_matrix.md) describes baseline input coverage on its original definitions.

Run `node scripts/build_v1_coverage.cjs --as-of YYYY-MM-DD` for a dated export. The cutoff applies to source publications, normalized financial observations, financing disclosures and their coverage entries. The facility, funding node, relationship and hardware inventories and the baseline estimate counts describe the repository snapshot. The export lists each section's date basis in `inventoryBasis`.

| Priority | Data gap | Conclusions affected |
|---|---|---|
| 1 | Time-aligned cash flow, debt maturities and committed liquidity | Default timing and refinancing gaps |
| 2 | Legal borrower, creditor allocations, covenant and seniority terms | Credit loss attribution and funding concentration |
| 3 | Deployable fund capital and contractual leverage | Continued financing and systemic propagation |
| 4 | Pledged GPU cohorts, lien priority and observable disposal outcomes | Recovery timing and loss severity |
| 5 | Customer concentration, enforceable contracts and energized capacity | Commercial and operational contagion |
| 6 | Realized exposure and default panels | Calibration and systemic probabilities |

The Anthropic prospectus supplies seven quarters of operating statements and the September 2026 cash and investments balance. OpenAI lacks a verified quarterly statement series. Anthropic quarterly cash-flow coverage remains incomplete. Undisclosed private bilateral credit allocations and contractual terms remain gaps. Public issuer histories also remain incomplete. Availability of these data is separate from the work needed to ingest and verify them.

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

The facility export retains the baseline's cited exposure basis, legal borrower names, disclosed coupons, maturity and commitment termination dates, and principal schedule assumptions where available. Of the 77 facility records, 50 lack an assigned funding node. Their facility records retain a null funding node, and the funding-node inventory lists only the eight identified model nodes. A named model node can still have an unverified bilateral allocation.

The relationship inventory retains the underlying contract terms and field-level evidence, including disclosure dates, minimum-payment periods, exceptions, posting treatment and power delivery phases. Modeled substitution inputs are listed separately. A disclosed aggregate minimum with an empty payment schedule supplies no quarterly payment amount. Issuer customer cash evidence is listed by supplier and does not establish customer revenue shares.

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

The December 10 catalog update normalizes 21 additional carrying-value borrowing observations and four marketable-securities observations from issuer filings already cited in the audited balance-sheet evidence. NVIDIA’s observation uses its October 25 fiscal close and calendar Q4 bucket. Alphabet’s gross current securities include the disclosed restricted portion. The added balances are source observations. The historical cash series still has gaps. [Balance-sheet observations](../data/research/public-balance-sheet-evidence.json)

The update also records four earlier Microsoft short-term investment balances. Each subtracts separately reported cash from the combined balance in the same earnings release. The point-in-time export includes annual principal schedules for CoreWeave, Digital Realty, Equinix and Applied Digital, preserving the original calendar-year or fiscal-year buckets. These issuer-level principal schedules are separate from individual facility maturities.

NVIDIA FY27 Q2 and Q3 include quarterly cash purchases of property, equipment and intangible assets and calculated FCF on that gross-spending basis. FY27 Q3 calculated FCF is USD 43,831 million. NVIDIA’s separately defined FCF is USD 43,777 million after USD 54 million of asset-financing principal. [Q3 earnings exhibit](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/q3fy27pr.htm)

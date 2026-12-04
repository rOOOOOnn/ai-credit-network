# Audit 6 financial validation

Amounts are USD billions. The source-date convention remains the Audit 5 forecasting snapshot. The opening forecast quarter is 2026Q4.

## Amazon debt and interest bridge

| Component | Opening treatment | Rate basis |
| --- | --- | --- |
| Total modeled borrowing | 181.267 | Includes the modeled principal and carrying-value coverage basis |
| Funded term loan | 17.5 | SOFR plus 62.5–87.5 basis points, maturing September 2029 |
| Floating notes | 5.5892 across three disclosed cohorts | SOFR plus 44–59 bp and 58 bp, and EURIBOR plus 35 bp. The euro principal conversion uses the reported issuance-group translation ratio. |
| Fixed notes | 156.9338 across 13 disclosed cohorts | Stated coupon ranges. The base takes the midpoint of each range. |
| Unclassified debt | 1.244 | Fixed-rate proxy unless the scenario explicitly assigns some of this balance to floating |
| Equipment and revolvers | No opening funded exposure | Interest starts on opening drawn balances in the forecast. Discrete quarterly timing omits draw-day accrual. |

Quarterly accrual is principal × applicable annual rate × ¼. The forecast uses a flat 4.0% SOFR and 2.5% EURIBOR as assumptions. A floating-rate shock increases the relevant reference rate and respects provided floors, caps and reset dates. The model uses announced facility maturities and disclosed quarterly schedules. Coupon mix within individual fixed cohorts, exact floating tranche translations, hedges and repayment attribution remain incomplete. The model scales residual note cohorts as residual principal falls. In the absence of a supported term sheet it uses an all-in market proxy for eligible equipment borrowings. [Amazon Q3 2026 Form 10-Q, Note 5 and Item 5](https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm)

Opening interest reconciles as $0.2078B named term-loan accrual, $1.6624B fixed notes, $0.0547B floating notes and about $0.015B on unidentified debt, totaling $1.9399B. The published Q3 $1.691B GAAP interest expense and $1.377B reported cash measure have different timing and scopes from full-quarter opening-balance accrual. The September term draw alone contributes up to roughly $0.139B of timing difference when comparing full-quarter accrual with one month. Remaining differences include coupon mix, intra-quarter issuance, fees, leases, financing obligations and capitalization. The Q3 reported amounts remain historical anchors for comparison. The lower and upper coupon assumptions generate $1.6025B and $2.2773B opening interest.

| Shock | Opening Amazon interest |
| --- | ---: |
| 0 bp | 1.9399 |
| +100 bp | 1.9976 |
| +200 bp | 2.0553 |
| +300 bp | 2.1131 |

The +100 bp check is approximately $23.0892B × 1% ÷ 4. Opening interest in the paired obsolete-rate run is $3.3988B. Excess interest over the first six quarters is $8.6592B in the paired Audit 6 comparison. Paired results control for other code changes. The original Audit 6 audit compared a different forecast path and quoted approximately $10.2B. The +200 bp floating-only run matches the generic +200 bp reference-rate run by construction. Fixed-rate legs are held unchanged in the hand-calculated regression.

The $80B secured equipment facility covers eligible purchase orders from 2027Q1 through 2028Q3, subject to order timing and pricing. Each draw matures five years after origination. The filing reports a separate $20B unsecured revolver total. The base has zero equipment draws because there is no verified qualifying draw schedule. The scenario posts two $10B draws against independently stated $10B eligible-purchase assumptions and moves modeled default to 2028Q3.

Amazon has no assumed market rollover in the baseline horizon because the modeled borrower defaults before the September 2029 term maturity and its instrument becomes nonperforming. A lower-CapEx control has $14.5775B cumulative rollover, including named facility maturities and facility rollover where eligible. Financing capacity, market refinancing propensity and failure are scenario-driven. The model has no evidence of committed replacement financing for the Amazon term loan.

## Persistent balances and cash

The test borrower opens with $5B of bonds and $0.3B cash. The first $3B maturity leaves $2.7B unpaid, and the following $2B maturity raises aggregate unpaid principal to $4.7B. A subsequent $10B cash receipt leaves default active. A $1B payment reduces arrears to $3.7B. Further cash repayment and a documented waiver cure the two obligations. A separate rescheduling fixture preserves principal until the new maturity. Principal repayments affect cash and debt once. Waiver is a noncash reduction and is identified separately from cash recovery, although the aggregate bridge groups it with other noncash debt movements. LGD recognition on the instrument remains deduplicated. Borrower and lender transition and balance details are retained in event and facility ledgers.

The permanent state applies to modeled payment or explicit forced default. Financial distress can abate as cash flows improve. The system continues to show modeled funding exhaustion as Level 3 even when a specific unpaid obligation has not been identified. Covenant breach and legal status remain separate unavailable fields unless evidence is supplied.

## Funding pool conservation

At each quarter close, remaining deployable capacity equals opening deployment capacity plus cumulative cash principal recoveries on identified pool facilities less cumulative modeled private facility draws and discretionary debt or refinancing. The ledger shows remaining capacity before reservation and separately deducts known undrawn allocations for new issuance. Committed potential draws share a proportional budget under reserve shortfalls. The initial quarter allocation is fixed before borrowers draw, so one borrower’s draw cannot reduce another borrower’s allocated share. Recovered private principal becomes available in the next quarter. The remaining uncommitted budget is allocated in entity input order, with refinancing before new debt for an individual borrower. This is a deterministic scenario rule. No creditworthiness inference follows from queue priority. Unidentified funding and repayments cannot be assigned to a pool with confidence. Rollover attributed to a replacement instrument remains tracked with a configurable maturity. General market funding from the synthetic pool is a scenario proxy for sources without identified allocation. Equity has a distinct cumulative cap.

The independent pool fixture gives two borrowers a common $2.5B budget and verifies that combined drawdowns stop at $2.5B across quarters. A separate $1B repayment increases $2.5B of initial deployable capacity to $3.5B. The baseline pool closes the five-year window with $252.4257B before remaining reservations, including $16.4822B traced repayments against $14.0565B draws. The $60B private contraction case closes with $72.2488B. Neither measures actual systemwide financing supply.

## Company scorecards and opening metrics

The primary liquidity score is worst quarterly cash deficit or negative headroom, after undrawn lines and unpaid maturity balances, divided by annualized opening modeled revenue. Positive values are weaker. The other eight measures preserve independent orderings. Low DSCR ranks as worse and the other measures rank higher values as worse. Equal displayed values are ordered by entity ID. Missing measures stay unranked. Fund complexes keep available exposure diagnostics and systemic footprint but are excluded from borrower ranks. Opening-quarter DSCR and full-horizon liquidity answer different questions, and no weights are used.

| Company | Cash | Marketable securities reported | Opening debt | Undrawn after draws | Interest | OCF | CapEx | FCF | Liquidity rank | First modeled default |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Amazon | 55.783 | 58.443 | 181.267 | 20 | 1.9399 | 45.426 | 72 | -26.574 | 9 | 2028Q2 |
| Microsoft | 20.281 | 44.228 | 35.481 | 0 | 0.3726 | 60.7776 | 44 | 16.7776 | 12 | — |
| Alphabet | 56.334 | 208.764 | 127.485 | 10 | 1.4023 | 45.1789 | 49 | -3.8211 | 13 | — |
| Meta | 11.222 | 71.227 | 84 | 0 | 1.0920 | 35.0576 | 34 | 1.0576 | 10 | — |
| NVIDIA | 29.089 | 68.642 | 32.371 | 0 | 0.3885 | 53.1976 | 4.8 | 48.3976 | 15 | — |
| Oracle | 36.369 | 0.708 | 125.337 | 10 | 1.7547 | 12.4552 | 19.5 | -7.0448 | 6 | 2027Q4 |
| CoreWeave | 4.122 | 0.062 | 46.873 | 0.754 | 0.8544 | 2.1830 | 5.2 | -3.0170 | 3 | 2027Q1 |
| Nebius | 7.4256 | — | 16.478 | 0 | 0.2141 | -0.2461 | 5.8 | -6.0461 | 1 | 2027Q1 |
| Applied Digital | 2.9499 | — | 6.3766 | 0 | 0.1435 | 0.0222 | 0.5 | -0.4778 | 5 | 2028Q1 |
| Core Scientific | 0.8039 | — | 4.385 | 0.1 | 0.0674 | 0.0704 | 0.2 | -0.1296 | 2 | 2028Q2 |

Reported securities may include restricted positions. The results JSON includes funding requirements, terminal default status, individual dimension ranks, source-financing amounts and outbound reach. Oracle combines material borrowing with opening cash burn. Nebius and Applied Digital have weak debt-service coverage in the opening projection. Core Scientific combines high sales-normalized debt and high disclosed concentration. CoreWeave's position is driven by capital intensity and early financing dependence. The larger positive cash generators have stronger opening service coverage despite material customer or network exposure.

## L2 recovery

The controlled fixture has two customers lose $1.5B each per quarter. Both cure with revenue still at $7B. A 50% restoration then lifts revenue to $7.75B while the other contract terminates. Reinstatement raises it to $8.5B. A second default lowers it to $7B, and expiration eliminates the residual effects in the next quarter. Reinstatement operates on the modeled run-rate impairment. Prior realized losses and billed arrears stay in the ledgers. In the network replay, a separate explicit TX59 reinstatement reduces the mapped 2027Q1 run-rate loss from $2.4B to zero.

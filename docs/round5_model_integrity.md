# Round 5 model integrity review

This report describes the earlier optional profile. Current findings and results appear in the [Audit 5 remediation report](audit5_remediation_report.md).

The baseline is commit 7780f014d80b720e16971e3c5956431f89b56006. Every case reruns 50 entities and 82 input transactions to 2033Q4. Values are USD billions unless shown as percentages. A dash under first L3 means the trigger was absent within the window. The trigger is modeled liquidity exhaustion or a forced scenario event. It carries no legal finding or calibrated probability.

## Root causes and corrections

| Area | What was reproduced | Correction and location | Remaining limits |
| --- | --- | --- | --- |
| Commercial lifecycle | TX59 continued after 2028Q4 because a static commitment kept it active. | Round 5 passes contractual maturity to `getTransactionLifecycle`, the active network, and commercial contagion. The separate payable ledger can still settle opening arrears and generates no new scheduled charges after expiry. | The six dates are modeled service windows. Contract extensions require evidence. |
| TX58 through TX63 | TX59 multiplies a heuristic $13B quarterly figure by 20 periods, inconsistent with treating the $64B reference as a payment commitment. A crisis cut and subsequent default could both charge the same relationship in one quarter, and an estimated exposure could also create implied bad debt. | `commercialQuarterlyProxy` uses the lower of the legacy quarterly estimate and aggregate exposure divided by modeled service quarters. A $64B reference over 20 quarters caps the quarterly scenario exposure at $3.2B. The contagion loop nets earlier crisis losses, excludes proxy-based AR impairment, and unwinds that temporary commercial loss before projecting the next quarter. | Aggregate and quarterly legacy values are proxies. Verified contract values, invoices, outstanding receivables and dates remain unavailable. Proxy exposure never posts bilateral contractual cash. |
| Debt maturity | An undrawn balance could maintain visibility while already funded exposure followed the same visibility rule. Under cash shortfall, fixed maturity principal could be reported paid from an already negative projected cash balance. | `computeTransactionEAD` and the financing ledger distinguish expiry of draw availability from funded exposure. In `evaluateDistress`, unpaid fixed maturity principal returns to lender outstanding and borrower debt while still counting toward liquidity shortfall and funding gap. | Cash settlement for structured tranche maturities and creditor payment priority are inherited. The model keeps default exposure visible for review and does not determine legal acceleration, restructuring or recovery dates. |
| CoreWeave | The 29 forward quarters applied assumed equity and incremental borrowing repeatedly. | `round5DefaultFinancing` applies the existing scenario request sizes only to 2027. The finite budget admits up to $24.8B of new debt and $6B of equity, converted to actual model funding using market availability and risk factors. The default plan stops origination after the first simulated default. Separate rollovers and contractual draws follow facility logic. `scenarioCapitalAccounting` tracks new debt as unallocated and cumulative modeled equity proceeds. | No named lender or assumed commitment for the 2027 plan. Unit share counts and ownership dilution require a separately supplied equity valuation. A user-authored financing plan has its own rules. |
| Amazon | A flat $72B quarterly cash CapEx input persisted to the terminal year. | `ROUND5_PATHS` sets declining, elevated and persistent investment paths while keeping the disclosed capital floor and classified CapEx rules where applicable. Downside and severe paths lower the cash conversion assumption. Company overrides still allow fixed CapEx tests. | Gross capital spending, contractual commitments and reported FCF have different scopes. The published obligations do not identify a quarterly capex flexibility split. |
| NVIDIA | Subtracting one percentage point every quarter eventually projected a persistent contraction in the base case. | `ROUND5_PATHS` supplies piecewise quarterly growth assumptions with a stable terminal rate and independent network losses. The severe path remains negative. | Long-run growth, margins and reinvestment are uncalibrated scenario inputs. Cash balances are sensitive to inherited costs and financing or distributions. |
| Anthropic | The current Audit 4 profile already selects the prospectus estimate once, instead of the $107.3B legacy schedule. | The Round 5 state exposes September opening cash, separate investments, proceeds estimate, included offering cash and the after-offering cash bridge. The exclude switch posts zero. The issuer close established timing and share counts. | Final net cash received is unavailable. Short-term investments enter cash only in the separate sale scenario. |
| Risk interpretation | The established L3 label is a simulated default. The ordinary L3 route is a liquidity threshold, while L1 is a cash warning and L2 is modeled debt-service stress. | The engine retains the separate classes and reports modeled maturity shortfalls as a separate trigger cause. The report orders by first L3 across the network and gives the exact horizon. | Actual default requires independent instrument-level disclosure. An L3 ranking cannot support a legal or investment conclusion on its own. |

## Assumption and evidence register

- **Actual historical cash flow.** Amazon reported $77.259B in gross Q3 property and equipment purchases and $42.422B in operating cash flow. The $72B quarterly forward input is a scenario, and the $64B TX59 reference and $13B quarterly figure are estimates. The Amazon earnings release and NVIDIA customer-concentration note do not substantiate a purchase schedule between these companies. [Amazon results](https://www.sec.gov/Archives/edgar/data/1018724/000101872426000038/amzn-20260930xex991.htm) ? [NVIDIA FY2027 Q2 10-Q](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000075/nvda-20260726.htm)
- **Disclosed obligations.** Amazon disclosed $159.640B of unconditional property and equipment obligations. The $13.955B opening-quarter capital bucket remains a separate protected floor where applicable. This is neither total historical CapEx nor a schedule for TX59. [Amazon September 10-Q](https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm)
- **Forecast assumptions.** Amazon CapEx anchors at 2026Q4, 2027Q4, 2028Q4 and 2029Q4 are 72/65/62/60 in base, 72/72/70/65 in downside and 75/75/75/75 in severe. Cash conversion in the latter two paths is multiplied by 0.95 and 0.90. NVIDIA quarterly growth anchors are 8/4/2.5/2% in base, 8/0.5/0/1% in downside and 8/-5/-6/-2% in severe. The terminal quarterly rates compound to approximately 8.24%, 4.06% and -7.76% annually before network effects. The engine interpolates the anchors by quarter and holds the final values. These are scenario parameters, not issuer guidance.
- **CoreWeave.** Historical financings and named facilities retain prior source treatment. The dated scenario uses four quarters, preserving legacy requested sizes for a controlled comparison. No future issuer commitment or lender was inferred. Unfilled 2027 capacity remains visible for comparison, but expires for origination when the schedule ends. [CoreWeave September 10-Q](https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/crwv-20260930.htm)
- **Anthropic.** The September cash and current-investment amounts are disclosed. The prospectus estimates net issuer proceeds of $117B with the full option, inclusive of the concurrent private placement. The closing filing confirms full option exercise and identifies selling shareholder shares separately. Final issuer net proceeds are unavailable. [Prospectus](https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm) ? [Closing 8-K](https://www.sec.gov/Archives/edgar/data/2130357/000162828026075973/ant-20261119.htm)

## Reproduction and scope

Run `node scripts/replay_round5.cjs` for the tables. The main network pages select Round 5 and expose downside and severe presets. Use `runSimulation(..., { round5: true })` for the corrected base or individual `round5.lifecycle`, `round5.financing` and `round5.forecasts` flags for attribution. The previous research dashboard and historical replay retain their Audit 4 model profile so their published figures remain reproducible. Browser tests exercise both profiles.

The severe comparison combines persistent CapEx and revenue contraction with 30% funding availability, 40% refinancing, a 12% borrowing assumption, 325 bp tightening, and a 40% GPU collateral haircut. Negative forecast cash after an L3 event continues to represent simulated unmet funding, without implying the company could continue operating without restructuring.

## Reproducible results

### Network results
| Case | AMZN first L3 | NVDA first L3 | CRWV first L3 | ANTHROPIC first L3 | All entities with an L3 trigger |
| --- | --- | --- | --- | --- | --- |
| Original | 2027Q4 | 2032Q1 | 2032Q3 | - | AMZN 2027Q4, DLR 2028Q1, CORZ 2028Q3, NBIS 2030Q1, SMCI 2030Q3, APLD 2031Q3, NVDA 2032Q1, CRWV 2032Q3, SPCX_XAI 2032Q4 |
| Lifecycle only | 2027Q4 | - | 2032Q3 | - | AMZN 2027Q4, DLR 2028Q1, CORZ 2028Q3, NBIS 2030Q1, SMCI 2030Q3, APLD 2031Q3, CRWV 2032Q3, SPCX_XAI 2032Q4 |
| Financing only | 2027Q4 | 2031Q4 | 2028Q3 | - | AMZN 2027Q4, DLR 2028Q1, CORZ 2028Q3, CRWV 2028Q3, NBIS 2030Q1, APLD 2030Q3, SMCI 2030Q3, NVDA 2031Q4, SPCX_XAI 2032Q4 |
| Forecasts only | 2028Q1 | - | 2033Q2 | - | AMZN 2028Q1, DLR 2028Q1, CORZ 2028Q3, NBIS 2030Q2, SMCI 2030Q3, APLD 2031Q4, SPCX_XAI 2032Q4, CRWV 2033Q2 |
| Combined | 2028Q1 | - | 2028Q3 | - | AMZN 2028Q1, DLR 2028Q1, CORZ 2028Q3, CRWV 2028Q3, NBIS 2030Q1, SMCI 2030Q3, APLD 2030Q4, SPCX_XAI 2032Q4 |
| Severe | 2027Q1 | 2032Q2 | 2026Q4 | - | CRWV 2026Q4, AMZN 2027Q1, NBIS 2027Q1, DLR 2027Q2, SPV_CRWV8 2027Q3, ORCL 2027Q4, APLD 2028Q1, CORZ 2028Q1, OPENAI 2028Q1, SMCI 2030Q2, SPCX_XAI 2030Q3, EQIX 2031Q3, IREN 2032Q2, NVDA 2032Q2 |

### Amazon
| Case | 2033Q4 CapEx | 2033Q4 FCF | Peak funding gap |
| --- | --- | --- | --- |
| Original | 72.0000 | -18.0260 | 149.6682 |
| Lifecycle only | 72.0000 | -15.4404 | 123.5527 |
| Financing only | 72.0000 | -17.9203 | 160.4519 |
| Forecasts only | 60.0000 | -5.6269 | 36.2879 |
| Combined | 60.0000 | -3.2743 | 36.2879 |
| Severe | 74.2812 | -52.7234 | 1100.8612 |

### Amazon CapEx sensitivity
| Quarterly scenario input | First L3 | 2033Q4 CapEx | 2033Q4 FCF | Peak funding gap |
| --- | --- | --- | --- | --- |
| 60.0000 | - | 60.0000 | -2.5518 | 6.9875 |
| 65.0000 | - | 65.0000 | -8.0085 | 35.0000 |
| 70.0000 | 2027Q4 | 70.0000 | -13.3202 | 78.2783 |
| 72.0000 | 2027Q4 | 72.0000 | -15.3714 | 134.3521 |
| 75.0000 | 2027Q3 | 75.0000 | -18.3184 | 223.7026 |
| Declining | 2028Q1 | 60.0000 | -3.2743 | 36.2879 |

### NVIDIA
| Case | 2033Q4 revenue | 2033Q4 modeled growth (%) | Total TX59 L2 revenue loss | TX59 L2 after expiry |
| --- | --- | --- | --- | --- |
| Original | 0.0008 | -77.7800 | 103.5072 | 53.2931 |
| Lifecycle only | 14.2437 | -20.0000 | 13.2800 | 0.0000 |
| Financing only | 0.0002 | -75.0000 | 98.6635 | 48.9228 |
| Forecasts only | 157.2648 | 0.9400 | 35.1000 | 0.0000 |
| Combined | 215.4234 | 2.0000 | 8.6400 | 0.0000 |
| Severe | 29.7944 | -3.2400 | 15.6351 | 0.0000 |

### CoreWeave
| Case | First L3 | Total assumed equity | Total assumed new debt | Total debt rollover | Ending remaining issuance capacity |
| --- | --- | --- | --- | --- | --- |
| Original | 2032Q3 | 43.5000 | 109.7401 | 8.5443 | - |
| Combined | 2028Q3 | 6.0000 | 16.4424 | 0.7552 | 8.3576 |
| Combined without assumed equity | 2028Q1 | 0.0000 | 16.4424 | 0.7552 | 8.3576 |
| Severe | 2026Q4 | 0.0000 | 0.0000 | 0.0000 | 30.8000 |

### Anthropic
| Case | Opening cash | Current investments | Equity offering cash posted | 2026Q4 closing cash | 2033Q4 closing cash | First L3 |
| --- | --- | --- | --- | --- | --- | --- |
| Include estimated issuer net proceeds | 95.6000 | 36.3000 | 117.0000 | 215.2262 | 182.0952 | - |
| Exclude estimated issuer net proceeds | 95.6000 | 36.3000 | 0.0000 | 98.2262 | 65.0952 | - |

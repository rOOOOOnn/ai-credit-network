# V1 independent validation

Audit 7.1 preserves independent worksheet-style results, tolerances and pass/fail evidence in its [validation report](audit7_1_independent_validation_report.md) and [machine-readable evidence](audit7_1_independent_evidence.json). Run `node tests/audit7_1_independent.cjs` and the Audit 6, 7 and 7.1 mutation suites.

The V1 source regression hand-checks Microsoft FY25 Q4 cash CapEx and operating cash flow. USD 42,647 million less USD 17,079 million equals USD 25,568 million. The fixture compares this expected result with the normalized calculation at zero tolerance in USD millions. It also checks publication-date gating, invalid and missing dates, revision selection and separation of forecasts from observed results. Run `node tests/v1_financial_observations.cjs`.

The new capacity fixture starts from USD 20 billion in quarterly revenue and applies a 25% outage. Revenue falls to USD 15 billion and operating cash flow falls to USD 7.5 billion at a 50% cash margin. The next quarter recovers the previous revenue base while the cash shortfall remains. Run `node tests/v1_capacity_disruption.cjs`.

The retained fixtures cover individual accounting mechanisms. Independent end-to-end validation of the full network on a complete normalized financial panel remains outstanding.

The integrated fixture starts with a borrower whose USD 2 billion CapEx exhausts opening cash. It independently reconciles the lender's USD 4 billion impairment and USD 32 billion ending NAV, the supplier's USD 2 billion revenue loss, the customer's switching cost and deferred service recovery, and the leveraged peer's 100 bp spread shock on floating principal. Reversing the order of the fixture entities and transactions preserves the event ledger. Run `node tests/v1_integrated_contagion.cjs`.

The V1 replay independently sums each default event's funded, undrawn and guarantee exposure and reconciles recognized loss plus expected recovery to total exposure. It also checks event ID uniqueness within each case. These checks ran against 756 event rows across 24 cases. They verify ledger consistency under the modeled inputs. Run `node scripts/replay_v1_stress.cjs`.

The same replay verifies the private credit pool every quarter. The reference NAV sums the remaining scenario capacity and the tracked and unattributed loan assets. The reference issuance headroom takes the lower of capacity after undrawn reservations and the modeled capital limit where one is present, with a floor of zero. Both reconcile within USD 0.0002 billion, allowing for rounding of the published ledger fields.

For the 24 full scenarios, the replay independently recomputes the cash position, free cash flow, available liquidity and net funding requirement from reported components for 6,480 entity-quarter rows. It reconciles closing principal from opening principal, draws, repayments and noncash conversions for 12,912 facility-quarter rows. It checks net loan assets and interest receivables for 12,912 lender-facility quarter rows. The tolerance is USD 0.0003 billion to allow for rounding. The output records the row counts so a missing or newly eligible ledger row changes the reproducible evidence. These checks verify arithmetic consistency of the scenario ledgers. They leave empirical validation of the inputs and settlement assumptions open.

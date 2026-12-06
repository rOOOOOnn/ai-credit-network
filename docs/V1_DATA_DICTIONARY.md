# V1 research data dictionary

Generate the machine-readable inventory with `node scripts/build_v1_coverage.cjs > v1-coverage.json`. The output contains the source registry, discrete observations, issuer-by-metric coverage, and facility, funding-node, commercial relationship and hardware inventories projected from the existing network.

Financial observations use USD millions. `periodEnd` is the actual fiscal end and `quarter` is its calendar bucket. Flows carry a fiscal start date. Balance-sheet observations are instant values. Cash CapEx is a positive outflow. FCF is operating cash flow less cash CapEx on the same reporting basis. Cash equivalents and short-term investments each have their own row.

`sourceId`, `sourceUrl`, `sourceDocument`, `tableReference`, `publicationDate` and `retrievalDate` trace the value to its release. `derivedFrom` identifies inputs to a calculation. `evidenceClass` represents the evidence type. `extractionConfidence` represents confidence in transcription. `consolidation` identifies the reporting scope.

Facility inventory fields preserve the baseline classifications and known contractual terms. `modeledFundingNode` is a network counterparty label. `principalOutstanding` denotes a dated stock where supplied, and `drawnToDate` denotes cumulative draw activity. `null` signifies an unknown field. Facilities covered by overlays may have superseded entries. Use lender allocations only where verified.

Funding nodes link to modeled facility IDs and separately identify any verified allocations. The relationships retain legal status and reference terms. Hardware disclosures preserve distinctions such as installed-or-ordered capacity versus deployed units and issuer asset-class accounting lives versus GPU physical or economic lives. Unknown site, unit cost, utilization and pledged cohort details remain null.

Financing disclosures separate conditional commitments, shares issued by the company, selling-stockholder shares, and received proceeds. Gross issuer proceeds are derived from issuer shares and price. Net proceeds and observed debt draws remain unknown when the filing provides only gross proceeds or conditional commitments. The disclosures are catalog evidence and carry no automatic forecast cash posting.

Normalized corporate debt observations use the disclosed carrying value of current and noncurrent borrowings. Forecast facility principal and scheduled maturities use the separate instrument inventory.

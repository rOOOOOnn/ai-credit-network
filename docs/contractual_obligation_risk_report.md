# Contractual obligations, CapEx flexibility and AI credit risk

This report models 50 entities and 82 directed transactions over 2026Q4–2029Q4. The results use the inherited Audit 4 financial calibration. Amounts are USD billions. Negative modeled cash represents an unmet funding requirement along the simulated path. Rankings order first simulated default, then largest funding gap anywhere in the window. Companies with identical outcomes share a rank and appear in entity ID order within the tie. Financially unavailable entities and pools appear without a rank. Parent companies and SPVs are shown as separate risk locations. Group debt is reconciled through the existing consolidation view, and company rows are unsuitable for summing group debt.

## What is left after expansion cuts

The documented-only case cuts classified discretionary and unsigned planned CapEx. The current company disclosures rarely isolate those categories by quarter. Identical rigid and documented-only results indicate that a source-based saving cannot be quantified from these inputs. The 10% and 25% flexibility cases reclassify that fraction of otherwise unknown base CapEx as adjustable for sensitivity. They preserve maintenance, replacement, identified GPU purchases and classified committed CapEx. The percentages are common research assumptions and are not issuer estimates.

At 25% assumed flexibility, DLR, SMCI and CORZ still reach a model default trigger. Amazon and Meta still cross their cash floors within the window. The generated table shows the remaining gaps and dates. The gaps combine operating cash, debt service, lease cash where covered and the modeled CapEx remainder. Their magnitudes cannot be attributed solely to fixed legal payments. The key sources needed for that attribution are facility-level rent calendars, noncancelable equipment orders, legally usable credit, and available asset-sale receipts.

The system scenario combines a half-sized AI-demand segment, funding stress of +300 bps, 25% remaining bank-line availability under the model cap, 25% market funding availability, a 15% refinancing-market multiplier and a 40% GPU collateral haircut. It also applies a 40% haircut to proceeds when a modeled GPU cohort is actually sold. Proceeds change cash separately from FCF and are recorded once. The scenario freezes uncommitted financing for OpenAI and Anthropic. Existing signed funding remains subject to its own conditions. Demand shocks apply to an assumed AI-exposed revenue share, with the company-specific map in the engine. The engine removes the prior period's one-time level adjustment before calculating the next period's shock. The combined funding variants use +100, +200 and +300 bps. Separate cases isolate bank-line tightening, market funding availability, collateral haircut, and partial and complete rollover failure.

The separate bank and private-credit line cases apply draw caps only where the modeled lender channel is identified. For OpenAI in 2026Q4, the $0.6B bank line and $4.1B private-credit line give $4.7B modeled availability before stress. Halving the bank line gives $4.4B combined availability. Halving the private-credit line gives $2.65B. The caps do not change contractual commitments and are assumptions about usable credit. The private-credit case leaves unidentified market borrowing and the separate bank line under their original rules.

Allowing all unallocated CapEx to be cut gives an upper bound on modeled management flexibility under the same 50% AI demand shock. The scenario preserves classified maintenance, replacement, GPU purchases and committed CapEx. Super Micro still falls below its minimum operating cash requirement in 2028Q2, with a peak shortfall of $2.5B, and no issuer reaches the model default trigger in this sensitivity. This result depends on assumed cancellation of all unallocated spending. Supplier payment schedules, cancellation costs and the unallocated share of legally committed CapEx remain unverified.

## Interpreting the ten highest systemic ranks

The demand and flexibility matrix also tests 25% and 75% demand declines at the same spending assumptions. At a 75% decline with all unallocated spending assumed adjustable, Super Micro reaches simulated default in 2029Q3 and has a $4.2964B peak funding gap. OpenAI reaches a $3.1756B peak gap. The same flexibility assumption under 25% and 50% demand declines produces no simulated defaults. These paths use the inherited exposure mapping and financing assumptions.

In Super Micro's warning quarter in the full-cut sensitivity, opening cash of $2.5362B falls to $2.0027B after $0.1335B of operating cash use and $0.4B of principal repayment. CapEx is zero and no new financing enters that quarter. The $2.5B operating cash floor therefore yields a $0.4973B initial shortfall, with the $2.5B peak occurring later. Separately, the September 2026 filing discloses $33.3B in noncancelable inventory and other purchases, including $0.2B with related parties, mostly due within 12 months of that filing's reporting period. This issuer-wide amount can overlap ordinary operating purchases. Supplier-by-supplier timing and forecast overlap are needed to attribute any shortfall to those contracts. [Super Micro September 10-Q, Note 15](https://www.sec.gov/Archives/edgar/data/1375365/000137536526000027/smci-20260930.htm)

| Entity | Main model channels to review |
| --- | --- |
| CRWV | Equipment financing, collateral haircuts, refinancing and replacement capital |
| AMZN | The calibrated baseline already projects liquidity pressure with high CapEx. Standalone segment exposure and funding assumptions strongly influence the result. |
| NBIS | Equipment and lease commitments alongside financing and maturity exposure |
| META | Early financing and liquidity pressure. Positive terminal cash is compatible with an earlier modeled trigger. |
| DLR | Existing leverage and modeled refinancing and cash floor |
| ORCL | Commencement of unstarted leases alongside CapEx and funding stress |
| OPENAI | Compute-related operating cash pressure and assumed funding freeze |
| SPV_CRWV8 | SPV-level debt and collateral. Recourse and consolidation differ from the parent view. |
| APLD | Construction, lease timing, and constrained financing |
| CORZ | Customer concentration and financially stressed hosted capacity |

These are model diagnostics. A modeled liquidity warning means cash fell below the selected cash floor. An unpaid contract is a separate modeled invoice shortfall. The engine's Level 3 is a simulated default trigger. Legal default and covenant breach require instrument-specific evidence and remain unavailable in these outputs. No calibrated probability of default is reported.

## Contract evidence and transmission

The filed Microsoft–CoreWeave master services agreement identifies order-level reserved fees and acceptance-dependent billing. It provides payment relief for unperformed services after two consecutive business days of qualifying hardware outage or force majeure, subject to the applicable conditions and order-form priority. This differs from delayed revenue that can later be recovered. Order-level dollars and event dates are unavailable, so the modeled edge carries the clause as evidence without assuming a payment waiver in the baseline. [Signed MSA, sections 11–13](https://www.sec.gov/Archives/edgar/data/1769628/000119312525044231/d899798dex1023.htm)

For an eligible scheduled cash scenario, `serviceOutageRelief` accepts a quarter-specific event with an explicit eligibility confirmation, consecutive business days and unperformed fees. The ledger caps the waiver at current scheduled service fees. Earlier arrears remain due, and the waived amount reduces the remaining commitment without creating later deferred revenue or a cancellation fee. The fixture tests this boundary independently of the separate L3 operating shock.

A dated partial cancellation requires explicit contract permission and a disclosed or scenario-supplied fee rate. The engine caps the reduction at unbilled, nondeferred commitments above the scheduled minimum payments through expiry. It posts the proportional fee separately and retains the rest of the schedule. The current baseline lacks verified partial cancellation amounts and fees, so this branch is tested with a labeled fixture.

The contract panel also supports a supplemental hypothetical bill. The amount entered as mandatory stays due in the selected quarter. An optional amount and fee allow a separate cancellation scenario under assumed supplier consent. The export preserves those inputs and their assumption status for replay. The disclosed terms remain available for reference.

With partial cancellation inputs active, the comparison scenario retains the full supplemental order and the primary scenario cancels the optional portion. Choose the same scenario on both sides to isolate the effect of cancellation. Each side has its own replayable options in the export.

For each scheduled settlement, the contract export identifies newly billed principal, deferred principal released, and how much cash settles opening arrears or the current bill. The attribution applies principal settlements to older principal first and does the same within penalties. It does not change cash paid or revenue recognition. For contracts without a modeled schedule, the attribution fields are unavailable.

Quarterly entity states reconcile the receiver's modeled receivables as opening receivables plus new billings less cash collected. The payer's corresponding payables reconcile as opening payables plus new invoices less cash paid. New bills include cancellation fees when applicable. Both views cover scheduled bilateral settlements with usable financial inputs at both ends. Billings and receivables are reported independently of accounting revenue.

- IREN's signed NVIDIA cloud contract (TX50) discloses about $3.4B in total value over five years, with three tranches targeted for 2027 and commencement conditional on delivery acceptance. The NVIDIA investment rights in the same filing are separate from this customer contract. Acceptance dates and cash receipts are unavailable, so the total remains reference evidence. [IREN March-quarter 10-Q, Item 5](https://www.sec.gov/Archives/edgar/data/1878848/000187884826000026/iren-20260331.htm)
- CoreWeave's Core Scientific licenses link construction reimbursements to future license fees. The site disclosures specify a $100/kW monthly base for most sites, with a separate Austin rate, and eligible credits up to 50% of the monthly base fee until the credit balance is exhausted. At Dalton 1, 30 MW at the un-escalated rate implies a $3M monthly base fee. With at least $1.5M of eligible credits remaining, the illustrative net base fee is $1.5M. This calculation excludes utility costs, ramp schedules and outage adjustments. Current credit balances and site invoices remain unavailable, so TX66 stays outside incremental cash posting. [Core Scientific bond offering disclosure](https://www.sec.gov/Archives/edgar/data/1839341/000119312526165121/d149019dex992.htm)
- The Dalton 1 replay uses illustrative opening credit balances of $0M, $6M and the disclosed $45M site cap. With $6M available, $4.5M is applied during the first three months and $1.5M during the next three. Gross six-month base fees of $18M leave $12M of net modeled cash due. Applying a construction credit is a reduction in the fee due. It does not record a second cash receipt of the initial construction reimbursement. Actual credit usage remains unknown.
- AMD disclosed binding initial purchase tranches of one gigawatt-equivalent each for OpenAI and Meta. Six gigawatts is separately reported as a purchase threshold for full warrant vesting. The public filings do not provide quarterly hardware invoices or establish the dollars owed by each direct and authorized purchaser. Broadcom and OpenAI disclosed a signed deployment term sheet for 10 GW, without a disclosed firm cash floor. [AMD OpenAI 8-K](https://www.sec.gov/Archives/edgar/data/2488/000119312525230895/d28189d8k.htm), [AMD Meta 8-K](https://www.sec.gov/Archives/edgar/data/2488/000000248826000045/amd-20260223.htm), [Broadcom term-sheet announcement](https://investors.broadcom.com/news-releases/news-release-details/openai-and-broadcom-announce-strategic-collaboration-deploy-10)
- Meta's Clinton PPA is signed for 20 years and covers 1,121 MW starting in June 2027. The signed Vistra agreements cover 2,176 MW of operating capacity and 433 MW of planned uprates, with different expected delivery periods. Vistra expects less than 20% of aggregate uprate CapEx through 2028, but does not identify the dollar budget in that disclosure. There is no quarterly invoice schedule or price for either edge in these sources. [Constellation agreement](https://investors.constellationenergy.com/news-releases/news-release-details/constellation-meta-sign-20-year-deal-clean-reliable-nuclear), [Vistra September 10-Q](https://www.sec.gov/Archives/edgar/data/1692819/000169281926000025/vistra-20260930.htm)
- Microsoft disclosed an incremental $250B Azure purchase under the October 2025 agreement. The April 2026 amendment changed the partnership terms without publishing an updated purchase balance or quarterly cash calendar. The evidence table retains the $250B as a historical announcement and leaves the current amount due unavailable. Amazon and OpenAI separately disclosed an initial $38B agreement and an incremental $100B expansion. The amounts are contract values with no disclosed bilateral quarterly cash schedule. [Microsoft filing](https://www.sec.gov/Archives/edgar/data/789019/000119312525256321/R26.htm), [April amendment announcement](https://openai.com/index/next-phase-of-microsoft-partnership/), [AWS initial agreement](https://openai.com/index/aws-and-openai-partnership/), [AWS expansion](https://openai.com/index/amazon-partnership/)
- Anthropic disclosed minimum-period spending of $110B with Amazon and approximately $121.3B with Google, with shortfall true-ups and limited exceptions. These amounts are aggregate floors. The prospectus also estimates $70.7B of aggregate next-12-month contractual payments as of September 30, 2026, including $4.2B exposed to conditions or precommencement termination rights. This portfolio figure overlaps individual agreements and mixes obligation types, so it is not booked as incremental bilateral cash. The amount of spend already credited against each floor and the true-up dates are still needed. [Anthropic prospectus](https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm)
- CoreWeave disclosed an up-to-$11.9B initial OpenAI contract. Its payment calendar, enforceable minimum, and ordinary cancellation costs are unavailable. A collection interruption can affect CoreWeave, its equipment lenders and suppliers. A service interruption can propagate back to the customer through Layer 3. [CoreWeave announcement](https://investors.coreweave.com/news/news-details/2025/CoreWeave-Announces-Agreement-with-OpenAI-to-Deliver-AI-Infrastructure/default.aspx)
- The Abilene phase-one filing supports fixed rent with an annual escalation across the two buildings. The existing Oracle lease cash bridge remains the accounting owner. Full-campus payment and guarantee terms require separate evidence. [Abilene audited financial statements](https://www.sec.gov/Archives/edgar/data/1944366/000194436626000020/exhibit993-2025abelinedc1l.htm)
- The phase-one quarterly table applies the disclosed anniversary dates to the two buildings' monthly base rent. At inception each building's monthly base is four halls at $2.475M each plus $0.297M for the network core. One 3% increase yields about $63.0M for 2026Q4. Building 1's March 18 anniversary falls within a month, so each March uses the old and new monthly rates as bounds while the contractual proration is unavailable. Building 2's July 1 anniversary aligns with a month boundary. The calculation excludes additional rent and does not establish collection, amendment status, or full campus obligations. It stays outside incremental cash posting because overlap and counterparty allocation are unverified. [Abilene audited financial statements, Note 5](https://www.sec.gov/Archives/edgar/data/1944366/000194436626000020/exhibit993-2025abelinedc1l.htm)
- IREN disclosed capital commitments of $18.947B at September 30, up $5.137B from $13.810B at June 30. That is a change in the disclosed balance. The filing does not break it into new purchase orders, cash paid, and cancellations. Note 24 confirms that some orders can be cancelled, with supplier-specific charges or reimbursements possible. The eligible share, termination fees, and quarterly cash schedule remain unavailable, so the aggregate is displayed beside modeled CapEx. [IREN September 10-Q, Note 24](https://irisenergy.gcs-web.com/node/12706/xbrl-viewer)
- The cancellation sensitivity below applies illustrative cancellation shares of 0%, 10% and 25% of IREN's total commitments, and fees of up to 50% of the selected amount. It computes avoided lifetime spending after fees. The inputs are not estimates of exercisable rights or penalty rates. The table does not release cash in a simulated quarter because actual eligibility and settlement dates are unavailable.
- Amazon disclosed $159.640B in unconditional PP&E commitments, including $13.955B in 2026Q4 and $63.900B in calendar 2027. The model protects the disclosed quarter inside base CapEx and limits any overlap with modeled GPU purchases. It leaves later annual buckets unallocated to quarters. Amazon separately disclosed $94.759B of other unconditional purchases covering energy, content and software. Those obligations and the separate lease schedule do not increase the CapEx reserve. [Amazon September 10-Q, Note 4](https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm)
- Alphabet disclosed $924.4B of mixed purchase commitments, with $213.4B due within 12 months. The $802.1B multiyear portion includes infrastructure, inventory, energy and content. A CapEx-only allocation cannot be derived from the total. [Alphabet September 10-Q, Note 10 and Future Cash Commitments](https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm)
- Oracle disclosed $34.150B of unconditional purchase and other obligations, mostly cloud components and data-center power, including $5.449B in the remaining nine months of fiscal 2027. The buckets mix capital and operating obligations and sit outside the separate $288B uncommenced lease disclosure. Management describes some CapEx timing flexibility without quantifying the adjustable amount. [Oracle August 10-Q, Note 6](https://www.sec.gov/Archives/edgar/data/1341439/000119312526389274/orcl-20260831.htm)
- Meta disclosed $454.52B of noncancelable mixed commitments, including $45.85B due in the remainder of 2026 and $121.41B in 2027. These mix cloud capacity, servers, networking, energy, and consumer hardware. Its $14.72B contingent cloud capacity maximum and $10.80B restricted money-market balance have distinct treatments. The mixed commitments cannot all be reserved against CapEx. [Meta September 10-Q, Note 10](https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm)
- CoreWeave disclosed $2.1B of contracted data-center construction and infrastructure and estimated $0.188B–$0.817B for lessee-owned equipment through 2028. The filing does not provide a quarter-by-quarter allocation or establish whether these scopes overlap. About $4B of other binding obligations mix equipment, software and services. The model shows the construction amount separately and leaves the quarterly reserve unallocated. [CoreWeave September 10-Q, Notes 5 and 8 and Contractual Obligations](https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/crwv-20260930.htm)
- Digital Realty reported about $4.1B of open construction commitments, including $0.314B reimbursable by customers. Its separate $0.8B–$1.2B estimate for the remainder of 2026 is total CapEx guidance on a different scope. The model retains the gross commitment and reimbursement separately and leaves the quarterly committed portion unknown. [Digital Realty September 10-Q](https://www.sec.gov/Archives/edgar/data/1297996/000110465926120710/dlr-20260930x10q.htm)
- Equinix reported $8.759B of future purchase commitments, including $2.211B in the remainder of 2026. The note discusses both unaccrued capital costs and noncapital purchases without identifying the capital share of each time bucket. The model retains the mixed total and leaves the quarter's capital floor unknown. [Equinix September 10-Q, commitments note](https://www.sec.gov/Archives/edgar/data/1101239/000110123926000180/R15.htm)
- Core Scientific estimated $4.4B of cash spending tied to purchase and construction commitments, substantially all expected within 24 months, including $0.2022B passed through to CoreWeave as invoiced. The model keeps the reimbursement separate from gross commitments. No single-quarter CapEx floor follows from the 24-month disclosure. [Core Scientific September 10-Q, Note 10](https://www.sec.gov/Archives/edgar/data/1839341/000183934126000030/core-20260930.htm)
- The Core Scientific timing table assumes eight equal construction installments and eight equal reimbursements. Shifting collections by one or two quarters leaves one or two reimbursements outstanding when construction spending ends. The calculation is a standalone cash sensitivity. The filing does not supply an invoice schedule or identify overlap with baseline CapEx, so the table does not change the network forecast. [Core Scientific September 10-Q, Note 10](https://www.sec.gov/Archives/edgar/data/1839341/000183934126000030/core-20260930.htm)
- Micron disclosed $10.8B of long-term noncancelable purchase commitments. These fiscal-year buckets include goods, services, PP&E and embedded gas-supply leases. The model leaves the capital-only quarterly amount unknown. [Micron annual report, Note 10](https://www.sec.gov/Archives/edgar/data/723125/000072312526000037/a202610karscopy.pdf)
- AMD disclosed $48.761B of operational purchase commitments, including $11.218B for the remainder of fiscal 2026. The filing separately lists $6.175B of maximum cloud-capacity commitments reducible by third-party purchases, $13.3B of uncommenced partner-related data-center leases, and $8.5B of maximum guarantee exposure. The data retain these distinct scopes. The operational schedule cannot be assigned to CapEx or to a specific counterparty from the disclosed totals. [AMD fiscal Q3 10-Q, Note 11](https://www.sec.gov/Archives/edgar/data/2488/000000248826000191/amd-20260926.htm)
- NVIDIA reported $390B of supply and capacity commitments across fiscal buckets. It separately reported $28B of cloud-service commitments, $74B of uncommenced data-center lease payments, $20B of equity commitments and a $32B conditional neocloud maximum. The model preserves these scopes. Supply capacity is not used as the issuer's CapEx floor. [NVIDIA fiscal Q3 CFO commentary](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/q3fy27cfocommentary.htm)
- Dell's July filing lists $34.8B of purchase obligations when its fiscal buckets are summed, including $22.4B for the remainder of fiscal 2027. Without a capital-only split or quarterly cash schedule, the aggregate remains separate from modeled capital spending. [Dell July 10-Q](https://www.sec.gov/Archives/edgar/data/1571996/000157199626000046/dell-20260731.htm)
- Dell reported $20.8B of purchase obligations in May and $34.8B in July. The rolling 12-month portion increased from $17.3B to $24.6B. The $14.0B increase is a change in disclosed balances across two dates. New orders, payments, revisions and their quarter-level timing cannot be separated from those balances. [Dell May 10-Q](https://www.sec.gov/Archives/edgar/data/1571996/000157199626000030/dell-20260501.htm) · [Dell July 10-Q](https://www.sec.gov/Archives/edgar/data/1571996/000157199626000046/dell-20260731.htm)
- Dell measures purchase obligations using noncancelable amounts or minimum termination fees. Penalty-free cancellations, ordinary open orders and unpriced portions of strategic supply agreements are excluded. Dell separately discloses $8.6B of maximum gross contract-manufacturer guarantees with full contractual recourse. The guarantor's cash payment and the recovery from the manufacturer can occur at different times. The maximum is neither a forecast receipt nor part of the purchase obligation bucket. [Dell July 10-Q, Note 10 and Capital Commitments](https://www.sec.gov/Archives/edgar/data/1571996/000157199626000046/dell-20260731.htm)
- A standalone sensitivity starts with Dell's systemic 2026Q4 closing cash of $10.7124B and overlays hypothetical guarantee calls and collections. Calling the full $8.6B without same-quarter recovery leaves $2.1124B, or $2.8876B below the modeled cash floor. Recovering half in the same quarter leaves $6.4124B. These results hold other flows fixed and assume the calls are incremental. The disclosure does not establish the likelihood or dates of these cash movements.
- A separate CoreWeave order obliges NVIDIA to buy residual unsold capacity subject to service availability and termination terms. The $6.3B initial value is separate from any quarterly minimum. CoreWeave's September OpenAI order similarly discloses an up-to-$6.5B value conditional on delivery and availability. [CoreWeave Form 8-K](https://www.sec.gov/Archives/edgar/data/1769628/000176962825000047/crwv-20250909.htm), [CoreWeave prospectus](https://www.sec.gov/Archives/edgar/data/1769628/000114036125036349/ny20053122x7_424b3.htm)
- Broadcom's filing confirms five-year lease-related support in the XPV structure. Its $29B maximum support is contingent and separate from scheduled rent and project debt. Applied Digital's amended Polaris Forge 1 leases confirm the need for a hall-level schedule before allocating quarterly cash. [Broadcom June 10-Q](https://investors.broadcom.com/static-files/f6369ec9-58c2-4697-9ad9-be2ae658352b), [Applied Digital February 10-Q](https://www.sec.gov/Archives/edgar/data/1144879/000114487926000030/apld-20260228.htm)

The network uses the existing four risk channels. L1 carries financial exposure and guarantee losses. L2 carries the commercial consequences of missed collections or reduced demand. L3 carries disruption, migration costs and recovery. L4 carries secondary refinancing and funding effects. For an incrementally managed contract, the matched settlement and unpaid balance replace the older synthetic collection hit on that edge. Booked revenue and cash collection remain separate.

The systemic replay illustrates one path through CoreWeave. Its opening modeled distress affects the NVIDIA hardware edge and Applied Digital and Core Scientific lease edges. Service interruption leads to modeled substitution costs and capacity loss at Microsoft. Secondary credit spreads rise at cloud peers. Where a lender allocation is unavailable, an event may retain the borrower as its display endpoint. The financing ledger identifies the missing lender allocation. Those rows should not be read as the borrower holding its own loan.

## Evidence limits and research priorities

The IREN funding matrix also tests partial availability of the $9B blended cash and conditional funding bucket. With 75% available and half of the target financing raised, the gap is $5.25B. With half available and no target financing raised, it is $10.5B. These are liquidity assumptions on the blended bucket. The issuer has not supplied a common quarterly availability calendar for its unrestricted cash, escrow releases, facilities and customer prepayments.

IREN's November financing plan pairs $15B of remaining fiscal 2027 CapEx with $9B of cash and conditional committed sources plus $6B of targeted sources. The $9B includes restricted cash, committed GPU financing subject to draw conditions, and customer prepayments not yet received. If all $9B becomes available and half the targeted sources materialize, the remaining plan gap is $3B. The plan is forward-looking and has a different scope from the September $18.947B commitment stock, which excludes contracts signed after period end. The sensitivity does not add either figure to modeled quarterly CapEx. [IREN November earnings release, notes 5 and 11](https://www.sec.gov/Archives/edgar/data/1878848/000187884826000065/irenreportsq1-fy27result.htm) · [September 10-Q](https://irisenergy.gcs-web.com/node/12706/xbrl-viewer)

IREN disclosed approximately $1.6B for a May 2026 Dell GPU order. The signed supplement requires Dell's written consent for cancellation or rescheduling. Invoices are issued per shipment and payment is due 30 days after the later of shipment or invoice. The delivery goals for three buildings and the order breakdown are redacted. The order supports a finding of limited flexibility for this procurement, while the remaining amount at the opening quarter and overlap with IREN's $18.947B portfolio disclosure are unavailable. It is not added to the portfolio or posted as quarterly cash. [IREN May 8-K](https://www.sec.gov/Archives/edgar/data/1878848/000187884826000030/iren-20260519.htm) · [Signed order supplement](https://www.sec.gov/Archives/edgar/data/1878848/000187884826000052/a1015ie4ncnrandsupplemen.htm)

For this order, the calendar-day rule can shift a payment across quarter-end. If the later of shipment and invoice falls on December 1, the calculated due date is December 31. If it falls on December 2, the calculated due date moves to January 1. The replay uses illustrative dates and does not assign tranche amounts or assume how holidays affect actual settlement. [Signed order supplement, Exhibit 1](https://www.sec.gov/Archives/edgar/data/1878848/000187884826000052/a1015ie4ncnrandsupplemen.htm)

Oracle's recognized lease schedule shows $48.050B in future operating payments and $15.195B in future finance payments. Subtracting imputed interest reconciles those totals to liabilities of $34.621B and $9.185B. The remainder of fiscal 2027 includes $3.219B of operating payments and $0.620B of finance payments. These fiscal buckets are separate from the $288B of unstarted leases. The baseline's $4.2354B first-year incremental lease cash is a calendar-quarter scenario for unstarted leases. Recognized quarterly finance lease cash is unavailable in this baseline. A fiscal bucket cannot fill that gap without quarterly allocation and reconciliation to existing financing cash flows. [Oracle August 10-Q, Note 6](https://www.sec.gov/Archives/edgar/data/1341439/000119312526389274/orcl-20260831.htm)

Under the systemic scenario, delaying the unstarted lease tranches by four quarters reduces modeled incremental lease cash from $29.6471B to $14.1177B over 36 months. The peak funding gap falls from $248.5444B to $231.6032B, and the first simulated default stays at 2027Q3. This sensitivity shifts only the lease clock. It assumes Oracle's modeled operating and financing settings continue without a corresponding delay to customer capacity or a contractual delay fee.

Meta's $14.72B contingent cloud capacity amount can decline if the provider resells capacity. An illustrative dollar-for-dollar reduction at 50% resale leaves a $7.36B contingent maximum over the five-year term. The contract's allocation and payment dates are unavailable. Separately, $10.80B of the $12.83B restricted cash-equivalent balance relates to infrastructure escrow and is expected to be released in 2028–2030 if purchase obligations are satisfied. Escrow is a restricted asset and does not reduce the gross commitment in this analysis. [Meta September 10-Q, Notes 4 and 10](https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm)

The cash-flow statement reconciles $24.354B of cash and restricted cash to $11.222B of cash and equivalents plus $0.597B and $12.535B of restricted amounts in other balance-sheet lines. The baseline opens 2026Q4 at $11.222B. The escrow is already outside cash at that date, so deducting it from the opening balance would count the restriction twice. The filing also reports $21.109B of PP&E in payables and accrued current liabilities. Invoice timing and overlap with the $45.85B mixed commitment bucket remain unavailable. [Meta September 10-Q, cash-flow supplemental disclosures and Note 10](https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm)

Alphabet's $802.1B multiyear total uses maximum contractual prices and volumes and includes $4.5B of standby letters of credit. Some supply agreements allow partial volume reductions. The $213.4B due within 12 months belongs to the broader $924.4B purchase total. The filing also reports separately $22.8B of financial guarantees. The amounts have different scopes and do not establish the quarterly capital-only minimum after reducing volumes. [Alphabet September 10-Q, Note 10 and Future Cash Commitments](https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm)

Microsoft's September balance sheet disclosures identify $26.5B of PP&E in accounts payable, $35.7B of current receivables linked to server-component procurement, and $12.6B of supplier-restricted investments, split $4.0B short-term and $8.6B long-term. These are three different balance-sheet exposures. The filing does not show which payables settle the June construction commitments or when the procurement receivables and restricted investments become usable as cash. The balances are displayed as evidence and do not change the modeled capital floor or add new available liquidity. [Microsoft September 10-Q, Notes 1 and 6](https://www.sec.gov/Archives/edgar/data/789019/000119312526436133/msft-20260930.htm)

CoreWeave's unconsolidated data-center development VIEs have up to $1.9B of disclosed funding commitments, with $0.859B funded as of September 30, 2026. The approximate $1.041B difference is remaining room under the disclosed cap. Draw timing is unavailable. The separate New Jersey joint venture has up to $0.120B of estimated conditional development funding and a $0.095B milestone guarantee. These investment and contingent exposures stay separate from corporate CapEx, lease payments and debt service. [CoreWeave September 10-Q, Note 3](https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/crwv-20260930.htm)

The timing sensitivity subtracts 0%, 50% or 100% of the remaining VIE commitment from baseline 2026Q4 closing cash, assuming the amount is incremental. Paying the full amount in that quarter would lower closing cash from $5.8911B to $4.8501B and leave it above the modeled cash floor. This single-quarter calculation holds financing and operations fixed. Dates, forecast overlap and eligibility to draw remain unknown. The New Jersey exposures are outside this sensitivity.

The available evidence does not support a ranked list of ten companies by legally rigid CapEx or the dollar amount they would save by cancelling specific projects. The all-entity schedule below gives the recognized fields and shows the unallocated balance explicitly. Request project calendars, cancellable shares, sunk costs, notice periods, and dollar penalties before attributing a CapEx cut to a specific contract.

The protected-share bounds use opening-quarter classified model CapEx. The lower bound counts identified maintenance, replacement, GPU purchases and committed CapEx, and the upper bound additionally protects the whole unallocated balance. They measure modeling constraints, including maintenance assumptions, and do not estimate legal enforceability or the probability a company can cut spending. For Amazon, $13.955B against $72B of modeled opening CapEx gives a 19.38% lower bound. The unallocated remainder widens the upper bound to 100%. Overlapping bounds do not support a pairwise ranking.

When a specific quarter has an identified capital spending floor, the forecast retains that floor even if the starting budget is lower. The engine tops up only the uncovered amount. For example, lowering Amazon's modeled opening CapEx from $72B to $10B still produces $13.955B of cash CapEx in that quarter, including a $3.955B top-up. The flexibility scenario cannot cut that floor.

For Amazon's 2027–2029 disclosures, the annual comparison checks the committed PP&E against the modeled budget in the same calendar year. In 2027 the $63.9B commitment represents 22.19% of the $288B baseline budget and 29.58% of the $216B flexibility budget. An annual budget above the floor does not establish that each invoice can be paid when due. Quarterly timing and supplier allocation remain unavailable. The comparison does not add the annual amounts to forecast cash flows. [Amazon September 10-Q, Note 4](https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm)

A separate timing stress uses three hypothetical allocations of the same $63.9B and a reduced $20B quarterly budget. Each quarter tops up the uncovered floor, and later budgets are held constant, so total annual spending can increase even with the same annual contract amount. Putting half the commitment in Q1 adds $11.95B to the year. Putting it all in Q1 adds $43.9B. These are scenarios for concentration and limited budget reallocation. The filing does not establish these dates.

The possible-rank column compares the 26 entities with usable forecasts and positive classified opening-quarter CapEx. An entity must rank behind every peer whose lower bound exceeds its upper bound, and ahead of every peer whose upper bound is below its lower bound. Overlap and ties remain unresolved. None of the 325 distinct pairs has strictly separated intervals in this case. Amazon can still occupy any position from 1 to 26 under these model bounds, so its disclosed procurement bucket alone does not establish a top-ten position.

Those results refer to the protected **share** of spending. Ranking protected **dollars** yields different bounds. Amazon's $13.955B opening-quarter floor exceeds the entire modeled opening-quarter CapEx of 21 of the 25 comparable peers, so it ranks between first and fifth on this dollar measure. The comparison does not establish a ranking by legal ability to cut spending. The model budgets and classified sums define the dollar bounds, and 24 entities have no comparable denominator.

Four peers can still exceed Amazon's disclosed floor within the model. In each case, the open question is whether more than $13.955B of the opening-quarter budget is protected. The table records the specific evidence needed to compare these companies on the same basis.

| Peer | Modeled opening-quarter upper bound, USD B | Evidence needed |
| --- | ---: | --- |
| Alphabet | 49 | Split the $213.4B of purchases due over 12 months into calendar 2026Q4 capital-only payments, after any volume reduction rights. [September 10-Q](https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm) |
| Microsoft | 44 | Allocate the $29.848B of fiscal 2027 construction commitments to quarters and reconcile payments already made. Keep those commitments separate from $169.008B of other fiscal 2027 purchases, leases, and PP&E included in accounts payable. [June 10-K](https://www.sec.gov/Archives/edgar/data/789019/000119312526323660/msft-20260630.htm) · [September 10-Q](https://www.sec.gov/Archives/edgar/data/789019/000119312526436133/msft-20260930.htm) |
| Meta | 34 | Isolate capital items from the $45.85B due in the remainder of 2026 across cloud capacity, equipment, energy and consumer hardware. [September 10-Q](https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm) |
| Oracle | 19.5 | Identify the calendar-quarter capital portion across both the disclosed long-term purchase schedule and short-term orders. The $5.449B fiscal-year remainder covers multiple months and mixed spending. [August 10-Q](https://www.sec.gov/Archives/edgar/data/1341439/000119312526389274/orcl-20260831.htm) |

Even allocating Oracle's entire $5.449B fiscal-year remainder of unconditional purchases to the opening quarter and to CapEx would leave it $8.506B short of Amazon's documented quarterly floor. The $5.449B is a ceiling for that disclosed subset under those assumptions. Shorter-term orders and other protected spending outside the disclosure remain unknown. The separate lease obligations are excluded from this capital-spending comparison. The result therefore does not remove Oracle from the group with overlapping modeled bounds. [Oracle August 10-Q, Note 6](https://www.sec.gov/Archives/edgar/data/1341439/000119312526389274/orcl-20260831.htm)

Digital Realty's $1.15B modeled opening-quarter CapEx falls within management's $0.8B–$1.2B forecast. The forecast includes Digital Realty's share of joint venture contributions and is net of partners' development contributions. Its separate $4.1B gross open construction commitment includes $0.314B reimbursable by customers. The resulting $3.786B after full reimbursement is an amount across the commitment's life. Quarterly installments and collection dates are unavailable, so the issuer forecast helps check magnitude while the protected-share bound remains 0%–100%. [Digital Realty September 10-Q, commitments and Future Uses of Cash](https://www.sec.gov/Archives/edgar/data/1297996/000110465926120710/dlr-20260930x10q.htm)

Equinix forecasts $0.141B–$0.161B of recurring CapEx for 2026Q4 to support existing revenue. Relative to $1.45B of modeled opening-quarter CapEx, the guidance represents 9.72%–11.10% if the recurring spending is contained in the modeled budget. This comparison measures a possible operating requirement. The contractual protected share still requires the overlap and flexibility of individual commitments. [Equinix October 28 earnings release, Exhibit 99.1](https://www.sec.gov/Archives/edgar/data/1101239/000110123926000178/a991eqix-q326xpr.htm)

The payment coverage table shows which obligations enter the quarterly model. The totals combine modeled incremental lease cash, modeled payments from recognized finance leases, and mandatory amounts from incrementally scheduled commercial contracts. They exclude operating leases already embedded in baseline costs where no independent schedule is applied, and exclude debt service. Counts are distinct visible outgoing commercial edges over the first 12 forecast quarters. Entity-level lease schedules are listed separately because they need not map to a single edge. A blank total signals a coverage gap. Microsoft’s modeled finance lease total for the first 12 months is $8.0468B, from $6.006B for the remainder of fiscal 2027 plus a modeled quarter of its $8.163B fiscal 2028 bucket. The allocation of that fiscal-year bucket across quarters is a scenario convention. [Microsoft September 10-Q](https://www.sec.gov/Archives/edgar/data/789019/000119312526436133/msft-20260930.htm)

### Ten issuers to investigate for limited investment flexibility

| Issuer | Evidence of rigidity | Evidence needed for a comparable ranking |
| --- | --- | --- |
| Amazon | $159.640B unconditional PP&E obligations, with a separately identified 2026Q4 bucket | AWS and AI allocation, supplier-level rights and cancellation cost. [September 10-Q](https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm) |
| Alphabet | $802.1B in multiyear commitments spanning technical infrastructure, inventory, energy and content | Capital share and supplier-level schedules. [September 10-Q](https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm) |
| Meta | $454.52B noncancelable mixed commitments, plus separate unstarted leases | Split of cloud, hardware, energy and consumer costs. [September 10-Q](https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm) |
| Oracle | $34.150B unconditional mixed obligations and separate $288B unstarted leases | Equipment portion, lease site calendars, and discretionary spending eligible for delay. [August 10-Q](https://www.sec.gov/Archives/edgar/data/1341439/000119312526389274/orcl-20260831.htm) |
| Microsoft | $364.6B of unstarted lease payments and $26.5B of PP&E included in accounts payable | PP&E already acquired and payable must be separated from new orders. New lease payments require counterparties and commencement dates. [September 10-Q](https://www.sec.gov/Archives/edgar/data/789019/000119312526436133/msft-20260930.htm) |
| IREN | $18.947B of capital commitments in AI hardware and infrastructure | Delivery dates, financing conditions, equipment share and exit costs. [September 10-Q](https://irisenergy.gcs-web.com/node/12706/xbrl-viewer) |
| CoreWeave | $2.1B of construction commitments and an estimated $0.188B–$0.817B of lessee equipment | Project installments and overlap with lease buildouts, other purchase orders and base CapEx. [September 10-Q](https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/crwv-20260930.htm) |
| Nebius | $0.8874B in fixed or minimum commitments through calendar 2029, mainly energy and power for colocated and greenfield facilities | Project and counterparty allocation, payments by quarter, baseline overlap and a separately disclosed GPU order ledger. [September financial statements, Note 11](https://www.sec.gov/Archives/edgar/data/1513845/000110465926126238/nbis-ex99d2.htm) |
| Applied Digital | 250 MW of the 400 MW CoreWeave campus operational on October 1, 2026, with another 150 MW targeted for 2027 | Hall-level rent dates, abatements, construction installments and delay costs. [August 10-Q](https://www.sec.gov/Archives/edgar/data/1144879/000114487926000059/apld-20260831.htm) [Quarterly earnings release](https://www.sec.gov/Archives/edgar/data/1144879/000114487926000057/apldq127earningsrelease.htm) |
| Anthropic | Contractual minimum compute spend persists as usage falls | Accepted-capacity and payment calendars, true-up timing, and classification between purchase, lease and compute service. [Final prospectus](https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm) |

Applied Digital's November project disclosure reconciles signed leases across six projects to 1,560 MW and $41.13B in expected base-term value. Polaris Forge 1 contributes 400 MW and $10.71B. The other five projects contribute 1,160 MW and $30.42B. Exercising all renewal options would increase the portfolio total to $98.36B. The additional 100 MW Polaris Forge 2 expansion is outside those signed amounts. The new 150 MW project depends on power supply and regulatory approvals. The portfolio totals represent expected contract revenue over 15–18 years. Hall-level billing dates and cash collections remain unavailable. [Applied Digital November presentation, slides 19–21](https://www.sec.gov/Archives/edgar/data/1144879/000114487926000069/apldpresentation11232026.htm) [New 150 MW lease announcement](https://www.sec.gov/Archives/edgar/data/1144879/000149315226054002/ex99-1.htm)

The Polaris Forge timing sensitivity divides $10.71B by 60 quarters and assigns 150/400 of the resulting average rent to the final phase. Under this proportional assumption, a two-quarter delay shifts about $0.1339B of rent beyond its illustrative billing window. The sensitivity uses flat rent per MW, excludes pass-through power, and does not post cash to either company. The actual hall-level cash dates and overlap with the underlying lease forecast remain unavailable. [Applied Digital November presentation, slides 21 and 27](https://www.sec.gov/Archives/edgar/data/1144879/000114487926000069/apldpresentation11232026.htm)

Two issuer-level maturity schedules narrow the timing gaps. Values below are disclosed gross obligations in USD billions. The period labels follow each issuer’s filing.

| Issuer and obligation | Remainder of current year | Following year | Second following year | Third following year | Sum of those periods |
| --- | ---: | ---: | ---: | ---: | ---: |
| Nebius fixed or minimum agreements, calendar 2026–2029 | 0.0272 | 0.2871 | 0.2874 | 0.2857 | 0.8874 |
| Oracle unconditional purchase and other obligations, fiscal 2027–2030 | 5.449 | 6.176 | 3.863 | 4.318 | 19.806 |

Nebius’s schedule covers contracts with more than a year remaining, primarily energy and power supply. Oracle’s schedule combines cloud infrastructure components and power arrangements and appears separately from its lease maturities. Both disclosures leave quarterly bilateral cash dates and the amount already reflected in the base forecast unresolved. The sums are maturity-bucket totals and stay outside incremental cash and the CapEx reserve. [Nebius September financial statements, Note 11](https://www.sec.gov/Archives/edgar/data/1513845/000110465926126238/nbis-ex99d2.htm) [Oracle August 10-Q, Note 6](https://www.sec.gov/Archives/edgar/data/1341439/000119312526389274/orcl-20260831.htm)

Cash, revolver terms, alternative customers, substitute capacity, and net asset realization determine company-specific recovery options. Differences between the documented-only and sensitivity cases show where assumption risk matters most. Credit follow-up should prioritize the companies that retain a modeled gap under flexibility assumptions and those with large disclosed commitments whose bilateral cash calendar is missing. A security-level short thesis needs separate work on pricing and market expectations.

## Deliverables and acceptance evidence

| Area | Changed files | Acceptance evidence |
| --- | --- | --- |
| Cash and risk engine | `engine/contagion_engine.js` | Contract fixture covers dated commencement, notice, expiry, arrears, matched cash receipts, transfer, deferral, CapEx protection and independent funding channels. The systemic replay records all four contagion layers. |
| Evidence and data | `data/entities.json`, `data/entities.csv`, `data/transactions.json`, `data/transactions.csv`, `data/schema.json`, `scripts/seed_contract_risk_metadata.py` | Schema and data check confirms 50 entities and 82 transactions. The contract fixture verifies JSON/CSV agreement for every new metadata record. |
| Three simulator pages | `index.html`, `index_zh.html`, `index_en.html`, `scripts/contract_risk_dashboard.js`, `scripts/contract_risk_labels.json`, `scripts/sync_frontend_and_docs.py` | Browser checks preserve existing workflows and exercise disclosure links, scenario changes, liquidity comparisons and bilateral contract cash in all three entry points. |
| Reports and provenance | `README.md`, `docs/audit4_remediation_report.md`, `docs/audit4_field_coverage.md`, `docs/audit4_entity_source_register.md`, `docs/entity_data_coverage_matrix.md`, `docs/contract_rigidity_worklist.md`, this report, `scripts/replay_contract_risk.cjs`, `scripts/render_audit4_field_coverage.cjs` | The contract replay compares generated tables against this report. The Audit 4 replay continues to check the earlier research outputs. |
| Regression and CI | `tests/contract_risk.cjs`, `tests/audit4_report.cjs`, `tests/audit4_browser.cjs`, `.github/workflows/ci.yml` | Compare the run for the exact commit on Ubuntu, Windows and macOS, plus the Chrome job. [Independent branch runs](https://github.com/rOOOOOnn/ai-credit-network/actions?query=branch%3Acontract-rigidity-systemic-risk) |

An issuer-wide top ten by actual investment rigidity still requires comparable contract or invoice data. For each candidate, record the same quarter's binding capital-only cash amount, dates and eligibility conditions, legal cancellation and deferral rights, associated fees, reimbursements, and amounts already embedded in CapEx, leases or debt service. Use the same denominator across issuers. A purchase cap, a forecast budget, and an enforceable minimum with an invoice date describe different quantities.

The transaction table accounts for all 82 network edges. Of these, 33 are commercial edges with contract metadata. Twenty-two have a linked disclosure supporting at least one legal or monetary field, and 11 lack verified contract terms in the current data. None supplies an incremental bilateral cash schedule in the baseline. The other 49 edges use the existing financial or equity handling. Company-level lease schedules are reported separately. A zero bilateral schedule count is a data-coverage result, independent of whether a company has lease cash elsewhere in the model.

## Reproduction

Run `node scripts/replay_contract_risk.cjs` for the tables, or append `--json` for all quarterly ledgers, risk metrics and contagion events. The browser panel uses the same scenario runner. The historical Audit 4 report and its replay remain separate.

Use the panel's additional cash sensitivity to specify a hypothetical quarterly amount outside the base forecast for a disclosed executed contract. The model records the input as an assumption, caps total payment at the specified remaining scenario commitment, debits the customer, and credits the supplier only for modeled cash delivered. Leave this input blank when the baseline coverage is unknown. The reporting cutoffs for company-level contractual totals are the first four and first twelve forecast quarters.

The required-revenue bridge includes the buyer's modeled invoice and penalty due, including unsettled balances, and subtracts only collected cash for the supplier. A recorded cancellation requires a known penalty and notice period, and cannot waive past-due balances. The quarterly calculation rounds a positive notice period up to whole quarters from the specified notice quarter.

Outstanding arrears carry into the next payment ledger even after the contract expires. They remain in the buyer's payment shortfall and supplier's receivable at risk. The Layer 2 event log records the net increase in observed arrears, so carrying the same balance into another quarter does not increase the event count.

The TX13 true-up sensitivity compares zero additional billing with $5.5B and $11B of extra cash due in 2027Q4, chosen as 5% and 10% of the disclosed $110B contract-wide floor. The tested quarter and unpaid fractions are assumptions and the scenario treats these amounts as cash outside the inherited baseline. The base row has no incremental schedule, so its modeled bill is zero by setup and the actual bilateral cash remains unavailable. The two hypothetical invoices reduce Anthropic cash and improve Amazon cash by equal amounts in that quarter. Neither creates an Anthropic funding gap in this run. The result depends on the opening liquidity and independently modeled financing and does not establish the contracted true-up date or amount. [Anthropic prospectus](https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm)

For negotiated procurement transfers, supply quarter-keyed `contractRisk.procurementTransfers` entries with `from`, `to`, and `amount` to the scenario runner. Both instruments must belong to the same buyer. The outgoing instrument must permit substitution, and the incoming instrument must have room in its scheduled variable capacity. The engine moves the matched variable amount between suppliers while preserving mandatory payments. The fixture moves $0.25B and reconciles $2.25B to the incumbent and $0.75B to the substitute. No public bilateral contract in the current inputs has sufficient transfer terms to enable this automatically.

<!-- BEGIN GENERATED CONTRACT RISK TABLES -->

### Scenario totals

| Scenario | Ranked | Unranked | Simulated default | Liquidity warning | Reported peak gaps above zero |
| --- | --- | --- | --- | --- | --- |
| baseline | 31 | 19 | 3 | 6 | 6 |
| demand25 | 31 | 19 | 4 | 8 | 8 |
| demand50 | 31 | 19 | 7 | 10 | 10 |
| demand75 | 31 | 19 | 12 | 14 | 14 |
| rigid | 31 | 19 | 7 | 10 | 10 |
| flexible | 31 | 19 | 7 | 10 | 10 |
| flexible10 | 31 | 19 | 4 | 6 | 6 |
| flexible25 | 31 | 19 | 3 | 5 | 5 |
| fullUnallocatedCut | 31 | 19 | 0 | 1 | 1 |
| renegotiation | 31 | 19 | 7 | 10 | 10 |
| funding100 | 31 | 19 | 7 | 9 | 9 |
| funding200 | 31 | 19 | 8 | 11 | 11 |
| funding300 | 31 | 19 | 9 | 14 | 14 |
| spread100 | 31 | 19 | 3 | 6 | 6 |
| spread200 | 31 | 19 | 3 | 7 | 7 |
| spread300 | 31 | 19 | 3 | 7 | 7 |
| bankTightening | 31 | 19 | 3 | 6 | 6 |
| privateCreditStress | 31 | 19 | 3 | 6 | 6 |
| collateralStress | 31 | 19 | 4 | 7 | 7 |
| refinancingStress | 31 | 19 | 7 | 10 | 10 |
| rolloverFailure | 31 | 19 | 7 | 10 | 10 |
| systemic | 31 | 19 | 13 | 15 | 15 |

### Transaction evidence and cash posting

| ID | Payer | Receiver | Trade type | Legal status | Obligation class | Evidence | Reported contract amount and scope | Cash posting | Bilateral schedule periods | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TX01 | MSFT | OPENAI | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX02 | OPENAI | MSFT | Cloud Computing Purchase | executed | unknown | Disclosed | Historically disclosed purchase 250.0000 | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/789019/000119312525256321/R26.htm) |
| TX03 | OPENAI | ORCL | Cloud Computing Purchase | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX07 | SOFTBANK | OPENAI | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX08 | NVDA | OPENAI | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX09 | AMZN | OPENAI | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX11 | NVDA | OPENAI | Loan Guarantee | — | — | — | — | Other ledger or equity | — | — |
| TX13 | ANTHROPIC | AMZN | Take-or-Pay Contract | executed | take_or_pay | Disclosed | Minimum spend 110.0000 | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm) |
| TX15 | ANTHROPIC | GOOGL | Take-or-Pay Contract | executed | take_or_pay | Disclosed | Minimum spend 121.3000 | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm) |
| TX16 | NVDA | ANTHROPIC | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX18 | APOLLO_FUNDS | SPV_XPV | Project Finance | — | — | — | — | Other ledger or equity | — | — |
| TX19 | BX_FUNDS | SPV_XPV | Project Finance | — | — | — | — | Other ledger or equity | — | — |
| TX20 | ANTHROPIC | SPV_XPV | Data Center Lease | executed | unknown | Disclosed | — | existing_lease | 0 | [Disclosure](https://investors.broadcom.com/static-files/f6369ec9-58c2-4697-9ad9-be2ae658352b) |
| TX21 | AVGO | SPV_XPV | Loan Guarantee | — | — | — | — | Other ledger or equity | — | — |
| TX22 | NVDA | CRWV | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX23 | NVDA | CRWV | Take-or-Pay Contract | executed | minimum_purchase | Disclosed | Initial value 6.3000 | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/1769628/000176962825000047/crwv-20250909.htm) |
| TX24 | CRWV | NVDA | GPU / Server Purchase | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX25 | MSFT | CRWV | Cloud Computing Purchase | executed | unknown | Disclosed | — | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/1769628/000119312525044231/d899798dex1023.htm) |
| TX26 | BX_FUNDS | SPV_CRWV8 | GPU-backed Financing | — | — | — | — | Other ledger or equity | — | — |
| TX27 | PRIVATE_CREDIT_OCEAN | CRWV | GPU-backed Financing | — | — | — | — | Other ledger or equity | — | — |
| TX28 | CRWV | APLD | Data Center Lease | executed | unknown | Disclosed | Reported value 10.7100 | existing_lease | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/1144879/000114487926000030/apld-20260228.htm) |
| TX29 | ORCL | SPV_ABILENE | Data Center Lease | executed | fixed_lease | Disclosed | — | existing_lease | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/1944366/000194436626000020/exhibit993-2025abelinedc1l.htm) |
| TX30 | JPM | SPV_ABILENE | Project Finance | — | — | — | — | Other ledger or equity | — | — |
| TX31 | BLUEOWL_FUNDS | SPV_ABILENE | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX32 | ORCL | SPV_JUPITER | Data Center Lease | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX33 | PRIVATE_CREDIT_OCEAN | SPV_JUPITER | Project Finance | — | — | — | — | Other ledger or equity | — | — |
| TX34 | BLUEOWL_FUNDS | SPV_JUPITER | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX36 | PRIVATE_CREDIT_OCEAN | VANTAGE | Corporate Bond | — | — | — | — | Other ledger or equity | — | — |
| TX37 | PIMCO_FUNDS | SPV_BEIGNET | Corporate Bond | — | — | — | — | Other ledger or equity | — | — |
| TX38 | PRIVATE_CREDIT_OCEAN | SPV_BEIGNET | Corporate Bond | — | — | — | — | Other ledger or equity | — | — |
| TX39 | BLUEOWL_FUNDS | SPV_BEIGNET | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX41 | APOLLO_FUNDS | SPV_VALOR | GPU-backed Financing | — | — | — | — | Other ledger or equity | — | — |
| TX42 | SPCX_XAI | SPV_VALOR | Data Center Lease | announced | unknown | Disclosed | — | reference_only | 0 | [Disclosure](https://ir.apollo.com/_assets/_a02f093a9b29fcd2623e09250f4f4dbe/apollo/news/2026-01-07_Apollo_Backs_5_4_Billion_Valor_and_xAI_Data_599.pdf) |
| TX43 | APOLLO_FUNDS | SPCX_XAI | Equipment Financing | — | — | — | — | Other ledger or equity | — | — |
| TX44 | PRIVATE_CREDIT_OCEAN | SPCX_XAI | Corporate Bond | — | — | — | — | Other ledger or equity | — | — |
| TX45 | BLK_AIP | ALIGNED | Asset Acquisition | — | — | — | — | Other ledger or equity | — | — |
| TX46 | PRIVATE_CREDIT_OCEAN | QTS | Corporate Bond | — | — | — | — | Other ledger or equity | — | — |
| TX47 | PRIVATE_CREDIT_OCEAN | AIRTRUNK | Direct Loan | — | — | — | — | Other ledger or equity | — | — |
| TX49 | NVDA | NBIS | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX50 | NVDA | IREN | Cloud Computing Purchase | executed | unknown | Disclosed | Reported value 3.4000 | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/1878848/000187884826000026/iren-20260331.htm) |
| TX51 | PRIVATE_CREDIT_OCEAN | NVDA | Corporate Bond | — | — | — | — | Other ledger or equity | — | — |
| TX52 | PRIVATE_CREDIT_OCEAN | AMD | Corporate Bond | — | — | — | — | Other ledger or equity | — | — |
| TX53 | OPENAI | AMD | GPU / Server Purchase | executed | minimum_purchase | Disclosed | — | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/2488/000119312525230895/d28189d8k.htm) |
| TX54 | META | AMD | GPU / Server Purchase | executed | minimum_purchase | Disclosed | — | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/2488/000000248826000045/amd-20260223.htm) |
| TX55 | OPENAI | AVGO | GPU / Server Purchase | announced | unknown | Disclosed | — | reference_only | 0 | [Disclosure](https://investors.broadcom.com/news-releases/news-release-details/openai-and-broadcom-announce-strategic-collaboration-deploy-10) |
| TX56 | CRUSOE | SPV_ABILENE | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX57 | PRIVATE_CREDIT_OCEAN | EQIX | Corporate Bond | — | — | — | — | Other ledger or equity | — | — |
| TX04A | OPENAI | AMZN | Cloud Computing Purchase | executed | unknown | Disclosed | Reported value 38.0000 | reference_only | 0 | [Disclosure](https://openai.com/index/aws-and-openai-partnership/) |
| TX04B | OPENAI | AMZN | Cloud Computing Purchase | executed | unknown | Disclosed | Reported value 100.0000 | reference_only | 0 | [Disclosure](https://openai.com/index/amazon-partnership/) |
| TX05A | OPENAI | CRWV | Take-or-Pay Contract | executed | unknown | Disclosed | Ceiling 11.9000 | reference_only | 0 | [Disclosure](https://investors.coreweave.com/news/news-details/2025/CoreWeave-Announces-Agreement-with-OpenAI-to-Deliver-AI-Infrastructure/default.aspx) |
| TX05B | OPENAI | CRWV | Take-or-Pay Contract | executed | unknown | Disclosed | Ceiling 4.0000 | reference_only | 0 | [Disclosure](https://investors.coreweave.com/news/news-details/2025/CoreWeave-Expands-Agreement-with-OpenAI-by-up-to-6-5B/default.aspx) |
| TX05C | OPENAI | CRWV | Take-or-Pay Contract | executed | committed_purchase_order | Disclosed | Ceiling 6.5000 | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/1769628/000114036125036349/ny20053122x7_424b3.htm) |
| TX06A | JPM | OPENAI | Direct Loan | — | — | — | — | Other ledger or equity | — | — |
| TX06B | PRIVATE_CREDIT_OCEAN | OPENAI | Direct Loan | — | — | — | — | Other ledger or equity | — | — |
| TX10 | EXTERNAL_EQUITY_POOL | OPENAI | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX12A | AMZN | ANTHROPIC | Convertible Debt | — | — | — | — | Other ledger or equity | — | — |
| TX12B | AMZN | ANTHROPIC | Convertible Debt | — | — | — | — | Other ledger or equity | — | — |
| TX12C | AMZN | ANTHROPIC | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX14A | GOOGL | ANTHROPIC | Convertible Debt | — | — | — | — | Other ledger or equity | — | — |
| TX14B | GOOGL | ANTHROPIC | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX14C | GOOGL | ANTHROPIC | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX17A | MS | ANTHROPIC | Direct Loan | — | — | — | — | Other ledger or equity | — | — |
| TX17B | PRIVATE_CREDIT_OCEAN | ANTHROPIC | Direct Loan | — | — | — | — | Other ledger or equity | — | — |
| TX35A | JPM | VANTAGE | Project Finance | — | — | — | — | Other ledger or equity | — | — |
| TX35B | PRIVATE_CREDIT_OCEAN | VANTAGE | Project Finance | — | — | — | — | Other ledger or equity | — | — |
| TX40A | META | SPV_BEIGNET | Loan Guarantee | — | — | — | — | Other ledger or equity | — | — |
| TX40B | META | SPV_SOPAIPILLA | Loan Guarantee | — | — | — | — | Other ledger or equity | — | — |
| TX40C | PRIVATE_CREDIT_OCEAN | SPV_SOPAIPILLA | Corporate Bond | — | — | — | — | Other ledger or equity | — | — |
| TX40D | BLK_AIP | SPV_SOPAIPILLA | Equity Investment | — | — | — | — | Other ledger or equity | — | — |
| TX48 | DLR | BX_FUNDS | Asset Acquisition | — | — | — | — | Other ledger or equity | — | — |
| TX58 | MSFT | NVDA | GPU / Server Purchase | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX59 | AMZN | NVDA | GPU / Server Purchase | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX60 | GOOGL | NVDA | GPU / Server Purchase | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX61 | META | NVDA | GPU / Server Purchase | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX62 | ORCL | NVDA | GPU / Server Purchase | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX63 | GOOGL | AVGO | GPU / Server Purchase | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX64 | CRWV | DELL | GPU / Server Purchase | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX65 | CRWV | VERTIV | GPU / Server Purchase | unknown | unknown | Unavailable | — | reference_only | 0 | — |
| TX66 | CRWV | CORZ | Data Center Lease | executed | fixed_commitment | Disclosed | — | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/1839341/000119312526165121/d149019dex992.htm) |
| TX67 | MSFT | CEG | Power Purchase Agreement | executed | unknown | Disclosed | — | reference_only | 0 | [Disclosure](https://www.constellationenergy.com/news/2024/Constellation-to-Launch-Crane-Clean-Energy-Center-Restoring-Jobs-and-Carbon-Free-Power-to-The-Grid.html) |
| TX68 | META | CEG | Power Purchase Agreement | executed | unknown | Disclosed | — | reference_only | 0 | [Disclosure](https://investors.constellationenergy.com/news-releases/news-release-details/constellation-meta-sign-20-year-deal-clean-reliable-nuclear) |
| TX69 | META | VST | Power Purchase Agreement | executed | unknown | Disclosed | — | reference_only | 0 | [Disclosure](https://www.sec.gov/Archives/edgar/data/1692819/000169281926000025/vistra-20260930.htm) |

### All-entity results

| Entity | Base rank | Rigid rank | Documented flexibility rank | 25% flexibility rank | Full unallocated cut rank | Full cut peak funding gap | Systemic rank | Systemic closing cash | Systemic peak funding gap | Systemic warning | Systemic simulated default | Closing runway (months) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CRWV | 7 | 11 | 11 | 6 | 2 | 0.0000 | 1 | -65.9877 | 67.9877 | 2026Q4 | 2026Q4 | 0.0000 |
| AMZN | 1 | 1 | 1 | 4 | 2 | 0.0000 | 2 | -406.8370 | 441.8370 | 2026Q4 | 2027Q1 | 0.0000 |
| NBIS | 6 | 5 | 5 | 6 | 2 | 0.0000 | 3 | -60.3439 | 61.8439 | 2027Q1 | 2027Q1 | 0.0000 |
| DLR | 2 | 3 | 3 | 1 | 2 | 0.0000 | 4 | -12.7192 | 13.2192 | 2026Q4 | 2027Q1 | 0.0000 |
| META | 4 | 2 | 2 | 5 | 2 | 0.0000 | 5 | 53.5787 | 18.9203 | 2026Q4 | 2027Q2 | — |
| ORCL | 7 | 6 | 6 | 6 | 2 | 0.0000 | 6 | -238.5444 | 248.5444 | 2027Q2 | 2027Q3 | 0.0000 |
| OPENAI | 7 | 10 | 10 | 6 | 2 | 0.0000 | 7 | -122.3060 | 132.3060 | 2027Q2 | 2027Q3 | 0.0000 |
| SPV_CRWV8 | 7 | 11 | 11 | 6 | 2 | 0.0000 | 8 | 3.3567 | 0.3484 | 2027Q1 | 2027Q3 | — |
| CORZ | 3 | 4 | 4 | 3 | 2 | 0.0000 | 9 | -1.7901 | 1.9901 | 2027Q3 | 2027Q4 | 0.0000 |
| APLD | 7 | 11 | 11 | 6 | 2 | 0.0000 | 10 | -4.6511 | 4.9011 | 2027Q4 | 2028Q1 | 0.0000 |
| SPCX_XAI | 7 | 9 | 9 | 6 | 2 | 0.0000 | 11 | -19.3663 | 25.3663 | 2028Q1 | 2028Q3 | 0.0000 |
| NVDA | 7 | 11 | 11 | 6 | 2 | 0.0000 | 12 | -124.2112 | 139.2112 | 2028Q3 | 2028Q4 | 0.0000 |
| SMCI | 5 | 7 | 7 | 2 | 1 | 2.5000 | 13 | -2.9001 | 5.4001 | 2027Q4 | 2029Q1 | 0.0000 |
| GOOGL | 7 | 8 | 8 | 6 | 2 | 0.0000 | 14 | 68.9335 | 26.3530 | 2027Q1 | — | — |
| EQIX | 7 | 11 | 11 | 6 | 2 | 0.0000 | 15 | 0.0000 | 1.0000 | 2027Q2 | — | — |
| AMD | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 34.3603 | 0.0000 | — | — | — |
| ANTHROPIC | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 192.9367 | 0.0000 | — | — | 202.8779 |
| APOLLO_FUNDS | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 5.1861 | 0.0000 | — | — | — |
| AVGO | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 226.2868 | 0.0000 | — | — | — |
| BLK_AIP | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 4.9495 | 0.0000 | — | — | — |
| BLUEOWL_FUNDS | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 3.7112 | 0.0000 | — | — | — |
| BX_FUNDS | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 5.1861 | 0.0000 | — | — | — |
| CEG | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 39.8464 | 0.0000 | — | — | — |
| DELL | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 19.1226 | 0.0000 | — | — | — |
| HPE | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 11.2344 | 0.0000 | — | — | — |
| IREN | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 1.8129 | 0.0000 | — | — | 479.0792 |
| MSFT | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 100.8710 | 0.0000 | — | — | — |
| MU | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 459.0959 | 0.0000 | — | — | — |
| PIMCO_FUNDS | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 4.4812 | 0.0000 | — | — | — |
| VERTIV | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 16.9014 | 0.0000 | — | — | — |
| VST | 7 | 11 | 11 | 6 | 2 | 0.0000 | 16 | 20.9029 | 0.0000 | — | — | — |
| AIRTRUNK | — | — | — | — | — | — | — | — | — | — | — | — |
| ALIGNED | — | — | — | — | — | — | — | — | — | — | — | — |
| COHERE | — | — | — | — | — | — | — | — | — | — | — | — |
| CRUSOE | — | — | — | — | — | — | — | — | — | — | — | — |
| EXTERNAL_EQUITY_POOL | — | — | — | — | — | — | — | — | — | — | — | — |
| JPM | — | — | — | — | — | — | — | — | — | — | — | — |
| LAMBDA | — | — | — | — | — | — | — | — | — | — | — | — |
| MISTRAL | — | — | — | — | — | — | — | — | — | — | — | — |
| MS | — | — | — | — | — | — | — | — | — | — | — | — |
| PRIVATE_CREDIT_OCEAN | — | — | — | — | — | — | — | — | — | — | — | — |
| QTS | — | — | — | — | — | — | — | — | — | — | — | — |
| SOFTBANK | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_ABILENE | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_BEIGNET | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_JUPITER | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_SOPAIPILLA | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_VALOR | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_XPV | — | — | — | — | — | — | — | — | — | — | — | — |
| VANTAGE | — | — | — | — | — | — | — | — | — | — | — | — |

### CapEx and contractual evidence

| Opening-quarter CapEx evidence | Count | Entities |
| --- | --- | --- |
| Capital-only quarter disclosed | 1 | AMZN |
| Capital-only aggregate or estimated scope | 5 | MSFT, CRWV, DLR, IREN, CORZ |
| Mixed or operating purchase disclosure | 10 | NVDA, GOOGL, ORCL, META, AMD, MU, DELL, SMCI, EQIX, NBIS |
| No comparable commitment figure in current inputs | 34 | OPENAI, ANTHROPIC, SPCX_XAI, AVGO, HPE, APLD, CRUSOE, LAMBDA, COHERE, MISTRAL, VANTAGE, QTS, ALIGNED, AIRTRUNK, SPV_BEIGNET, SPV_JUPITER, SPV_ABILENE, SPV_CRWV8, SPV_XPV, SPV_VALOR, BX_FUNDS, APOLLO_FUNDS, BLUEOWL_FUNDS, BLK_AIP, PIMCO_FUNDS, JPM, MS, SOFTBANK, PRIVATE_CREDIT_OCEAN, EXTERNAL_EQUITY_POOL, SPV_SOPAIPILLA, VERTIV, CEG, VST |

| Entity | Opening-quarter CapEx | Modeled committed | Modeled discretionary | Modeled deferrable | Unallocated | Protected amount range | Possible protected-amount rank | Protected share range | Possible protected-share rank | Disclosed capital commitments | Cancellation cost | Disclosed contract floor(s) | Modeled lease cash, 12m |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AMZN | 72.0000 | 13.9550 | 0.0000 | 0.0000 | 58.0450 | 13.9550–72.0000 | 1–5 | 0.1938–1.0000 | 1–26 | 159.6400 | — | — | — |
| META | 34.0000 | — | 0.0000 | 0.0000 | 34.0000 | 0.0000–34.0000 | 1–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| DLR | 1.1500 | — | 0.0000 | 0.0000 | 1.1500 | 0.0000–1.1500 | 2–26 | 0.0000–1.0000 | 1–26 | 4.1000 | — | — | — |
| CORZ | 0.2000 | — | 0.0000 | 0.0000 | 0.2000 | 0.0000–0.2000 | 2–26 | 0.0000–1.0000 | 1–26 | 4.4000 | — | — | — |
| NBIS | 5.8000 | — | 0.0000 | 0.0000 | 5.8000 | 0.0000–5.8000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| ORCL | 19.5000 | — | 0.0000 | 0.0000 | 19.5000 | 0.0000–19.5000 | 1–26 | 0.0000–1.0000 | 1–26 | — | — | — | 4.2354 |
| SMCI | 0.1000 | — | 0.0000 | 0.0000 | 0.1000 | 0.0000–0.1000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| GOOGL | 49.0000 | — | 0.0000 | 0.0000 | 49.0000 | 0.0000–49.0000 | 1–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| SPCX_XAI | 4.8000 | — | 0.0000 | 0.0000 | 4.8000 | 0.0000–4.8000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| OPENAI | 1.5000 | — | 0.0000 | 0.0000 | 1.5000 | 0.0000–1.5000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| AMD | 0.7000 | — | 0.0000 | 0.0000 | 0.7000 | 0.0000–0.7000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| ANTHROPIC | 0.4000 | — | 0.0000 | 0.0000 | 0.4000 | 0.0000–0.4000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | TX13 110, TX15 121.3 | — |
| APLD | 0.5000 | — | 0.0000 | 0.0000 | 0.5000 | 0.0000–0.5000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| APOLLO_FUNDS | 0.0000 | — | 0.0000 | 0.0000 | 0.0000 | — | — | — | — | — | — | — | — |
| AVGO | 0.6000 | — | 0.0000 | 0.0000 | 0.6000 | 0.0000–0.6000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| BLK_AIP | 0.0000 | — | 0.0000 | 0.0000 | 0.0000 | — | — | — | — | — | — | — | — |
| BLUEOWL_FUNDS | 0.0000 | — | 0.0000 | 0.0000 | 0.0000 | — | — | — | — | — | — | — | — |
| BX_FUNDS | 0.0000 | — | 0.0000 | 0.0000 | 0.0000 | — | — | — | — | — | — | — | — |
| CEG | 0.8000 | — | 0.0000 | 0.0000 | 0.8000 | 0.0000–0.8000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| CRWV | 5.2000 | — | 0.0000 | 0.0000 | 5.2000 | 0.0000–5.2000 | 2–26 | 0.0000–1.0000 | 1–26 | 2.1000 | — | — | — |
| DELL | 1.2000 | — | 0.0000 | 0.0000 | 1.2000 | 0.0000–1.2000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| EQIX | 1.4500 | — | 0.0000 | 0.0000 | 1.4500 | 0.0000–1.4500 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| HPE | 0.7000 | — | 0.0000 | 0.0000 | 0.7000 | 0.0000–0.7000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| IREN | 0.3500 | — | 0.0000 | 0.0000 | 0.3500 | 0.0000–0.3500 | 2–26 | 0.0000–1.0000 | 1–26 | 18.9470 | — | — | — |
| MSFT | 44.0000 | — | 0.0000 | 0.0000 | 44.0000 | 0.0000–44.0000 | 1–26 | 0.0000–1.0000 | 1–26 | 34.5660 | — | — | 8.0468 |
| MU | 11.0000 | — | 0.0000 | 0.0000 | 11.0000 | 0.0000–11.0000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| NVDA | 4.8000 | — | 0.0000 | 0.0000 | 4.8000 | 0.0000–4.8000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| PIMCO_FUNDS | 0.0000 | — | 0.0000 | 0.0000 | 0.0000 | — | — | — | — | — | — | — | — |
| SPV_CRWV8 | 0.2000 | — | 0.0000 | 0.0000 | 0.2000 | 0.0000–0.2000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| VERTIV | 0.1000 | — | 0.0000 | 0.0000 | 0.1000 | 0.0000–0.1000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| VST | 0.6000 | — | 0.0000 | 0.0000 | 0.6000 | 0.0000–0.6000 | 2–26 | 0.0000–1.0000 | 1–26 | — | — | — | — |
| AIRTRUNK | — | — | — | — | — | — | — | — | — | — | — | — | — |
| ALIGNED | — | — | — | — | — | — | — | — | — | — | — | — | — |
| COHERE | — | — | — | — | — | — | — | — | — | — | — | — | — |
| CRUSOE | — | — | — | — | — | — | — | — | — | — | — | — | — |
| EXTERNAL_EQUITY_POOL | — | — | — | — | — | — | — | — | — | — | — | — | — |
| JPM | — | — | — | — | — | — | — | — | — | — | — | — | — |
| LAMBDA | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MISTRAL | — | — | — | — | — | — | — | — | — | — | — | — | — |
| MS | — | — | — | — | — | — | — | — | — | — | — | — | — |
| PRIVATE_CREDIT_OCEAN | — | — | — | — | — | — | — | — | — | — | — | — | — |
| QTS | — | — | — | — | — | — | — | — | — | — | — | — | — |
| SOFTBANK | — | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_ABILENE | — | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_BEIGNET | — | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_JUPITER | — | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_SOPAIPILLA | — | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_VALOR | — | — | — | — | — | — | — | — | — | — | — | — | — |
| SPV_XPV | — | — | — | — | — | — | — | — | — | — | — | — | — |
| VANTAGE | — | — | — | — | — | — | — | — | — | — | — | — | — |

### Top-ten positions established by the model bounds

| Measure | Comparable entities | Within top ten throughout range | Outside top ten throughout range | Unresolved among comparable entities |
| --- | --- | --- | --- | --- |
| Protected amount | 26 | AMZN | — | 25 |
| Protected share | 26 | — | — | 26 |

### Oracle purchase scope and Amazon modeled floor

| Oracle mixed purchases, fiscal-year remainder | Amazon opening-quarter capital floor | Additional Oracle protected CapEx needed to match |
| --- | --- | --- |
| 5.4490 | 13.9550 | 8.5060 |

### Liquidity after the 25% discretionary CapEx sensitivity

| Entity | Rigid peak funding gap | Flexible peak funding gap | Flexible first warning | Flexible first simulated default | Known scheduled contract cash, 12m | Modeled lease cash, 12m |
| --- | --- | --- | --- | --- | --- | --- |
| DLR | 4.5340 | 1.6742 | 2026Q4 | 2029Q1 | — | — |
| SMCI | 3.8004 | 3.4663 | 2028Q1 | 2029Q3 | — | — |
| CORZ | 0.7808 | 0.4013 | 2029Q1 | 2029Q3 | — | — |
| AMZN | 253.0243 | 35.0000 | 2027Q1 | — | — | — |
| META | 18.0283 | 4.2311 | 2026Q4 | — | — | — |

### Liquidity if all unallocated CapEx can be cut

| Entity | Rigid peak funding gap | Peak funding gap after cuts | First warning | First simulated default |
| --- | --- | --- | --- | --- |
| SMCI | 3.8004 | 2.5000 | 2028Q2 | — |

### Demand and CapEx flexibility sensitivity

| AI demand decline | Unallocated CapEx assumed adjustable | Liquidity warnings | Simulated defaults | Companies with positive peak funding gaps |
| --- | --- | --- | --- | --- |
| 25% | 0% | 8 | AMZN 2027Q2, DLR 2028Q1, CORZ 2028Q3, NBIS 2029Q2 | AMZN 167.7685, DLR 4.5340, CORZ 0.7808, NBIS 3.9287, META 10.0981, ORCL 10.0000, GOOGL 4.2363, SMCI 2.5000 |
| 25% | 25% | 5 | DLR 2029Q1, CORZ 2029Q3 | DLR 1.6742, CORZ 0.4013, AMZN 8.5090, SMCI 2.5000, META 1.0960 |
| 25% | 100% | 1 | — | SMCI 2.5000 |
| 50% | 0% | 10 | AMZN 2027Q2, META 2027Q2, DLR 2028Q1, CORZ 2028Q3, NBIS 2028Q4, ORCL 2029Q2, SMCI 2029Q3 | AMZN 253.0243, META 18.0283, DLR 4.5340, CORZ 0.7808, NBIS 6.7832, ORCL 19.8666, SMCI 3.8004, GOOGL 24.1290, SPCX_XAI 4.9147, OPENAI 2.3599 |
| 50% | 25% | 5 | DLR 2029Q1, SMCI 2029Q3, CORZ 2029Q3 | DLR 1.6742, SMCI 3.4663, CORZ 0.4013, AMZN 35.0000, META 4.2311 |
| 50% | 100% | 1 | — | SMCI 2.5000 |
| 75% | 0% | 14 | AMZN 2027Q1, META 2027Q1, GOOGL 2027Q4, DLR 2028Q1, NVDA 2028Q2, NBIS 2028Q2, ORCL 2028Q3, CORZ 2028Q3, OPENAI 2029Q1, SPCX_XAI 2029Q1, SMCI 2029Q1, CRWV 2029Q4 | AMZN 365.7553, META 34.7599, GOOGL 50.8610, DLR 4.5340, NVDA 226.1889, NBIS 10.2091, ORCL 83.2467, CORZ 0.7998, OPENAI 25.0997, SPCX_XAI 16.7944, SMCI 5.7985, CRWV 3.4116, MSFT 1.3987, APLD 0.1802 |
| 75% | 25% | 8 | AMZN 2027Q3, DLR 2029Q1, OPENAI 2029Q2, SMCI 2029Q2, CORZ 2029Q3 | AMZN 103.7627, DLR 1.6742, OPENAI 18.4398, SMCI 5.3077, CORZ 0.4013, META 7.3662, SPCX_XAI 4.5431, ORCL 2.0720 |
| 75% | 100% | 2 | SMCI 2029Q3 | SMCI 4.2964, OPENAI 3.1756 |

### Baseline payment model coverage

| Entity | Visible purchase and lease edges | Edges with incremental cash schedules | Incremental modeled lease cash, 12m | Recognized modeled finance lease cash, 12m | Covered mandatory and lease cash, 12m | Covered mandatory and lease cash, 36m |
| --- | --- | --- | --- | --- | --- | --- |
| AMZN | 1 | 0 | — | — | — | — |
| DLR | 0 | 0 | — | — | — | — |
| CORZ | 0 | 0 | — | — | — | — |
| META | 4 | 0 | — | — | — | — |
| SMCI | 0 | 0 | — | — | — | — |
| NBIS | 0 | 0 | — | — | — | — |
| AMD | 0 | 0 | — | — | — | — |
| ANTHROPIC | 3 | 0 | — | — | — | — |
| APLD | 0 | 0 | — | — | — | — |
| APOLLO_FUNDS | 0 | 0 | — | — | — | — |
| AVGO | 0 | 0 | — | — | — | — |
| BLK_AIP | 0 | 0 | — | — | — | — |
| BLUEOWL_FUNDS | 0 | 0 | — | — | — | — |
| BX_FUNDS | 0 | 0 | — | — | — | — |
| CEG | 0 | 0 | — | — | — | — |
| CRWV | 5 | 0 | — | — | — | — |
| DELL | 0 | 0 | — | — | — | — |
| EQIX | 0 | 0 | — | — | — | — |
| GOOGL | 2 | 0 | — | — | — | — |
| HPE | 0 | 0 | — | — | — | — |
| IREN | 0 | 0 | — | — | — | — |
| MSFT | 3 | 0 | — | 8.0468 | 8.0468 | 23.4328 |
| MU | 0 | 0 | — | — | — | — |
| NVDA | 2 | 0 | — | — | — | — |
| OPENAI | 9 | 0 | — | — | — | — |
| ORCL | 3 | 0 | 4.2354 | — | 4.2354 | 29.6471 |
| PIMCO_FUNDS | 0 | 0 | — | — | — | — |
| SPCX_XAI | 1 | 0 | — | — | — | — |
| SPV_CRWV8 | 0 | 0 | — | — | — | — |
| VERTIV | 0 | 0 | — | — | — | — |
| VST | 0 | 0 | — | — | — | — |
| AIRTRUNK | 0 | 0 | — | — | — | — |
| ALIGNED | 0 | 0 | — | — | — | — |
| COHERE | 0 | 0 | — | — | — | — |
| CRUSOE | 0 | 0 | — | — | — | — |
| EXTERNAL_EQUITY_POOL | 0 | 0 | — | — | — | — |
| JPM | 0 | 0 | — | — | — | — |
| LAMBDA | 0 | 0 | — | — | — | — |
| MISTRAL | 0 | 0 | — | — | — | — |
| MS | 0 | 0 | — | — | — | — |
| PRIVATE_CREDIT_OCEAN | 0 | 0 | — | — | — | — |
| QTS | 0 | 0 | — | — | — | — |
| SOFTBANK | 0 | 0 | — | — | — | — |
| SPV_ABILENE | 0 | 0 | — | — | — | — |
| SPV_BEIGNET | 0 | 0 | — | — | — | — |
| SPV_JUPITER | 0 | 0 | — | — | — | — |
| SPV_SOPAIPILLA | 0 | 0 | — | — | — | — |
| SPV_VALOR | 0 | 0 | — | — | — | — |
| SPV_XPV | 0 | 0 | — | — | — | — |
| VANTAGE | 0 | 0 | — | — | — | — |

### First systemic events by contagion layer

| Layer | Quarter | Transaction | From | To | Channel | Modeled impact |
| --- | --- | --- | --- | --- | --- | --- |
| L1_FINANCIAL | 2026Q4 | TX22 | CRWV | NVDA | L1 Direct Financial: Non-Cash Equity Impairment | 1.6000 |
| L1_FINANCIAL | 2026Q4 | TX24 | CRWV | NVDA | L1 Direct Financial: AR Bad-Debt Write-Off | 1.0939 |
| L1_FINANCIAL | 2026Q4 | CRWV_RCF_DISCLOSED | CRWV | CRWV | L1 Direct Financial: Direct Loan Credit Loss (EAD $1.39B with 45% residual LGD) | 0.6248 |
| L1_FINANCIAL | 2026Q4 | CRWV_DDTL10 | CRWV | CRWV | L1 Direct Financial: GPU-backed Financing Credit Loss (EAD $1.14B with 45% residual LGD) | 0.5126 |
| L2_COMMERCIAL | 2026Q4 | TX24 | CRWV | NVDA | L2 Commercial: GPU / Server Purchase Cut (-75%) | 1.2948 |
| L2_COMMERCIAL | 2026Q4 | TX28 | CRWV | APLD | L2 Commercial: Data Center Lease Cut (-75%) | 0.0415 |
| L2_COMMERCIAL | 2026Q4 | TX66 | CRWV | CORZ | L2 Commercial: Data Center Lease Cut (-75%) | 0.0413 |
| L2_COMMERCIAL | 2027Q1 | TX59 | AMZN | NVDA | L2 Commercial: GPU / Server Purchase Cut (-75%) | 8.1885 |
| L3_OPERATIONAL | 2026Q4 | TX23 | CRWV | NVDA | L3 Operational (Take-or-Pay): Switching/Migration Cost (Sub 55%) | 0.0337 |
| L3_OPERATIONAL | 2026Q4 | TX23 | CRWV | NVDA | L3 Operational (Take-or-Pay): Capacity/Service Disruption (10w switch) | 0.0273 |
| L3_OPERATIONAL | 2026Q4 | TX25 | CRWV | MSFT | L3 Operational (Cloud Computing): Switching/Migration Cost (Sub 55%) | 0.1485 |
| L3_OPERATIONAL | 2026Q4 | TX25 | CRWV | MSFT | L3 Operational (Cloud Computing): Capacity/Service Disruption (10w switch) | 0.1199 |
| L4_SECONDARY | 2026Q4 | L4_SPREAD | CRWV | GOOGL | L4 Secondary Contagion: Peer Credit Spread Widening (+100 bps) | 0.1115 |
| L4_SECONDARY | 2026Q4 | L4_SPREAD | CRWV | AMZN | L4 Secondary Contagion: Peer Credit Spread Widening (+100 bps) | 0.4532 |
| L4_SECONDARY | 2026Q4 | L4_SPREAD | CRWV | ORCL | L4 Secondary Contagion: Peer Credit Spread Widening (+100 bps) | 0.1097 |
| L4_SECONDARY | 2026Q4 | L4_SPREAD | CRWV | META | L4 Secondary Contagion: Peer Credit Spread Widening (+100 bps) | 0.0735 |

### Conditional Anthropic Amazon cash true-up

| Extra billed cash, 2027Q4 | Anthropic paid | Amazon collected | Unpaid | Anthropic 2027Q4 cash | Amazon 2027Q4 cash | Anthropic peak funding gap | Anthropic first modeled default |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.0000 | — | — | — | 206.4412 | -138.6376 | 0.0000 | — |
| 5.5000 | 5.5000 | 5.5000 | 0.0000 | 200.9412 | -133.1376 | 0.0000 | — |
| 11.0000 | 11.0000 | 11.0000 | 0.0000 | 195.4412 | -127.6376 | 0.0000 | — |

### Core Scientific construction reimbursement timing

| Collection lag in quarters | Illustrative gross cash per quarter | Net cash used at month 24 | Peak cumulative cash used | Net cash used after full reimbursement |
| --- | --- | --- | --- | --- |
| 0 | 0.5500 | 4.1978 | 4.1978 | 4.1978 |
| 1 | 0.5500 | 4.2231 | 4.2231 | 4.1978 |
| 2 | 0.5500 | 4.2484 | 4.2484 | 4.1978 |

### Dalton 1 development credit depletion

| Assumed opening credit ($M) | Quarter | Gross base fees ($M) | Credits applied ($M) | Net base cash due ($M) | Closing credit ($M) |
| --- | --- | --- | --- | --- | --- |
| 0 | 1 | 9.0000 | 0.0000 | 9.0000 | 0.0000 |
| 0 | 2 | 9.0000 | 0.0000 | 9.0000 | 0.0000 |
| 6 | 1 | 9.0000 | 4.5000 | 4.5000 | 1.5000 |
| 6 | 2 | 9.0000 | 1.5000 | 7.5000 | 0.0000 |
| 45 | 1 | 9.0000 | 4.5000 | 4.5000 | 40.5000 |
| 45 | 2 | 9.0000 | 4.5000 | 4.5000 | 36.0000 |

### Abilene phase-one quarterly contractual base rent

| Quarter | Base rent lower bound | Base rent upper bound | Actual cash received |
| --- | --- | --- | --- |
| 2026Q4 | 0.0630 | 0.0630 | — |
| 2027Q1 | 0.0630 | 0.0633 | — |
| 2027Q2 | 0.0640 | 0.0640 | — |
| 2027Q3 | 0.0649 | 0.0649 | — |
| 2027Q4 | 0.0649 | 0.0649 | — |
| 2028Q1 | 0.0649 | 0.0652 | — |
| 2028Q2 | 0.0659 | 0.0659 | — |
| 2028Q3 | 0.0669 | 0.0669 | — |
| 2028Q4 | 0.0669 | 0.0669 | — |
| 2029Q1 | 0.0669 | 0.0672 | — |
| 2029Q2 | 0.0679 | 0.0679 | — |
| 2029Q3 | 0.0689 | 0.0689 | — |
| 2029Q4 | 0.0689 | 0.0689 | — |

### Amazon annual disclosed capital floor versus modeled budgets

| Calendar year | Unconditional PP&E commitments | Baseline modeled CapEx | 25% flexibility modeled CapEx | Commitment share of baseline budget | Commitment share of flexibility budget |
| --- | --- | --- | --- | --- | --- |
| 2027 | 63.9000 | 288.0000 | 216.0000 | 0.2219 | 0.2958 |
| 2028 | 25.2200 | 288.0000 | 216.0000 | 0.0876 | 0.1168 |
| 2029 | 25.4000 | 288.0000 | 216.0000 | 0.0882 | 0.1176 |

### Amazon 2027 payment timing under a reduced budget

| Assumed timing | First-quarter committed floor | 2027 CapEx top-up | 2027 modeled CapEx | Lowest quarterly closing cash in 2027 |
| --- | --- | --- | --- | --- |
| Even | 15.9750 | 0.0000 | 80.0000 | 93.8559 |
| Half in first quarter | 31.9500 | 11.9500 | 91.9500 | 81.9059 |
| All in first quarter | 63.9000 | 43.9000 | 123.9000 | 49.9559 |

### CoreWeave development funding timing sensitivity

| Share funded in opening quarter | Incremental investment cash use | Baseline closing cash | Closing cash after overlay | Cash floor gap after overlay |
| --- | --- | --- | --- | --- |
| 0 | 0.0000 | 5.8911 | 5.8911 | 0.0000 |
| 0.5 | 0.5205 | 5.8911 | 5.3706 | 0.0000 |
| 1 | 1.0410 | 5.8911 | 4.8501 | 0.0000 |

### Oracle unstarted lease timing under systemic stress

| Additional delay (quarters) | Incremental lease cash, 12m | Incremental lease cash, 36m | Closing cash | Peak funding gap | First simulated default |
| --- | --- | --- | --- | --- | --- |
| 0 | 4.2354 | 29.6471 | -238.5444 | 248.5444 | 2027Q3 |
| 2 | 1.4118 | 21.1765 | -230.0738 | 240.0738 | 2027Q3 |
| 4 | 0.0000 | 14.1177 | -221.6032 | 231.6032 | 2027Q3 |

### IREN fiscal-year CapEx financing sensitivity

| Share of cash and conditional committed sources available | Share of targeted sources obtained | Cash and conditional committed sources available | Targeted sources received | Plan funding gap |
| --- | --- | --- | --- | --- |
| 1 | 0 | 9.0000 | 0.0000 | 6.0000 |
| 1 | 0.5 | 9.0000 | 3.0000 | 3.0000 |
| 1 | 1 | 9.0000 | 6.0000 | 0.0000 |
| 0.75 | 0 | 6.7500 | 0.0000 | 8.2500 |
| 0.75 | 0.5 | 6.7500 | 3.0000 | 5.2500 |
| 0.75 | 1 | 6.7500 | 6.0000 | 2.2500 |
| 0.5 | 0 | 4.5000 | 0.0000 | 10.5000 |
| 0.5 | 0.5 | 4.5000 | 3.0000 | 7.5000 |
| 0.5 | 1 | 4.5000 | 6.0000 | 4.5000 |

### IREN Dell order payment timing

| Assumed shipment date | Assumed invoice date | Calculated due date | Calendar payment quarter |
| --- | --- | --- | --- |
| 2026-12-01 | 2026-12-01 | 2026-12-31 | 2026Q4 |
| 2026-12-01 | 2026-12-02 | 2027-01-01 | 2027Q1 |
| 2026-12-02 | 2026-12-01 | 2027-01-01 | 2027Q1 |

### Polaris Forge 1 delivery delay sensitivity

| Delay (quarters) | Full site quarterly average rent | Delayed phase quarterly rent proxy | Cumulative illustrative rent deferred |
| --- | --- | --- | --- |
| 0 | 0.1785 | 0.0669 | 0.0000 |
| 1 | 0.1785 | 0.0669 | 0.0669 |
| 2 | 0.1785 | 0.0669 | 0.1339 |
| 4 | 0.1785 | 0.0669 | 0.2678 |

### IREN hypothetical cancellation economics

| Illustrative share cancelled | Fee share of cancelled face amount | Gross cancelled | Cancellation fee or supplier reimbursement | Net avoided outlay |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0.0000 | 0.0000 | 0.0000 |
| 0.1 | 0 | 1.8947 | 0.0000 | 1.8947 |
| 0.1 | 0.25 | 1.8947 | 0.4737 | 1.4210 |
| 0.1 | 0.5 | 1.8947 | 0.9474 | 0.9474 |
| 0.25 | 0 | 4.7367 | 0.0000 | 4.7367 |
| 0.25 | 0.25 | 4.7367 | 1.1842 | 3.5526 |
| 0.25 | 0.5 | 4.7367 | 2.3684 | 2.3684 |

### Meta contingent cloud capacity resale sensitivity

| Assumed share resold | Illustrative reduction | Remaining contingent maximum |
| --- | --- | --- |
| 0 | 0.0000 | 14.7200 |
| 0.25 | 3.6800 | 11.0400 |
| 0.5 | 7.3600 | 7.3600 |
| 1 | 14.7200 | 0.0000 |

### Dell guarantee call and recourse timing sensitivity

| Share of guarantee maximum called | Share of call recovered in quarter | Gross cash call | Cash recovery | Closing cash after overlay | Cash floor gap |
| --- | --- | --- | --- | --- | --- |
| 0.25 | 0 | 2.1500 | 0.0000 | 8.5624 | 0.0000 |
| 0.25 | 0.5 | 2.1500 | 1.0750 | 9.6374 | 0.0000 |
| 0.25 | 1 | 2.1500 | 2.1500 | 10.7124 | 0.0000 |
| 0.5 | 0 | 4.3000 | 0.0000 | 6.4124 | 0.0000 |
| 0.5 | 0.5 | 4.3000 | 2.1500 | 8.5624 | 0.0000 |
| 0.5 | 1 | 4.3000 | 4.3000 | 10.7124 | 0.0000 |
| 1 | 0 | 8.6000 | 0.0000 | 2.1124 | 2.8876 |
| 1 | 0.5 | 8.6000 | 4.3000 | 6.4124 | 0.0000 |
| 1 | 1 | 8.6000 | 8.6000 | 10.7124 | 0.0000 |

<!-- END GENERATED CONTRACT RISK TABLES -->

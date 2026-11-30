import csv
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
OPERATING_TYPES = {"Cloud Computing Purchase", "Take-or-Pay Contract", "Power Purchase Agreement"}
CAPITAL_TYPES = {"GPU / Server Purchase"}
LEASE_TYPES = {"Data Center Lease"}
ABILENE = "https://www.sec.gov/Archives/edgar/data/1944366/000194436626000020/exhibit993-2025abelinedc1l.htm"
ANTHROPIC = "https://www.sec.gov/Archives/edgar/data/2130357/000162828026074944/anthropicpbc-424b4.htm"


def update_table(stem, field, get_value):
    json_path = DATA / f"{stem}.json"
    csv_path = DATA / f"{stem}.csv"
    original = json_path.read_text(encoding="utf-8")
    rows = json.loads(original)
    # Preserve the existing formatting of the underlying records.
    lines = original.splitlines(keepends=True)
    position = 0
    for index, line in enumerate(lines):
        if line.startswith('    "id": '):
            row = rows[position]
            position += 1
            if json.loads(line.strip().rstrip(",").split(": ", 1)[1]) != row["id"]:
                raise ValueError(f"Unexpected record ordering in {stem}")
            value = get_value(row)
            row[field] = value
            metadata_line = f'    "{field}": {json.dumps(value, ensure_ascii=False)},\n'
            if lines[index + 1].startswith(f'    "{field}": '):
                lines[index + 1] = metadata_line
            else:
                lines[index] += metadata_line
    if position != len(rows):
        raise ValueError(f"Unexpected record count in {stem}")
    json_path.write_text("".join(lines), encoding="utf-8", newline="\n")

    with csv_path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        fields = list(reader.fieldnames)
        csv_rows = list(reader)
    if field not in fields:
        fields.append(field)
    values = {row["id"]: row[field] for row in rows}
    with csv_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fields, lineterminator="\n")
        writer.writeheader()
        for row in csv_rows:
            row[field] = json.dumps(values[row["id"]], ensure_ascii=False, separators=(",", ":"))
            writer.writerow(row)


def contract_terms(tx):
    kind = tx["type"]
    if kind not in OPERATING_TYPES | CAPITAL_TYPES | LEASE_TYPES:
        return None
    cash_class = ("operating_expense" if kind in OPERATING_TYPES else
                  "capital_expenditure" if kind in CAPITAL_TYPES else "lease")
    result = {
        "legalStatus": "unknown", "obligationClass": "unknown", "cashFlowClass": cash_class,
        "minimumPayment": None, "paymentSchedule": [], "remainingObligation": None,
        "cancellationAllowed": None, "cancellationPenalty": None, "deferralAllowed": None,
        "substitutionAllowed": None, "noticePeriodMonths": None, "forceMajeureTerms": "unknown",
        "evidenceStatus": "Unavailable", "posting": "reference_only", "sourceUrl": None,
        "disclosedAt": None, "fieldEvidence": {},
        "legacyQuarterlyPaymentEvidence": "Assumption" if tx.get("scheduleType") == "Assumption" else "Unavailable"
    }
    if tx["id"] in {"TX58", "TX59", "TX60", "TX61", "TX62", "TX63"}:
        result["round5CommercialProxy"] = {
            "evidenceStatus": "Assumption",
            "basis": "Legacy aggregate exposure proxy capped across the modeled service window",
            "verifiedContractValue": None,
            "verifiedQuarterlyPayment": None,
            "verifiedRemainingObligation": None
        }
    if tx["id"] == "TX02":
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed", disclosedAt="2025-10-29",
            historicalDisclosedPurchaseAmount=250,
            sourceUrl="https://www.sec.gov/Archives/edgar/data/789019/000119312525256321/R26.htm",
            amendmentSourceUrl="https://openai.com/index/next-phase-of-microsoft-partnership/",
            fieldEvidence={"historicalDisclosedPurchaseAmount": "Incremental Azure services disclosed in October 2025.",
                           "remainingObligation": "The April 2026 amendment was announced without an updated purchase balance or cash schedule."},
        )
    if tx["id"] == "TX05B":
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed", disclosedAt="2025-09-25",
            contractValueCeiling=4,
            sourceUrl="https://investors.coreweave.com/news/news-details/2025/CoreWeave-Expands-Agreement-with-OpenAI-by-up-to-6-5B/default.aspx",
            fieldEvidence={"contractValueCeiling": "The September release separately identifies the May expansion as up to $4B.",
                           "remainingObligation": "The ceiling does not establish a minimum or quarterly payments."},
        )
    if tx["id"] == "TX42":
        result.update(
            legalStatus="announced", evidenceStatus="Disclosed", disclosedAt="2026-01-07",
            disclosedAssetTransactionValue=5.4, disclosedFinancingValue=3.5,
            sourceUrl="https://ir.apollo.com/_assets/_a02f093a9b29fcd2623e09250f4f4dbe/apollo/news/2026-01-07_Apollo_Backs_5_4_Billion_Valor_and_xAI_Data_599.pdf",
            fieldEvidence={"legalStatus": "Apollo disclosed a triple-net lease structure.",
                           "remainingObligation": "Asset acquisition and financing values do not establish the lease payment schedule."},
        )
    if tx["id"] == "TX25":
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed", disclosedAt="2025-03-03", masterAgreementDate="2023-02-22",
            invoicePaymentOptionsDays=[10, 60], serviceOutageReliefThresholdBusinessDays=2,
            forceMajeureTerms="The master agreement provides relief for unperformed services after two consecutive business days of qualifying force majeure, subject to its recovery-plan conditions.",
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1769628/000119312525044231/d899798dex1023.htm",
            fieldEvidence={"legalStatus": "Signed master services agreement; order forms control the scoped amounts.",
                           "remainingObligation": "No usable order-level minimum, cash calendar or fee allocation."},
        )
    if tx["id"] in {"TX04A", "TX04B"}:
        initial = tx["id"] == "TX04A"
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed",
            disclosedContractValue=38 if initial else 100,
            disclosedAt="2025-11-03" if initial else "2026-02-27",
            sourceUrl="https://openai.com/index/aws-and-openai-partnership/" if initial else "https://openai.com/index/amazon-partnership/",
            fieldEvidence={"disclosedContractValue": "Initial seven-year agreement." if initial else "Incremental eight-year expansion of the initial $38B arrangement.",
                           "remainingObligation": "Paid amounts, cancellation costs, and quarterly cash timing are unavailable."},
        )
    if tx["id"] == "TX29":
        result.update(legalStatus="executed", obligationClass="fixed_lease", evidenceStatus="Disclosed",
                      posting="existing_lease", sourceUrl=ABILENE, disclosedAt="2026-03-12",
                      fieldEvidence={"legalStatus": "Phase-one audited lessor statements, Note 5",
                                     "obligationClass": "Phase-one base rent escalates 3% annually"})
    if tx["id"] in {"TX13", "TX15"}:
        amazon = tx["id"] == "TX13"
        provider = "Amazon" if amazon else "Google"
        result.update(
            legalStatus="executed", obligationClass="take_or_pay", minimumPayment=110 if amazon else 121.3,
            minimumPaymentPeriod={"start": "2026-05" if amazon else "2026-04", "end": "2036-04" if amazon else "2033-07"},
            cancellationAllowed=False, cancellationException=f"{provider} uncured material breach",
            evidenceStatus="Disclosed", posting="reference_only", sourceUrl=ANTHROPIC,
            disclosedAt="2026-11-19",
            fieldEvidence={
                "minimumPayment": "Contractual obligations section. Aggregate minimum spend, with a shortfall true-up subject to adjustments and exceptions.",
                "remainingObligation": "Spend credited to the floor and quarter-by-quarter true-up timing are unavailable."
            },
        )
    if tx["id"] == "TX05A":
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed", contractValueCeiling=11.9,
            sourceUrl=tx["sourceUrl"], disclosedAt="2025-03-10",
            fieldEvidence={"contractValueCeiling": "Issuer announcement gives an up-to value. Minimum spend and termination provisions are unavailable."},
        )
    if tx["id"] == "TX05C":
        result.update(
            legalStatus="executed", obligationClass="committed_purchase_order", contractValueCeiling=6.5,
            cancellationAllowed=False, cancellationException="Termination for cause under master services agreement",
            evidenceStatus="Disclosed", disclosedAt="2025-09-25",
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1769628/000114036125036349/ny20053122x7_424b3.htm",
            fieldEvidence={"contractValueCeiling": "September order form, subject to delivery and availability through May 31, 2031. No quarterly cash schedule."},
        )
    if tx["id"] == "TX23":
        result.update(
            legalStatus="executed", obligationClass="minimum_purchase", initialContractValue=6.3,
            cancellationAllowed=False, cancellationException="Agreement termination rights for specified breach or insolvency",
            evidenceStatus="Disclosed", disclosedAt="2025-09-15",
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1769628/000176962825000047/crwv-20250909.htm",
            fieldEvidence={"obligationClass": "Residual unsold capacity purchase through April 13, 2032, conditional on service delivery and availability.",
                           "initialContractValue": "Initial order value. Not a fixed minimum, nor scheduled cash."},
        )
    if tx["id"] == "TX20":
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed", posting="existing_lease", disclosedAt="2026-06-09",
            sourceUrl="https://investors.broadcom.com/static-files/f6369ec9-58c2-4697-9ad9-be2ae658352b",
            fieldEvidence={"legalStatus": "June 10-Q, Note 11 describes transfer of rack purchase and related five-year lease contracts.",
                           "remainingObligation": "The project financing and the guarantee cap do not establish lease cash."},
        )
    if tx["id"] == "TX28":
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed", posting="existing_lease", disclosedAt="2026-04-09",
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1144879/000114487926000030/apld-20260228.htm",
            capacityMW=400, termYears=15, disclosedContractValue=10.71, valueIncludingOptionalRenewals=27.40,
            leaseValueSourceUrl="https://www.sec.gov/Archives/edgar/data/1144879/000114487926000069/apldpresentation11232026.htm",
            disclosedCapacityMilestones=[
                {"asOf": "2026-10-01", "operationalMW": 250, "incrementalMW": 75,
                 "evidenceStatus": "Disclosed"},
                {"targetYear": 2027, "incrementalMW": 150, "evidenceStatus": "Forecast"},
            ],
            capacityMilestoneSourceUrl="https://www.sec.gov/Archives/edgar/data/1144879/000114487926000057/apldq127earningsrelease.htm",
            fieldEvidence={"legalStatus": "Polaris Forge 1 executed leases and subsequent hall-level amendment.",
                           "remainingObligation": "Current facility-level receipt dates and lease cancellation costs are unavailable."},
        )
    if tx["id"] == "TX50":
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed", disclosedAt="2026-05-08",
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1878848/000187884826000026/iren-20260331.htm",
            disclosedContractValue=3.4, termYears=5, disclosedTranches=3, targetedDeploymentYear=2027,
            fieldEvidence={"legalStatus": "Executed May 7 GPU services agreement. Obligations commence subject to delivery acceptance.",
                           "remainingObligation": "The approximate term value does not identify actual acceptance or payment dates."},
        )
    if tx["id"] in {"TX53", "TX54"}:
        openai = tx["id"] == "TX53"
        result.update(
            legalStatus="executed", obligationClass="minimum_purchase", evidenceStatus="Disclosed",
            disclosedAt="2025-10-06" if openai else "2026-02-23",
            sourceUrl="https://www.sec.gov/Archives/edgar/data/2488/000119312525230895/d28189d8k.htm" if openai else tx["sourceUrl"],
            capacityMW=1000, warrantFullVestingPurchaseThresholdMW=6000,
            fieldEvidence={"capacityMW": "Binding initial purchase of one gigawatt-equivalent, including authorized purchasing routes.",
                           "warrantFullVestingPurchaseThresholdMW": "Six gigawatts is a warrant purchase milestone, separate from the initial binding tranche.",
                           "remainingObligation": "Cash price, buyer allocation and quarterly installments are unavailable."},
        )
    if tx["id"] == "TX55":
        result.update(
            legalStatus="announced", evidenceStatus="Disclosed", disclosedAt="2025-10-13", sourceUrl=tx["sourceUrl"],
            announcedDeploymentMW=10000,
            fieldEvidence={"legalStatus": "The parties announced a signed deployment term sheet.",
                           "announcedDeploymentMW": "Advertised deployment scope, without a disclosed enforceable minimum cash amount."},
        )
    if tx["id"] == "TX66":
        result.update(
            legalStatus="executed", obligationClass="fixed_commitment", evidenceStatus="Disclosed", disclosedAt="2026-04-21",
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1839341/000119312526165121/d149019dex992.htm",
            capacityMW=590, monthlyBaseFeeUsdPerKW=100, annualEscalator=0.035,
            separateAustinMonthlyBaseFeeUsdPerKW=115, austinAnnualEscalator=0.03,
            developmentCreditShareOfInvoice=0.5, developmentCreditCapUsdPerMW=1500000,
            illustrativeSiteBasis={"site": "Dalton 1", "capacityMW": 30, "maximumDevelopmentCreditBillions": 0.045},
            fieldEvidence={"obligationClass": "Fixed base license fee with site-level ramp schedules and delivery, development, and outage credits.",
                           "remainingObligation": "Current credits outstanding and actual site-by-site invoices and collections are unavailable."},
        )
    if tx["id"] == "TX67":
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed", sourceUrl=tx["sourceUrl"], disclosedAt="2024-09-20",
            fieldEvidence={"legalStatus": "Issuer announced a signed 20-year power purchase agreement. Pricing and minimum cash due are unavailable."},
        )
    if tx["id"] == "TX68":
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed", disclosedAt="2025-06-03",
            sourceUrl="https://investors.constellationenergy.com/news-releases/news-release-details/constellation-meta-sign-20-year-deal-clean-reliable-nuclear",
            capacityMW=1121, termYears=20, disclosedDeliveryStart="2027-06",
            fieldEvidence={"legalStatus": "Signed Clinton output agreement.",
                           "remainingObligation": "No price, minimum cash or quarterly payment schedule was disclosed."},
        )
    if tx["id"] == "TX69":
        result.update(
            legalStatus="executed", evidenceStatus="Disclosed", disclosedAt="2026-11-09",
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1692819/000169281926000025/vistra-20260930.htm",
            capacityMW=2609, termYears=20, operatingCapacityMW=2176, uprateCapacityMW=433,
            operatingDelivery={"initial": "late 2026", "fullBy": 2027},
            uprateDelivery={"initialBy": 2031, "fullBy": 2034},
            fieldEvidence={"legalStatus": "Executed PJM nuclear PPAs. Operating deliveries and uprates have distinct expected dates.",
                           "remainingObligation": "No prices, quarterly collections, or independently allocated uprate capital costs were disclosed."},
        )
    return result


def capex_composition(entity):
    result = {field: None for field in ("maintenance", "committed", "discretionary", "deferrable",
                                       "cancellationCost", "disclosedCapitalCommitments", "sourceUrl")}
    result["evidenceStatus"] = "Unavailable"
    if entity["id"] == "IREN":
        evidence = entity["audit4ContractAndDebtEvidence"]
        result.update(disclosedCapitalCommitments=evidence["capitalExpenditureCommitments"],
                      capitalCommitmentObservations={"2026-06-30": 13.810, "2026-09-30": 18.947},
                      somePurchaseCommitmentsCancellable=True,
                      annualCapexFundingPlan={"period": "FY2027 remainder", "remainingCapex": 15,
                                              "cashAndConditionalCommittedSources": 9, "targetedSources": 6,
                                              "evidenceStatus": "Forecast",
                                              "sourceUrl": "https://www.sec.gov/Archives/edgar/data/1878848/000187884826000065/irenreportsq1-fy27result.htm"},
                      dellMay2026Order={"disclosedOrderValue": 1.6, "paymentDaysAfterLaterOfInvoiceOrShipment": 30,
                                        "deliveryBuildings": 3, "cancellationRequiresSupplierConsent": True,
                                        "reschedulingRequiresSupplierConsent": True, "quarterlySchedule": None,
                                        "sourceUrl": "https://www.sec.gov/Archives/edgar/data/1878848/000187884826000052/a1015ie4ncnrandsupplemen.htm",
                                        "amountSourceUrl": "https://www.sec.gov/Archives/edgar/data/1878848/000187884826000030/iren-20260519.htm"},
                      cancellationTermsBasis="Supplier-specific rights can include cancellation charges or reimbursement of supplier costs. Eligible amount and charges are unavailable.",
                      sourceUrl=evidence["sourceUrl"], evidenceStatus="Disclosed")
    if entity["id"] == "AMZN":
        result.update(
            disclosedCapitalCommitments=159.640, committedByQuarter={"2026Q4": 13.955},
            capitalCommitmentBuckets={"2026Q4": 13.955, "2027": 63.900, "2028": 25.220,
                                      "2029": 25.400, "2030": 28.941, "thereafter": 2.224},
            separateUnconditionalPurchaseObligations=94.759,
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "GOOGL":
        result.update(
            materialPurchaseCommitments=924.4, materialPurchaseCommitmentsDue12m=213.4,
            materialMultiYearMixedCommitments=802.1,
            multiYearCommitmentBasis="Maximum contractual prices and volumes. Some agreements permit partial volume reductions.",
            standbyLettersOfCreditIncludedInMultiYear=4.5,
            separatelyDisclosedFinancialGuaranteesMaximum=22.8,
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "MSFT":
        result.update(
            disclosedCapitalCommitments=34.566, commitmentAsOf="2026-06-30",
            capitalCommitmentBuckets={"FY2027": 29.848, "thereafter": 4.718},
            materialPurchaseCommitments=194.060,
            materialCommitmentBuckets={"FY2027": 169.008, "thereafter": 25.052},
            procurementBalanceSheet={"asOf": "2026-09-30", "ppeInAccountsPayable": 26.5,
                                     "currentServerComponentReceivables": 35.7,
                                     "supplierRestrictedShortTermInvestments": 4.0,
                                     "supplierRestrictedLongTermInvestments": 8.6,
                                     "sourceUrl": "https://www.sec.gov/Archives/edgar/data/789019/000119312526436133/msft-20260930.htm"},
            sourceUrl="https://www.sec.gov/Archives/edgar/data/789019/000119312526323660/msft-20260630.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "META":
        result.update(
            materialPurchaseCommitments=454.52,
            materialCommitmentBuckets={"2026Q4": 45.85, "2027": 121.41},
            separateContingentCloudCapacityMaximum=14.72,
            restrictedCashForInfrastructurePurchases=10.80,
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "CRWV":
        result.update(
            disclosedCapitalCommitments=2.1,
            separateOrdinaryCourseMixedCommitments=4,
            separateDevelopmentFunding={"asOf": "2026-09-30", "unconsolidatedVieCommitmentMaximum": 1.9,
                                        "funded": 0.859, "quarterlyFundingSchedule": None,
                                        "separateNjJointVentureConditionalDevelopmentMaximum": 0.120,
                                        "separateNjJointVentureMilestoneGuaranteeMaximum": 0.095},
            lesseeEquipmentCommitmentEstimate={"low": 0.188, "high": 0.817, "throughYear": 2028,
                                               "evidenceStatus": "Estimated"},
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/crwv-20260930.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "ORCL":
        result.update(
            materialPurchaseCommitments=34.150,
            recognizedLeaseMaturities={"asOf": "2026-08-31",
                                       "operating": {"remainingFY2027": 3.219, "undiscounted": 48.050,
                                                     "imputedInterest": 13.429, "liability": 34.621},
                                       "finance": {"remainingFY2027": 0.620, "undiscounted": 15.195,
                                                   "imputedInterest": 6.010, "liability": 9.185}},
            materialCommitmentBuckets={"FY2027 remainder": 5.449, "FY2028": 6.176, "FY2029": 3.863,
                                       "FY2030": 4.318, "FY2031": 6.768, "FY2032": 0.954, "thereafter": 6.622},
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1341439/000119312526389274/orcl-20260831.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "NBIS":
        result.update(
            materialCommitmentBuckets={"2026Q4": 0.0272, "2027": 0.2871, "2028": 0.2874,
                                       "2029": 0.2857, "2030": 0.2803, "thereafter": 1.5638},
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1513845/000110465926126238/nbis-ex99d2.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "DLR":
        result.update(
            disclosedCapitalCommitments=4.1, reimbursableConstructionCommitments=0.314,
            capexGuidance={"period": "2026Q4", "low": 0.8, "high": 1.2, "evidenceStatus": "Forecast",
                           "basis": "Includes issuer share of joint venture contributions, net of partner development contributions."},
            historicalCashCapex={"months": 9, "asOf": "2026-09-30", "development": 2.631599,
                                 "improvements": 0.016201, "recurring": 0.242128, "total": 2.889928},
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1297996/000110465926120710/dlr-20260930x10q.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "SMCI":
        result.update(
            materialPurchaseCommitments=33.3, relatedPartyPurchaseCommitmentsIncluded=0.2,
            purchaseCommitmentWindow="Primarily within 12 months of 2026-09-30",
            purchaseCommitmentScope="Noncancelable inventory and non-inventory purchases",
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1375365/000137536526000027/smci-20260930.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "EQIX":
        result.update(
            materialPurchaseCommitments=8.759,
            recurringCapexGuidance={"period": "2026Q4", "low": 0.141, "high": 0.161,
                                    "evidenceStatus": "Forecast",
                                    "sourceUrl": "https://www.sec.gov/Archives/edgar/data/1101239/000110123926000178/a991eqix-q326xpr.htm"},
            materialCommitmentBuckets={"2026Q4": 2.211, "2027": 3.409, "2028": 1.678,
                                       "2029": 0.457, "2030": 0.191, "thereafter": 0.813},
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1101239/000110123926000180/R15.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "CORZ":
        result.update(
            disclosedCapitalCommitments=4.4, reimbursableConstructionCommitments=0.2022,
            expectedSpendWindowMonths=24, commitmentAmountStatus="Estimated",
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1839341/000183934126000030/core-20260930.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "AMD":
        result.update(
            materialPurchaseCommitments=48.761,
            materialCommitmentBuckets={"FY2026 remainder": 11.218, "FY2027": 22.206, "FY2028": 4.959,
                                       "FY2029": 3.786, "FY2030": 4.231, "FY2031 and thereafter": 2.361},
            separateCloudCapacityMaximum=6.175, separatePartnerUncommencedLeasePayments=13.3,
            separateGuaranteeMaximum=8.5,
            sourceUrl="https://www.sec.gov/Archives/edgar/data/2488/000000248826000191/amd-20260926.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "NVDA":
        result.update(
            materialPurchaseCommitments=390,
            materialCommitmentBuckets={"FY2027 remainder": 69, "FY2028": 203, "FY2029": 92,
                                       "FY2030": 10, "FY2031": 8, "FY2032 and thereafter": 8},
            separateCloudServices=28, separateUncommencedLeasePayments=74,
            separateEquityCommitments=20, separateConditionalNeocloudMaximum=32,
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/q3fy27cfocommentary.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "DELL":
        result.update(
            materialPurchaseCommitments=34.8,
            purchaseCommitmentBasis="Noncancelable amounts or minimum cancellation fees. Excludes penalty-free cancellations, ordinary open orders and unpriced portions of strategic agreements.",
            separateContractManufacturerGuaranteeMaximum=8.6,
            contractManufacturerGuaranteesDisclosedFullRecourse=True,
            purchaseCommitmentObservations={"2026-05-01": {"total": 20.8, "dueWithin12m": 17.3},
                                            "2026-07-31": {"total": 34.8, "dueWithin12m": 24.6}},
            priorPurchaseCommitmentSourceUrl="https://www.sec.gov/Archives/edgar/data/1571996/000157199626000030/dell-20260501.htm",
            materialCommitmentBuckets={"FY2027 remainder": 22.4, "FY2028": 4.9, "FY2029": 6.1,
                                       "FY2030": 0.8, "FY2031 and thereafter": 0.6},
            sourceUrl="https://www.sec.gov/Archives/edgar/data/1571996/000157199626000046/dell-20260731.htm",
            evidenceStatus="Disclosed",
        )
    if entity["id"] == "MU":
        result.update(
            materialPurchaseCommitments=10.8,
            materialCommitmentBuckets={"FY2027": 1.3, "FY2028": 1.8, "FY2029": 1.4,
                                       "FY2030": 1.1, "FY2031": 0.8, "thereafter": 4.4},
            sourceUrl="https://www.sec.gov/Archives/edgar/data/723125/000072312526000037/a202610karscopy.pdf",
            evidenceStatus="Disclosed",
        )
    return result


if __name__ == "__main__":
    update_table("transactions", "contractTerms", contract_terms)
    update_table("entities", "capexComposition", capex_composition)


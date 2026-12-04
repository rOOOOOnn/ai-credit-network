# Audit 6 research readiness

| Use | Readiness | Basis |
| --- | --- | --- |
| Exploratory AI infrastructure credit research | Suitable | Reproducible scenario replay, input provenance, quarterly cash mechanics and explicit sensitivity controls |
| Company-level credit comparison | Conditional | Comparable liquidity and leverage screens are useful where issuer data and forecast assumptions have similar coverage. Individual dimensions should be reviewed together. |
| Contractual exposure analysis | Partial | Suitable for disclosed, reconciled facilities and bounded assumption exercises. Bilateral commercial schedules, legally effective waiver terms and lender pools are often unobserved. |
| Multi-layer contagion analysis | Scenario research | Transmission is traceable through event ledgers. Network magnitudes depend on estimated edge weights, contractual assumptions and response behavior. |
| Institutional-quality quantitative credit research | Prototype | Empirical calibration, comprehensive close-to-close reconciliations, independent model governance and verified exposure coverage remain required. |

Technical correctness is supported by regression, mutation and offline checks for the tested paths. Financial validity is conditional on observed borrowing composition, the scenario treasury response, and the distinction between cash shortfall and payment default. Data quality varies across issuers and across periods. Aggregate company cash and debt are substantially easier to verify than bilateral commitment terms or project-level funding. Default timing and recovery are scenario outputs. Market-implied and empirical PD, LGD and cross-exposure fit have not been established.

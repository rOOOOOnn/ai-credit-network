# V1 stress testing

The machine-readable [V1 stress results](V1_STRESS_RESULTS.json) contain each case's inputs, the default outcomes, credit events and quarterly contagion events. Run `node scripts/replay_v1_stress.cjs` to reproduce them. All monetary outputs use USD billions.

Eleven single-mechanism perturbations cover demand, hyperscaler CapEx, refinancing, GPU collateral, private credit, customer concentration, floating rates, lender capital, power shortages and data center delays. Nine joint cases vary demand and pool capacity alongside a 300 bp rate shock and a 35% collateral repricing input. No borrower default date is specified in those runs.

The archived [Audit 7.2 cases](audit7_2_scenario_results.json) retain the 31 economic sensitivities, 27 joint stresses and 14 liquidation controls. The [Audit 7.1 cases](audit7_1_model_results.json) retain the 48 historical cases and 55 reverse-stress points. The power and construction-delay cases use explicit temporary revenue-capacity assumptions. They need site-level engineering and contract inputs before their outcomes can be attributed to individual projects. The joint 20% demand shocks produce same-quarter defaults at Amazon, CoreWeave, Meta and Nebius. These modeled defaults arise from the scenario inputs.

The baseline produced eight modeled borrower defaults. With a 300 bp rate shock, 35% GPU repricing and 25% refinancing success, the nine joint cases produced ten defaults at 20% demand loss and eleven at 40% and 60%. All four contagion layers appeared at those tested points. Changing the modeled pool size affected funding capacity even when the default count stayed constant. These grid results provide an observed comparison within the simulation.

The V1 reverse stress applies the same rate, collateral and refinancing assumptions and scans demand losses from 0% to 100% in five-percentage-point steps at each starting pool size. The severity criterion is two more defaults than baseline and one more default within a quarter than baseline. For this baseline, the criterion is at least ten defaults in total and at least three in a single quarter. The 15% demand loss is the first tested point meeting both thresholds at each pool size. The 10% point falls short in all three grids. The 63 tested points are retained in the results. The thresholds define severity for this exercise, and untested shocks within the five-point interval remain unresolved.

The source-calibrated opening run uses twenty-one issuers with same-quarter cash, revenue and operating cash flow published by the research date. Its inputs and each applied source row are retained in the scenario export.

The V1 liquidation comparison stresses the CoreWeave DDTL 2.0 facility with a scenario collateral value of $4 billion, a 35% repricing and a 25% sale haircut. An immediate sale yields $1.950 billion of modeled collateral recovery. A four-quarter delay at a 20% annual discount rate reduces present-value collateral recovery to $1.625 billion and raises recognized loss from $0.3807 billion to $0.5269 billion on unchanged funded exposure. The underlying collateral value and liquidation terms are scenario assumptions. The lender allocation for this facility is unavailable.

The scenario export summarizes total modeled credit loss recognized in default events, defaults by quarter, active contagion layers and the minimum funding pool capacity available for new issuance during the modeled horizon. Loss covers recorded events, including exposures with unknown lender allocation. Pool capacity is an assumption-dependent measure of new issuance headroom.

| Case | Modeled defaults | Recognized credit loss ($bn) | Minimum pool issuance capacity ($bn) |
| --- | ---: | ---: | ---: |
| Baseline | 8 | 52.4705 | 246.8728 |
| 20% demand shock, $15bn starting pool capacity | 10 | 55.1366 | 11.9103 |
| 40% demand shock, $15bn starting pool capacity | 11 | 55.2645 | 11.9103 |
| 60% demand shock, $15bn starting pool capacity | 11 | 57.4458 | 11.9103 |

At 60% demand loss, recognized losses rose by $4.9753 billion over the baseline and peak same-quarter defaults rose from two to three. The $15 billion and $150 billion starting pool cases recorded the same loss at that demand shock, with minimum capacity for new issuance of $11.9103 billion and $146.9103 billion respectively. The baseline itself activates all four contagion layers, so layer breadth alone cannot identify the most severe cases.

# Independent financial validation

The fixture harness computes reference values from round-number cash budgets and contractual inputs. The engine is called once to obtain outputs for comparison. Its EAD, allocation, interest, or reconciliation functions are not used as reference calculators. [Machine-readable evidence](audit7_1_independent_evidence.json) records the input, calculation, expected value, model result, difference, tolerance and disposition for each assertion.

The controls cover equal allocation of $3B, a $5B maturity financed by $3B cash and $2B rollover, one impairment against a $10B claim, fund NAV of $25.5B after impairment, 14.88% GPU LTV, AR and cash separation, gross and net liquidity, guarantee classification, and persistent default. On a $10B bond at 8% with quarterly settlement, the coupon is $0.2B. Three missed coupons create a $0.6B payable. Paying $0.25B against that balance while another $0.2B accrues leaves $0.55B payable and unchanged principal.

The replay tests apply accounting identities to broad production output and do not count as independent fixture assertions. Real-world contract priority, unidentified lender exposure and asset values remain unverified.

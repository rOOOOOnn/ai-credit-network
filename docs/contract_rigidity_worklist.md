# Contract rigidity upgrade worklist

Baseline: main merge 4a968b27b13b8790a838275e025f86417fdc88a8.

- Keep runSimulation as the posting authority. The existing operating bridge owns computePay and incremental operating lease cash. financeLeaseQuarter separates existing finance lease principal and interest. Never repost those amounts from network edges.
- fleetRefresh adds replacement and maintenance cash to base CapEx and recognizes resale separately. gpuPurchases is an attribution of base CapEx. Protect these amounts from broad cuts and keep procurement included in base CapEx out of incremental contract posting.
- financingForecast and scenarioFunding allocate new cash under separate capacity and market rules. Existing named debt, RCF and guarantees post through their ledgers. computeTransactionEAD and reconcileParentSpvDebt retain lender exposure and consolidated debt ownership.
- L2 currently cuts hardware by trade type and induces cuts from aggregate CapEx. Gate both in the contract scenario. Separate unpaid scheduled cash from the legacy estimated lost receipts and AR on the same managed edge. Preserve L3 service substitution and L4 financing feedback.
- computeFragilityScore and computeEntityMetrics remain available for historical comparisons. Add distinct component measures and keep unknown evidence unranked.
- Attach explicit evidence and posting ownership to terms, generate synchronized data and browser views, then verify the baseline and new fixtures separately.

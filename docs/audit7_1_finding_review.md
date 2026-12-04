# Audit 7.1 baseline findings

Baseline: `a13b9cd64fea1ab8022933ad24046af03ee4f5d6`, verified against the remote Audit 7 branch. The original finding register classifies F7-13 as P1. The P2 reference in the narrative priority table does not change that severity.

| Finding | Severity | Baseline reproduction and accounting decision |
| --- | --- | --- |
| A | P0 | A borrower with zero opening cash and $2B operating investment reached Level 3, with `defaultStatus.active === false`. A $5B scheduled equity receipt returned it to normal in the next quarter, although a creditor loss had already been booked. Preserve simulated liquidity default until a qualifying cure or restructuring. Liquidity warnings alone remain reversible. |
| B | P0 | The same borrower accrued $0.2B unpaid interest each quarter. The lender tracked the cumulative amount, while borrower interest payable was absent. Carry a separate interest claim and allow explicit cash recovery. Keep seniority, capitalization and recovery valuation unverified where no terms exist. |
| C | P1 | The gross gap and net requirement differ by drawable credit up to the gross need. They answer different questions. Keep aliases, expose the arithmetic components and distinguish signed forecast cash from cash on hand. |
| D | P1 | A reverse-stress point booked $76.5442B across recognized credit events and only $11.9916B of impairment at the identified private credit pool. The old field includes guarantee events. Preserve it as a legacy aggregate and add separately labeled lender and debt measures. The opening report and generated baseline both reproduce $40.8037B for debt credit losses. |

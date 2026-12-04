# Test quality and execution

The local environment is Windows. Node suites are run separately as `node tests/<suite>.cjs`; browser coverage uses `node tests/audit4_browser.cjs` with the established pinned Playwright runner. The audited starting replay was compared to its repository JSON before edits. A legacy assertion that required negative current liquidity in every defaulted quarter failed after persistence was introduced. It now verifies that the active state retains an original recorded liquidity or payment trigger.

| Mutation | Original → intentionally wrong expression | Detector |
| --- | --- | --- |
| M71-A | Record negative liquidity as simulated default → omit it from persistent state | Transition and creditor loss fixture |
| M71-B | Carry opening interest claim → start the claim at zero | Three-quarter interest balance |
| M71-C | Gross shortfall less committed credit → gross shortfall only | $3B line versus $2B gross gap |
| M71-P | Recycle actual principal repayment → omit cash collections | Solvent rollover with $5B repayment |
| M71-R | Deduct each arrears receipt once → deduct twice | $250M late coupon settlement |
| M71-L1 | Skip previously defaulted facility → remove deduplication | Exactly one loss through persistent default |
| M71-D | Sum identified lender impairment → substitute all recognized credit losses | $4B debt impairment and $2B guarantee |

All seven mutations were detected by a financial assertion or state transition. The five Audit 7 and fifteen Audit 6 mutations retain their own suites. Run `node tests/audit7_1_independent.cjs` for the 41 direct assertions and `node tests/audit7_1_replay.cjs` for the 48 scenarios, 55 reverse-stress points, published schema and exact reproducibility. All are wired into the existing Ubuntu, Windows and macOS workflow matrix. A remote job is counted only after GitHub returns a successful conclusion.

The first remote browser attempt stopped before testing because the pinned Playwright release could not install Chromium on Ubuntu 26.04. The browser matrix now names supported Ubuntu and macOS image versions, while the Node matrix retains the original runner coverage.

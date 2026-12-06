# AI Credit Network

[简体中文](#chinese)

An exploratory research model and interactive network platform mapping capital flows, financing structures, operational dependencies, and 4-layer credit contagion across the global AI infrastructure value chain (**50 entities**, **82 directed transaction records**).

## V1.0 research release

Open [the default page](index.html), [English](index_en.html), or [简体中文](index_zh.html) in a modern browser. The simulator uses locally vendored assets. The Financials tab displays the normalized source profile as of the selected historical quarter where available.

Use Node.js 20 or later. Generate the release evidence with `node scripts/build_v1_coverage.cjs --as-of 2026-12-06`. The export includes dated financial, financing and contract disclosures alongside the modeled facility and relationship inventories. After editing the reviewed data in `data/research/`, run `node tests/v1_financial_observations.cjs` and rebuild the three pages with `python3 scripts/sync_frontend_and_docs.py --html-only`. Run `node scripts/replay_v1_stress.cjs` and `node scripts/replay_audit7_2.cjs --check` for deterministic stress replays.

To stage a public issuer's SEC Company Facts snapshot, run `node scripts/import_sec_companyfacts.cjs ENTITY_ID companyfacts.json RETRIEVAL_DATE FIRST_PERIOD_END > candidate.json`. Review the filing accessions, metric definitions and reported conflicts before placing the catalog in `data/research/`. The loader accepts one source record or an array of source records per file. For multiple issuers, use `node scripts/import_sec_companyfacts.cjs --batch SNAPSHOT_DIR RETRIEVAL_DATE FIRST_PERIOD_END MSFT AMZN GOOGL META CRWV NBIS APLD CORZ NVDA`. The directory uses the SEC filename format `CIK0000789019.json`.

The [release report](docs/V1_FINAL_RELEASE_REPORT.md) links to the financial and network methodologies, independent checks and reproducible scenarios. Unavailable private balances, bilateral lender allocations and settlement terms limit the results to conditional research use.

## Model capabilities

- **Strict Point-in-Time (PIT) Backtesting (`P0-1`)**: `getHistoricalSnapshot()` enforces `period <= targetQuarter` and `disclosedDate <= quarterEndDate` on both exact and fallback lookups with deterministic chronological sorting.
- **Announced vs. Active Lifecycle Separation (`P0-2`)**: `getTransactionLifecycle()` and `isTransactionActive()` separate `announcedDate`, `startQ`, and `endQ`. Announced-but-not-yet-active deals (e.g., `TX03`, `TX11`, `TX67`, `TX68`, `TX69`) display as future commitments without generating premature cash or operational flows.
- **Basel-Style EAD / LGD / Expected Loss Accounting (`P0-3`)**: `computeTransactionEAD()` decomposes Funded EAD (`max(0, drawn - repaid)`), Undrawn CCF EAD (`undrawn * CCF`), and Guarantee EAD, strictly distinguishing `amountDrawn === 0` from `null` and recording one-time deduplicated `creditEvents`.
- **Complete 4-Layer Contagion Engine (`P0-4`, `P1-2`)**:
  - **L1 Direct Financial**: One-time debt LGD, active guarantee calls, AR bad-debt write-offs, and non-cash equity impairments.
  - **L2 Commercial**: Revenue loss, defensive crisis CapEx cuts, and deduplicated upstream hardware demand shocks.
  - **L3 Operational**: 7 service categories (Cloud Computing, Take-or-Pay, Data Center Lease, Power Purchase Agreement, GPU/Server Supply, Cooling/Electrical Infrastructure, Critical Infrastructure) with substitution availability, switching window decay, and recovery.
  - **L4 Secondary Market**: Peer credit spread widening for leveraged sector peers without double-counting L1–L3 losses.
- **Phased guarantee schedule**. TX11 uses the disclosed $105B aggregate cap and adjustable project assumptions for activation, rent, calls and settlement.
- **Parent and SPV debt reconciliation**. TX26 records $4.583B of outstanding principal within the $8.5B CoreWeave facility at 2026Q3. The consolidated debt reconciliation eliminates overlap with the SPV. Facility-specific cumulative draws and availability remain unverified.
- **Three Browser Entry Points**: `index.html` (bilingual), `index_zh.html` (pure Chinese), and `index_en.html` (100% pure English, 0 Chinese characters).

## Repository Structure

```text
.
├── .github/workflows/ci.yml              # Cross-platform CI (Ubuntu, Windows, macOS)
├── data/
│   ├── entities.json / entities.csv      # 50 network entities with mixed historical data coverage
│   ├── transactions.json / .csv          # 82 directed transactions with source URLs
│   └── schema.json                       # Schema metadata & anti-double-counting rules
├── docs/
│   ├── entity_data_coverage_matrix.md    # 50-entity x 19-quarter coverage matrix
│   └── v3_audit_remediation_report.md    # Full Audit 3.0 reproduction & remediation report
├── engine/
│   └── contagion_engine.js               # UMD Cash Flow & 4-Layer Contagion Engine
├── scripts/
│   ├── remediate_v3_data.py              # Reproducible v3.0 data remediation pipeline
│   └── sync_frontend_and_docs.py         # Frontend bundle & coverage matrix generator
├── tests/
│   ├── validate_schema_and_data.cjs      # JSON schema, CSV sync & referential integrity
│   ├── run_16_tests.cjs                  # 16 standard functional tests
│   ├── audit_regression.cjs              # 12 Audit 2.0/3.0 regression invariants
│   └── v3_independent_audit_tests.cjs    # 20 independent hand-calculated audit tests (T01-T20)
├── index.html                            # Bilingual interactive web app
├── index_zh.html                         # Pure Chinese interactive web app
└── index_en.html                         # Pure English interactive web app
```

## Running Tests Locally

```bash
node tests/validate_schema_and_data.cjs
node tests/run_16_tests.cjs
node tests/audit_regression.cjs
node tests/v3_independent_audit_tests.cjs
node tests/audit4_foundations.cjs
node tests/audit4_report.cjs
```

## Disclaimer

All forward projections and stress scenarios are illustrative structural simulations, not real-world default probability forecasts. Undisclosed private-company financials are explicitly marked `Unavailable` and excluded from synthetic default simulation.

---

<a name="chinese"></a>

## 简体中文

[返回英文](#ai-credit-network)

AI Credit Network 是一个交互式信用风险模拟器，覆盖 **50 个主体、82 笔有向交易**，用于分析 AI 基础设施产业链中的资金流、合同义务、运营依赖与信用风险传导。

### 快速启动

下载或克隆仓库后，用现代浏览器打开 [默认入口](index.html)、[中文版](index_zh.html) 或 [英文版](index_en.html)。页面内嵌数据与引擎，并使用本地静态资源。财务页可查看有来源的历史披露以及预测情景中的债务到期情况。

### V1.0 研究版

[发布状态](docs/V1_FINAL_RELEASE_REPORT.md)汇总了数据覆盖、模型方法、独立验证与压力测试。部分公司的历史数据和私募合同条款仍然缺失。模拟结果用于研究情景比较。

### 第四轮审计整改

- 可以按公司、年份和来源手填融资，也可以用线性、指数、逻辑斯蒂或历史曲线预测。融资限额、租赁付款和 GPU 更新会进入现金流，下载的 JSON 可用于复算。
- TX26 截至 2026Q3 的未偿本金为 **45.83 亿美元**，总额度为 **85 亿美元**。累计提款和可提款额度仍待核实。TX11 的 **1,050 亿美元**是担保组合上限，逐项目分期可按情景调整。
- 第四轮审计尚未全部验收。已验证的功能和数据缺口见[第四轮审计报告](docs/audit4_remediation_report.md)和[历史字段覆盖矩阵](docs/audit4_field_coverage.md)。

- **历史数据与交易时点**。历史快照同时校验报告期和披露日。已公告但尚未生效的交易会显示为未来承诺，生效后才纳入相关现金流与运营影响。
- **信用敞口与担保**。区分已提款敞口、未提款承诺和担保敞口，按分期计划计入有效担保，并对信用损失事件去重。
- **四层传染**。分别模拟直接金融损失、商业收入冲击、运营服务中断和同行信用利差扩大。
- **母公司与 SPV 债务**。按追索权与合并口径核对余额，避免重复计入同一笔债务。

预测和压力测试用于比较假设情景。缺少披露的财务数据标为 `Unavailable`。详细规则及核对结果见[审计修订报告](docs/v3_audit_remediation_report.md)和[数据覆盖矩阵](docs/entity_data_coverage_matrix.md)。

### 运行测试

安装 Node.js 后，在项目根目录运行下面四项检查。仓库内的 GitHub Actions 工作流也使用这些命令。

```bash
node tests/validate_schema_and_data.cjs
node tests/run_16_tests.cjs
node tests/audit_regression.cjs
node tests/v3_independent_audit_tests.cjs
```

## Contract and CapEx stress research

Open **Contract and CapEx stress** in any simulator page to compare scenarios, inspect company liquidity, trace scheduled contract cash, and export quarterly ledgers. The full report gives all 50 entities and documents which contract and CapEx inputs still lack public schedules. Run `node scripts/replay_contract_risk.cjs` to reproduce the tables and `node tests/contract_risk.cjs` for the independent accounting fixtures.

[Contractual obligations and credit risk report](docs/contractual_obligation_risk_report.md)

## 合同与资本开支压力研究

在任一模拟页面打开**合同与资本开支压力**，对比情景、查看企业流动性、追踪逐季付款并导出台账。专题报告列出 50 家实体，说明哪些合同与投资承诺缺少可核实的付款计划。可用 `node scripts/replay_contract_risk.cjs` 复算报告表格，用 `node tests/contract_risk.cjs` 运行专项核对。

[合同义务与信用风险报告](docs/contractual_obligation_risk_report.md)

## Round 5 model integrity

The main network uses the Round 5 model profile. Earlier audit replays and the Contract and CapEx stress dashboard retain their published calibration. See the [Round 5 findings and sensitivities](docs/round5_model_integrity.md). Run `node scripts/replay_round5.cjs` to reproduce the scenario tables.

主网络使用第五轮模型口径。历史审计复算及合同与资本开支压力面板保留原有口径。参见[第五轮整改报告](docs/round5_model_integrity.md)。

## Audit 5 model and validation

Open any of the three HTML pages with the adjacent `vendor/` directory in place. The charts and scenario controls work offline.

- [Remediation findings and research readiness](docs/audit5_remediation_report.md)
- [Data validation and coverage](docs/audit5_data_validation_report.md)
- [Baseline and stress outputs](docs/audit5_model_results.json)

Run `node tests/audit5_remediation.cjs` for the independent accounting and contagion checks and `node scripts/replay_audit5.cjs` to regenerate the model outputs. Prior report tables document historical model revisions.

The [V1 release specification](V1_RELEASE_SPEC.md) records the original acceptance criteria. Use `node scripts/build_v1_coverage.cjs --as-of YYYY-MM-DD` to check which normalized financial observations had been published by a given date. Baseline network and financing inventory fields retain their own disclosure dates.

#!/usr/bin/env python3
"""
Syncs updated v3.0 engine/contagion_engine.js and data/*.json into index.html, index_zh.html, index_en.html,
generates docs/entity_data_coverage_matrix.md, and copies index.html to Canvas output.
"""
import json
import os
import re
import shutil
import sys
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
DOCS = os.path.join(ROOT, "docs")
os.makedirs(DOCS, exist_ok=True)

engine_js = open(os.path.join(ROOT, "engine/contagion_engine.js"), encoding="utf-8").read().strip()
observations_js = open(os.path.join(ROOT, "engine/financial_observations.js"), encoding="utf-8").read().strip()
research_records = []
for research_file in sorted(Path(DATA, "research").glob("*.json")):
    records = json.loads(research_file.read_text(encoding="utf-8"))
    research_records.extend(records if isinstance(records, list) else [records])
research_values = json.dumps(research_records, ensure_ascii=True).replace("<", r"<")
entities_raw = open(os.path.join(DATA, "entities.json"), encoding="utf-8").read().strip()
txs_raw = open(os.path.join(DATA, "transactions.json"), encoding="utf-8").read().strip()
schema_raw = open(os.path.join(DATA, "schema.json"), encoding="utf-8").read().strip()
dashboard_js = open(os.path.join(ROOT, "scripts/contract_risk_dashboard.js"), encoding="utf-8-sig").read().strip()
network_ui_js = open(os.path.join(ROOT, "scripts/network_ui.js"), encoding="utf-8").read().strip()
network_ui_css = open(os.path.join(ROOT, "scripts/network_ui.css"), encoding="utf-8").read().strip()
with open(os.path.join(ROOT, "scripts/contract_risk_labels.json"), encoding="utf-8-sig") as f:
    dashboard_labels = json.load(f)

ents = json.loads(entities_raw)
txs = json.loads(txs_raw)

# 1. Sync HTML files cleanly
for fn in ["index.html", "index_zh.html", "index_en.html"]:
    p = os.path.join(ROOT, fn)
    html = open(p, encoding="utf-8").read()

    # Replace engine IIFE block
    eng_pat = re.compile(r"/\*\*\s*\n \* AI Credit Network.*?return \{\s*QUARTERS_HIST,.*?runSimulation\s*\};\s*\}\);", re.S)
    assert eng_pat.search(html), f"Engine block not found in {fn}"
    html = eng_pat.sub(lambda _: engine_js, html, count=1)

    html = re.sub(r"// BEGIN RESEARCH DATA\n.*?// END RESEARCH DATA\n", "", html, count=1, flags=re.S)
    html = html.replace(engine_js,
        f"// BEGIN RESEARCH DATA\n{observations_js}\n"
        f"const RESEARCH_OBSERVATIONS = {research_values}.flatMap(AICreditObservations.normalize);\n"
        f"// END RESEARCH DATA\n{engine_js}", 1)

    # Replace INITIAL_ENTITIES, INITIAL_TRANSACTIONS, INITIAL_SCHEMA
    e_pat = re.compile(r"const INITIAL_ENTITIES = \[.*?\];(?=\s*\nconst INITIAL_TRANSACTIONS)", re.S)
    t_pat = re.compile(r"const INITIAL_TRANSACTIONS = \[.*?\];(?=\s*\nconst INITIAL_SCHEMA)", re.S)
    s_pat = re.compile(r"const INITIAL_SCHEMA = \{.*?\};", re.S)

    assert e_pat.search(html), f"INITIAL_ENTITIES not found in {fn}"
    assert t_pat.search(html), f"INITIAL_TRANSACTIONS not found in {fn}"
    assert s_pat.search(html), f"INITIAL_SCHEMA not found in {fn}"

    html = e_pat.sub(lambda _: f"const INITIAL_ENTITIES = {entities_raw};", html, count=1)
    html = t_pat.sub(lambda _: f"const INITIAL_TRANSACTIONS = {txs_raw};", html, count=1)
    html = s_pat.sub(lambda _: f"const INITIAL_SCHEMA = {schema_raw};", html, count=1)
    dashboard_pattern = re.compile(r"  // BEGIN CONTRACT RISK DASHBOARD\n.*?  // END CONTRACT RISK DASHBOARD\n", re.S)
    html = dashboard_pattern.sub("", html, count=1)
    anchor = '  window.addEventListener("DOMContentLoaded", () => {'
    assert html.count(anchor) == 1, f"Dashboard entry point not unique in {fn}"
    language = "en" if fn == "index_en.html" else "zh"
    labels = json.dumps(dashboard_labels[language], ensure_ascii=True)
    dashboard = f"  // BEGIN CONTRACT RISK DASHBOARD\n  {dashboard_js}\n"
    dashboard += f'  window.addEventListener("DOMContentLoaded", () => installContractRiskDashboard({labels}));\n'
    dashboard += "  // END CONTRACT RISK DASHBOARD\n"
    html = html.replace(anchor, dashboard + anchor, 1)

    for begin, end, content, marker in [
        ("/* BEGIN NETWORK UI */", "/* END NETWORK UI */", network_ui_css, "</style>"),
        ("// BEGIN NETWORK UI", "// END NETWORK UI", network_ui_js, "  function bindEvents() {"),
    ]:
        pattern = re.escape(begin) + r".*?" + re.escape(end) + r"\n"
        html = re.sub(pattern, "", html, count=1, flags=re.S)
        assert marker in html, f"Network UI anchor not found in {fn}"
        html = html.replace(marker, f"{begin}\n{content}\n{end}\n{marker}", 1)

    with open(p, "w", encoding="utf-8") as f:
        f.write(html)

    if fn == "index_en.html":
        cn = re.findall(r"[\u4e00-\u9fff]", html)
        assert len(cn) == 0, f"index_en.html has {len(cn)} Chinese characters!"
    print(f"Synced {fn} (len={len(html)})")

# Copy index.html to Canvas output
canvas_out = os.environ.get("AI_CREDIT_CANVAS_OUTPUT")
if canvas_out:
    os.makedirs(os.path.dirname(os.path.abspath(canvas_out)), exist_ok=True)
    shutil.copy2(os.path.join(ROOT, "index.html"), canvas_out)
    print(f"Copied index.html -> {canvas_out}")

if "--html-only" in sys.argv:
    sys.exit(0)

# 2. Generate docs/entity_data_coverage_matrix.md (P1-4)
QUARTERS = [
    "2022Q1","2022Q2","2022Q3","2022Q4",
    "2023Q1","2023Q2","2023Q3","2023Q4",
    "2024Q1","2024Q2","2024Q3","2024Q4",
    "2025Q1","2025Q2","2025Q3","2025Q4",
    "2026Q1","2026Q2","2026Q3"
]

actual_cells = 0
est_cells = 0
unavail_cells = 0
entities_with_actual = 0
entities_with_any = 0

lines = [
    "# Entity Historical Financial Data Coverage Matrix (2022Q1–2026Q3)",
    "",
    "Legend: `A` = Actual (SEC / Official Filing), `E` = Estimated / Disclosed Proxy, `P` = System Pool, `-` = Unavailable (never fabricated).",
    "",
    "| Entity ID | Name | Type | Covered Qtrs | 24Q4 | 25Q1 | 25Q2 | 25Q3 | 25Q4 | 26Q1 | 26Q2 | 26Q3 | Latest Disclosed Date |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|"
]

focus_qs = ["2024Q4","2025Q1","2025Q2","2025Q3","2025Q4","2026Q1","2026Q2","2026Q3"]

for e in ents:
    fin = e.get("financials") or {}
    if len(fin) > 0:
        entities_with_any += 1
    has_act = any(v.get("dataType") == "Actual" for v in fin.values())
    if has_act:
        entities_with_actual += 1

    latest_disc = "-"
    for q in QUARTERS:
        v = fin.get(q)
        if e.get("isOcean"):
            continue
        if v and v.get("revenue") is not None:
            if v.get("dataType") == "Actual":
                actual_cells += 1
            else:
                est_cells += 1
            if v.get("disclosedDate"):
                latest_disc = v["disclosedDate"]
        else:
            unavail_cells += 1

    row_cells = []
    for q in focus_qs:
        if e.get("isOcean"):
            row_cells.append("P")
        elif q in fin and fin[q].get("revenue") is not None:
            dt = fin[q].get("dataType", "Estimated")
            row_cells.append("A" if dt == "Actual" else "E")
        else:
            row_cells.append("-")
    lines.append(
        f"| `{e['id']}` | {e['name']} | {e.get('type','')} | {len(fin)}/19 | " +
        " | ".join(row_cells) + f" | {latest_disc} |"
    )

summary_block = [
    "",
    "## Coverage Summary (48 Non-Pool Entities x 19 Quarters = 912 Entity-Quarters)",
    f"- **Entities with >=1 disclosed quarter**: {entities_with_any} / {len(ents)}",
    f"- **Entities with >=1 SEC Actual quarter**: {entities_with_actual} / {len(ents)}",
    f"- **Actual entity-quarters (`A`)**: {actual_cells}",
    f"- **Estimated / Proxy entity-quarters (`E`)**: {est_cells}",
    f"- **Unavailable entity-quarters (`-`)**: {unavail_cells} (explicitly marked `Unavailable`, never fabricated)",
    "- **Note on 2022Q1–2024Q3**: Currently unpopulated (`Unavailable`) in the offline repository; requires verified SEC EDGAR XBRL / 10-Q ingestion to backfill without fabrication."
]
lines.extend(summary_block)

with open(os.path.join(DOCS, "entity_data_coverage_matrix.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(lines) + "\n")
print(f"Generated docs/entity_data_coverage_matrix.md (Actual={actual_cells}, Est={est_cells}, Unavail={unavail_cells})")

#!/usr/bin/env python3
"""Query live Databricks Gold tables via SQL Warehouse and render an HTML Gold dashboard."""
from __future__ import annotations

import configparser
import html
import json
import os
import time
import urllib.request
from pathlib import Path

OUT_HTML = Path(__file__).resolve().parent / "gold_dashboard.html"


def get_creds() -> tuple[str, str, str]:
    host = os.environ.get("DATABRICKS_HOST", "").rstrip("/")
    token = os.environ.get("DATABRICKS_TOKEN", "")
    warehouse_id = os.environ.get("DATABRICKS_WAREHOUSE_ID", "657673dd3f40662b")
    if not (host and token):
        cfg = configparser.ConfigParser()
        cfg.read(Path.home() / ".databrickscfg")
        host = cfg["DEFAULT"]["host"].rstrip("/")
        token = cfg["DEFAULT"]["token"]
    return host, token, warehouse_id


def run_sql(host: str, token: str, warehouse_id: str, statement: str) -> list[list[str]]:
    req = urllib.request.Request(
        f"{host}/api/2.0/sql/statements",
        data=json.dumps({"warehouse_id": warehouse_id, "statement": statement, "wait_timeout": "50s"}).encode(),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        res = json.loads(r.read().decode())
    while res["status"]["state"] in ("PENDING", "RUNNING"):
        time.sleep(2)
        poll = urllib.request.Request(
            f"{host}/api/2.0/sql/statements/{res['statement_id']}",
            headers={"Authorization": f"Bearer {token}"},
        )
        with urllib.request.urlopen(poll, timeout=30) as r:
            res = json.loads(r.read().decode())
    if res["status"]["state"] != "SUCCEEDED":
        raise RuntimeError(f"SQL failed: {res['status']}")
    return res["result"].get("data_array", [])


def main() -> None:
    host, token, warehouse_id = get_creds()

    metrics_rows = run_sql(
        host,
        token,
        warehouse_id,
        """
        SELECT bank_name, financial_year_label, metric_name, value_numeric,
               currency_code, unit_scale, reporting_basis, comparability_group,
               comparability_warning, source_page_number
        FROM workspace.banklens.gold_verified_metrics
        WHERE metric_code IN ('total_assets', 'net_profit', 'roe_pct')
        ORDER BY comparability_group, bank_name, financial_year_label, metric_code
        """,
    )
    quality_rows = run_sql(
        host,
        token,
        warehouse_id,
        """
        SELECT dataset, valid_count, rejected_count, ROUND(pass_rate * 100, 2)
        FROM workspace.banklens.gold_quality_results
        ORDER BY dataset
        """,
    )
    eval_rows = run_sql(
        host,
        token,
        warehouse_id,
        """
        SELECT run_tag, sample_size,
               ROUND(value_accuracy * 100, 1),
               ROUND(scale_accuracy * 100, 1),
               ROUND(page_accuracy * 100, 1),
               ROUND(exact_accuracy * 100, 1)
        FROM workspace.banklens.gold_extraction_accuracy
        ORDER BY exact_accuracy ASC
        """,
    )

    warning_text = metrics_rows[0][8] if metrics_rows else "Do not aggregate across currencies or reporting bases."

    metric_trs = "\n".join(
        f"<tr><td>{html.escape(r[0])}</td><td>{html.escape(r[1])}</td><td>{html.escape(r[2])}</td>"
        f"<td class='num'>{float(r[3]):,.2f}</td><td>{html.escape(r[4])} ({html.escape(r[5])})</td>"
        f"<td>{html.escape(r[6])}</td><td>p. {html.escape(str(r[9] or ''))}</td></tr>"
        for r in metrics_rows
    )
    quality_trs = "\n".join(
        f"<tr><td>{html.escape(r[0])}</td><td class='num'>{r[1]}</td><td class='num'>{r[2]}</td><td class='num'>{r[3]}%</td></tr>"
        for r in quality_rows
    )
    eval_trs = "\n".join(
        f"<tr><td>{html.escape(r[0])}</td><td class='num'>{r[1]}</td><td class='num'>{r[2]}%</td>"
        f"<td class='num'>{r[3]}%</td><td class='num'>{r[4]}%</td><td class='num'><strong>{r[5]}%</strong></td></tr>"
        for r in eval_rows
    )

    doc = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>BankLens Databricks Gold Dashboard</title>
<style>
  body {{ font-family: system-ui, -apple-system, sans-serif; margin: 32px; color: #0f172a; background: #f8fafc; }}
  h1 {{ margin: 0 0 6px; font-size: 22px; }}
  .sub {{ color: #475569; font-size: 13px; margin-bottom: 16px; }}
  .warn {{ background: #fef3c7; border: 1px solid #f59e0b; color: #92400e; padding: 10px 14px; border-radius: 6px; font-size: 13px; margin-bottom: 20px; }}
  .grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }}
  .card {{ background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; }}
  h2 {{ font-size: 15px; margin: 0 0 10px; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 12px; }}
  th, td {{ text-align: left; padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }}
  th {{ color: #475569; font-weight: 600; }}
  .num {{ text-align: right; font-variant-numeric: tabular-nums; }}
</style>
</head>
<body>
  <h1>BankLens Lakehouse — Gold Layer Dashboard</h1>
  <div class="sub">Source: Databricks Unity Catalog (<code>workspace.banklens.gold_*</code>) · Serverless SQL Warehouse <code>{html.escape(warehouse_id)}</code></div>
  <div class="warn"><strong>Comparability Guard:</strong> {html.escape(warning_text)}</div>
  <div class="grid">
    <div class="card">
      <h2>Silver Data Quality (Gold Summary)</h2>
      <table>
        <thead><tr><th>Dataset</th><th class="num">Valid</th><th class="num">Rejected</th><th class="num">Pass Rate</th></tr></thead>
        <tbody>{quality_trs}</tbody>
      </table>
    </div>
    <div class="card">
      <h2>Extraction Accuracy Over Time (n=90)</h2>
      <table>
        <thead><tr><th>Run</th><th class="num">n</th><th class="num">Value</th><th class="num">Scale</th><th class="num">Page</th><th class="num">Exact</th></tr></thead>
        <tbody>{eval_trs}</tbody>
      </table>
    </div>
  </div>
  <div class="card">
    <h2>Gold Verified Metrics (Total Assets, Net Profit, ROE)</h2>
    <table>
      <thead><tr><th>Bank</th><th>FY</th><th>Metric</th><th class="num">Value</th><th>Currency / Scale</th><th>Basis</th><th>Source</th></tr></thead>
      <tbody>{metric_trs}</tbody>
    </table>
  </div>
</body>
</html>"""
    OUT_HTML.write_text(doc)
    print(f"Wrote {OUT_HTML} ({len(metrics_rows)} metrics, {len(quality_rows)} quality rows, {len(eval_rows)} eval rows)")


if __name__ == "__main__":
    main()

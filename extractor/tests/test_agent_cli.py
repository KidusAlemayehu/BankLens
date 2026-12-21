"""Unit tests for the bounded extraction-review agent CLI."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

EXTRACTOR_DIR = Path(__file__).resolve().parents[1]
AGENT_CLI = EXTRACTOR_DIR / "agent_cli.py"


def test_agent_cli_fake_proposes_valid_schema_without_db(tmp_path: Path) -> None:
    payload = {
        "report_key": "test-report-1",
        "target_metrics": ["total_assets", "net_profit"],
        "prior_year_verified": {
            "total_assets": {"value": 40000000, "unit_scale": "thousands", "page_number": 20}
        },
        "pages": [
            {
                "page_number": 22,
                "text_content": "Statement of Financial Position\nTotal Assets 59,200,783\nTotal Liabilities 46,938,839",
                "tables_json": [],
            },
            {
                "page_number": 21,
                "text_content": "Statement of Profit or Loss\nNet Profit 2,392,430",
                "tables_json": [],
            },
        ],
    }
    in_file = tmp_path / "input.json"
    in_file.write_text(json.dumps(payload))

    proc = subprocess.run(
        [sys.executable, str(AGENT_CLI), "--input", str(in_file), "--fake"],
        capture_output=True,
        text=True,
        check=True,
    )
    out = json.loads(proc.stdout)
    assert out["report_key"] == "test-report-1"
    assert len(out["proposals"]) == 2
    by_code = {p["metric_code"]: p for p in out["proposals"]}

    assert by_code["total_assets"]["value"] == 59200783.0
    assert by_code["total_assets"]["unit_scale"] == "thousands"
    assert by_code["total_assets"]["page_number"] == 22
    assert by_code["total_assets"]["rationale"]
    assert by_code["total_assets"]["evidence_text"]
    assert "total_assets" in out["trace"]

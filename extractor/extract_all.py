"""Sequentially extract all reports listed in data/reports/manifest.json."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from banklens_extractor.extractor import extract_report


def main() -> int:
    data_root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/var/www/data")
    manifest_path = data_root / "reports" / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    summaries: list[dict] = []
    for item in manifest:
        report_id = item["report_id"]
        pdf_path = data_root.parent / item["local_path"]
        out_jsonl = data_root / "extracted" / f"{report_id}.jsonl"
        print(f"Extracting {report_id} ({pdf_path.name}) ...", flush=True)
        summary = extract_report(
            pdf_path=pdf_path,
            output_jsonl=out_jsonl,
            report_id=report_id,
            ocr_fallback=True,
            resume=True,
            allowed_root=data_root,
        )
        summaries.append(summary)
        print(
            f"  Done {report_id}: total={summary['total_pages']} extracted_now={summary['pages_extracted_now']} skipped={summary['pages_skipped_resume']} ocr={summary['ocr_pages']} warnings={summary['warnings_count']}",
            flush=True,
        )

    summary_path = data_root / "extracted" / "extraction_summary.json"
    summary_path.write_text(json.dumps(summaries, indent=2) + "\n", encoding="utf-8")
    print(f"Saved summary to {summary_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

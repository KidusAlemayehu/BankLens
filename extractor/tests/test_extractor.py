"""Tests for the BankLens PDF extractor."""

from __future__ import annotations

import json
from pathlib import Path

import fitz
import pytest

from banklens_extractor.extractor import (
    compute_sha256,
    extract_report,
    inspect_pdf,
    validate_safe_path,
)
from cli import main as cli_main


def create_sample_pdf(path: Path, pages: list[str]) -> Path:
    doc = fitz.open()
    for content in pages:
        page = doc.new_page()
        if content:
            page.insert_text((72, 72), content)
    doc.save(path)
    doc.close()
    return path


def test_inspect_pdf_returns_metadata_and_sha256(tmp_path: Path) -> None:
    pdf_path = create_sample_pdf(tmp_path / "sample.pdf", ["Page one financial overview", "Page two balance sheet"])
    info = inspect_pdf(pdf_path, allowed_root=tmp_path)

    assert info["page_count"] == 2
    assert info["sha256"] == compute_sha256(pdf_path)
    assert info["sample_first_pages_chars"] > 0


def test_validate_safe_path_rejects_traversal(tmp_path: Path) -> None:
    outside = tmp_path.parent / "outside.pdf"
    with pytest.raises(ValueError, match="escapes allowed root"):
        validate_safe_path(outside, tmp_path)


def test_extract_report_writes_jsonl_and_resumes(tmp_path: Path) -> None:
    pdf_path = create_sample_pdf(
        tmp_path / "report.pdf",
        [
            "Commercial Bank of Ethiopia Annual Report 2023/24 Total Assets ETB 1,400,000 million",
            "Statement of Profit or Loss Net Profit ETB 20,000 million for the year ended 30 June 2024",
            "",
        ],
    )
    out_jsonl = tmp_path / "out" / "report.jsonl"

    first_run = extract_report(
        pdf_path=pdf_path,
        output_jsonl=out_jsonl,
        report_id="cbe-2023-24",
        max_pages=2,
        allowed_root=tmp_path,
    )
    assert first_run["total_pages"] == 3
    assert first_run["pages_extracted_now"] == 2
    assert first_run["pages_skipped_resume"] == 0

    second_run = extract_report(
        pdf_path=pdf_path,
        output_jsonl=out_jsonl,
        report_id="cbe-2023-24",
        resume=True,
        allowed_root=tmp_path,
        ocr_fn=lambda _page: ("Scanned page OCR text recovered", []),
    )
    assert second_run["pages_skipped_resume"] == 2
    assert second_run["pages_extracted_now"] == 1
    assert second_run["ocr_pages"] == 1

    lines = [json.loads(line) for line in out_jsonl.read_text(encoding="utf-8").splitlines() if line.strip()]
    assert [entry["page_number"] for entry in lines] == [1, 2, 3]
    assert lines[2]["extraction_method"] == "ocr"
    assert "OCR text recovered" in lines[2]["text"]


def test_cli_extract_end_to_end(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    pdf_path = create_sample_pdf(tmp_path / "cli.pdf", ["Awash Bank Annual Report 2023/24 Total Deposits ETB 200,000 million"])
    out_jsonl = tmp_path / "cli.jsonl"

    exit_code = cli_main([
        "extract",
        "--pdf",
        str(pdf_path),
        "--out",
        str(out_jsonl),
        "--report-id",
        "awash-2023-24",
        "--allowed-root",
        str(tmp_path),
        "--no-ocr",
    ])
    assert exit_code == 0
    captured = capsys.readouterr()
    payload = json.loads(captured.out)
    assert payload["report_id"] == "awash-2023-24"
    assert payload["pages_extracted_now"] == 1

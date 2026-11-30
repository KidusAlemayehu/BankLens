"""BankLens PDF extraction CLI."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from banklens_extractor.extractor import extract_report, inspect_pdf


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="banklens-extractor",
        description="Page-by-page PDF text, table, and selective OCR extractor for BankLens.",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    inspect_cmd = subparsers.add_parser("inspect", help="Inspect PDF metadata, page count, and SHA-256.")
    inspect_cmd.add_argument("--pdf", required=True, type=Path, help="Path to PDF file.")
    inspect_cmd.add_argument("--allowed-root", type=Path, default=None, help="Optional allowed root directory.")

    extract_cmd = subparsers.add_parser("extract", help="Extract PDF pages to resumable JSONL.")
    extract_cmd.add_argument("--pdf", required=True, type=Path, help="Path to PDF file.")
    extract_cmd.add_argument("--out", required=True, type=Path, help="Output JSONL file path.")
    extract_cmd.add_argument("--report-id", required=True, help="Stable report identifier.")
    extract_cmd.add_argument("--allowed-root", type=Path, default=None, help="Optional allowed root directory.")
    extract_cmd.add_argument("--max-pages", type=int, default=None, help="Optional page limit for sampling.")
    extract_cmd.add_argument("--no-ocr", action="store_true", help="Disable OCR fallback on low-text pages.")
    extract_cmd.add_argument("--no-resume", action="store_true", help="Overwrite existing JSONL instead of resuming.")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        if args.command == "inspect":
            result = inspect_pdf(args.pdf, allowed_root=args.allowed_root)
        elif args.command == "extract":
            result = extract_report(
                pdf_path=args.pdf,
                output_jsonl=args.out,
                report_id=args.report_id,
                ocr_fallback=not args.no_ocr,
                resume=not args.no_resume,
                max_pages=args.max_pages,
                allowed_root=args.allowed_root,
            )
        else:  # pragma: no cover
            parser.error(f"Unknown command: {args.command}")
            return 2
    except Exception as exc:
        print(json.dumps({"error": type(exc).__name__, "message": str(exc)}), file=sys.stderr)
        return 1

    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

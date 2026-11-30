"""BankLens PDF extraction core utilities."""

from __future__ import annotations

import hashlib
import json
import os
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any, Callable

import fitz  # PyMuPDF
import pdfplumber

try:
    import pytesseract
    from PIL import Image
except ImportError:  # pragma: no cover - optional runtime fallback
    pytesseract = None
    Image = None


DEFAULT_MIN_TEXT_CHARS = 40
DEFAULT_OCR_DPI = 200


@dataclass
class PageArtifact:
    """Structured extraction artifact for a single PDF page."""

    report_id: str
    page_number: int
    text: str
    tables: list[dict[str, Any]]
    extraction_method: str
    char_count: int
    warnings: list[str]

    def to_json_line(self) -> str:
        return json.dumps(asdict(self), ensure_ascii=False)


def compute_sha256(file_path: Path, chunk_size: int = 1024 * 1024) -> str:
    """Compute SHA-256 hex digest streamingly without loading entire file into RAM."""
    digest = hashlib.sha256()
    with file_path.open("rb") as handle:
        while chunk := handle.read(chunk_size):
            digest.update(handle) if False else digest.update(chunk)
    return digest.hexdigest()


def validate_safe_path(target: Path, allowed_root: Path | None = None) -> Path:
    """Resolve path and prevent directory traversal outside allowed_root when provided."""
    resolved = target.resolve()
    if allowed_root is not None:
        root_resolved = allowed_root.resolve()
        try:
            resolved.relative_to(root_resolved)
        except ValueError as exc:
            raise ValueError(
                f"Path '{resolved}' escapes allowed root '{root_resolved}'."
            ) from exc
    return resolved


def load_completed_pages(jsonl_path: Path) -> set[int]:
    """Read already-extracted page numbers from an existing JSONL artifact for resume."""
    completed: set[int] = set()
    if not jsonl_path.exists():
        return completed

    with jsonl_path.open("r", encoding="utf-8") as handle:
        for line in handle:
            stripped = line.strip()
            if not stripped:
                continue
            try:
                record = json.loads(stripped)
                page_num = record.get("page_number")
                if isinstance(page_num, int) and page_num >= 1:
                    completed.add(page_num)
            except json.JSONDecodeError:
                # Ignore a trailing partial line from an interrupted run.
                continue
    return completed


def normalize_table(raw_table: list[list[str | None]], table_index: int) -> dict[str, Any]:
    """Normalize a pdfplumber table into headers, rows, and raw cell strings."""
    cleaned_rows: list[list[str]] = []
    for row in raw_table:
        cleaned_cells = [
            " ".join(cell.split()) if isinstance(cell, str) else ""
            for cell in row
        ]
        if any(cleaned_cells):
            cleaned_rows.append(cleaned_cells)

    headers = cleaned_rows[0] if cleaned_rows else []
    body_rows = cleaned_rows[1:] if len(cleaned_rows) > 1 else []
    return {
        "table_index": table_index,
        "headers": headers,
        "rows": body_rows,
        "row_count": len(body_rows),
    }


def detect_needs_ocr(page: fitz.Page, text: str, min_text_chars: int = DEFAULT_MIN_TEXT_CHARS) -> bool:
    """Determine whether a page appears scanned or lacks selectable text."""
    stripped_len = len(text.strip())
    if stripped_len >= min_text_chars:
        return False
    images = page.get_images(full=False)
    return len(images) > 0 or stripped_len == 0


def run_ocr_on_page(page: fitz.Page, dpi: int = DEFAULT_OCR_DPI) -> tuple[str, list[str]]:
    """Render a single PDF page and apply Tesseract OCR if available."""
    warnings: list[str] = []
    if pytesseract is None or Image is None:
        warnings.append("ocr_unavailable: pytesseract or Pillow not installed")
        return "", warnings

    pix = page.get_pixmap(dpi=dpi)
    mode = "RGB" if pix.alpha == 0 else "RGBA"
    image = Image.frombytes(mode, [pix.width, pix.height], pix.samples)
    try:
        ocr_text = pytesseract.image_to_string(image)
        return ocr_text.strip(), warnings
    except Exception as exc:  # pragma: no cover - depends on external tesseract binary
        warnings.append(f"ocr_failed: {type(exc).__name__}: {exc}")
        return "", warnings
    finally:
        image.close()


def extract_page_tables(
    plumber_pdf: pdfplumber.PDF | None,
    page_index_zero: int,
) -> tuple[list[dict[str, Any]], list[str]]:
    """Extract tables from a single page using pdfplumber without failing the page."""
    if plumber_pdf is None or page_index_zero >= len(plumber_pdf.pages):
        return [], []

    warnings: list[str] = []
    tables_out: list[dict[str, Any]] = []
    try:
        plumber_page = plumber_pdf.pages[page_index_zero]
        raw_tables = plumber_page.extract_tables() or []
        for idx, raw_table in enumerate(raw_tables):
            normalized = normalize_table(raw_table, idx)
            if normalized["headers"] or normalized["rows"]:
                tables_out.append(normalized)
        # Clear pdfplumber page cache to keep memory bounded on large annual reports.
        plumber_page.flush_cache()
    except Exception as exc:
        warnings.append(f"table_extraction_warning: {type(exc).__name__}: {exc}")
    return tables_out, warnings


def extract_report(
    pdf_path: Path,
    output_jsonl: Path,
    report_id: str,
    *,
    ocr_fallback: bool = True,
    resume: bool = True,
    max_pages: int | None = None,
    allowed_root: Path | None = None,
    ocr_fn: Callable[[fitz.Page], tuple[str, list[str]]] | None = None,
) -> dict[str, Any]:
    """Extract a PDF page-by-page into a resumable JSONL file and return summary metadata."""
    safe_pdf = validate_safe_path(pdf_path, allowed_root)
    if not safe_pdf.is_file():
        raise FileNotFoundError(f"PDF file not found: {safe_pdf}")

    safe_out = validate_safe_path(output_jsonl, allowed_root)
    safe_out.parent.mkdir(parents=True, exist_ok=True)

    sha256 = compute_sha256(safe_pdf)
    completed_pages = load_completed_pages(safe_out) if resume else set()
    mode = "a" if (resume and safe_out.exists()) else "w"

    ocr_callable = ocr_fn or (lambda p: run_ocr_on_page(p))

    pages_extracted_now = 0
    pages_skipped_resume = 0
    ocr_pages_count = 0
    warnings_total = 0

    with fitz.open(safe_pdf) as doc:
        total_pages = doc.page_count
        limit = min(total_pages, max_pages) if max_pages is not None else total_pages

        plumber_pdf: pdfplumber.PDF | None = None
        try:
            plumber_pdf = pdfplumber.open(safe_pdf)
        except Exception:
            plumber_pdf = None

        try:
            with safe_out.open(mode, encoding="utf-8") as out_handle:
                for page_idx in range(limit):
                    page_number = page_idx + 1
                    if page_number in completed_pages:
                        pages_skipped_resume += 1
                        continue

                    page = doc.load_page(page_idx)
                    text = page.get_text("text") or ""
                    extraction_method = "pymupdf"
                    warnings: list[str] = []

                    tables, table_warnings = extract_page_tables(plumber_pdf, page_idx)
                    warnings.extend(table_warnings)
                    if tables:
                        extraction_method = "pymupdf+pdfplumber"

                    if ocr_fallback and detect_needs_ocr(page, text):
                        ocr_text, ocr_warnings = ocr_callable(page)
                        warnings.extend(ocr_warnings)
                        if ocr_text:
                            text = ocr_text
                            extraction_method = (
                                "ocr+pdfplumber" if tables else "ocr"
                            )
                            ocr_pages_count += 1
                        elif not text.strip():
                            warnings.append("empty_page_text")

                    artifact = PageArtifact(
                        report_id=report_id,
                        page_number=page_number,
                        text=text.strip(),
                        tables=tables,
                        extraction_method=extraction_method,
                        char_count=len(text.strip()),
                        warnings=warnings,
                    )
                    out_handle.write(artifact.to_json_line() + os.linesep)
                    out_handle.flush()

                    pages_extracted_now += 1
                    warnings_total += len(warnings)
        finally:
            if plumber_pdf is not None:
                plumber_pdf.close()

    return {
        "report_id": report_id,
        "pdf_path": str(safe_pdf),
        "output_jsonl": str(safe_out),
        "sha256": sha256,
        "total_pages": total_pages,
        "pages_extracted_now": pages_extracted_now,
        "pages_skipped_resume": pages_skipped_resume,
        "ocr_pages": ocr_pages_count,
        "warnings_count": warnings_total,
    }


def inspect_pdf(pdf_path: Path, allowed_root: Path | None = None) -> dict[str, Any]:
    """Inspect basic PDF metadata and checksum without modifying files."""
    safe_pdf = validate_safe_path(pdf_path, allowed_root)
    if not safe_pdf.is_file():
        raise FileNotFoundError(f"PDF file not found: {safe_pdf}")

    sha256 = compute_sha256(safe_pdf)
    with fitz.open(safe_pdf) as doc:
        sample_pages = min(3, doc.page_count)
        sample_chars = sum(len((doc.load_page(i).get_text("text") or "").strip()) for i in range(sample_pages))
        return {
            "pdf_path": str(safe_pdf),
            "file_size_bytes": safe_pdf.stat().st_size,
            "sha256": sha256,
            "page_count": doc.page_count,
            "metadata": {k: str(v) for k, v in (doc.metadata or {}).items() if v},
            "sample_first_pages_chars": sample_chars,
        }

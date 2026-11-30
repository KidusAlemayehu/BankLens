"""Download and verify authentic annual report PDFs for BankLens M3."""

from __future__ import annotations

import hashlib
import json
import ssl
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPORTS: list[dict[str, Any]] = [
    # Zemen Bank S.C. (Ethiopia, ETB, fiscal year ended June 30)
    {
        "report_id": "zemen-2021-22",
        "bank_slug": "zemen-bank",
        "bank_name": "Zemen Bank S.C.",
        "country": "Ethiopia",
        "currency_code": "ETB",
        "financial_year_label": "2021/22",
        "period_start": "2021-07-01",
        "period_end": "2022-06-30",
        "title": "Zemen Bank S.C. Annual Report 2021/22",
        "filename": "zemen_bank_2021_22.pdf",
        "source_url": "https://zemenbank.com/wp-content/uploads/2024/12/Annual-Report-2022_compressed.pdf",
    },
    {
        "report_id": "zemen-2022-23",
        "bank_slug": "zemen-bank",
        "bank_name": "Zemen Bank S.C.",
        "country": "Ethiopia",
        "currency_code": "ETB",
        "financial_year_label": "2022/23",
        "period_start": "2022-07-01",
        "period_end": "2023-06-30",
        "title": "Zemen Bank S.C. Annual Report 2022/23",
        "filename": "zemen_bank_2022_23.pdf",
        "source_url": "https://zemenbank.com/wp-content/uploads/2026/04/2023.pdf",
    },
    {
        "report_id": "zemen-2023-24",
        "bank_slug": "zemen-bank",
        "bank_name": "Zemen Bank S.C.",
        "country": "Ethiopia",
        "currency_code": "ETB",
        "financial_year_label": "2023/24",
        "period_start": "2023-07-01",
        "period_end": "2024-06-30",
        "title": "Zemen Bank S.C. Annual Report 2023/24",
        "filename": "zemen_bank_2023_24.pdf",
        "source_url": "https://zemenbank.com/wp-content/uploads/2026/04/2024.pdf",
    },
    # Cooperative Bank of Oromia S.C. (Ethiopia, ETB, fiscal year ended June 30)
    {
        "report_id": "coopbank-oromia-2021-22",
        "bank_slug": "coopbank-oromia",
        "bank_name": "Cooperative Bank of Oromia S.C.",
        "country": "Ethiopia",
        "currency_code": "ETB",
        "financial_year_label": "2021/22",
        "period_start": "2021-07-01",
        "period_end": "2022-06-30",
        "title": "Cooperative Bank of Oromia Annual Report 2021/22",
        "filename": "coopbank_oromia_2021_22.pdf",
        "source_url": "https://coopbankoromia.com.et/wp-content/uploads/2025/01/Cooperative-Bank-of-Oromia-Annual-Report-2021-2022.pdf",
    },
    {
        "report_id": "coopbank-oromia-2022-23",
        "bank_slug": "coopbank-oromia",
        "bank_name": "Cooperative Bank of Oromia S.C.",
        "country": "Ethiopia",
        "currency_code": "ETB",
        "financial_year_label": "2022/23",
        "period_start": "2022-07-01",
        "period_end": "2023-06-30",
        "title": "Cooperative Bank of Oromia Annual Report 2022/23",
        "filename": "coopbank_oromia_2022_23.pdf",
        "source_url": "https://coopbankoromia.com.et/wp-content/uploads/2025/01/Cooperative-Bank-of-Oromia-Annual-Report-2022-2023.pdf",
    },
    {
        "report_id": "coopbank-oromia-2023-24",
        "bank_slug": "coopbank-oromia",
        "bank_name": "Cooperative Bank of Oromia S.C.",
        "country": "Ethiopia",
        "currency_code": "ETB",
        "financial_year_label": "2023/24",
        "period_start": "2023-07-01",
        "period_end": "2024-06-30",
        "title": "Cooperative Bank of Oromia Annual Report 2023/24",
        "filename": "coopbank_oromia_2023_24.pdf",
        "source_url": "https://coopbankoromia.com.et/wp-content/uploads/2025/02/Cooperative-Bank-of-Oromia-Annual-Report-2023-2024-2_compressed.pdf",
    },
    # The Co-operative Bank of Kenya Limited (Kenya, KES, calendar year ended December 31)
    {
        "report_id": "coopbank-kenya-2022",
        "bank_slug": "coopbank-kenya",
        "bank_name": "The Co-operative Bank of Kenya Limited",
        "country": "Kenya",
        "currency_code": "KES",
        "financial_year_label": "2022",
        "period_start": "2022-01-01",
        "period_end": "2022-12-31",
        "title": "Co-operative Bank of Kenya Integrated Report 2022",
        "filename": "coopbank_kenya_2022.pdf",
        "source_url": "https://www.co-opbank.co.ke/wp-content/uploads/2023/05/CO-OP-BANK-2022-Integrated-Report.pdf",
    },
    {
        "report_id": "coopbank-kenya-2023",
        "bank_slug": "coopbank-kenya",
        "bank_name": "The Co-operative Bank of Kenya Limited",
        "country": "Kenya",
        "currency_code": "KES",
        "financial_year_label": "2023",
        "period_start": "2023-01-01",
        "period_end": "2023-12-31",
        "title": "Co-operative Bank of Kenya Integrated Report 2023",
        "filename": "coopbank_kenya_2023.pdf",
        "source_url": "https://www.co-opbank.co.ke/wp-content/uploads/2024/05/CO-OP-BANK-2023-Integrated-Report-1.pdf",
    },
    {
        "report_id": "coopbank-kenya-2024",
        "bank_slug": "coopbank-kenya",
        "bank_name": "The Co-operative Bank of Kenya Limited",
        "country": "Kenya",
        "currency_code": "KES",
        "financial_year_label": "2024",
        "period_start": "2024-01-01",
        "period_end": "2024-12-31",
        "title": "Co-operative Bank of Kenya Integrated Report 2024",
        "filename": "coopbank_kenya_2024.pdf",
        "source_url": "https://www.co-opbank.co.ke/wp-content/uploads/2025/05/Co-op-2024-IR-07_05_compressed-1.pdf",
    },
]


def download_file(url: str, dest: Path) -> tuple[str, int]:
    ctx = ssl.create_default_context()
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) BankLens/1.0"},
    )
    digest = hashlib.sha256()
    total_bytes = 0
    with urllib.request.urlopen(req, timeout=180, context=ctx) as resp:
        with dest.open("wb") as out:
            while chunk := resp.read(1024 * 256):
                out.write(chunk)
                digest.update(chunk)
                total_bytes += len(chunk)

    with dest.open("rb") as check:
        magic = check.read(5)
    if magic != b"%PDF-":
        dest.unlink(missing_ok=True)
        raise ValueError(f"Downloaded file from {url} is not a PDF (magic={magic!r})")

    return digest.hexdigest(), total_bytes


def hash_existing_file(dest: Path) -> str:
    digest = hashlib.sha256()
    with dest.open("rb") as handle:
        while chunk := handle.read(1024 * 256):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    reports_dir = root / "data" / "reports"
    reports_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = reports_dir / "manifest.json"

    manifest: list[dict[str, Any]] = []
    for spec in REPORTS:
        dest = reports_dir / spec["bank_slug"] / spec["filename"]
        dest.parent.mkdir(parents=True, exist_ok=True)

        if dest.exists() and dest.stat().st_size > 1000:
            digest = hash_existing_file(dest)
            size = dest.stat().st_size
            downloaded_at = datetime.now(timezone.utc).isoformat()
            status = "already_present"
        else:
            print(f"Downloading {spec['report_id']} from {spec['source_url']} ...", flush=True)
            digest, size = download_file(spec["source_url"], dest)
            downloaded_at = datetime.now(timezone.utc).isoformat()
            status = "downloaded"

        entry = {
            **spec,
            "local_path": str(dest.relative_to(root)),
            "sha256": digest,
            "file_size_bytes": size,
            "downloaded_at_utc": downloaded_at,
            "download_status": status,
        }
        manifest.append(entry)
        print(f"  OK {spec['report_id']}: {size} bytes, sha256={digest[:16]}...", flush=True)

    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote manifest with {len(manifest)} reports to {manifest_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

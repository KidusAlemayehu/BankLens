# BankLens Data-Quality Report & Known Limitations

## 1. Bank Selection & Candidate Replacement Record
The blueprint listed Commercial Bank of Ethiopia (CBE), Awash Bank, and Dashen Bank as initial candidates, with explicit instructions to verify official three-year PDF archives and replace any bank whose archive could not be obtained cleanly.

During M3 verification:
- **Commercial Bank of Ethiopia (`combanketh.et`):** Portal timed out repeatedly during automated verification.
- **Awash Bank (`awashbank.com`) & Dashen Bank (`dashenbanksc.com`):** Annual report endpoints returned an anti-bot JavaScript loader (`"One moment, please..."`). Per operating rules, no anti-bot challenge was bypassed.

**Accepted Verified Dataset (9 Authentic Official Reports, 1,332 Total Pages):**

| Bank | Currency & Basis | FY 1 | FY 2 | FY 3 |
|---|---|---|---|---|
| **Zemen Bank S.C.** (`zemenbank.com`) | ETB'000, `bank_only` (ended Jun 30) | 2021/22 (120 pp) | 2022/23 (130 pp) | 2023/24 (69 pp) |
| **Cooperative Bank of Oromia S.C.** (`coopbankoromia.com.et`) | ETB'000, `bank_only` (ended Jun 30) | 2021/22 (120 pp) | 2022/23 (117 pp) | 2023/24 (144 pp) |
| **The Co-operative Bank of Kenya Limited** (`co-opbank.co.ke`) | KES'000, `consolidated` (ended Dec 31) | 2022 (132 pp) | 2023 (266 pp) | 2024 (234 pp) |

All 9 PDFs were verified via `%PDF-` magic header, streaming SHA-256 checksums, page counts, and metadata stored in `data/reports/manifest.json` and `annual_reports`.

## 2. Extraction & Font-Encoding Remediation
- **Initial extraction:** All 9 reports (1,332 pages) extracted sequentially via `PyMuPDF` + `pdfplumber` + selective `Tesseract` OCR with 0 extraction errors/warnings.
- **Font-encoding discovery:** Inspection of extracted text revealed custom subset font glyph shifts (ASCII offset) on specific financial statement pages in `zemen-2022-23` (pp. 35–39) and `zemen-2023-24` (pp. 19–23).
- **Remediation:** Those 10 statement/auditor pages were re-processed via Tesseract OCR (`extraction_method = ocr_font_repair`), and all `2022/23` figures were cross-verified against both `zemen-2022-23` and `zemen-2023-24` comparative columns.

## 3. Financial Fact Verification & Provenance
- **126 verified financial metrics** (`3 banks × 3 years × 14 canonical metrics`: 10 reported statement lines + 4 deterministic ratios) are persisted across the 9 seeded annual reports (`source_type = 'seeded'`) with `verification_status = 'verified'` and `metric_evidence` pointing to exact report page numbers.
- Dynamically uploaded PDFs (`user_uploaded` / `admin_uploaded`) extract candidate facts as `pending_review` via `CandidateMetricExtractorService` and require explicit reviewer verification (`PATCH /api/v1/financial-metrics/{metric}/verify`) before influencing verified dashboard KPIs or peer comparisons.
- Zero fabricated numbers or placeholder figures exist in the database.

## 4. Known Limitations & Operational Notes
1. **Gemini Vector Embeddings & Free Tier Rate Limits:** All **7,242** `document_chunks` across the 9 seeded reports are chunked and persisted in PostgreSQL. Live Gemini integration (`gemini-embedding-001` at 768 dims and `gemini-3.5-flash-lite` generation) is verified (`125` chunks embedded on `zemen-2021-22` before Gemini Free Tier's `100` embed requests/minute quota returned `429`). Un-embedded chunks seamlessly fall back to PostgreSQL lexical search (`RetrievalService::searchLexical`) and can be backfilled idempotently in increments via `php artisan banklens:import-reports --with-embeddings`.
2. **Mixed Currencies & Fiscal Calendars:** Direct monetary peer comparison is supported between Zemen Bank and Coopbank Oromia (`ETB`, June 30 year-end). Cross-border comparisons involving Co-op Bank Kenya (`KES`, Dec 31 year-end) intentionally surface comparability warnings rather than applying unverified FX rates.
3. **Operating Expense Definition Variance:** Co-op Bank Kenya includes net credit loss expense inside total `OPERATING EXPENSES` on its Consolidated Statement of Profit or Loss, whereas Ethiopian banks report impairment separately. Users should weigh this when comparing Cost-to-Income Ratios across jurisdictions.

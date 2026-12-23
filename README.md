# BankLens

**AI-Powered Financial Analysis Platform** for collecting, extracting, verifying, analyzing, and querying bank annual reports with deterministic calculations and citation-grounded Gemini Hybrid RAG.

---

## Implemented Capabilities

- **9 Authentic Audited Annual Reports (1,332 pages, 7,242 document chunks):**
  - **Zemen Bank S.C.** (`ETB`, `bank_only`, FY `2021/22`–`2023/24`)
  - **Cooperative Bank of Oromia S.C.** (`ETB`, `bank_only`, FY `2021/22`–`2023/24`)
  - **The Co-operative Bank of Kenya Limited** (`KES`, `consolidated`, FY `2022`–`2024`)
- **Dynamic PDF Uploads & Institution Registration:**
  - Role-based Bearer token authentication (`/api/v1/auth/login`, `/auth/me`, `/auth/logout`) backed by `api_tokens` (`viewer`, `uploader`, `reviewer`, `admin` roles in `UserSeeder`).
  - Authenticated upload endpoint (`POST /api/v1/reports/upload`) with multi-file frontend drag-and-drop, XHR upload progress, PDF MIME + `%PDF-` magic-header validation, configurable `BANKLENS_MAX_UPLOAD_BYTES` limit (`50 MB` default), streaming SHA-256 deduplication (`409 Conflict` on duplicates), UUID private storage on disk `reports_private`, and optional/unknown metadata fields (`unit_scale = unknown`, `reporting_basis = unknown`) confirmable later via `PATCH /api/v1/reports/{report}/metadata`. A report stays private until a reviewer publishes it (`POST /api/v1/reports/{report}/publish`).
  - Report provenance classification (`seeded`, `user_uploaded`, `admin_uploaded`, `external_import`), omitting internal storage paths from API responses.
  - Authorized bank registration (`POST /api/v1/banks` for `reviewer`/`admin`) with normalized name/slug deduplication (`409 Conflict`).
- **Python Extraction CLI (`extractor/`):** Streaming SHA-256 verification, page-by-page `PyMuPDF` text + `pdfplumber` table extraction, selective `Tesseract` OCR fallback, path-traversal guards, and resumable JSONL artifacts.
- **Laravel 13 Backend (`backend/`):**
  - Normalized PostgreSQL 16 + `pgvector` schema (`banks`, `annual_reports`, `report_pages`, `metric_definitions`, `financial_metrics` in `NUMERIC(22,4)`, `metric_evidence`, `document_chunks`, `chat_conversations`, `chat_messages`, `ingestion_jobs`, `users`, `api_tokens`).
  - Unified queue pipeline (`ProcessAnnualReport` via Redis with `[15, 60, 180]` retry backoff): runs Python extraction -> `CandidateMetricExtractorService` (default extractor, `65/90` exact on the Phase 3 benchmark vs `3/90` at `84,665` tokens / `403.7s` for the bounded review agent; see `docs/evaluation.md`) -> `DocumentChunker` -> `DocumentIndexer` (sets `indexed_at`). An optional on-demand extraction review agent (`extractor/agent_cli.py`, `POST /api/v1/reports/{report}/agent-propose`) can propose missing `pending_review` figures with evidence and unresolved concerns for human verification.
  - Human review & verification APIs (`PATCH /api/v1/financial-metrics/{metric}/verify`, `PATCH /api/v1/reports/{report}/verify`); unverified/rejected metrics never enter authoritative analytics (`FinancialDataService`), and guests can read, search or ask about an uploaded report only after a reviewer publishes it. Uploaders and reviewers can also ask about private reports they are allowed to open.
  - Deterministic `FinancialCalculatorService` (YoY growth, ROA, ROE, Loan-to-Deposit Ratio, Cost-to-Income Ratio, zero/negative guards, and currency/reporting-basis comparability guards).
  - Server-side Gemini provider contracts (`EmbeddingProvider`, `GenerationProvider`) with `429`/backoff retry handling, `QuestionClassifier`, `PromptBuilder`, `CitationValidator`, and graceful fallback when Gemini is unavailable or rate-limited.
- **Next.js 16 App Router Frontend (`frontend/`):**
  - Overview Dashboard (`/`) with bank & year filters, KPI cards, Recharts trends, and currency/basis guards.
  - Banks Directory (`/banks`) & Bank Profiles (`/banks/[bankId]`).
  - Multi-Bank Comparison (`/compare`).
  - Annual Report Library (`/reports`) with multi-PDF upload dropzone, file queue removal, inline new-bank registration, live ingestion job polling, and source/processing/verification filters.
  - Page-Level Source Viewer & Review Workbench (`/reports/[reportId]?page=N`) supporting authenticated private PDF preview/download via Blob URLs, metadata confirmation, pipeline job tracking, and candidate financial metric verification with one-click page jumps.
  - Hybrid RAG Assistant (`/assistant`) with conversation history, rich formatted Markdown rendering (`ChatMarkdown`: headings, nested lists, tables, bold figures, horizontal rules), and inline + card `[SRC-N]` page citation links.
  - Financial Methodology & Metric Catalog (`/methodology`).

---

## Technology Stack

- **Frontend:** Next.js `16.4.6` (App Router, React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons)
- **Backend:** PHP `8.4`, Laravel `13.44.1`, Nginx `1.27`
- **Database & Queue:** PostgreSQL `16` + `pgvector`, Redis `7.2`
- **Extractor:** Python `3.11`/`3.13`, `PyMuPDF`, `pdfplumber`, `pytesseract`, `Tesseract OCR`
- **AI Provider (Server-Side Only):** Google Gemini API (`gemini-embedding-001` at 768 dims, `gemini-3.5-flash-lite`)

---

## Quick Start (Docker Compose)

1. **Configure environment files** (placeholders only in `.env.example`; never commit `.env` or `backend/.env`):
   ```bash
   cp .env.example .env
   cp backend/.env.example backend/.env
   ```
   Set `GEMINI_API_KEY` in `backend/.env` (and `.env` if matching compose env) when enabling live Gemini embeddings and chat generation. Adjust `BANKLENS_MAX_UPLOAD_BYTES` if needed (defaults to `52428800` / 50 MB).

2. **Start services (ports `3000`, `8081`, `5434`, `6380`):**
   ```bash
   docker compose up -d --build
   ```

3. **Automatic Startup Seed & Extraction (`banklens:bootstrap-seeded`):**
   When `banklens-worker` boots (`docker compose up -d --build`), it runs `php artisan banklens:bootstrap-seeded` automatically before starting `queue:work`. This applies pending migrations, ensures core `MetricDefinitionSeeder` / `UserSeeder` / `VerifiedFinancialDataSeeder` rows exist, and imports/extracts any missing `report_pages` & `document_chunks` for the 9 seeded reports cleanly and idempotently.

   You can still run or re-seed manually anytime:
   ```bash
   docker compose exec --user 1000:1000 backend php artisan key:generate
   docker compose exec --user 1000:1000 backend php artisan banklens:bootstrap-seeded
   ```

   Seeded local accounts (`UserSeeder`, never created when `APP_ENV=production`) for testing upload & verification workflows:
   - `reviewer@banklens.local` / `BankLensReview!2026` (`admin` — upload, register banks, confirm metadata, verify metrics/reports)
   - `analyst@banklens.local` / `BankLensUpload!2026` (`uploader` — upload reports and confirm metadata)
   - `viewer@banklens.local` / `BankLensView!2026` (`viewer` — read-only verified corpus)

4. **Generate Gemini Vector Embeddings (once `GEMINI_API_KEY` is configured in `backend/.env`):**
   ```bash
   docker compose exec --user 1000:1000 backend php artisan banklens:import-reports --with-embeddings
   ```
   > Note: `DocumentIndexer` skips already-embedded chunks idempotently. On Gemini Free Tier (`100` embed requests/minute limit), repeated incremental runs resume safely without duplicating vectors.

5. **Open the application:**
   - Frontend Dashboard: `http://localhost:3000`
   - Backend Health Check: `http://localhost:8081/api/v1/health`

---

## Database Dump & Restore

A lightweight PostgreSQL schema & core-seed dump is saved at `data/dump/banklens_verified.sql`. It includes all table schemas (`migrations`), `users`, `banks`, `metric_definitions`, `annual_reports` metadata, and verified `financial_metrics` / `metric_evidence`, while **excluding extracted `report_pages` and `document_chunks` rows** so fresh startups regenerate/import extracted text and chunks cleanly via `banklens:bootstrap-seeded` or `banklens:import-reports`.

- **Create lightweight verified dump (without extracted `report_pages` / `document_chunks`):**
  ```bash
  docker compose exec -T postgres pg_dump -U banklens -d banklens --clean --if-exists --exclude-table-data=public.report_pages --exclude-table-data=public.document_chunks > data/dump/banklens_verified.sql
  ```
- **Restore dump into a clean database:**
  ```bash
  docker compose exec -T postgres psql -U banklens -d banklens < data/dump/banklens_verified.sql
  ```

---

## Automated & Manual Tests

- **Python Extractor (`pytest`, 4 tests):**
  ```bash
  docker compose exec -T -w /var/www/extractor --user 1000:1000 backend /opt/extractor-venv/bin/python -m pytest -o cache_dir=/tmp/.pytest_cache -v tests
  ```
- **Laravel Backend (`phpunit`, on PostgreSQL with pgvector, fake AI providers):** the suite wipes its database, so it only runs against `banklens_test`. New Docker volumes create it; on an existing volume, create it once:
  ```bash
  docker compose exec -T postgres createdb -U banklens banklens_test
  ```
  ```bash
  docker compose exec -T --user 1000:1000 backend php artisan test
  ```
- **Next.js Frontend (`eslint`, `vitest` and `next build`):**
  ```bash
  cd frontend && npm run lint && npm test && npm run build
  ```
- **Browser Tests (`e2e/`, Playwright):** runs against an isolated Docker Compose stack (`banklens-e2e`, ports `13000` and `18081`) with a fake Gemini server and a generated 4-page PDF fixture:
  ```bash
  e2e/run.sh        # single run (retries: 0)
  e2e/run.sh 10     # 10 consecutive runs, stopping on first failure
  KEEP=1 e2e/run.sh # leave the stack running afterwards
  ```
- **Live Gemini Verification:**
  1. Confirm `checks.gemini_configured: true` at `GET http://localhost:8081/api/v1/health`.
  2. Query `POST http://localhost:8081/api/v1/chat` or `/assistant` (e.g., *"What were Zemen Bank total assets and net profit in 2023/24?"*) and verify `metadata.gemini_used: true`, formatted Markdown output, and clickable `[SRC-N]` citations.

---

## Security & External AI Data Handling

- `GEMINI_API_KEY` lives exclusively in server-side configuration (`backend/.env`) and is never exposed to Next.js, client bundles, logs, or API payloads.
- Uploaded PDFs are checked for `%PDF-` magic headers + valid PDF MIME types, hashed with streaming SHA-256 for duplicate detection (`409`), stored on private Laravel disk `reports_private` using UUID filenames (never exposed via `public/storage` and never returned in API resources), and served only to authorized uploaders/reviewers until a reviewer publishes the report.
- Extracted report text is treated strictly as untrusted evidence inside `PromptBuilder`, and all `[SRC-N]` citations are validated against retrieved evidence IDs in `CitationValidator`.
- Chat history belongs to a random token kept in the browser (`X-Chat-Token`); the server stores only its hash. Signing out deletes it.
- Rate limiting is enforced on `/api/v1/auth/login` (`5/min` per account and address, `20/min` per address), `/api/v1/reports/upload` (`15 req/min`), `/api/v1/chat` (`20 req/min`), and `/api/v1/ingestion/reports` (`10 req/min`).

## Documentation Index
- [Architecture & Diagrams](docs/ARCHITECTURE.md)
- [Dynamic Upload, Ingestion & Verification Workflow](docs/UPLOAD_INGESTION_WORKFLOW.md)
- [Financial Metric Methodology](docs/METHODOLOGY.md)
- [Data-Quality Report & Limitations](docs/DATA_QUALITY_REPORT.md)

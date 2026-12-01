# BankLens

**AI-Powered Financial Analysis Platform** for collecting, extracting, verifying, analyzing, and querying bank annual reports with deterministic calculations and citation-grounded Gemini Hybrid RAG.

---

## Implemented Capabilities

- **9 Authentic Audited Annual Reports (1,332 pages):**
  - **Zemen Bank S.C.** (`ETB`, `bank_only`, FY `2021/22`–`2023/24`)
  - **Cooperative Bank of Oromia S.C.** (`ETB`, `bank_only`, FY `2021/22`–`2023/24`)
  - **The Co-operative Bank of Kenya Limited** (`KES`, `consolidated`, FY `2022`–`2024`)
- **Python Extraction CLI (`extractor/`):** Streaming SHA-256 verification, page-by-page `PyMuPDF` text + `pdfplumber` table extraction, selective `Tesseract` OCR fallback, path-traversal guards, and resumable JSONL artifacts.
- **Laravel 13 Backend (`backend/`):**
  - Normalized PostgreSQL 16 + `pgvector` schema (`banks`, `annual_reports`, `report_pages`, `metric_definitions`, `financial_metrics` in `NUMERIC(22,4)`, `metric_evidence`, `document_chunks`, `chat_conversations`, `chat_messages`, `ingestion_jobs`).
  - Deterministic `FinancialCalculatorService` (YoY growth, ROA, ROE, Loan-to-Deposit Ratio, Cost-to-Income Ratio, zero/negative guards, and currency/reporting-basis comparability guards).
  - `/api/v1/*` REST endpoints with FormRequest validation, API Resources, pagination, rate limiting, and PDF streaming.
  - Server-side Gemini provider contracts (`EmbeddingProvider`, `GenerationProvider`) with `429`/backoff retry handling, `DocumentChunker`, idempotent `DocumentIndexer`, `QuestionClassifier`, `RetrievalService` (pgvector cosine + lexical fallback), `PromptBuilder`, `CitationValidator`, and graceful fallback when Gemini is unavailable.
- **Next.js 16 App Router Frontend (`frontend/`):**
  - Overview Dashboard (`/`) with bank & year filters, KPI cards, Recharts trends, and currency/basis guards
  - Banks Directory (`/banks`) & 3-Year Bank Profiles (`/banks/[bankId]`)
  - Multi-Bank Comparison (`/compare`)
  - Annual Report Library (`/reports`) with multi-file PDF drag-and-drop upload, SHA-256 deduplication, provenance & verification filtering, and inline bank registration (`reviewer`/`admin`)
  - Page-Level Source Viewer & Review Workbench (`/reports/[reportId]?page=N`) with side-by-side extracted text/tables, original PDF preview (including private authenticated PDF streaming), metadata confirmation, ingestion job tracking, and candidate financial metric verification
  - Hybrid RAG Assistant (`/assistant`) with conversation history and clickable source citations
  - Financial Methodology & Metric Catalog (`/methodology`)
- **Authentication & Provenance:**
  - Bearer token authentication (`/api/v1/auth/login`, `/me`, `/logout`) with `viewer`, `uploader`, `reviewer`, and `admin` roles (`UserSeeder`)
  - Private storage disk (`reports_private`) with `%PDF-` magic-header validation, configurable upload limit (`BANKLENS_MAX_UPLOAD_BYTES`), and report provenance (`seeded`, `user_uploaded`, `admin_uploaded`, `external_import`)
  - Unverified candidate metrics (`pending_review`) are never promoted into verified dashboard KPIs or peer comparisons until confirmed by an authorized reviewer

---

## Technology Stack

- **Frontend:** Next.js `16.4.6` (App Router, React 19, TypeScript, Tailwind CSS v4, Recharts)
- **Backend:** PHP `8.4`, Laravel `13.44.1`, Nginx `1.27`
- **Database & Queue:** PostgreSQL `16` + `pgvector`, Redis `7.2`
- **Extractor:** Python `3.11`/`3.13`, `PyMuPDF`, `pdfplumber`, `pytesseract`, `Tesseract OCR`
- **AI Provider (Server-Side Only):** Google Gemini API (`gemini-embedding-001` at 768 dims, `gemini-3.5-flash-lite`)

---

## Quick Start (Docker Compose)

1. **Configure environment files** (placeholders only in `.env.example`; never commit `.env`):
   ```bash
   cp .env.example .env
   cp backend/.env.example backend/.env
   ```
   Set `GEMINI_API_KEY` in `backend/.env` when ready to run live Gemini embeddings/generation (leave empty to run with deterministic + lexical fallback).

2. **Start services (uses ports `3000`, `8081`, `5434`, `6380`):**
   ```bash
   docker compose up -d --build
   ```

3. **Run migrations, seed metric definitions, import extracted reports, and seed verified metrics:**
   ```bash
   docker compose exec --user 1000:1000 backend php artisan key:generate
   docker compose exec --user 1000:1000 backend php artisan migrate --force
   docker compose exec --user 1000:1000 backend php artisan db:seed --class=MetricDefinitionSeeder --force
   docker compose exec --user 1000:1000 backend php artisan banklens:import-reports
   docker compose exec --user 1000:1000 backend php artisan db:seed --class=VerifiedFinancialDataSeeder --force
   ```

4. **Generate Gemini Vector Embeddings (once `GEMINI_API_KEY` is configured in `backend/.env`):**
   ```bash
   docker compose exec --user 1000:1000 backend php artisan banklens:import-reports --with-embeddings
   ```

5. **Open the application:**
   - Frontend Dashboard: `http://localhost:3000`
   - Backend Health Check: `http://localhost:8081/api/v1/health`

---

## Database Dump & Restore

A restorable PostgreSQL dump is saved at `data/dump/banklens_verified.sql`.

- **Create dump:**
  ```bash
  docker compose exec -T postgres pg_dump -U banklens -d banklens --clean --if-exists > data/dump/banklens_verified.sql
  ```
- **Restore dump into a clean database:**
  ```bash
  docker compose exec -T postgres psql -U banklens -d banklens < data/dump/banklens_verified.sql
  ```

---

## Automated & Manual Tests

- **Python Extractor (`pytest`):**
  ```bash
  docker compose exec -T --user 1000:1000 -e PYTHONPATH=/var/www/extractor backend /opt/extractor-venv/bin/pytest -v /var/www/extractor/tests
  ```
- **Laravel Backend (`phpunit`, mocked Gemini HTTP / interfaces):**
  ```bash
  docker compose exec -T --user 1000:1000 backend php artisan test
  ```
- **Next.js Frontend (`vitest` + `eslint` + `next build`):**
  ```bash
  cd frontend && npm test && npm run lint && npm run build
  ```
- **Manual Live Gemini Integration Procedure (requires real `GEMINI_API_KEY` in `backend/.env`):**
  1. Set `GEMINI_API_KEY` in `backend/.env` and verify `checks.gemini_configured: true` at `GET /api/v1/health`.
  2. Run `docker compose exec backend php artisan banklens:import-reports --with-embeddings`.
  3. Ask a narrative question at `POST /api/v1/chat` or `/assistant` (e.g., *"What did Zemen Bank and Co-op Bank Kenya report on credit risk?"*) and verify `metadata.gemini_used: true` and clickable `[SRC-N]` page citations.

---

## Security & External AI Data Handling
- `GEMINI_API_KEY` is stored solely in server-side Laravel configuration (`backend/.env`) and is never exposed to Next.js, logs, or API responses.
- Extracted report text is treated strictly as untrusted evidence inside `PromptBuilder`, and all `[SRC-N]` citations are validated against retrieved evidence IDs in `CitationValidator`.
- Rate limiting is enforced on `/api/v1/chat` (`20 req/min`) and `/api/v1/ingestion/reports` (`10 req/min`), and all file access is restricted inside `BANKLENS_DATA_ROOT`.

## Documentation Index
- [Architecture & Diagrams](docs/ARCHITECTURE.md)
- [Financial Metric Methodology](docs/METHODOLOGY.md)
- [Data-Quality Report & Limitations](docs/DATA_QUALITY_REPORT.md)

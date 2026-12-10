# Dynamic Annual Report Upload, Ingestion & Verification Workflow

BankLens allows authorized users to register new financial institutions and upload annual report PDFs directly through the UI or REST API without touching seeders, while keeping the 9 seeded audited reports (`source_type = 'seeded'`) preserved untouched.

---

## 1. Roles & Authorization Matrix

Authentication uses hashed Bearer tokens (`api_tokens` table, 7-day TTL) issued by `POST /api/v1/auth/login` via `ApiTokenGuard`.

| Role | Read Seeded Corpus | Upload PDF (`user_uploaded` / `admin_uploaded`) | Register New Bank | Confirm Report Metadata | Verify / Reject Metrics & Reports | View Unverified Private Uploads |
|---|---|---|---|---|---|---|
| **Public / Guest** | Yes | No (`401`) | No (`401`) | No (`401`) | No (`401`) | No (`403`) |
| **`viewer`** | Yes | No (`403`) | No (`403`) | No (`403`) | No (`403`) | No (`403`) |
| **`uploader`** | Yes | Yes (`user_uploaded`) | No (`403`) | Own uploads | No (`403`) | Own uploads |
| **`reviewer`** | Yes | Yes (`user_uploaded`) | Yes | Yes | Yes | All uploads |
| **`admin`** | Yes | Yes (`admin_uploaded`) | Yes | Yes | Yes | All uploads |

Seeded local accounts (`UserSeeder`):
- `reviewer@banklens.local` / `BankLensReview!2026` (`admin`)
- `analyst@banklens.local` / `BankLensUpload!2026` (`uploader`)
- `viewer@banklens.local` / `BankLensView!2026` (`viewer`)

---

## 2. End-to-End Processing Lifecycle

```mermaid
sequenceDiagram
    actor User as Analyst / Reviewer
    participant UI as Next.js (/reports & /reports/[id])
    participant API as Laravel REST API
    participant Disk as Private Disk (reports_private)
    participant Queue as Redis + ProcessAnnualReport
    participant Py as Python Extractor CLI
    participant DB as PostgreSQL + pgvector

    User->>UI: Drag & drop PDF + metadata (or Register Bank)
    UI->>API: POST /api/v1/reports/upload (Bearer token, multipart)
    API->>API: Validate MIME, %PDF- header, size limit, SHA-256 duplicate check
    API->>Disk: Store UUID.pdf privately (never public/storage)
    API->>DB: Create AnnualReport (queued, pending_review) + IngestionJob
    API-->>UI: 202 Accepted (report + job, no internal disk paths)

    Queue->>Py: extract --pdf ... --out extracted/{report_key}.jsonl
    Py-->>Queue: Page text + pdfplumber tables + OCR fallback JSONL
    Queue->>DB: Import ReportPages -> CandidateMetricExtractorService (pending_review)
    Queue->>DB: DocumentChunker -> DocumentIndexer (Gemini 768d vectors + indexed_at)

    User->>UI: Inspect private PDF preview + extracted tables + candidate metrics
    User->>API: PATCH /reports/{report}/metadata (confirm dates, basis, unit scale)
    User->>API: PATCH /financial-metrics/{metric}/verify (reviewer: verified / clarify / reject)
    API->>DB: Update metric verification & recalculate report verification_status
    User->>API: POST /reports/{report}/publish (reviewer: make the verified report public)
```

---

## 3. Security & Data-Integrity Controls

1. **Strict PDF Content & Size Validation (`ReportUploadController`, `UploadReportRequest`):**
   - Validates `application/pdf` / `application/x-pdf` MIME types, inspects the binary `%PDF-` magic header on stream bytes, and enforces `BANKLENS_MAX_UPLOAD_BYTES` (`50 MB` default).
2. **SHA-256 Deduplication (`409 Conflict`):**
   - Computes streaming `hash_file('sha256', ...)` before storing; duplicate documents return `409 Conflict` (with `existing_report` only if the caller may view it) without creating duplicate `annual_reports` or `ingestion_jobs` rows.
3. **Private Storage & Path Isolation (`reports_private`):**
   - Uploaded PDFs are persisted with random UUID filenames inside `storage/app/private/reports` (`visibility => 'private'`, `serve => false`).
   - `AnnualReportResource` intentionally omits `stored_filename`, `storage_disk`, and `local_path`.
   - `ReportController::pdf` authorizes access through `AnnualReportPolicy::view` before streaming with `Content-Type: application/pdf`.
4. **Rate Limiting:**
   - `/api/v1/reports/upload` is rate-limited per authenticated user (`15 req/min`).
   - `/api/v1/banks` normalizes institution names (`S.C.`, `SC`, `PLC`, `Limited`, `Ltd`) to prevent duplicate bank records (`409 Conflict`).
5. **Analytics & Hybrid RAG Isolation Gates:**
   - **Analytics Gate (`FinancialDataService`):** Candidate metrics extracted automatically by `CandidateMetricExtractorService` carry `verification_status = 'pending_review'` and are excluded from `/api/v1/dashboard/overview`, `/api/v1/banks/{bank}/financials`, and `/api/v1/comparisons` until confirmed as `verified` by a `reviewer` or `admin` **and** the report is published.
   - **RAG Gate (`RetrievalService`):** Guests retrieve only seeded and published reports. Uploaders also retrieve their own, and reviewers retrieve all. Rejected reports are never used.

---

## 4. API Endpoints Reference

| Endpoint | Auth / Policy | Purpose |
|---|---|---|
| `POST /api/v1/auth/login` | Public | Exchange credentials for a Bearer token + user capabilities |
| `GET /api/v1/auth/me` | `auth:api` | Inspect authenticated user & capabilities |
| `POST /api/v1/auth/logout` | `auth:api` | Revoke active Bearer token |
| `POST /api/v1/banks` | `auth:api` (`BankPolicy::create`) | Register a new bank institution (`reviewer`/`admin`) |
| `GET /api/v1/reports` | Optional `auth:api` | List reports; supports `bank`, `year`, `source_type`, `extraction_status`, `verification_status` filters |
| `POST /api/v1/reports/upload` | `auth:api` (`AnnualReportPolicy::upload`) | Upload private PDF report (`202` + `IngestionJob`, `409` duplicate) |
| `GET /api/v1/reports/{report}/metrics` | `AnnualReportPolicy::view` | Fetch candidate & verified metrics with `metric_evidence` page links |
| `GET /api/v1/reports/{report}/jobs` | `AnnualReportPolicy::view` | Poll extraction & indexing `IngestionJob` progress |
| `PATCH /api/v1/reports/{report}/metadata` | `AnnualReportPolicy::confirmMetadata` | Confirm unknown/draft FY label, period dates, currency, unit scale, reporting basis (uploaders only until the report is verified) |
| `PATCH /api/v1/financial-metrics/{metric}/verify` | `FinancialMetricPolicy::verify` | Mark metric `verified`, `needs_clarification`, or `rejected` & recalculate report status |
| `PATCH /api/v1/reports/{report}/verify` | `reviewer` / `admin` | Update overall report `verification_status` / `audit_status`; any status other than `verified` withdraws publication |
| `POST` / `DELETE /api/v1/reports/{report}/publish` | `AnnualReportPolicy::publish` | Publish a verified, indexed report to guests, or withdraw it |
| `POST /api/v1/ingestion/reports`, `GET /api/v1/ingestion/jobs/{job}` | `AnnualReportPolicy::ingest` / `viewInternals` | Re-run or inspect processing (reviewers, or the uploader; the uploader cannot re-run a verified report) |
| `POST /api/v1/chat`, `GET /api/v1/chat/conversations[/{id}]` | `X-Chat-Token` header for history | Ask a question. The response returns `chat_token`; only its holder can list, open or continue those conversations |

---

## 5. Overview Dashboard Promotion & Dynamic Persistence Lifecycle

Dynamically created banks and uploaded annual reports persist in PostgreSQL (`pgdata` volume) and private Laravel disk `reports_private` (`backend/storage/app/private/reports`), **completely independent of `data/dump/banklens_verified.sql`**:

1. **Before Verification (`pending_review`):**
   - `GET /api/v1/dashboard/overview` returns all institutions in `registered_banks` (with `annual_reports_count`, `pending_reports_count`, `verified_reports_count`, and `has_verified_metrics`).
   - `OverviewClient` displays the newly registered bank immediately in the **Institution** dropdown and under **Registered Institutions Awaiting Verified Metrics**, linking directly to `/reports?bank={slug}` and `/banks/{slug}` while keeping `series_by_bank` free of unverified figures.
2. **After a Reviewer Publishes the Verified Report:**
   - Once the report's figures are verified and it is published via `POST /api/v1/reports/{report}/publish`, `FinancialDataService::buildOverview()` includes the bank in `series_by_bank` and computes ratios (`roa_computed_pct`, `roe_computed_pct`, `loan_to_deposit_ratio_pct`, `cost_to_income_ratio_pct`).
   - `OverviewClient` dynamically renders KPI cards, ratio comparisons, and currency-grouped trend charts for every verified bank in any reporting currency (`ETB`, `KES`, `USD`, etc.).
3. **Persistence Across Restarts:**
   - When `banklens-worker` restarts, `php artisan banklens:bootstrap-seeded` only ensures missing core migrations/seeders and missing extracted data for `source_type = 'seeded'` reports; dynamically registered banks, private uploaded PDFs, extracted pages/chunks, and verified user metrics remain intact across container restarts.

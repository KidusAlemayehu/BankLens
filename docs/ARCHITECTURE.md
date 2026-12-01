# BankLens Architecture & Diagrams

## 1. System Architecture

BankLens is a modular monolith built around Laravel 13 (backend APIs, financial calculations, ingestion orchestration, RAG orchestration), PostgreSQL 16 + `pgvector` (authoritative structured financial store and vector store), Redis 7.2 (single queue worker), Python 3.11/3.13 (bounded PDF extraction utility), and Next.js 16 App Router (dashboard, charts, comparison, report viewer, AI assistant).

```mermaid
flowchart TD
    U[Analyst / Browser] --> FE[Next.js 16 App Router]
    FE --> NGX[Nginx Reverse Proxy :8081]
    NGX --> API[Laravel 13 REST API]
    API --> DB[(PostgreSQL 16 + pgvector)]
    API --> Q[Redis 7.2 Queue]
    Q --> W[Single Laravel Queue Worker]
    W --> PY[Python Extractor CLI: PyMuPDF + pdfplumber + Tesseract]
    PY --> W
    W --> EMB[Gemini Embedding API]
    EMB --> DB
    API --> RAG[Hybrid RAG Orchestrator]
    RAG --> DB
    RAG --> GEN[Gemini Generation API]
    GEN --> RAG
```

## 2. Entity-Relationship (ER) Model

```mermaid
erDiagram
    BANKS ||--o{ ANNUAL_REPORTS : publishes
    BANKS ||--o{ FINANCIAL_METRICS : has
    BANKS ||--o{ DOCUMENT_CHUNKS : owns
    ANNUAL_REPORTS ||--o{ REPORT_PAGES : contains
    ANNUAL_REPORTS ||--o{ FINANCIAL_METRICS : reports
    ANNUAL_REPORTS ||--o{ METRIC_EVIDENCE : backs
    ANNUAL_REPORTS ||--o{ DOCUMENT_CHUNKS : splits_into
    ANNUAL_REPORTS ||--o{ INGESTION_JOBS : tracks
    METRIC_DEFINITIONS ||--o{ FINANCIAL_METRICS : defines
    FINANCIAL_METRICS ||--o{ METRIC_EVIDENCE : substantiated_by
    CHAT_CONVERSATIONS ||--o{ CHAT_MESSAGES : contains
```

## 3. Document Ingestion, Extraction & Verification Pipeline

```mermaid
flowchart TD
    R[Seeded Corpus or Authenticated PDF Upload] --> V[Validate PDF Header, MIME, Size, SHA-256 -> reports_private]
    V --> P[Python CLI Page-by-Page Extraction via Queue Worker]
    P --> T{Selectable Text Valid?}
    T -- Yes --> J[Normalize Page Text + pdfplumber Tables]
    T -- No / Font-Encoded --> O[Tesseract OCR Fallback]
    O --> J
    J --> A[Write Resumable JSONL Artifact]
    A --> I[Laravel Stream Import to report_pages]
    I --> CM[CandidateMetricExtractorService: Create pending_review Metrics + Evidence]
    I --> C[DocumentChunker: Narrative + Header-Preserving Tables]
    C --> E[DocumentIndexer: Idempotent Gemini Embeddings -> indexed_at]
    CM --> HR[Human Reviewer Verify / Clarify / Reject]
    HR -- verified --> DASH[Authoritative Dashboard & Peer Comparisons]
    E --> VEC[(PostgreSQL + pgvector HNSW Index)]
```

## 4. Hybrid RAG Question Routing & Citation Validation

```mermaid
flowchart TD
    Q[User Question] --> CL[QuestionClassifier: numerical / narrative / mixed]
    CL --> NUM{Numerical or Mixed?}
    NUM -- Yes --> SQL[FinancialDataService + FinancialCalculatorService]
    CL --> NAR{Narrative or Mixed?}
    NAR -- Yes --> RET[RetrievalService: pgvector Cosine Search + Metadata Filters]
    SQL --> PB[PromptBuilder with Stable SRC-N IDs]
    RET --> PB
    PB --> GEM[GeminiGenerationProvider via Server API Key]
    GEM -- Success --> CV[CitationValidator: Verify SRC-N Against Evidence Map]
    GEM -- Unavailable / Quota Error --> FB[Deterministic SQL + Retrieved Excerpt Fallback]
    CV --> RESP[Persist ChatMessage + Return Answer & Page Links]
    FB --> RESP
```

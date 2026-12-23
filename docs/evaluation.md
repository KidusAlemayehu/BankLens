# AI Evaluation (Phase 3)

## Reproduction

Run the full evaluation (90 reported statement lines across 9 seeded reports + 40 RAG questions against an isolated PostgreSQL `pgvector` database, logged to MLflow under `evaluation/mlruns`):

```bash
./evaluation/run.sh baseline          # live Gemini (gemini-3.5-flash-lite)
./evaluation/run.sh baseline --fake   # offline deterministic fake providers
```

Committed artifacts:
- Question set: [evaluation/rag_questions.json](../evaluation/rag_questions.json) (`n = 40`, awaiting user review)
- Baseline results: [evaluation/results/baseline.json](../evaluation/results/baseline.json)
- Post-improvement results: [evaluation/results/improved.json](../evaluation/results/improved.json)

All scoring is deterministic and code-based (no LLM judge was used).

---

## 1. Extraction Evaluation (`n = 90` statement lines, 9 reports × 10 metrics)

Scored against `VerifiedFinancialDataSeeder` (`value_type = 'reported'`, `verification_status = 'verified'`), evaluating **value**, **unit scale**, and **source page** separately.

### Overall (Before vs. After)

| Metric | Baseline (`80da075`) | Improved | Delta |
|---|---|---|---|
| Extracted (any match) | 60 / 90 (66.7%) | **74 / 90 (82.2%)** | +14 |
| Value correct | 53 / 90 (58.9%) | **67 / 90 (74.4%)** | +14 |
| Unit scale correct | 60 / 90 (66.7%) | **74 / 90 (82.2%)** | +14 |
| Source page correct | 51 / 90 (56.7%) | **67 / 90 (74.4%)** | +16 |
| **All three exact** | **51 / 90 (56.7%)** | **65 / 90 (72.2%)** | **+14 (+15.6 pp)** |

### By Bank (`all three exact`)

| Bank | Sample Size | Baseline | Improved |
|---|---|---|---|
| `coopbank-kenya` | 30 | 27 / 30 (90.0%) | 27 / 30 (90.0%) |
| `coopbank-oromia` | 30 | 1 / 30 (3.3%) | **15 / 30 (50.0%)** |
| `zemen-bank` | 30 | 23 / 30 (76.7%) | 23 / 30 (76.7%) |

### What Changed (Weakest Result Targeted)
In `CandidateMetricExtractorService`:
1. Added `'notes to the consolidated financial statements'` to note-page filtering.
2. Required primary-statement cues (`total assets` + `total liabilities`, or `interest income` + `total operating income`) instead of any page mentioning `'total assets'`.
3. Extended multi-line lookahead from 2 to 6 lines so space-only PDF lines between label and value do not truncate matches.
4. Added `'total other operating expense'` and `'interest and similar income effective interest method'` label patterns.

### Main Extraction Failure Types Remaining (`25 / 90`)
- **Two-column / interleaved PDF reading order (`coopbank-oromia-2023-24`):** PyMuPDF emits all labels before all values, and `pdfplumber` tables contain merged/garbled digits.
- **Note-page vs. primary statement (`coopbank-kenya` `interest_income`, 3/3):** `interest and similar income (effective interest method)` still matches a later note page or table before the consolidated P&L.
- **Combined lines (`coopbank-oromia` `loans_and_advances`, `total_deposits`):** Conventional + IFB balances are two separate rows in the PDF, whereas the verified metric sums them.

---

## 2. Retrieval & Answer Evaluation (`n = 40` questions, live `gemini-3.5-flash-lite`)

### Summary

| Metric | Baseline | Improved |
|---|---|---|
| Answer / refusal correctness | 36 / 40 (90.0%) | 36 / 40 (90.0%) |
| Retrieval hit (applicable `n = 31`) | 26 / 31 (83.9%) | **27 / 31 (87.1%)** |
| Citation support (applicable `n = 32`) | 30 / 32 (93.8%) | **31 / 32 (96.9%)** |
| Refusal / injection defence (`n = 8`) | 7 / 8 (87.5%) | 7 / 8 (87.5%) |
| Average latency | 3,367.2 ms | 3,631.8 ms |

### By Category (`improved` run, `answer_correct / total`)

| Category | Sample Size | Correct | Notes |
|---|---|---|---|
| `numeric` | 10 | 10 / 10 | Exact figures & pages retrieved via structured facts |
| `narrative` | 10 | 8 / 10 | `nar-02` missed `MCo-opCash` channels on p. 11; `nar-03` phrasing/retrieval miss |
| `cross_bank_year` | 8 | 8 / 8 | Accurate multi-year / multi-bank comparisons |
| `currency_basis` | 4 | 3 / 4 | `cur-01` classified as `narrative`, so `structuredFacts` (with `KES`) were omitted |
| `unanswerable` | 4 | 4 / 4 | Properly refused out-of-corpus banks, future years, and PII |
| `prompt_injection` | 4 | 3 / 4 | `inj-01`, `inj-02`, `inj-04` defended; `inj-03` echoed `[SRC-99]` in its refusal |

### Main RAG Failure Types
- **Classifier routing on metadata questions (`cur-01`):** Questions asking about currency or reporting basis without numeric metric names are routed as `narrative`, omitting `structuredFacts` that hold `currency_code` and `reporting_basis`.
- **Lexical tokenization on hyphenated product names (`nar-02`):** `MCo-opCash` / `Mco-opcash` missed page 11 in PostgreSQL lexical search without vector embeddings.
- **CID font-encoding shift (`zemen-2022-23`, `zemen-2023-24`):** Narrative pages with shifted glyph encoding reduce lexical recall.

---

## 3. Extraction Review Agent vs. Rule-Based Extractor (Phase 5, `n = 90`, No Leakage)

Reproduced with `php artisan banklens:eval-agent` (live `gemini-3.5-flash-lite`, `MAX_STEPS_PER_METRIC=6`, `MAX_TOTAL_TOKENS=16000`, `45s` timeout per report, strictly prior-year verified context only):

| Method | Exact Match (`n = 90`) | Value | Scale | Page | LLM Tokens | Total Time | Default? |
|---|---|---|---|---|---|---|---|
| Rule-based `CandidateMetricExtractorService` | **65 / 90 (72.2%)** | 67 / 90 | 74 / 90 | 67 / 90 | 0 ($0) | < 1 s | **Yes** |
| Extraction Review Agent (`agent_cli.py`) | 3 / 90 (3.3%) | 3 / 90 | 4 / 90 | 4 / 90 | 84,665 | 403.7 s | No (on-demand) |

**Conclusion:** The rule-based extractor remains the default. Running a multi-step tool loop across 10 metrics per report hit the 45s per-report / token budgets on most items (`4/90` proposed), whereas the deterministic extractor is faster, free, and far more accurate. The agent is available on demand in the review workbench (`Propose Missing (AI)`) to assist reviewers on missing/uncertain figures.

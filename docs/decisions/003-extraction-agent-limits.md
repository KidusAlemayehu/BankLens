# ADR 003: Bounded Extraction Review Agent Limits

- **Status:** Accepted
- **Context:** Rule-based extraction (`CandidateMetricExtractorService`) achieved `65/90` (`72.2%`) on the Phase 3 benchmark. An LLM agent could assist on missing or uncertain figures, but unbounded agents risk database corruption, hallucinated verifications, or runaway token costs.
- **Decision:** Run `extractor/agent_cli.py` with no database access, a fixed 4-tool read-only interface (`search_pages`, `read_page_tables`, `get_prior_year_verified`, `check_accounting_equation`), hard limits (`6` steps/metric, `16,000` tokens, `45s` timeout), and strict JSON schema validation in Laravel. Proposals are saved as `pending_review` only, with no tool to verify or publish.
- **Consequences:** When benchmarked on the 90-metric Phase 3 dataset without leakage, the bounded agent scored `3/90` (`3.3%`, `84,665` tokens, `403.7s`), so `CandidateMetricExtractorService` remains the default extractor while the agent serves strictly as an on-demand reviewer aid.

# BankLens Lakehouse (`lakehouse/`)

## Dataset Size & Design Fit
This lakehouse stores **9 public annual reports, 1,332 extracted pages, and 126 verified metrics** (~7 MB total JSONL). It is a small, audited financial corpus—not big data—designed to fit comfortably within **Databricks Free Edition** serverless limits (1 2X-Small SQL warehouse, max 5 concurrent job tasks, no custom clusters, outbound internet restricted, non-commercial use).

## Architecture
- **PostgreSQL remains the system of record.** BankLens continues operating normally when Databricks is unavailable.
- **External push:** `lakehouse/scripts/push_and_run.sh` exports only public reports (`AnnualReport::publiclyVisible()`) and verified metrics (`verification_status = 'verified'`) from PostgreSQL, pushes JSONL files into a Unity Catalog Volume (`/Volumes/workspace/banklens/exports`), and triggers the Declarative Automation Bundle job. Private/unverified uploads never leave the application.
- **Medallion layers:**
  - **Bronze** (`bronze_reports`, `bronze_pages`, `bronze_metrics`): raw records with `source_hash` and `loaded_at`.
  - **Silver** (`silver_pages`, `silver_metrics`, `*_rejected`): typed, deduplicated records; invalid, unverified, or non-public rows are routed to `*_rejected` with an explicit `rejection_reason`.
  - **Gold** (`gold_verified_metrics`, `gold_quality_results`, `gold_extraction_accuracy`): verified-only metrics with explicit `comparability_group` (`currency_code / reporting_basis`) and `comparability_warning` columns.

## Local & CI Testing
```bash
cd lakehouse
pip install -r requirements.txt
python -m pytest -v tests
```

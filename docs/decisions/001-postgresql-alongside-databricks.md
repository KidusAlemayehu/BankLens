# ADR 001: PostgreSQL as System of Record Alongside Databricks Lakehouse

- **Status:** Accepted
- **Context:** BankLens needs transactional RBAC, private upload isolation, pgvector retrieval, and immediate human review, while also demonstrating a medallion lakehouse (Bronze/Silver/Gold) on Databricks Free Edition.
- **Decision:** Keep PostgreSQL 16 (`pgvector`) as the sole system of record for the web application, API, and RAG pipeline. Push only public reports (`AnnualReport::public()`) and `verified` metrics via `php artisan banklens:export-lakehouse` to a Unity Catalog Volume, and load Bronze, Silver, and Gold Delta tables idempotently using `MERGE`.
- **Consequences:** BankLens operates normally when Databricks is unavailable or when Free Edition daily quotas are reached, and private/unverified uploads never leave PostgreSQL.

# Financial Metric Methodology & Normalization

## 1. Authoritative Storage & Precision
- All monetary values are stored in PostgreSQL `NUMERIC(22,4)` (`value_numeric`)—never floating-point columns.
- Every `financial_metrics` row retains `currency_code`, `unit_scale` (`units`, `thousands`, `millions`, `billions`, `unknown`), `reporting_basis` (`bank_only`, `consolidated`, `unknown`), optional draft period dates (`period_start`, `period_end`, `financial_year_label`), `value_type` (`reported` or `derived`), `figure_nature` (`current` or `restated_comparative`), and `verification_status` (`pending_review`, `verified`, `needs_clarification`, or `rejected`).
- Every metric links via `metric_evidence` to the exact `annual_report_id`, `page_number`, `table_name`, `original_label`, and `raw_value_text`.
- **Verification Gate (`FinancialDataService`):** Candidate metrics extracted automatically from uploaded PDFs default to `pending_review`. Dashboard KPIs, bank financial series, peer comparisons, and numerical RAG facts strictly include `verification_status = 'verified'` metrics from non-rejected reports.

## 2. Deterministic Calculations (`FinancialCalculatorService`)
All derived ratios and growth metrics are computed deterministically in PHP/SQL:
- **YoY Growth (%):** `((current_period - previous_period) / previous_period) * 100`. Returns `null` with explicit status (`missing_period`, `division_by_zero`, `negative_base_period`) when invalid.
- **Return on Assets (ROA %):** `(net_profit / total_assets) * 100` using year-end total assets uniformly across all three banks.
- **Return on Equity (ROE %):** `(net_profit / total_equity) * 100` using year-end total equity uniformly across all three banks.
- **Loan-to-Deposit Ratio (LDR %):** `(loans_and_advances / total_deposits) * 100`.
- **Cost-to-Income Ratio (CIR %):** `(operating_expenses / operating_income) * 100`.

## 3. Cross-Bank Comparability Guards
- **Currency isolation:** Zemen Bank and Cooperative Bank of Oromia report in `ETB` (`thousands`); The Co-operative Bank of Kenya reports in `KES` (`thousands`). BankLens never adds, ranks, or converts across `ETB` and `KES` without an explicit verified FX source.
- **Reporting-basis isolation:** Zemen Bank and Coopbank Oromia report `bank_only` standalone figures (fiscal years ending June 30: `2021/22`, `2022/23`, `2023/24`); Co-op Bank Kenya reports `consolidated` group figures (calendar years ending December 31: `2022`, `2023`, `2024`). Multi-bank comparison APIs and UI display explicit incompatibility notices whenever mixed currencies or bases are selected.
- **Coopbank Oromia IFB Alignment:** In 2021/22, Coopbank Oromia reported combined `Deposits from customers` on its balance sheet (`95,839,068` thousand Birr), whereas 2022/23 and 2023/24 split Conventional deposits and Interest-Free Banking (IFB) deposits. BankLens sums Conventional + IFB customer deposits and Conventional loans + Interest-Free Financing across all three years so trends remain consistent, documenting both components in `metric_evidence`.
- **Operating Expense Impairment Presentation:** Zemen Bank and Coopbank Oromia present loan impairment charges separately below Total Operating Income; Co-op Bank Kenya presents credit loss expense inside Consolidated `OPERATING EXPENSES`. Both are preserved faithfully according to each bank's IFRS statement structure and documented per metric.

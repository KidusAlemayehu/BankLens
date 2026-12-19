-- Gold Dashboard Queries (Databricks Free Edition SQL Warehouse)
-- Note: Never aggregate across different currency_code or reporting_basis values.

-- 1. Verified Metrics by Bank and Year (grouped safely by comparability_group)
SELECT
  bank_name,
  financial_year_label,
  metric_name,
  value_numeric,
  unit_scale,
  currency_code,
  reporting_basis,
  comparability_group,
  comparability_warning,
  source_page_number
FROM workspace.banklens.gold_verified_metrics
ORDER BY comparability_group, bank_name, financial_year_label, metric_code;

-- 2. Silver Data-Quality Results
SELECT
  dataset,
  valid_count,
  rejected_count,
  pass_rate,
  measured_at
FROM workspace.banklens.gold_quality_results
ORDER BY measured_at DESC, dataset;

-- 3. Extraction Accuracy Over Time
SELECT
  run_tag,
  evaluated_at,
  sample_size,
  ROUND(value_accuracy * 100, 1) AS value_pct,
  ROUND(scale_accuracy * 100, 1) AS scale_pct,
  ROUND(page_accuracy * 100, 1) AS page_pct,
  ROUND(exact_accuracy * 100, 1) AS exact_pct
FROM workspace.banklens.gold_extraction_accuracy
ORDER BY evaluated_at ASC;

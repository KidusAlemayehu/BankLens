#!/usr/bin/env bash
# Export public BankLens data from PostgreSQL, push to Unity Catalog Volume, and run the DAB job.
set -euo pipefail

cd "$(dirname "$0")/.."
export_dir="${LAKEHOUSE_EXPORT_DIR:-$PWD/exports}"
volume_path="${BUNDLE_VAR_volume_path:-/Volumes/workspace/banklens/exports}"

echo "1. Exporting public reports and verified metrics from PostgreSQL..."
(cd ../backend && php artisan banklens:export-lakehouse --out="$export_dir")

echo "2. Pushing exports to Unity Catalog Volume ($volume_path)..."
for file in reports.jsonl pages.jsonl metrics.jsonl eval_accuracy.jsonl; do
  databricks fs cp --overwrite "$export_dir/$file" "dbfs:${volume_path}/${file}"
done

echo "3. Validating, deploying, and running Databricks Declarative Automation Bundle..."
databricks bundle validate
databricks bundle deploy
databricks bundle run banklens_medallion_job

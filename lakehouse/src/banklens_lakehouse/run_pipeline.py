"""Databricks serverless entrypoint: loads Bronze -> Silver -> Gold Delta tables idempotently."""
from __future__ import annotations

import argparse
import sys
from datetime import datetime, timezone
from pathlib import Path

from pyspark.sql import DataFrame, SparkSession

if "__file__" in globals():
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
else:
    # Databricks serverless exec() omits __file__; add src/ relative to cwd when needed.
    for candidate in (Path.cwd(), Path.cwd().parent, Path.cwd().parents[1]):
        if (candidate / "banklens_lakehouse").is_dir():
            sys.path.insert(0, str(candidate))
            break

from banklens_lakehouse.transforms import (
    add_bronze_metadata,
    build_gold_extraction_accuracy,
    build_gold_quality_results,
    build_gold_verified_metrics,
    transform_silver_metrics,
    transform_silver_pages,
)


def merge_delta(spark: SparkSession, df: DataFrame, table_name: str, key_cols: list[str]) -> None:
    """Idempotent Delta MERGE so repeated runs create no duplicates."""
    if not spark.catalog.tableExists(table_name):
        df.write.format("delta").mode("overwrite").saveAsTable(table_name)
        return

    view_name = "_src_merge_" + table_name.replace(".", "_")
    df.createOrReplaceTempView(view_name)
    cond = " AND ".join(f"t.{k} = s.{k}" for k in key_cols)
    cols = df.columns
    set_clause = ", ".join(f"t.{c} = s.{c}" for c in cols)
    insert_cols = ", ".join(cols)
    insert_vals = ", ".join(f"s.{c}" for c in cols)

    spark.sql(
        f"""
        MERGE INTO {table_name} AS t
        USING {view_name} AS s
        ON {cond}
        WHEN MATCHED AND t.source_hash <> s.source_hash THEN UPDATE SET {set_clause}
        WHEN NOT MATCHED THEN INSERT ({insert_cols}) VALUES ({insert_vals})
        """
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--catalog", required=True)
    parser.add_argument("--schema", required=True)
    parser.add_argument("--volume-path", required=True)
    args = parser.parse_args()

    spark = SparkSession.builder.appName("banklens-medallion").getOrCreate()
    spark.sql(f"CREATE SCHEMA IF NOT EXISTS {args.catalog}.{args.schema}")
    prefix = f"{args.catalog}.{args.schema}"
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")

    # 1. Bronze: read pushed JSONL/JSON from Unity Catalog Volume
    raw_reports = spark.read.json(f"{args.volume_path}/reports.jsonl")
    raw_pages = spark.read.json(f"{args.volume_path}/pages.jsonl")
    raw_metrics = spark.read.json(f"{args.volume_path}/metrics.jsonl")
    raw_eval = spark.read.json(f"{args.volume_path}/eval_accuracy.jsonl")

    bronze_reports = add_bronze_metadata(raw_reports, ["report_key", "sha256"])
    bronze_pages = add_bronze_metadata(raw_pages, ["report_key", "page_number", "text_content"])
    bronze_metrics = add_bronze_metadata(
        raw_metrics, ["report_key", "metric_code", "figure_nature", "reporting_basis", "value_numeric"]
    )

    merge_delta(spark, bronze_reports, f"{prefix}.bronze_reports", ["report_key"])
    merge_delta(spark, bronze_pages, f"{prefix}.bronze_pages", ["report_key", "page_number"])
    merge_delta(
        spark, bronze_metrics, f"{prefix}.bronze_metrics", ["report_key", "metric_code", "figure_nature", "reporting_basis"]
    )

    # 2. Silver: typed, deduplicated, quality-checked (rejected rows preserved with reason)
    silver_pages_valid, silver_pages_rejected = transform_silver_pages(bronze_pages)
    silver_metrics_valid, silver_metrics_rejected = transform_silver_metrics(bronze_metrics)

    merge_delta(spark, silver_pages_valid, f"{prefix}.silver_pages", ["report_key", "page_number"])
    merge_delta(
        spark,
        silver_metrics_valid,
        f"{prefix}.silver_metrics",
        ["report_key", "metric_code", "figure_nature", "reporting_basis"],
    )
    merge_delta(spark, silver_pages_rejected, f"{prefix}.silver_pages_rejected", ["report_key", "page_number"])
    merge_delta(
        spark,
        silver_metrics_rejected,
        f"{prefix}.silver_metrics_rejected",
        ["report_key", "metric_code", "financial_year_label"],
    )

    # 3. Gold: verified metrics, quality results, extraction accuracy over time
    gold_metrics = build_gold_verified_metrics(silver_metrics_valid)
    gold_quality = build_gold_quality_results(
        silver_pages_valid, silver_pages_rejected, silver_metrics_valid, silver_metrics_rejected, run_id
    )
    gold_accuracy = build_gold_extraction_accuracy(raw_eval)

    merge_delta(
        spark,
        gold_metrics,
        f"{prefix}.gold_verified_metrics",
        ["report_key", "metric_code", "reporting_basis"],
    )
    if not spark.catalog.tableExists(f"{prefix}.gold_quality_results"):
        gold_quality.write.format("delta").mode("overwrite").saveAsTable(f"{prefix}.gold_quality_results")
    else:
        gold_quality.createOrReplaceTempView("_src_quality")
        spark.sql(
            f"""
            MERGE INTO {prefix}.gold_quality_results AS t
            USING _src_quality AS s
            ON t.dataset = s.dataset AND t.valid_count = s.valid_count AND t.rejected_count = s.rejected_count
            WHEN NOT MATCHED THEN INSERT *
            """
        )
    if not spark.catalog.tableExists(f"{prefix}.gold_extraction_accuracy"):
        gold_accuracy.write.format("delta").mode("overwrite").saveAsTable(f"{prefix}.gold_extraction_accuracy")
    else:
        gold_accuracy.createOrReplaceTempView("_src_eval")
        spark.sql(
            f"""
            MERGE INTO {prefix}.gold_extraction_accuracy AS t
            USING _src_eval AS s
            ON t.run_tag = s.run_tag
            WHEN NOT MATCHED THEN INSERT *
            """
        )


if __name__ == "__main__":
    main()

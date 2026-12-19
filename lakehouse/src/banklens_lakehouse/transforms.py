"""Plain PySpark transformation functions for Bronze, Silver, and Gold layers.

All functions operate on Spark DataFrames so they can be unit-tested locally in CI
and executed serverlessly on Databricks Free Edition.
"""
from __future__ import annotations

from pyspark.sql import DataFrame, Window
from pyspark.sql import functions as F
from pyspark.sql.types import DecimalType, IntegerType


def add_bronze_metadata(df: DataFrame, hash_cols: list[str], load_ts: str | None = None) -> DataFrame:
    """Attach deterministic source_hash and loaded_at timestamp without mutating raw fields."""
    ts_expr = F.to_timestamp(F.lit(load_ts)) if load_ts else F.current_timestamp()
    concat_expr = F.concat_ws("|", *[F.coalesce(F.col(c).cast("string"), F.lit("")) for c in hash_cols])
    return df.withColumn("source_hash", F.sha2(concat_expr, 256)).withColumn("loaded_at", ts_expr)


def transform_silver_pages(bronze_pages: DataFrame) -> tuple[DataFrame, DataFrame]:
    """Type, deduplicate, and quality-check report pages; return (valid_df, rejected_df)."""
    typed = (
        bronze_pages.withColumn("page_number_int", F.col("page_number").cast(IntegerType()))
        .withColumn("char_count_int", F.coalesce(F.col("char_count").cast(IntegerType()), F.lit(0)))
        .withColumn("text_trimmed", F.trim(F.coalesce(F.col("text_content"), F.lit(""))))
    )

    reason = (
        F.when(F.col("report_key").isNull() | (F.trim(F.col("report_key")) == ""), F.lit("missing_report_key"))
        .when(F.col("page_number_int").isNull() | (F.col("page_number_int") <= 0), F.lit("invalid_page_number"))
        .when(F.col("text_trimmed") == "", F.lit("empty_text_content"))
        .otherwise(F.lit(None))
    )

    checked = typed.withColumn("rejection_reason", reason)
    rejected = checked.filter(F.col("rejection_reason").isNotNull()).select(
        "report_key", "page_number", "source_hash", "loaded_at", "rejection_reason"
    )

    valid_raw = (
        checked.filter(F.col("rejection_reason").isNull())
        .drop("page_number", "char_count", "rejection_reason", "text_trimmed")
        .withColumnRenamed("page_number_int", "page_number")
        .withColumnRenamed("char_count_int", "char_count")
    )

    w = Window.partitionBy("report_key", "page_number").orderBy(F.col("loaded_at").desc(), F.col("source_hash").desc())
    deduped = valid_raw.withColumn("_rn", F.row_number().over(w)).filter(F.col("_rn") == 1).drop("_rn")
    return deduped, rejected


def transform_silver_metrics(bronze_metrics: DataFrame) -> tuple[DataFrame, DataFrame]:
    """Type, deduplicate, and quality-check exported metrics; return (valid_df, rejected_df)."""
    typed = (
        bronze_metrics.withColumn("value_dec", F.col("value_numeric").cast(DecimalType(22, 4)))
        .withColumn("period_start_dt", F.to_date(F.col("period_start")))
        .withColumn("period_end_dt", F.to_date(F.col("period_end")))
    )

    reason = (
        F.when(F.col("is_public").isNotNull() & (~F.col("is_public").cast("boolean")), F.lit("non_public_report"))
        .when(F.col("verification_status") != F.lit("verified"), F.lit("unverified_metric"))
        .when(F.col("value_dec").isNull(), F.lit("invalid_numeric_value"))
        .when(F.col("currency_code").isNull() | (F.length(F.trim(F.col("currency_code"))) != 3), F.lit("invalid_currency_code"))
        .when(F.col("reporting_basis").isNull() | (~F.col("reporting_basis").isin("bank_only", "consolidated")), F.lit("invalid_reporting_basis"))
        .when(F.col("unit_scale").isNull() | (F.col("unit_scale") == F.lit("unknown")), F.lit("unknown_unit_scale"))
        .otherwise(F.lit(None))
    )

    checked = typed.withColumn("rejection_reason", reason)
    rejected = checked.filter(F.col("rejection_reason").isNotNull()).select(
        "report_key", "bank_slug", "metric_code", "financial_year_label", "source_hash", "loaded_at", "rejection_reason"
    )

    valid_raw = (
        checked.filter(F.col("rejection_reason").isNull())
        .drop("value_numeric", "period_start", "period_end", "rejection_reason")
        .withColumnRenamed("value_dec", "value_numeric")
        .withColumnRenamed("period_start_dt", "period_start")
        .withColumnRenamed("period_end_dt", "period_end")
    )

    w = Window.partitionBy("report_key", "metric_code", "figure_nature", "reporting_basis").orderBy(
        F.col("loaded_at").desc(), F.col("source_hash").desc()
    )
    deduped = valid_raw.withColumn("_rn", F.row_number().over(w)).filter(F.col("_rn") == 1).drop("_rn")
    return deduped, rejected


def build_gold_verified_metrics(silver_metrics: DataFrame) -> DataFrame:
    """Build Gold verified metrics by bank & year with explicit currency/basis comparability warnings."""
    verified = silver_metrics.filter(F.col("verification_status") == F.lit("verified"))
    return verified.select(
        "bank_slug",
        "bank_name",
        "report_key",
        "financial_year_label",
        "metric_code",
        "metric_name",
        "value_numeric",
        "currency_code",
        "unit_scale",
        "reporting_basis",
        "source_page_number",
        F.concat_ws(" / ", F.col("currency_code"), F.col("reporting_basis")).alias("comparability_group"),
        F.lit("Do not sum or average across different currency_code or reporting_basis values.").alias(
            "comparability_warning"
        ),
        "verified_at",
        "source_hash",
    )


def build_gold_quality_results(
    pages_valid: DataFrame,
    pages_rejected: DataFrame,
    metrics_valid: DataFrame,
    metrics_rejected: DataFrame,
    run_id: str,
) -> DataFrame:
    """Summarize Silver data-quality pass/reject counts for Gold monitoring."""
    spark = pages_valid.sparkSession
    rows = [
        (run_id, "silver_report_pages", pages_valid.count(), pages_rejected.count()),
        (run_id, "silver_financial_metrics", metrics_valid.count(), metrics_rejected.count()),
    ]
    df = spark.createDataFrame(rows, ["run_id", "dataset", "valid_count", "rejected_count"])
    total = F.col("valid_count") + F.col("rejected_count")
    return df.withColumn(
        "pass_rate",
        F.when(total > 0, F.round(F.col("valid_count") / total, 4)).otherwise(F.lit(1.0)),
    ).withColumn("measured_at", F.current_timestamp())


def build_gold_extraction_accuracy(bronze_eval: DataFrame) -> DataFrame:
    """Build Gold extraction accuracy over time from Phase 3 evaluation snapshots."""
    return bronze_eval.select(
        F.col("tag").alias("run_tag"),
        F.to_timestamp(F.col("evaluated_at")).alias("evaluated_at"),
        F.col("sample_size").cast(IntegerType()).alias("sample_size"),
        F.col("value_accuracy").cast("double").alias("value_accuracy"),
        F.col("scale_accuracy").cast("double").alias("scale_accuracy"),
        F.col("page_accuracy").cast("double").alias("page_accuracy"),
        F.col("exact_accuracy").cast("double").alias("exact_accuracy"),
    )

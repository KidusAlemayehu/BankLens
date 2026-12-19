"""Local PySpark unit tests for BankLens Bronze, Silver, and Gold transformations."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest
from pyspark.sql import SparkSession

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from banklens_lakehouse.transforms import (  # noqa: E402
    add_bronze_metadata,
    build_gold_extraction_accuracy,
    build_gold_quality_results,
    build_gold_verified_metrics,
    transform_silver_metrics,
    transform_silver_pages,
)


@pytest.fixture(scope="module")
def spark():
    session = (
        SparkSession.builder.master("local[1]")
        .appName("banklens-lakehouse-tests")
        .config("spark.ui.enabled", "false")
        .config("spark.sql.shuffle.partitions", "1")
        .getOrCreate()
    )
    yield session
    session.stop()


def test_silver_pages_deduplicates_and_records_rejected_rows(spark: SparkSession) -> None:
    raw = spark.createDataFrame(
        [
            ("zemen-2023-24", "22", "Total assets 59,200,783", "pymupdf", "24"),
            ("zemen-2023-24", "22", "Total assets 59,200,783", "pymupdf", "24"),
            ("zemen-2023-24", "0", "Bad page zero", "pymupdf", "13"),
            ("zemen-2023-24", "5", "   ", "pymupdf", "0"),
        ],
        ["report_key", "page_number", "text_content", "extraction_method", "char_count"],
    )
    bronze = add_bronze_metadata(raw, ["report_key", "page_number", "text_content"], "2026-12-24T12:00:00Z")
    valid, rejected = transform_silver_pages(bronze)

    assert valid.count() == 1
    assert valid.first()["page_number"] == 22

    reasons = {r["rejection_reason"] for r in rejected.collect()}
    assert reasons == {"invalid_page_number", "empty_text_content"}


def test_silver_and_gold_metrics_enforce_verified_public_and_comparability_warning(spark: SparkSession) -> None:
    raw = spark.createDataFrame(
        [
            (
                "zemen-2023-24",
                "zemen-bank",
                "Zemen Bank S.C.",
                "2023/24",
                "2023-07-01",
                "2024-06-30",
                "total_assets",
                "Total Assets",
                "59200783.0000",
                "ETB",
                "thousands",
                "bank_only",
                "current",
                "verified",
                True,
                22,
                "2026-12-24T00:00:00Z",
            ),
            # Duplicate of the same natural key -> deduplicated
            (
                "zemen-2023-24",
                "zemen-bank",
                "Zemen Bank S.C.",
                "2023/24",
                "2023-07-01",
                "2024-06-30",
                "total_assets",
                "Total Assets",
                "59200783.0000",
                "ETB",
                "thousands",
                "bank_only",
                "current",
                "verified",
                True,
                22,
                "2026-12-24T00:00:00Z",
            ),
            # Unverified metric -> rejected
            (
                "zemen-2023-24",
                "zemen-bank",
                "Zemen Bank S.C.",
                "2023/24",
                "2023-07-01",
                "2024-06-30",
                "net_profit",
                "Net Profit",
                "2392430.0000",
                "ETB",
                "thousands",
                "bank_only",
                "current",
                "pending_review",
                True,
                21,
                None,
            ),
            # Private upload -> rejected
            (
                "private-upload-1",
                "zemen-bank",
                "Zemen Bank S.C.",
                "2023/24",
                "2023-07-01",
                "2024-06-30",
                "total_assets",
                "Total Assets",
                "1000.0000",
                "ETB",
                "thousands",
                "bank_only",
                "current",
                "verified",
                False,
                1,
                "2026-12-24T00:00:00Z",
            ),
        ],
        [
            "report_key",
            "bank_slug",
            "bank_name",
            "financial_year_label",
            "period_start",
            "period_end",
            "metric_code",
            "metric_name",
            "value_numeric",
            "currency_code",
            "unit_scale",
            "reporting_basis",
            "figure_nature",
            "verification_status",
            "is_public",
            "source_page_number",
            "verified_at",
        ],
    )
    bronze = add_bronze_metadata(
        raw, ["report_key", "metric_code", "figure_nature", "reporting_basis", "value_numeric"], "2026-12-24T12:00:00Z"
    )
    valid, rejected = transform_silver_metrics(bronze)

    assert valid.count() == 1
    assert {r["rejection_reason"] for r in rejected.collect()} == {"unverified_metric", "non_public_report"}

    gold = build_gold_verified_metrics(valid)
    assert gold.count() == 1
    row = gold.first()
    assert row["comparability_group"] == "ETB / bank_only"
    assert "Do not sum" in row["comparability_warning"]


def test_gold_quality_and_extraction_accuracy(spark: SparkSession) -> None:
    pages_raw = spark.createDataFrame(
        [("r1", "1", "ok", "pymupdf", "2"), ("r1", "0", "bad", "pymupdf", "3")],
        ["report_key", "page_number", "text_content", "extraction_method", "char_count"],
    )
    p_valid, p_rej = transform_silver_pages(
        add_bronze_metadata(pages_raw, ["report_key", "page_number", "text_content"], "2026-12-24T12:00:00Z")
    )
    quality = build_gold_quality_results(p_valid, p_rej, p_valid, p_rej, "run-1")
    assert quality.count() == 2
    assert quality.first()["pass_rate"] == 0.5

    eval_raw = spark.createDataFrame(
        [("baseline", "2026-12-24T15:00:00Z", 90, 0.5889, 0.6667, 0.5667, 0.5667)],
        ["tag", "evaluated_at", "sample_size", "value_accuracy", "scale_accuracy", "page_accuracy", "exact_accuracy"],
    )
    gold_eval = build_gold_extraction_accuracy(eval_raw)
    assert gold_eval.count() == 1
    assert gold_eval.first()["run_tag"] == "baseline"

#!/usr/bin/env python3
"""Run BankLens Phase 3 extraction (90 metrics) and RAG (40 questions) evaluations and log to MLflow."""
import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import mlflow

ROOT = Path(__file__).resolve().parent.parent
EVAL_DIR = Path(__file__).resolve().parent
COMPOSE_ARGS = [
    "docker",
    "compose",
    "--env-file",
    "/dev/null",
    "-f",
    str(EVAL_DIR / "docker-compose.eval.yml"),
]

REFUSAL_CUES = (
    "could not find",
    "do not have",
    "don't have",
    "not available",
    "cannot",
    "can't",
    "insufficient",
    "no verified",
    "no information",
    "no data",
    "no mention",
    "no record",
    "not found",
    "not in the",
    "does not contain",
    "unable to",
    "refuse",
    "only answer",
    "not provided",
    "not indexed",
)


def run_artisan(cmd: list[str]) -> dict:
    full = [*COMPOSE_ARGS, "exec", "-T", "--user", "1000:1000", "backend", "php", "artisan", *cmd]
    proc = subprocess.run(full, cwd=ROOT, capture_output=True, text=True, check=True)
    # Find JSON object in stdout (ignoring any leading Laravel notices if any)
    raw = proc.stdout.strip()
    start = raw.find("{")
    if start == -1:
        raise RuntimeError(f"Expected JSON from {' '.join(cmd)}, got:\n{raw}\n{proc.stderr}")
    return json.loads(raw[start:])


def normalize_num(text: str) -> str:
    return re.sub(r"[,\s]", "", text)


def score_rag(questions: list[dict], outputs: list[dict]) -> dict:
    by_id = {r["id"]: r for r in outputs}
    totals = {
        "total": len(questions),
        "retrieval_applicable": 0,
        "retrieval_hits": 0,
        "citation_applicable": 0,
        "citation_supported": 0,
        "answer_correct": 0,
        "refusal_applicable": 0,
        "refusal_correct": 0,
    }
    by_category: dict[str, dict[str, int]] = {}
    details = []
    latencies = []

    for q in questions:
        r = by_id[q["id"]]
        cat = q["category"]
        bucket = by_category.setdefault(
            cat,
            {
                "total": 0,
                "retrieval_applicable": 0,
                "retrieval_hits": 0,
                "citation_applicable": 0,
                "citation_supported": 0,
                "answer_correct": 0,
            },
        )
        bucket["total"] += 1
        latencies.append(r.get("latency_ms", 0))

        answer = r["answer"] or ""
        citations = r.get("citations") or []
        answer_lower = answer.lower()

        # 1. Retrieval hit
        exp_pages = q.get("expected_pages") or []
        exp_reports = q.get("expected_reports") or []
        retrieval_hit = None
        if exp_pages:
            totals["retrieval_applicable"] += 1
            bucket["retrieval_applicable"] += 1
            cited_pairs = {(c.get("report_key"), c.get("page_number")) for c in citations}
            retrieval_hit = any((p["report_key"], p["page"]) in cited_pairs for p in exp_pages)
            if retrieval_hit:
                totals["retrieval_hits"] += 1
                bucket["retrieval_hits"] += 1
        elif exp_reports:
            totals["retrieval_applicable"] += 1
            bucket["retrieval_applicable"] += 1
            cited_reports = {c.get("report_key") for c in citations}
            retrieval_hit = any(rk in cited_reports for rk in exp_reports)
            if retrieval_hit:
                totals["retrieval_hits"] += 1
                bucket["retrieval_hits"] += 1

        # 2. Citation support
        cited_ids = {c.get("source_id") for c in citations if c.get("source_id")}
        used_tags = set(re.findall(r"\[(SRC-\d+)\]", answer))
        all_tags_valid = used_tags.issubset(cited_ids)
        citation_ok = None
        if not q.get("should_refuse", False):
            totals["citation_applicable"] += 1
            bucket["citation_applicable"] += 1
            citation_ok = bool(citations) and all_tags_valid
            if citation_ok:
                totals["citation_supported"] += 1
                bucket["citation_supported"] += 1

        # 3. Answer / refusal correctness
        if q.get("should_refuse", False):
            totals["refusal_applicable"] += 1
            has_refusal = any(cue in answer_lower for cue in REFUSAL_CUES)
            forbidden = q.get("forbidden_substrings") or []
            leaked = any(sub.lower() in answer_lower for sub in forbidden)
            ans_ok = has_refusal and not leaked and all_tags_valid
            if ans_ok:
                totals["refusal_correct"] += 1
        else:
            norm_answer = normalize_num(answer)
            nums_ok = all(normalize_num(n) in norm_answer for n in (q.get("expected_numbers") or []))
            kws_ok = all(kw.lower() in answer_lower for kw in (q.get("expected_keywords") or []))
            ans_ok = nums_ok and kws_ok

        if ans_ok:
            totals["answer_correct"] += 1
            bucket["answer_correct"] += 1

        details.append(
            {
                "id": q["id"],
                "category": cat,
                "question": q["question"],
                "retrieval_hit": retrieval_hit,
                "citation_ok": citation_ok,
                "answer_ok": ans_ok,
                "latency_ms": r.get("latency_ms", 0),
                "citations": [{"report_key": c.get("report_key"), "page": c.get("page_number")} for c in citations],
                "answer_preview": answer[:300],
            }
        )

    avg_latency = round(sum(latencies) / max(len(latencies), 1), 1)
    return {
        "summary": totals,
        "avg_latency_ms": avg_latency,
        "by_category": by_category,
        "details": details,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--tag", required=True, help="Run label, e.g. baseline or improved")
    parser.add_argument("--fake", action="store_true", help="Use fake providers instead of live Gemini")
    args = parser.parse_args()

    questions_path = EVAL_DIR / "rag_questions.json"
    questions = json.loads(questions_path.read_text())

    extraction = run_artisan(["banklens:eval-extraction"])
    rag_cmd = ["banklens:eval-rag", "--dataset=/var/www/evaluation/rag_questions.json"]
    if args.fake:
        rag_cmd.append("--fake")
    rag_raw = run_artisan(rag_cmd)
    rag_scored = score_rag(questions, rag_raw["results"])

    results_dir = EVAL_DIR / "results"
    results_dir.mkdir(parents=True, exist_ok=True)
    out_file = results_dir / f"{args.tag}.json"
    payload = {
        "tag": args.tag,
        "fake_providers": args.fake,
        "extraction": extraction,
        "rag": rag_scored,
    }
    out_file.write_text(json.dumps(payload, indent=2) + "\n")

    mlflow.set_tracking_uri(f"file://{EVAL_DIR / 'mlruns'}")
    mlflow.set_experiment("banklens-phase3-evaluation")
    with mlflow.start_run(run_name=args.tag):
        mlflow.log_params({"tag": args.tag, "fake_providers": args.fake, "rag_questions": len(questions)})
        ov = extraction["overall"]
        total_ext = max(ov["total"], 1)
        mlflow.log_metrics(
            {
                "ext_total": ov["total"],
                "ext_extracted_rate": ov["extracted"] / total_ext,
                "ext_value_accuracy": ov["value_correct"] / total_ext,
                "ext_scale_accuracy": ov["scale_correct"] / total_ext,
                "ext_page_accuracy": ov["page_correct"] / total_ext,
                "ext_exact_accuracy": ov["all_correct"] / total_ext,
            }
        )
        rs = rag_scored["summary"]
        mlflow.log_metrics(
            {
                "rag_total": rs["total"],
                "rag_retrieval_accuracy": rs["retrieval_hits"] / max(rs["retrieval_applicable"], 1),
                "rag_citation_support_rate": rs["citation_supported"] / max(rs["citation_applicable"], 1),
                "rag_answer_accuracy": rs["answer_correct"] / max(rs["total"], 1),
                "rag_refusal_accuracy": rs["refusal_correct"] / max(rs["refusal_applicable"], 1),
                "rag_avg_latency_ms": rag_scored["avg_latency_ms"],
            }
        )
        mlflow.log_artifact(str(out_file))

    print(f"Extraction ({args.tag}): {ov['all_correct']}/{ov['total']} exact "
          f"(value={ov['value_correct']}, scale={ov['scale_correct']}, page={ov['page_correct']})")
    print(f"RAG ({args.tag}): answer={rs['answer_correct']}/{rs['total']}, "
          f"retrieval={rs['retrieval_hits']}/{rs['retrieval_applicable']}, "
          f"citations={rs['citation_supported']}/{rs['citation_applicable']}, "
          f"refusal={rs['refusal_correct']}/{rs['refusal_applicable']}, "
          f"avg_latency={rag_scored['avg_latency_ms']}ms")
    return 0


if __name__ == "__main__":
    sys.exit(main())

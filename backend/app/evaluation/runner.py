"""
Reproducible AI Evaluation Benchmark Runner (Step 9).
Executes labeled benchmark datasets through TruthLens verification engines,
computes scikit-learn metrics, persists evaluation runs, and exports CSV/JSON dossiers.
"""

import os
import json
import uuid
import time
import asyncio
from io import StringIO
import csv
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session

from app.config import settings
from app.db.session import SessionLocal
from app.db.models import EvaluationRunModel
from app.schemas.analysis import InputType
from app.schemas.evaluation import (
    EvaluationResultItem,
    EvaluationRunDetail,
    EvaluationRunSummary,
)
from app.services.text_analysis import extract_claims
from app.services.news_search import retrieve_evidence_for_claims
from app.services.claim_verifier import verify_claim_pipeline
from app.evaluation.metrics import (
    calculate_classification_metrics,
    calculate_evidence_quality_metrics,
    calculate_brier_score_and_uncertainty,
    calculate_modality_metrics,
    normalize_verdict_label,
)

# Concurrency lock to prevent simultaneous heavy evaluation runs
_EVALUATION_LOCK = asyncio.Lock()

DEFAULT_DATASET_PATH = os.path.join(
    os.path.dirname(__file__), "data", "benchmark_dataset.json"
)


def load_benchmark_dataset(dataset_path: Optional[str] = None) -> Dict[str, Any]:
    """Loads and validates the labeled ground-truth benchmark dataset."""
    path = dataset_path or DEFAULT_DATASET_PATH
    if not os.path.exists(path):
        raise FileNotFoundError(f"Benchmark dataset not found at path: {path}")

    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)

    if "items" not in data or not isinstance(data["items"], list):
        raise ValueError("Invalid benchmark dataset: missing 'items' array")

    return data


async def evaluate_single_item(
    item: Dict[str, Any],
    mode: str = "offline",
) -> EvaluationResultItem:
    """
    Submits a single labeled test case through the verification engine.
    Handles exceptions gracefully to prevent runner crashes on malformed inputs.
    """
    item_id = item.get("id", "UNKNOWN")
    claim_text = item.get("claim", "").strip()
    ref_label = item.get("reference_label", "unverified")
    input_type_str = item.get("input_type", "claim").lower()
    topic = item.get("topic", "General")
    is_unverifiable = item.get("unverifiable", False)

    start_t = time.perf_counter()

    try:
        # 1. Claim extraction and checkability assessment
        claims = extract_claims(claim_text)

        # 2. Evidence retrieval
        evidence = await retrieve_evidence_for_claims(claims)

        # 3. Full claim verification pipeline
        input_type = InputType.URL if input_type_str == "url" else InputType.CLAIM
        pipeline_res = await verify_claim_pipeline(
            raw_query=claim_text,
            input_type=input_type,
            claims=claims,
            evidence=evidence,
            start_time_utc=datetime.now(timezone.utc),
        )

        pred_verdict = pipeline_res.verdict.value if hasattr(pipeline_res.verdict, "value") else str(pipeline_res.verdict)
        verdict_label = pipeline_res.verdict_label
        conf_score = pipeline_res.confidence_score
        evidence_items = (
            (pipeline_res.supporting_evidence or [])
            + (pipeline_res.contradicting_evidence or [])
            + (pipeline_res.contextual_evidence or [])
        )
        citations = [e.url for e in evidence_items if getattr(e, "url", None)]
        ev_count = len(evidence_items)

        is_abstention = normalize_verdict_label(pred_verdict) == "unverified"
        is_unverifiable_handled = is_unverifiable and is_abstention

        # Evaluate correctness based on 4-class normalized alignment
        if is_unverifiable:
            is_correct = is_abstention
        else:
            is_correct = normalize_verdict_label(pred_verdict) == normalize_verdict_label(ref_label)

        duration_ms = round((time.perf_counter() - start_t) * 1000, 2)

        return EvaluationResultItem(
            item_id=item_id,
            claim=claim_text,
            reference_label=ref_label,
            predicted_verdict=pred_verdict,
            verdict_label=verdict_label,
            confidence_score=conf_score,
            is_correct=is_correct,
            is_abstention=is_abstention,
            is_unverifiable_handled=is_unverifiable_handled,
            input_type=input_type_str,
            topic=topic,
            evidence_count=ev_count,
            citations=citations,
            duration_ms=duration_ms,
            status="success",
            error_message=None,
        )

    except Exception as exc:
        duration_ms = round((time.perf_counter() - start_t) * 1000, 2)
        return EvaluationResultItem(
            item_id=item_id,
            claim=claim_text,
            reference_label=ref_label,
            predicted_verdict="unverified",
            verdict_label="Processing Error",
            confidence_score=None,
            is_correct=False,
            is_abstention=True,
            is_unverifiable_handled=False,
            input_type=input_type_str,
            topic=topic,
            evidence_count=0,
            citations=[],
            duration_ms=duration_ms,
            status="failed",
            error_message=str(exc),
        )


async def execute_evaluation_benchmark(
    mode: str = "offline",
    dataset_path: Optional[str] = None,
    run_id: Optional[str] = None,
    limit: Optional[int] = None,
    db: Optional[Session] = None,
) -> EvaluationRunDetail:
    """
    Main evaluation runner entry point.
    Executes the entire labeled benchmark, calculates scikit-learn metrics,
    persists results to the database, and returns fully-typed EvaluationRunDetail.
    """
    async with _EVALUATION_LOCK:
        start_wall_time = time.time()
        dataset = load_benchmark_dataset(dataset_path)
        items = dataset.get("items", [])
        if limit is not None and limit > 0:
            items = items[:limit]

        actual_run_id = run_id or f"eval_run_{int(time.time())}_{uuid.uuid4().hex[:8]}"

        results: List[EvaluationResultItem] = []
        for item in items:
            res = await evaluate_single_item(item, mode=mode)
            results.append(res)

        total_examples = len(items)
        failed_count = sum(1 for r in results if r.status == "failed")
        evaluated_count = total_examples - failed_count
        skipped_count = 0

        # Ground truth and predictions
        y_true = [r.reference_label for r in results]
        y_pred = [r.predicted_verdict for r in results]

        # Calculate classification metrics
        acc, macro_p, macro_r, macro_f, per_class, cm = calculate_classification_metrics(y_true, y_pred)

        # Calculate evidence quality
        ev_quality = calculate_evidence_quality_metrics(results)

        # Calculate Brier calibration & uncertainty metrics
        brier, abstention_rate, insufficient_rate, high_conf_err = calculate_brier_score_and_uncertainty(results)

        # Calculate modality metrics
        modality_dict = calculate_modality_metrics(results)

        coverage = round(evaluated_count / total_examples, 4) if total_examples > 0 else 0.0
        total_duration = round(time.time() - start_wall_time, 2)

        config_metadata = {
            "mode": mode,
            "search_provider": settings.SEARCH_PROVIDER,
            "embedding_model": settings.EMBEDDING_MODEL_NAME,
            "spacy_model": settings.SPACY_MODEL_NAME,
            "version": settings.VERSION,
            "environment": settings.ENVIRONMENT,
        }

        created_iso = datetime.now(timezone.utc).isoformat()

        # Database persistence
        should_close_db = False
        active_db = db
        if active_db is None:
            active_db = SessionLocal()
            should_close_db = True

        try:
            db_record = EvaluationRunModel(
                id=actual_run_id,
                mode=mode,
                dataset_name=dataset.get("dataset_name", "TruthLens-Benchmark-Gold"),
                dataset_version=dataset.get("version", "1.0.0"),
                total_examples=total_examples,
                evaluated_count=evaluated_count,
                skipped_count=skipped_count,
                failed_count=failed_count,
                accuracy=acc,
                macro_f1=macro_f,
                macro_precision=macro_p,
                macro_recall=macro_r,
                coverage=coverage,
                abstention_rate=abstention_rate,
                insufficient_evidence_rate=insufficient_rate,
                high_confidence_error_rate=high_conf_err,
                brier_score=brier,
                per_class_metrics={k: v.model_dump() for k, v in per_class.items()},
                confusion_matrix=cm.model_dump(),
                evidence_quality_metrics=ev_quality.model_dump(),
                modality_metrics={k: v.model_dump() for k, v in modality_dict.items()},
                results=[r.model_dump() for r in results],
                config_metadata=config_metadata,
                duration_seconds=total_duration,
                created_at=datetime.now(timezone.utc),
            )
            try:
                EvaluationRunModel.__table__.create(bind=active_db.get_bind(), checkfirst=True)
            except Exception:
                pass
            active_db.add(db_record)
            active_db.commit()
            active_db.refresh(db_record)
        finally:
            if should_close_db and active_db:
                active_db.close()

        return EvaluationRunDetail(
            id=actual_run_id,
            mode=mode,
            dataset_name=dataset.get("dataset_name", "TruthLens-Benchmark-Gold"),
            dataset_version=dataset.get("version", "1.0.0"),
            total_examples=total_examples,
            evaluated_count=evaluated_count,
            skipped_count=skipped_count,
            failed_count=failed_count,
            accuracy=acc,
            macro_f1=macro_f,
            macro_precision=macro_p,
            macro_recall=macro_r,
            coverage=coverage,
            abstention_rate=abstention_rate,
            insufficient_evidence_rate=insufficient_rate,
            high_confidence_error_rate=high_conf_err,
            brier_score=brier,
            per_class_metrics=per_class,
            confusion_matrix=cm,
            evidence_quality_metrics=ev_quality,
            modality_metrics=modality_dict,
            results=results,
            config_metadata=config_metadata,
            duration_seconds=total_duration,
            created_at=created_iso,
        )


def export_run_to_csv(run_detail: EvaluationRunDetail) -> str:
    """Exports per-item evaluation predictions and metadata to standard CSV format."""
    output = StringIO()
    writer = csv.writer(output)

    # Header
    writer.writerow([
        "item_id",
        "claim",
        "reference_label",
        "predicted_verdict",
        "verdict_label",
        "confidence_score",
        "is_correct",
        "is_abstention",
        "input_type",
        "topic",
        "evidence_count",
        "duration_ms",
        "status",
        "error_message",
    ])

    for r in run_detail.results:
        writer.writerow([
            r.item_id,
            r.claim,
            r.reference_label,
            r.predicted_verdict,
            r.verdict_label,
            r.confidence_score or "",
            r.is_correct,
            r.is_abstention,
            r.input_type,
            r.topic,
            r.evidence_count,
            r.duration_ms,
            r.status,
            r.error_message or "",
        ])

    return output.getvalue()


def export_run_to_json(run_detail: EvaluationRunDetail) -> str:
    """Exports full evaluation run dossier to structured JSON format."""
    return run_detail.model_dump_json(indent=2)

"""
AI Evaluation and Accuracy Benchmarking Endpoints (Step 9).
Provides endpoints to trigger evaluation runs, inspect classification metrics & confusion matrices,
export CSV/JSON dossiers, and execute run-to-run regression comparisons.
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.db.session import get_db
from app.db.models import EvaluationRunModel
from app.schemas.evaluation import (
    EvaluationRunSummary,
    EvaluationRunDetail,
    EvaluationResultItem,
    RunComparisonReport,
    ConfusionMatrixData,
    PerClassMetric,
    EvidenceQualityEvaluation,
    ModalityEvaluation,
)
from app.evaluation.runner import (
    execute_evaluation_benchmark,
    export_run_to_csv,
    export_run_to_json,
)
from app.evaluation.comparator import compare_evaluation_runs

router = APIRouter()


class TriggerEvaluationRequest(BaseModel):
    """Request payload to initiate a benchmark evaluation run."""
    mode: str = "offline"  # "offline" or "live"
    dataset_path: Optional[str] = None


def _model_to_detail(rec: EvaluationRunModel) -> EvaluationRunDetail:
    """Helper to deserialize SQLAlchemy EvaluationRunModel into EvaluationRunDetail schema."""
    per_class = {
        k: PerClassMetric(**v) for k, v in (rec.per_class_metrics or {}).items()
    }
    cm = ConfusionMatrixData(**(rec.confusion_matrix or {"labels": [], "matrix": []}))
    ev_q = EvidenceQualityEvaluation(**(rec.evidence_quality_metrics or {
        "total_citations_evaluated": 0,
        "valid_citation_url_rate": 1.0,
        "citation_hallucination_rate": 0.0,
        "multi_source_corroboration_rate": 0.0,
        "syndication_detection_rate": 0.0,
        "average_sources_per_claim": 0.0,
        "evidence_assessment_average": 0.0,
    }))
    modality = {
        k: ModalityEvaluation(**v) for k, v in (rec.modality_metrics or {}).items()
    }
    results = [EvaluationResultItem(**r) for r in (rec.results or [])]

    return EvaluationRunDetail(
        id=rec.id,
        mode=rec.mode,
        dataset_name=rec.dataset_name,
        dataset_version=rec.dataset_version,
        total_examples=rec.total_examples,
        evaluated_count=rec.evaluated_count,
        skipped_count=rec.skipped_count,
        failed_count=rec.failed_count,
        accuracy=rec.accuracy,
        macro_f1=rec.macro_f1,
        macro_precision=rec.macro_precision,
        macro_recall=rec.macro_recall,
        coverage=rec.coverage or 0.0,
        abstention_rate=rec.abstention_rate or 0.0,
        insufficient_evidence_rate=rec.insufficient_evidence_rate or 0.0,
        high_confidence_error_rate=rec.high_confidence_error_rate or 0.0,
        brier_score=rec.brier_score,
        per_class_metrics=per_class,
        confusion_matrix=cm,
        evidence_quality_metrics=ev_q,
        modality_metrics=modality,
        results=results,
        config_metadata=rec.config_metadata or {},
        duration_seconds=rec.duration_seconds or 0.0,
        created_at=rec.created_at.isoformat() if rec.created_at else None,
    )


@router.post(
    "/evaluation/run",
    response_model=EvaluationRunDetail,
    summary="Trigger Benchmark Evaluation Run",
    description="Submits the labeled ground-truth benchmark dataset through the TruthLens verification engine.",
)
async def trigger_evaluation_run(
    mode: Optional[str] = Query(None, description="Execution mode: 'offline' or 'live'"),
    limit: Optional[int] = Query(None, ge=1, description="Optional limit of test cases to evaluate"),
    payload: Optional[TriggerEvaluationRequest] = None,
    db: Session = Depends(get_db),
) -> EvaluationRunDetail:
    """Executes a benchmark evaluation run in offline or live mode."""
    selected_mode = mode or (payload.mode if payload else "offline")
    dataset_path = payload.dataset_path if payload else None

    if selected_mode not in ("offline", "live"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mode must be either 'offline' or 'live'.",
        )

    try:
        run_detail = await execute_evaluation_benchmark(
            mode=selected_mode,
            dataset_path=dataset_path,
            limit=limit,
            db=db,
        )
        return run_detail
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Evaluation execution failed: {str(exc)}",
        )


@router.get(
    "/evaluation/runs",
    response_model=List[EvaluationRunSummary],
    summary="List Past Evaluation Runs",
    description="Returns summaries of all historical AI evaluation benchmark runs.",
)
def list_evaluation_runs(
    db: Session = Depends(get_db),
) -> List[EvaluationRunSummary]:
    """Retrieves all past evaluation runs ordered by creation date descending."""
    records = (
        db.query(EvaluationRunModel)
        .order_by(desc(EvaluationRunModel.created_at))
        .all()
    )
    return [
        EvaluationRunSummary(
            id=r.id,
            mode=r.mode,
            dataset_name=r.dataset_name,
            dataset_version=r.dataset_version,
            total_examples=r.total_examples,
            evaluated_count=r.evaluated_count,
            skipped_count=r.skipped_count,
            failed_count=r.failed_count,
            accuracy=r.accuracy,
            macro_f1=r.macro_f1,
            macro_precision=r.macro_precision,
            macro_recall=r.macro_recall,
            coverage=r.coverage or 0.0,
            abstention_rate=r.abstention_rate or 0.0,
            insufficient_evidence_rate=r.insufficient_evidence_rate or 0.0,
            high_confidence_error_rate=r.high_confidence_error_rate or 0.0,
            brier_score=r.brier_score,
            duration_seconds=r.duration_seconds or 0.0,
            created_at=r.created_at.isoformat() if r.created_at else None,
        )
        for r in records
    ]


@router.get(
    "/evaluation/runs/{run_id}",
    response_model=EvaluationRunDetail,
    summary="Get Evaluation Run Details",
    description="Retrieves comprehensive metrics, confusion matrix, and results for a specific evaluation run.",
)
def get_evaluation_run(
    run_id: str,
    db: Session = Depends(get_db),
) -> EvaluationRunDetail:
    """Retrieves detailed metrics and test item outcomes for a benchmark run."""
    record = (
        db.query(EvaluationRunModel)
        .filter(EvaluationRunModel.id == run_id)
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Evaluation run '{run_id}' not found.",
        )
    return _model_to_detail(record)


@router.get(
    "/evaluation/runs/{run_id}/results",
    response_model=List[EvaluationResultItem],
    summary="Filter Evaluation Item Results",
    description="Returns individual test item predictions for an evaluation run with multi-parameter filtering.",
)
def get_evaluation_run_results(
    run_id: str,
    topic: Optional[str] = Query(None, description="Filter by topic"),
    input_type: Optional[str] = Query(None, description="Filter by modality"),
    correct_only: Optional[bool] = Query(None, description="Filter only correct predictions"),
    failed_only: Optional[bool] = Query(None, description="Filter only failed executions"),
    db: Session = Depends(get_db),
) -> List[EvaluationResultItem]:
    """Filters results of a specific evaluation run."""
    record = (
        db.query(EvaluationRunModel)
        .filter(EvaluationRunModel.id == run_id)
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Evaluation run '{run_id}' not found.",
        )

    results = [EvaluationResultItem(**r) for r in (record.results or [])]

    if topic:
        results = [r for r in results if r.topic.lower() == topic.lower()]
    if input_type:
        results = [r for r in results if r.input_type.lower() == input_type.lower()]
    if correct_only is True:
        results = [r for r in results if r.is_correct]
    elif correct_only is False:
        results = [r for r in results if not r.is_correct]
    if failed_only is True:
        results = [r for r in results if r.status == "failed"]

    return results


@router.get(
    "/evaluation/runs/{run_id}/export",
    summary="Export Evaluation Dossier",
    description="Exports benchmark run predictions and metadata as structured JSON or CSV format.",
)
def export_evaluation_run(
    run_id: str,
    format: str = Query("json", pattern="^(json|csv)$", description="Export file format"),
    db: Session = Depends(get_db),
):
    """Exports benchmark run results as CSV or JSON download."""
    record = (
        db.query(EvaluationRunModel)
        .filter(EvaluationRunModel.id == run_id)
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Evaluation run '{run_id}' not found.",
        )

    detail = _model_to_detail(record)

    if format == "csv":
        csv_content = export_run_to_csv(detail)
        return Response(
            content=csv_content,
            media_type="text/csv",
            headers={
                "Content-Disposition": f'attachment; filename="TruthLens_Evaluation_{run_id}.csv"',
                "Cache-Control": "no-cache",
            },
        )
    else:
        json_content = export_run_to_json(detail)
        return Response(
            content=json_content,
            media_type="application/json",
            headers={
                "Content-Disposition": f'attachment; filename="TruthLens_Evaluation_{run_id}.json"',
                "Cache-Control": "no-cache",
            },
        )


@router.get(
    "/evaluation/compare",
    response_model=RunComparisonReport,
    summary="Compare Two Evaluation Runs",
    description="Performs side-by-side comparative analysis between two evaluation runs, highlighting metric deltas and regressions.",
)
def compare_evaluation_runs_endpoint(
    run_a: Optional[str] = Query(None, description="Baseline evaluation run ID"),
    run_b: Optional[str] = Query(None, description="Target evaluation run ID to compare against"),
    run_a_id: Optional[str] = Query(None, description="Alias for run_a"),
    run_b_id: Optional[str] = Query(None, description="Alias for run_b"),
    db: Session = Depends(get_db),
) -> RunComparisonReport:
    """Computes metric deltas, item-level regressions, and improvements between two runs."""
    target_a = run_a or run_a_id
    target_b = run_b or run_b_id
    if not target_a or not target_b:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Both run_a (or run_a_id) and run_b (or run_b_id) query parameters are required.",
        )

    rec_a = db.query(EvaluationRunModel).filter(EvaluationRunModel.id == target_a).first()
    if not rec_a:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Baseline evaluation run '{target_a}' not found.",
        )

    rec_b = db.query(EvaluationRunModel).filter(EvaluationRunModel.id == target_b).first()
    if not rec_b:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Target evaluation run '{target_b}' not found.",
        )

    detail_a = _model_to_detail(rec_a)
    detail_b = _model_to_detail(rec_b)

    return compare_evaluation_runs(detail_a, detail_b)

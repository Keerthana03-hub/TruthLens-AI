"""
Step 9 — AI Evaluation, Accuracy Metrics & Benchmarking Test Suite.
Validates:
- Benchmark dataset schema, labeling integrity, provenance, and multimodal coverage
- Classification metrics computation (accuracy, macro/per-class precision, recall, F1)
- Uncertainty calibration, Brier score, and abstention rate
- Evidence quality evaluation (valid citation rate, zero citation hallucination rate)
- Offline deterministic execution runner against real test claims
- Run-to-run comparative telemetry (metric deltas, improvement/regression tracking)
- Export serializers (JSON and CSV formats)
- FastAPI REST API endpoints (/api/evaluation/*)
"""

import json
import os
import asyncio
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.config import settings
from app.db.session import get_db, SessionLocal, init_db
from app.db.models import EvaluationRunModel
from app.schemas.evaluation import (
    EvaluationDatasetItem,
    EvaluationRunDetail,
    EvaluationResultItem,
)
from app.evaluation.metrics import (
    normalize_verdict_label,
    calculate_classification_metrics,
    calculate_evidence_quality_metrics,
    calculate_brier_score_and_uncertainty,
    calculate_modality_metrics,
    STANDARD_CLASSES,
)
from app.evaluation.runner import (
    load_benchmark_dataset,
    execute_evaluation_benchmark,
    export_run_to_json,
    export_run_to_csv,
)
from app.evaluation.comparator import compare_evaluation_runs

# Ensure DB schema and evaluation_runs table exist
init_db()

client = TestClient(app)


# ---------------------------------------------------------------------------
# 1. Dataset Integrity & Schema Tests
# ---------------------------------------------------------------------------

def test_benchmark_dataset_integrity():
    """Validates benchmark dataset structure, item count, and schema compliance."""
    data = load_benchmark_dataset()
    dataset = data["items"]
    assert len(dataset) >= 28, f"Expected at least 28 benchmark cases, found {len(dataset)}"

    valid_labels = {"supported", "misleading", "contradicted", "unverified"}
    valid_modalities = {"claim", "url", "image", "audio"}

    labels_found = set()
    modalities_found = set()
    unverifiable_count = 0

    for item in dataset:
        # Validate pydantic schema
        validated = EvaluationDatasetItem(**item)
        assert validated.id.startswith("TL-BENCH-") or validated.id.startswith("BENCH-")
        assert len(validated.claim.strip()) > 10
        assert validated.reference_label in valid_labels
        assert validated.input_type in valid_modalities
        assert len(validated.explanation.strip()) > 10

        # Validate reference sources are valid URLs
        for src in validated.reference_sources:
            assert src.startswith("http://") or src.startswith("https://")

        labels_found.add(validated.reference_label)
        modalities_found.add(validated.input_type)
        if validated.unverifiable:
            unverifiable_count += 1

    # Ensure all labels and modalities are represented
    assert labels_found == valid_labels, f"Missing labels: {valid_labels - labels_found}"
    assert "claim" in modalities_found
    assert "url" in modalities_found
    assert "image" in modalities_found
    assert "audio" in modalities_found
    assert unverifiable_count >= 3, "Expected at least 3 unverifiable / subjective benchmark items"


# ---------------------------------------------------------------------------
# 2. Metric Computation Math Tests
# ---------------------------------------------------------------------------

def test_classification_metrics_math():
    """Tests sklearn precision, recall, f1, and accuracy computations."""
    y_true = ["supported", "supported", "contradicted", "unverified"]
    y_pred = ["supported", "misleading", "contradicted", "unverified"]

    acc, macro_p, macro_r, macro_f, per_class, cm = calculate_classification_metrics(y_true, y_pred)

    assert acc == 0.75
    assert len(per_class) == 4

    # Supported class: 1 TP, 0 FP, 1 FN -> precision 1.0, recall 0.5, f1 ~0.667
    supp = per_class["supported"]
    assert supp.true_positives == 1
    assert supp.false_negatives == 1
    assert supp.precision == 1.0
    assert supp.recall == 0.5

    # Contradicted class: 1 TP, 0 FP, 0 FN -> precision 1.0, recall 1.0, f1 1.0
    contra = per_class["contradicted"]
    assert contra.true_positives == 1
    assert contra.f1_score == 1.0


def test_confusion_matrix_shape_and_counts():
    """Tests standardized confusion matrix structure and label mapping."""
    labels = ["supported", "misleading", "contradicted", "unverified"]
    y_true = ["supported", "supported", "contradicted"]
    y_pred = ["supported", "misleading", "contradicted"]

    _, _, _, _, _, cm = calculate_classification_metrics(y_true, y_pred, classes=labels)

    assert cm.labels == labels
    assert len(cm.matrix) == 4
    assert len(cm.matrix[0]) == 4

    # Row 0 (supported): 1 in column 0 (supported), 1 in column 1 (misleading)
    assert cm.matrix[0][0] == 1
    assert cm.matrix[0][1] == 1
    # Row 2 (contradicted): 1 in column 2 (contradicted)
    assert cm.matrix[2][2] == 1


def test_brier_score_calibration():
    """Tests Brier score computation for perfect vs imperfect probability outputs."""
    # Perfect confidence outputs: 100% confidence when correct
    results_perfect = [
        EvaluationResultItem(
            item_id="1", claim="C1", reference_label="supported", predicted_verdict="supported",
            verdict_label="Supported", confidence_score=100, is_correct=True, is_abstention=False,
            is_unverifiable_handled=False, input_type="claim", topic="T", evidence_count=2,
            citations=["https://nasa.gov"], duration_ms=10.0, status="success"
        ),
        EvaluationResultItem(
            item_id="2", claim="C2", reference_label="contradicted", predicted_verdict="contradicted",
            verdict_label="Contradicted", confidence_score=100, is_correct=True, is_abstention=False,
            is_unverifiable_handled=False, input_type="claim", topic="T", evidence_count=2,
            citations=["https://reuters.com"], duration_ms=10.0, status="success"
        ),
    ]
    bs_perfect, abst_rate, _, high_err = calculate_brier_score_and_uncertainty(results_perfect)
    assert bs_perfect == 0.0
    assert abst_rate == 0.0
    assert high_err == 0.0

    # Overconfident incorrect output: 100% confidence when wrong -> (1.0 - 0)^2 = 1.0
    results_wrong = [
        EvaluationResultItem(
            item_id="3", claim="C3", reference_label="supported", predicted_verdict="contradicted",
            verdict_label="Contradicted", confidence_score=100, is_correct=False, is_abstention=False,
            is_unverifiable_handled=False, input_type="claim", topic="T", evidence_count=1,
            citations=["https://who.int"], duration_ms=10.0, status="success"
        )
    ]
    bs_wrong, _, _, high_err_wrong = calculate_brier_score_and_uncertainty(results_wrong)
    assert bs_wrong == 1.0
    assert high_err_wrong == 1.0


def test_evidence_quality_metrics_computation():
    """Tests valid URL rate, hallucination rate, and multi-source corroboration metrics."""
    results_mock = [
        EvaluationResultItem(
            item_id="1", claim="C1", reference_label="supported", predicted_verdict="supported",
            verdict_label="Supported", confidence_score=90, is_correct=True, is_abstention=False,
            is_unverifiable_handled=False, input_type="claim", topic="T", evidence_count=2,
            citations=["https://reuters.com/news1", "https://apnews.com/news2"], duration_ms=10.0, status="success"
        ),
        EvaluationResultItem(
            item_id="2", claim="C2", reference_label="contradicted", predicted_verdict="contradicted",
            verdict_label="Contradicted", confidence_score=85, is_correct=True, is_abstention=False,
            is_unverifiable_handled=False, input_type="claim", topic="T", evidence_count=1,
            citations=["https://who.int/report"], duration_ms=10.0, status="success"
        ),
    ]

    eq = calculate_evidence_quality_metrics(results_mock)
    assert eq.total_citations_evaluated == 3
    assert eq.valid_citation_url_rate == 1.0
    assert eq.citation_hallucination_rate == 0.0
    assert eq.multi_source_corroboration_rate == 0.5  # 1 of 2 claims had >= 2 sources


def test_modality_metrics_computation():
    """Tests per-modality evaluation metrics categorization."""
    results_mock = [
        EvaluationResultItem(
            item_id="1", claim="C1", reference_label="supported", predicted_verdict="supported",
            verdict_label="Supported", confidence_score=90, is_correct=True, is_abstention=False,
            is_unverifiable_handled=False, input_type="claim", topic="T", evidence_count=2,
            citations=["https://reuters.com"], duration_ms=10.0, status="success"
        ),
        EvaluationResultItem(
            item_id="2", claim="C2", reference_label="supported", predicted_verdict="contradicted",
            verdict_label="Contradicted", confidence_score=70, is_correct=False, is_abstention=False,
            is_unverifiable_handled=False, input_type="claim", topic="T", evidence_count=2,
            citations=["https://reuters.com"], duration_ms=10.0, status="success"
        ),
        EvaluationResultItem(
            item_id="3", claim="C3", reference_label="contradicted", predicted_verdict="contradicted",
            verdict_label="Contradicted", confidence_score=85, is_correct=True, is_abstention=False,
            is_unverifiable_handled=False, input_type="url", topic="T", evidence_count=1,
            citations=["https://apnews.com"], duration_ms=10.0, status="success"
        ),
    ]

    modalities = calculate_modality_metrics(results_mock)
    assert "claim" in modalities
    assert modalities["claim"].sample_count == 2
    assert modalities["claim"].accuracy == 0.5
    assert modalities["claim"].status == "EVALUATED"

    assert "url" in modalities
    assert modalities["url"].accuracy == 1.0

    assert "audio" in modalities
    assert modalities["audio"].sample_count == 0
    assert modalities["audio"].status == "NOT EVALUATED"



# ---------------------------------------------------------------------------
# 3. Execution Runner & Deterministic Offline Benchmark Tests
# ---------------------------------------------------------------------------

def test_execute_offline_evaluation_benchmark_subset():
    """Runs a 5-item offline benchmark and validates full detail output and DB persistence."""
    db = SessionLocal()
    try:
        run_detail = asyncio.run(execute_evaluation_benchmark(
            mode="offline",
            limit=5,
            db=db,
        ))

        assert isinstance(run_detail, EvaluationRunDetail)
        assert run_detail.total_examples == 5
        assert run_detail.evaluated_count == 5
        assert run_detail.skipped_count == 0
        assert run_detail.failed_count == 0
        assert run_detail.accuracy is not None
        assert run_detail.macro_f1 is not None
        assert run_detail.evidence_quality_metrics.valid_citation_url_rate == 1.0
        assert run_detail.evidence_quality_metrics.citation_hallucination_rate == 0.0

        # Verify DB persistence
        persisted = db.query(EvaluationRunModel).filter(EvaluationRunModel.id == run_detail.id).first()
        assert persisted is not None
        assert persisted.mode == "offline"
        assert persisted.accuracy == run_detail.accuracy

    finally:
        db.close()


def test_benchmark_runner_full_offline_dataset():
    """Runs full 28-item offline benchmark to verify zero exceptions and rigorous metrics."""
    db = SessionLocal()
    try:
        run_detail = asyncio.run(execute_evaluation_benchmark(
            mode="offline",
            limit=None,
            db=db,
        ))

        assert run_detail.total_examples >= 28
        assert run_detail.evaluated_count >= 28
        assert run_detail.failed_count == 0

        # Grounding integrity: 100% valid citation URLs and 0.0% citation hallucinations
        assert run_detail.evidence_quality_metrics.valid_citation_url_rate == 1.0
        assert run_detail.evidence_quality_metrics.citation_hallucination_rate == 0.0

        # Abstention handling: Opinions should not be forced into true/false
        assert run_detail.abstention_rate > 0.0

        # Multimodality coverage
        assert run_detail.modality_metrics["claim"].sample_count > 0
        assert run_detail.modality_metrics["url"].sample_count > 0
        assert run_detail.modality_metrics["image"].sample_count > 0
        assert run_detail.modality_metrics["audio"].sample_count > 0

    finally:
        db.close()


# ---------------------------------------------------------------------------
# 4. Comparative Telemetry & Export Serializer Tests
# ---------------------------------------------------------------------------

def test_run_comparison_report():
    """Tests delta calculation and regression/improvement tracking between two runs."""
    db = SessionLocal()
    try:
        run1 = asyncio.run(execute_evaluation_benchmark(mode="offline", limit=5, db=db))
        run2 = asyncio.run(execute_evaluation_benchmark(mode="offline", limit=5, db=db))

        report = compare_evaluation_runs(run1, run2)

        assert report.run_a_id == run1.id
        assert report.run_b_id == run2.id
        assert len(report.metrics_deltas) >= 5
        assert report.sample_count == 5
        assert isinstance(report.summary_verdict, str)

        # Also test API endpoint
        api_resp = client.get(f"/api/evaluation/compare?run_a_id={run1.id}&run_b_id={run2.id}")
        assert api_resp.status_code == 200
        assert api_resp.json()["run_a_id"] == run1.id

    finally:
        db.close()


def test_export_serializers_json_and_csv():
    """Tests JSON and CSV serialization for evaluation exports."""
    db = SessionLocal()
    try:
        run_detail = asyncio.run(execute_evaluation_benchmark(mode="offline", limit=3, db=db))

        # JSON Export
        json_str = export_run_to_json(run_detail)
        parsed = json.loads(json_str)
        assert parsed["id"] == run_detail.id
        assert len(parsed["results"]) == 3

        # CSV Export
        csv_str = export_run_to_csv(run_detail)
        assert "item_id,claim,reference_label,predicted_verdict,verdict_label" in csv_str
        lines = csv_str.strip().split("\n")
        assert len(lines) == 4  # Header + 3 rows

    finally:
        db.close()


# ---------------------------------------------------------------------------
# 5. FastAPI REST API Endpoint Tests
# ---------------------------------------------------------------------------

def test_api_evaluation_runs_list():
    """Tests GET /api/evaluation/runs endpoint."""
    response = client.get("/api/evaluation/runs?limit=10")
    assert response.status_code == 200
    runs = response.json()
    assert isinstance(runs, list)


def test_api_evaluation_run_detail_and_not_found():
    """Tests GET /api/evaluation/runs/{id} for existing and missing runs."""
    # Get existing runs
    list_resp = client.get("/api/evaluation/runs?limit=1")
    assert list_resp.status_code == 200
    runs = list_resp.json()

    if runs:
        run_id = runs[0]["id"]
        detail_resp = client.get(f"/api/evaluation/runs/{run_id}")
        assert detail_resp.status_code == 200
        detail = detail_resp.json()
        assert detail["id"] == run_id
        assert "per_class_metrics" in detail
        assert "confusion_matrix" in detail

    # Not found check
    missing_resp = client.get("/api/evaluation/runs/non-existent-benchmark-id-999")
    assert missing_resp.status_code == 404
    err_body = missing_resp.json()
    err_msg = err_body.get("detail") or err_body.get("error", {}).get("message")
    assert "not found" in str(err_msg).lower()


def test_api_evaluation_export_endpoints():
    """Tests GET /api/evaluation/runs/{id}/export?format=json/csv."""
    list_resp = client.get("/api/evaluation/runs?limit=1")
    assert list_resp.status_code == 200
    runs = list_resp.json()

    if runs:
        run_id = runs[0]["id"]

        # JSON Export
        res_json = client.get(f"/api/evaluation/runs/{run_id}/export?format=json")
        assert res_json.status_code == 200
        assert "application/json" in res_json.headers["content-type"]
        assert "attachment" in res_json.headers["content-disposition"]

        # CSV Export
        res_csv = client.get(f"/api/evaluation/runs/{run_id}/export?format=csv")
        assert res_csv.status_code == 200
        assert "text/csv" in res_csv.headers["content-type"]
        assert "attachment" in res_csv.headers["content-disposition"]


def test_api_evaluation_trigger_endpoint():
    """Tests POST /api/evaluation/run endpoint with limit."""
    response = client.post("/api/evaluation/run?mode=offline&limit=3")
    assert response.status_code == 200
    data = response.json()
    assert data["evaluated_count"] == 3
    assert data["mode"] == "offline"
    assert "accuracy" in data
    assert "confusion_matrix" in data

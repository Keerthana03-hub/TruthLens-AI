"""
Pydantic Schemas for AI Evaluation, Accuracy Metrics & Benchmarking (Step 9).
Defines schemas for labeled test items, classification metrics, confusion matrices,
evidence quality evaluation, and run comparison telemetry.
"""

from typing import List, Dict, Optional, Any
from pydantic import BaseModel, Field


class EvaluationDatasetItem(BaseModel):
    """Schema for a single labeled ground-truth benchmark item."""
    id: str = Field(..., description="Unique test case identifier")
    claim: str = Field(..., description="Original claim or media transcription text")
    reference_label: str = Field(..., description="Ground-truth reference label (supported, misleading, contradicted, unverified)")
    explanation: str = Field(..., description="Rationale for reference ground truth")
    reference_sources: List[str] = Field(default_factory=list, description="Authoritative reference URLs")
    publication_date: Optional[str] = Field(None, description="Reference or event date")
    topic: str = Field("General", description="Subject category")
    is_time_sensitive: bool = Field(False, description="Whether claim has temporal urgency")
    input_type: str = Field("claim", description="Input modality: claim, url, image, video, audio")
    unverifiable: bool = Field(False, description="Whether claim is subjective opinion or speculative forecast")
    provenance: str = Field("Curated Benchmark", description="Source repository of reference item")


class PerClassMetric(BaseModel):
    """Per-verdict-class performance metrics."""
    label: str
    precision: float
    recall: float
    f1_score: float
    support: int
    true_positives: int
    false_positives: int
    false_negatives: int


class ConfusionMatrixData(BaseModel):
    """Standardized confusion matrix representation."""
    labels: List[str]
    matrix: List[List[int]]


class EvidenceQualityEvaluation(BaseModel):
    """Quality and integrity metrics for retrieved evidence citations."""
    total_citations_evaluated: int
    valid_citation_url_rate: float
    citation_hallucination_rate: float
    multi_source_corroboration_rate: float
    syndication_detection_rate: float
    average_sources_per_claim: float
    evidence_assessment_average: float


class ModalityEvaluation(BaseModel):
    """Per-modality evaluation metrics and coverage."""
    modality: str
    sample_count: int
    accuracy: Optional[float] = None
    macro_f1: Optional[float] = None
    coverage: float
    failure_rate: float
    status: str = Field("EVALUATED", description="'EVALUATED' or 'NOT EVALUATED'")


class EvaluationResultItem(BaseModel):
    """Detailed verification outcome for an individual test case."""
    item_id: str
    claim: str
    reference_label: str
    predicted_verdict: str
    verdict_label: str
    confidence_score: Optional[int]
    is_correct: bool
    is_abstention: bool
    is_unverifiable_handled: bool
    input_type: str
    topic: str
    evidence_count: int
    citations: List[str] = Field(default_factory=list)
    duration_ms: float
    status: str = Field("success", description="'success' or 'failed'")
    error_message: Optional[str] = None


class EvaluationRunSummary(BaseModel):
    """Summary of an evaluation benchmark run."""
    id: str
    mode: str
    dataset_name: str
    dataset_version: str
    total_examples: int
    evaluated_count: int
    skipped_count: int
    failed_count: int
    accuracy: Optional[float]
    macro_f1: Optional[float]
    macro_precision: Optional[float]
    macro_recall: Optional[float]
    coverage: float
    abstention_rate: float
    insufficient_evidence_rate: float
    high_confidence_error_rate: float
    brier_score: Optional[float]
    duration_seconds: float
    created_at: Optional[str]


class EvaluationRunDetail(EvaluationRunSummary):
    """Full detail of an evaluation run including confusion matrix and results."""
    per_class_metrics: Dict[str, PerClassMetric]
    confusion_matrix: ConfusionMatrixData
    evidence_quality_metrics: EvidenceQualityEvaluation
    modality_metrics: Dict[str, ModalityEvaluation]
    results: List[EvaluationResultItem]
    config_metadata: Dict[str, Any]


class MetricDelta(BaseModel):
    """Comparison delta for a numerical metric between two runs."""
    metric_name: str
    run_a_value: Optional[float]
    run_b_value: Optional[float]
    delta: Optional[float]
    improved: Optional[bool]


class RunComparisonReport(BaseModel):
    """Side-by-side comparative analysis between two evaluation runs."""
    run_a_id: str
    run_b_id: str
    run_a_date: Optional[str]
    run_b_date: Optional[str]
    run_a_mode: str
    run_b_mode: str
    dataset_name: str
    sample_count: int
    metrics_deltas: List[MetricDelta]
    regressions_count: int
    improvements_count: int
    regression_items: List[Dict[str, Any]]
    improved_items: List[Dict[str, Any]]
    per_class_f1_deltas: Dict[str, float]
    summary_verdict: str

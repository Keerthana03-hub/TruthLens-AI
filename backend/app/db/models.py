"""
SQLAlchemy ORM Models for TruthLens AI.
Stores completed verification dossiers, evidence trails, timeline analyses,
and multimodal forensics for historical exploration, analytics, and PDF exports.
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    String,
    Text,
    Integer,
    Float,
    Boolean,
    DateTime,
    JSON,
)
from app.db.base import Base


class AnalysisHistory(Base):
    """
    Persistent record of a completed verification investigation.
    Captures text claims, news URLs, and multimedia forensic assessments.
    """
    __tablename__ = "analysis_history"

    id = Column(String(64), primary_key=True, index=True)
    input_type = Column(String(32), index=True, nullable=False)
    original_query = Column(Text, nullable=False)
    extracted_text = Column(Text, nullable=True)
    transcript = Column(Text, nullable=True)
    verdict = Column(String(32), index=True, nullable=False)
    verdict_label = Column(String(64), nullable=False)
    confidence_score = Column(Integer, nullable=True)
    confidence_explanation = Column(Text, nullable=False)
    summary = Column(Text, nullable=False)

    # Structured collections stored as JSON
    key_findings = Column(JSON, nullable=False, default=list)
    supporting_evidence = Column(JSON, nullable=False, default=list)
    contradicting_evidence = Column(JSON, nullable=False, default=list)
    contextual_evidence = Column(JSON, nullable=False, default=list)
    missing_context = Column(JSON, nullable=False, default=list)
    verdict_explanation = Column(Text, nullable=False, default="")
    recommended_actions = Column(JSON, nullable=False, default=list)

    # Multimodal and Advanced Verification Metadata
    status = Column(String(32), index=True, nullable=False, default="completed")
    processing_warnings = Column(JSON, nullable=False, default=list)
    media_metadata = Column(JSON, nullable=True)
    visual_forensics = Column(JSON, nullable=True)
    timestamped_findings = Column(JSON, nullable=True)
    source_diversity = Column(JSON, nullable=True)
    timeline_analysis = Column(JSON, nullable=True)
    cross_source_contradictions = Column(JSON, nullable=True)
    analysis_metadata = Column(JSON, nullable=True)

    # Phase 7 Explainable Claim-Level Verifications
    extracted_claims = Column(JSON, nullable=True, default=list)
    claim_verifications = Column(JSON, nullable=True, default=list)
    evidence_assessment_score = Column(Integer, nullable=True)
    evidence_strength_label = Column(String(64), nullable=True)
    claims_summary = Column(JSON, nullable=True)

    # Timestamps
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
        nullable=False,
    )
    completed_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=True,
    )

    def to_summary_dict(self) -> dict:
        """Serializes record to lightweight list summary format."""
        return {
            "id": self.id,
            "input_type": self.input_type,
            "original_query": self.original_query,
            "verdict": self.verdict,
            "verdict_label": self.verdict_label,
            "confidence_score": self.confidence_score,
            "confidence_explanation": self.confidence_explanation,
            "summary": self.summary,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "sources_count": len(self.supporting_evidence or []) + len(self.contradicting_evidence or []) + len(self.contextual_evidence or []),
            "claims_count": len(self.claim_verifications or self.extracted_claims or []),
        }


class EvaluationRunModel(Base):
    """
    Persistent record of an AI evaluation and accuracy benchmark run (Step 9).
    Stores classification metrics, confusion matrix, evidence quality scores,
    and individual test case predictions. Isolated from user analysis history.
    """
    __tablename__ = "evaluation_runs"

    id = Column(String(64), primary_key=True, index=True)
    mode = Column(String(32), index=True, nullable=False, default="offline")
    dataset_name = Column(String(64), nullable=False)
    dataset_version = Column(String(32), nullable=False)
    total_examples = Column(Integer, nullable=False, default=0)
    evaluated_count = Column(Integer, nullable=False, default=0)
    skipped_count = Column(Integer, nullable=False, default=0)
    failed_count = Column(Integer, nullable=False, default=0)

    # Core Summary Performance Metrics
    accuracy = Column(Float, nullable=True)
    macro_f1 = Column(Float, nullable=True)
    macro_precision = Column(Float, nullable=True)
    macro_recall = Column(Float, nullable=True)
    coverage = Column(Float, nullable=True)
    abstention_rate = Column(Float, nullable=True)
    insufficient_evidence_rate = Column(Float, nullable=True)
    high_confidence_error_rate = Column(Float, nullable=True)
    brier_score = Column(Float, nullable=True)

    # Detailed Matrices & Category Collections
    per_class_metrics = Column(JSON, nullable=False, default=dict)
    confusion_matrix = Column(JSON, nullable=False, default=dict)
    evidence_quality_metrics = Column(JSON, nullable=False, default=dict)
    modality_metrics = Column(JSON, nullable=False, default=dict)
    results = Column(JSON, nullable=False, default=list)
    config_metadata = Column(JSON, nullable=False, default=dict)
    duration_seconds = Column(Float, nullable=False, default=0.0)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
        nullable=False,
    )

    def to_summary_dict(self) -> dict:
        """Lightweight representation for list views and comparisons."""
        return {
            "id": self.id,
            "mode": self.mode,
            "dataset_name": self.dataset_name,
            "dataset_version": self.dataset_version,
            "total_examples": self.total_examples,
            "evaluated_count": self.evaluated_count,
            "skipped_count": self.skipped_count,
            "failed_count": self.failed_count,
            "accuracy": self.accuracy,
            "macro_f1": self.macro_f1,
            "macro_precision": self.macro_precision,
            "macro_recall": self.macro_recall,
            "coverage": self.coverage,
            "abstention_rate": self.abstention_rate,
            "brier_score": self.brier_score,
            "high_confidence_error_rate": self.high_confidence_error_rate,
            "duration_seconds": self.duration_seconds,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


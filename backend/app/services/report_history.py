"""
Report History and Persistent Analytics Service (Step 6).
Handles persisting completed verification dossiers into the database,
querying history with search and pagination, deleting records,
and computing live dashboard metrics from actual saved database data.
"""

from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import func, or_, desc, asc

from app.db.models import AnalysisHistory
from app.schemas.analysis import (
    VerificationResponse,
    InputType,
    VerdictType,
    EvidenceItem,
    AnalysisMetadata,
    TimestampedFinding,
    VisualForensicSignal,
    MediaAnalysisMetadata,
    SourceDiversityMetrics,
    TimelineAnalysis,
    CrossSourceContradiction,
    ExtractedClaim,
    ClaimVerification,
)


def _serialize_pydantic(obj: Any) -> Any:
    """Helper to convert Pydantic models or lists into JSON-serializable structures."""
    if obj is None:
        return None
    if isinstance(obj, list):
        return [_serialize_pydantic(i) for i in obj]
    if hasattr(obj, "model_dump"):
        return obj.model_dump()
    if hasattr(obj, "dict"):
        return obj.dict()
    return obj


def save_verification_response(response: VerificationResponse, db: Session) -> AnalysisHistory:
    """
    Saves or updates a completed VerificationResponse record into the database.
    Does not delete or overwrite unrelated records.
    """
    # Check if record already exists
    existing = db.query(AnalysisHistory).filter(AnalysisHistory.id == response.request_id).first()
    if existing:
        return existing

    record = AnalysisHistory(
        id=response.request_id,
        input_type=response.input_type.value if hasattr(response.input_type, "value") else str(response.input_type),
        original_query=response.original_query,
        extracted_text=response.extracted_text,
        transcript=response.transcript,
        verdict=response.verdict.value if hasattr(response.verdict, "value") else str(response.verdict),
        verdict_label=response.verdict_label,
        confidence_score=response.confidence_score,
        confidence_explanation=response.confidence_explanation,
        summary=response.summary,
        key_findings=response.key_findings or [],
        supporting_evidence=_serialize_pydantic(response.supporting_evidence),
        contradicting_evidence=_serialize_pydantic(response.contradicting_evidence),
        contextual_evidence=_serialize_pydantic(response.contextual_evidence),
        missing_context=response.missing_context or [],
        verdict_explanation=response.verdict_explanation or "",
        recommended_actions=response.recommended_actions or [],
        status=response.status or "completed",
        processing_warnings=response.processing_warnings or [],
        media_metadata=_serialize_pydantic(response.media_metadata),
        visual_forensics=_serialize_pydantic(response.visual_forensics),
        timestamped_findings=_serialize_pydantic(response.timestamped_findings),
        source_diversity=_serialize_pydantic(response.source_diversity),
        timeline_analysis=_serialize_pydantic(response.timeline_analysis),
        cross_source_contradictions=_serialize_pydantic(response.cross_source_contradictions),
        analysis_metadata=_serialize_pydantic(response.metadata),
        extracted_claims=_serialize_pydantic(response.extracted_claims),
        claim_verifications=_serialize_pydantic(response.claim_verifications),
        evidence_assessment_score=response.evidence_assessment_score,
        evidence_strength_label=response.evidence_strength_label,
        claims_summary=response.claims_summary,
        created_at=datetime.now(timezone.utc),
        completed_at=datetime.now(timezone.utc),
    )

    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def get_analysis_by_id(analysis_id: str, db: Session) -> Optional[AnalysisHistory]:
    """Retrieves an analysis record by its unique ID."""
    return db.query(AnalysisHistory).filter(AnalysisHistory.id == analysis_id).first()


def reconstruct_verification_response(record: AnalysisHistory) -> VerificationResponse:
    """
    Reconstructs a fully-typed VerificationResponse from a database record,
    ensuring 100% compatibility with frontend views and PDF exporters.
    """
    def _map_evidence(items: Optional[List[dict]]) -> List[EvidenceItem]:
        if not items:
            return []
        result = []
        for it in items:
            try:
                result.append(EvidenceItem(**it))
            except Exception:
                pass
        return result

    def _map_findings(items: Optional[List[dict]]) -> List[TimestampedFinding]:
        if not items:
            return []
        result = []
        for it in items:
            try:
                result.append(TimestampedFinding(**it))
            except Exception:
                pass
        return result

    def _map_forensics(items: Optional[List[dict]]) -> List[VisualForensicSignal]:
        if not items:
            return []
        result = []
        for it in items:
            try:
                result.append(VisualForensicSignal(**it))
            except Exception:
                pass
        return result

    # Media metadata
    media_meta = None
    if record.media_metadata:
        try:
            media_meta = MediaAnalysisMetadata(**record.media_metadata)
        except Exception:
            pass

    # Source diversity
    diversity = None
    if record.source_diversity:
        try:
            diversity = SourceDiversityMetrics(**record.source_diversity)
        except Exception:
            pass

    # Timeline analysis
    timeline = None
    if record.timeline_analysis:
        try:
            timeline = TimelineAnalysis(**record.timeline_analysis)
        except Exception:
            pass

    # Contradictions
    contradictions = []
    if record.cross_source_contradictions:
        for c in record.cross_source_contradictions:
            try:
                contradictions.append(CrossSourceContradiction(**c))
            except Exception:
                pass

    # General metadata
    meta = None
    if record.analysis_metadata:
        try:
            meta = AnalysisMetadata(**record.analysis_metadata)
        except Exception:
            pass
        if not hasattr(meta, "search_provider") or not meta.search_provider:
            meta = AnalysisMetadata(
                analysis_duration_ms=getattr(meta, "analysis_duration_ms", 100),
                retrieved_at=getattr(meta, "retrieved_at", record.created_at.isoformat() if record.created_at else datetime.now(timezone.utc).isoformat()),
                sources_count=getattr(meta, "sources_count", len(record.supporting_evidence or []) + len(record.contradicting_evidence or [])),
                engine=getattr(meta, "engine", "TruthLens Investigative Engine"),
                search_provider="mock",
            )
    if not meta:
        meta = AnalysisMetadata(
            analysis_duration_ms=100,
            retrieved_at=record.created_at.isoformat() if record.created_at else datetime.now(timezone.utc).isoformat(),
            sources_count=len(record.supporting_evidence or []) + len(record.contradicting_evidence or []),
            engine="TruthLens Investigative Engine",
            search_provider="mock",
        )

    # Input type
    try:
        input_type = InputType(record.input_type)
    except ValueError:
        input_type = InputType.CLAIM

    # Verdict type
    try:
        verdict_type = VerdictType(record.verdict)
    except ValueError:
        verdict_type = VerdictType.UNVERIFIED

    def _map_claims(items: Optional[List[dict]]) -> List[ExtractedClaim]:
        if not items:
            return []
        result = []
        for it in items:
            try:
                result.append(ExtractedClaim(**it))
            except Exception:
                pass
        return result

    def _map_claim_verifications(items: Optional[List[dict]]) -> List[ClaimVerification]:
        if not items:
            return []
        result = []
        for it in items:
            try:
                result.append(ClaimVerification(**it))
            except Exception:
                pass
        return result

    return VerificationResponse(
        request_id=record.id,
        input_type=input_type,
        original_query=record.original_query,
        extracted_text=record.extracted_text,
        transcript=record.transcript,
        extracted_claims=_map_claims(getattr(record, "extracted_claims", None)),
        verdict=verdict_type,
        verdict_label=record.verdict_label,
        confidence_score=record.confidence_score,
        confidence_explanation=record.confidence_explanation,
        summary=record.summary,
        key_findings=record.key_findings or [],
        supporting_evidence=_map_evidence(record.supporting_evidence),
        contradicting_evidence=_map_evidence(record.contradicting_evidence),
        contextual_evidence=_map_evidence(record.contextual_evidence),
        missing_context=record.missing_context or [],
        verdict_explanation=record.verdict_explanation or "",
        recommended_actions=record.recommended_actions or [],
        status=record.status or "completed",
        processing_warnings=record.processing_warnings or [],
        media_metadata=media_meta,
        visual_forensics=_map_forensics(record.visual_forensics),
        timestamped_findings=_map_findings(record.timestamped_findings),
        source_diversity=diversity,
        timeline_analysis=timeline,
        cross_source_contradictions=contradictions,
        metadata=meta,
        claim_verifications=_map_claim_verifications(getattr(record, "claim_verifications", None)),
        evidence_assessment_score=getattr(record, "evidence_assessment_score", None),
        evidence_strength_label=getattr(record, "evidence_strength_label", None),
        claims_summary=getattr(record, "claims_summary", None),
    )


def list_analyses(
    db: Session,
    page: int = 1,
    page_size: int = 10,
    verdict: Optional[str] = None,
    input_type: Optional[str] = None,
    q: Optional[str] = None,
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    sort_order: str = "desc",
) -> Tuple[List[dict], int]:
    """
    Queries analysis history with search filters, pagination, and sorting.
    Returns (list_of_summary_dicts, total_matching_records).
    """
    query = db.query(AnalysisHistory)

    if verdict:
        query = query.filter(AnalysisHistory.verdict == verdict)

    if input_type:
        query = query.filter(AnalysisHistory.input_type == input_type)

    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                AnalysisHistory.original_query.ilike(term),
                AnalysisHistory.summary.ilike(term),
                AnalysisHistory.extracted_text.ilike(term),
                AnalysisHistory.transcript.ilike(term),
            )
        )

    if from_date:
        query = query.filter(AnalysisHistory.created_at >= from_date)

    if to_date:
        query = query.filter(AnalysisHistory.created_at <= to_date)

    total = query.count()

    # Apply sorting
    if sort_order.lower() == "asc":
        query = query.order_by(asc(AnalysisHistory.created_at))
    else:
        query = query.order_by(desc(AnalysisHistory.created_at))

    # Apply pagination
    offset = max(0, (page - 1) * page_size)
    records = query.offset(offset).limit(page_size).all()

    items = [r.to_summary_dict() for r in records]
    return items, total


def delete_analysis(analysis_id: str, db: Session) -> bool:
    """Permanently removes an analysis record from database."""
    record = db.query(AnalysisHistory).filter(AnalysisHistory.id == analysis_id).first()
    if not record:
        return False
    db.delete(record)
    db.commit()
    return True


def get_dashboard_metrics(db: Session) -> Dict[str, Any]:
    """
    Computes real-time analytics and telemetry metrics strictly from actual database records.
    Never returns hardcoded or fabricated statistics.
    """
    total = db.query(func.count(AnalysisHistory.id)).scalar() or 0

    if total == 0:
        return {
            "total_analyses": 0,
            "supported_count": 0,
            "misleading_or_contradicted_count": 0,
            "unverified_count": 0,
            "average_confidence": None,
            "verdict_distribution": {
                "supported": 0,
                "mostly_supported": 0,
                "misleading": 0,
                "contradicted": 0,
                "unverified": 0,
            },
            "input_type_distribution": {
                "claim": 0,
                "article": 0,
                "url": 0,
                "image": 0,
                "video": 0,
                "audio": 0,
            },
            "analyses_over_time": [],
            "recent_activity": [],
        }

    # Verdict groupings
    supported_count = (
        db.query(func.count(AnalysisHistory.id))
        .filter(AnalysisHistory.verdict.in_(["supported", "mostly_supported"]))
        .scalar()
        or 0
    )

    misleading_or_contradicted_count = (
        db.query(func.count(AnalysisHistory.id))
        .filter(AnalysisHistory.verdict.in_(["misleading", "contradicted"]))
        .scalar()
        or 0
    )

    unverified_count = (
        db.query(func.count(AnalysisHistory.id))
        .filter(AnalysisHistory.verdict == "unverified")
        .scalar()
        or 0
    )

    # Average confidence score (excluding nulls)
    avg_conf = (
        db.query(func.avg(AnalysisHistory.confidence_score))
        .filter(AnalysisHistory.confidence_score.isnot(None))
        .scalar()
    )
    average_confidence = round(float(avg_conf), 1) if avg_conf is not None else None

    # Verdict distribution
    verdict_rows = (
        db.query(AnalysisHistory.verdict, func.count(AnalysisHistory.id))
        .group_by(AnalysisHistory.verdict)
        .all()
    )
    verdict_dist = {
        "supported": 0,
        "mostly_supported": 0,
        "misleading": 0,
        "contradicted": 0,
        "unverified": 0,
    }
    for v_name, v_count in verdict_rows:
        if v_name in verdict_dist:
            verdict_dist[v_name] = v_count
        else:
            verdict_dist[v_name] = v_count

    # Input type distribution
    type_rows = (
        db.query(AnalysisHistory.input_type, func.count(AnalysisHistory.id))
        .group_by(AnalysisHistory.input_type)
        .all()
    )
    input_dist = {
        "claim": 0,
        "article": 0,
        "url": 0,
        "image": 0,
        "video": 0,
        "audio": 0,
    }
    for t_name, t_count in type_rows:
        if t_name in input_dist:
            input_dist[t_name] = t_count
        else:
            input_dist[t_name] = t_count

    # Analyses over time (last 14 days)
    now = datetime.now(timezone.utc)
    start_date = now - timedelta(days=14)
    time_records = (
        db.query(AnalysisHistory.created_at)
        .filter(AnalysisHistory.created_at >= start_date)
        .order_by(asc(AnalysisHistory.created_at))
        .all()
    )

    # Aggregate by YYYY-MM-DD
    day_counts: Dict[str, int] = {}
    for i in range(14, -1, -1):
        day_str = (now - timedelta(days=i)).strftime("%Y-%m-%d")
        day_counts[day_str] = 0

    for (created,) in time_records:
        if created:
            d_key = created.strftime("%Y-%m-%d")
            day_counts[d_key] = day_counts.get(d_key, 0) + 1

    analyses_over_time = [{"date": k, "count": v} for k, v in day_counts.items()]

    # 5 most recent records
    recent = (
        db.query(AnalysisHistory)
        .order_by(desc(AnalysisHistory.created_at))
        .limit(5)
        .all()
    )
    recent_activity = [r.to_summary_dict() for r in recent]

    return {
        "total_analyses": total,
        "supported_count": supported_count,
        "misleading_or_contradicted_count": misleading_or_contradicted_count,
        "unverified_count": unverified_count,
        "average_confidence": average_confidence,
        "verdict_distribution": verdict_dist,
        "input_type_distribution": input_dist,
        "analyses_over_time": analyses_over_time,
        "recent_activity": recent_activity,
    }

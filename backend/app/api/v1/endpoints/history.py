"""
Analysis History, Saved Reports, and Dashboard Telemetry Endpoints (Step 6).
Provides persistent history querying, single report inspection, PDF report generation,
record deletion, and live database-backed metrics for the user dashboard.
"""

from typing import Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.analysis import VerificationResponse
from app.services.report_history import (
    list_analyses,
    get_analysis_by_id,
    reconstruct_verification_response,
    delete_analysis,
    get_dashboard_metrics,
)
from app.services.pdf_export import generate_analysis_pdf

router = APIRouter()


@router.get(
    "/history",
    summary="List Analysis History",
    description="Returns paginated, searchable, and filterable history of completed fact-check investigations.",
)
def get_analysis_history(
    page: int = Query(1, ge=1, description="Page number starting at 1"),
    page_size: int = Query(10, ge=1, le=100, description="Items per page"),
    verdict: Optional[str] = Query(None, description="Filter by verdict"),
    input_type: Optional[str] = Query(None, description="Filter by input type (claim, url, image, video, audio)"),
    q: Optional[str] = Query(None, description="Search term in claim, summary, or extracted text"),
    from_date: Optional[str] = Query(None, description="ISO from-date filter (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, description="ISO to-date filter (YYYY-MM-DD)"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$", description="Sort direction by date"),
    db: Session = Depends(get_db),
):
    """Retrieves paginated history list with multi-parameter filtering."""
    parsed_from = None
    if from_date:
        try:
            parsed_from = datetime.fromisoformat(from_date)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid from_date format. Please use ISO format (e.g. 2026-10-12).",
            )

    parsed_to = None
    if to_date:
        try:
            parsed_to = datetime.fromisoformat(to_date)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid to_date format. Please use ISO format (e.g. 2026-10-12).",
            )

    items, total = list_analyses(
        db=db,
        page=page,
        page_size=page_size,
        verdict=verdict,
        input_type=input_type,
        q=q,
        from_date=parsed_from,
        to_date=parsed_to,
        sort_order=sort_order,
    )

    total_pages = (total + page_size - 1) // page_size if total > 0 else 0

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


@router.get(
    "/history/stats",
    summary="User Dashboard Analytics & Telemetry",
    description="Computes live aggregate analytics strictly from persisted database records.",
)
def get_history_stats(
    db: Session = Depends(get_db),
):
    """Calculates dashboard summary metrics, distributions, and timeline counts."""
    return get_dashboard_metrics(db)


@router.get(
    "/history/{analysis_id}",
    response_model=VerificationResponse,
    summary="Retrieve Detailed Verification Report",
    description="Returns the full dossier for a historical verification, including evidence and timeline.",
)
def get_single_analysis(
    analysis_id: str,
    db: Session = Depends(get_db),
) -> VerificationResponse:
    """Retrieves a complete analysis dossier by ID."""
    record = get_analysis_by_id(analysis_id, db)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis report '{analysis_id}' was not found in the local database.",
        )
    return reconstruct_verification_response(record)


@router.delete(
    "/history/{analysis_id}",
    summary="Delete Historical Analysis Record",
    description="Permanently deletes an individual analysis record from the local database.",
)
def delete_single_analysis(
    analysis_id: str,
    db: Session = Depends(get_db),
):
    """Deletes an analysis record by ID."""
    success = delete_analysis(analysis_id, db)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cannot delete: Analysis record '{analysis_id}' was not found.",
        )
    return {
        "success": True,
        "message": "Analysis report deleted successfully.",
        "id": analysis_id,
    }


@router.get(
    "/history/{analysis_id}/report",
    summary="Download Investigation Dossier as PDF",
    description="Generates and streams a professional ReportLab PDF dossier for the requested analysis.",
)
def download_analysis_pdf(
    analysis_id: str,
    db: Session = Depends(get_db),
):
    """Streams a generated PDF investigation report."""
    record = get_analysis_by_id(analysis_id, db)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cannot generate PDF: Analysis '{analysis_id}' was not found.",
        )

    response_model = reconstruct_verification_response(record)
    pdf_buffer = generate_analysis_pdf(response_model)

    filename = f"TruthLens_Dossier_{analysis_id}.pdf"
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-cache, no-store, must-revalidate",
        },
    )


@router.get(
    "/history/{analysis_id}/claims",
    summary="Get Claim-Level Breakdown for Past Investigation",
    description="Retrieves the detailed claims, source locations, and individual evidence verifications for a past analysis.",
)
def get_analysis_claims_breakdown(
    analysis_id: str,
    db: Session = Depends(get_db),
):
    """Returns claim-by-claim verification data for a historical report."""
    record = get_analysis_by_id(analysis_id, db)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis with ID '{analysis_id}' was not found.",
        )

    response_model = reconstruct_verification_response(record)
    return {
        "analysis_id": analysis_id,
        "original_query": response_model.original_query,
        "verdict": response_model.verdict,
        "verdict_label": response_model.verdict_label,
        "evidence_assessment_score": response_model.evidence_assessment_score,
        "evidence_strength_label": response_model.evidence_strength_label,
        "claims_summary": response_model.claims_summary,
        "extracted_claims": response_model.extracted_claims,
        "claim_verifications": response_model.claim_verifications,
    }

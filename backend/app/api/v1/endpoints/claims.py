"""
Claim Extraction and Custom Verification Endpoints (Step 7).
Enables interactive claim segmentation, user inspection/editing of candidate claims,
and verification of reviewed claim lists.
"""

from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, HTTPException, status

from app.schemas.analysis import (
    ClaimExtractionRequest,
    ClaimExtractionResponse,
    ClaimVerificationRequest,
    VerificationResponse,
    InputType,
    ExtractedClaim,
)
from app.services.text_analysis import extract_claims
from app.services.news_search import retrieve_evidence_for_claims
from app.services.url_analysis import process_url_for_analysis, UrlSecurityError, UrlFetchError
from app.services.claim_verifier import verify_claim_pipeline
from app.db.session import SessionLocal
from app.services.report_history import save_verification_response

router = APIRouter()


def _persist_response_safe(response: VerificationResponse) -> None:
    """Safely saves completed analysis to database without raising uncaught exceptions."""
    try:
        db = SessionLocal()
        try:
            save_verification_response(response, db)
        finally:
            db.close()
    except Exception as exc:
        print(f"[Database warning] Failed to persist verification record {response.request_id}: {exc}")


@router.post(
    "/claims/extract",
    response_model=ClaimExtractionResponse,
    summary="Extract and Segment Checkable Claims",
    description="Segments long articles, social posts, or transcripts into individual factual claims with location metadata and verifiability classification.",
)
async def extract_claims_endpoint(payload: ClaimExtractionRequest) -> ClaimExtractionResponse:
    """Parses text or URL and returns segmented claims for review."""
    content_to_analyze = payload.text.strip()
    source_modality = payload.source_type or "text"

    # Handle URL input if provided via field or text
    target_url = payload.url or (
        content_to_analyze if content_to_analyze.startswith(("http://", "https://")) else None
    )

    if target_url:
        try:
            url_result = await process_url_for_analysis(target_url)
            content_to_analyze = url_result.get("extracted_text") or content_to_analyze
            source_modality = "url"
        except (UrlSecurityError, UrlFetchError) as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to fetch content from URL: {exc}",
            )

    if not content_to_analyze:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provided content is empty or could not be extracted.",
        )

    claims = extract_claims(content_to_analyze, source_type=source_modality)
    verifiable_count = sum(1 for c in claims if c.verifiable)
    unverifiable_count = len(claims) - verifiable_count

    return ClaimExtractionResponse(
        claims=claims,
        total_claims=len(claims),
        verifiable_count=verifiable_count,
        unverifiable_count=unverifiable_count,
    )


@router.post(
    "/claims/verify",
    response_model=VerificationResponse,
    summary="Verify User-Reviewed Claims",
    description="Executes full multi-source verification and explainable evidence synthesis on an edited list of claims.",
)
async def verify_custom_claims_endpoint(payload: ClaimVerificationRequest) -> VerificationResponse:
    """Verifies a user-reviewed list of individual claims."""
    start_time = datetime.now(timezone.utc)

    if not payload.claims:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one extracted claim must be supplied for verification.",
        )

    # Formulate query text for headline / reporting
    query_text = payload.query or payload.claims[0].claim_text

    # Retrieve live / mock evidence matching claims
    evidence = await retrieve_evidence_for_claims(payload.claims)

    # Run verification pipeline
    verification = await verify_claim_pipeline(
        raw_query=query_text,
        input_type=InputType.CLAIM,
        claims=payload.claims,
        evidence=evidence,
        start_time_utc=start_time,
    )

    _persist_response_safe(verification)
    return verification

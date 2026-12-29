"""
Fact-Checking Analysis Endpoints.
Processes text statements, pasted articles, and URLs.
"""

from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException, status, UploadFile, File, Form

from app.schemas.analysis import (
    TextAnalysisRequest,
    UrlAnalysisRequest,
    VerificationResponse,
    InputType,
)
from app.services.text_analysis import extract_claims
from app.services.news_search import retrieve_evidence_for_claims
from app.services.url_analysis import (
    process_url_for_analysis,
    UrlSecurityError,
    UrlFetchError,
)
from app.services.claim_verifier import verify_claim_pipeline
from app.services.media_validation import (
    MediaValidationError,
    MediaSizeExceededError,
    MediaCorruptedError,
)
from app.services.image_analysis import process_image_for_analysis
from app.services.video_analysis import process_video_for_analysis
from app.services.audio_analysis import process_audio_for_analysis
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
    "/analyze/text",
    response_model=VerificationResponse,
    summary="Analyze Text Claim or Article",
    description="Extracts factual claims, retrieves corroborating evidence, and performs explainable fact-checking.",
)
async def analyze_text_endpoint(payload: TextAnalysisRequest) -> VerificationResponse:
    """Processes plain text, extracts checkable claims, retrieves evidence, and renders verdict."""
    start_time = datetime.now(timezone.utc)
    text = payload.text.strip()

    if len(text) < 3:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Submitted text is too short to extract verifiable claims.",
        )

    # 1. NLP Preprocessing & Claim Extraction
    claims = extract_claims(text)

    # 2. Evidence Retrieval
    evidence = await retrieve_evidence_for_claims(claims)

    # 3. Verification & Verdict Assembly
    input_type = InputType.ARTICLE if len(text) > 300 else InputType.CLAIM
    response = await verify_claim_pipeline(
        raw_query=text,
        input_type=input_type,
        claims=claims,
        evidence=evidence,
        start_time_utc=start_time,
    )

    _persist_response_safe(response)
    return response


@router.post(
    "/analyze/url",
    response_model=VerificationResponse,
    summary="Analyze News or Social Media URL",
    description="Securely fetches target URL with SSRF protection, extracts article text, and conducts fact-checking.",
)
async def analyze_url_endpoint(payload: UrlAnalysisRequest) -> VerificationResponse:
    """Processes news or public social media URL safely, extracting article text and verifying claims."""
    start_time = datetime.now(timezone.utc)
    target_url = payload.url.strip()

    # 1. Secure URL Fetching with SSRF Protection
    try:
        article_data = await process_url_for_analysis(target_url)
    except UrlSecurityError as sec_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Security violation: {str(sec_err)}",
        )
    except UrlFetchError as fetch_err:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Failed to fetch content from URL: {str(fetch_err)}",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected error while processing URL: {str(exc)}",
        )

    # 2. NLP Claim Extraction on Extracted Article Body
    extracted_text = article_data.get("extracted_text", "")
    title = article_data.get("title", "")
    full_text_to_analyze = f"{title}. {extracted_text}".strip()

    claims = extract_claims(full_text_to_analyze)

    # 3. Evidence Retrieval
    evidence = await retrieve_evidence_for_claims(claims)

    # 4. Verification & Verdict Assembly
    response = await verify_claim_pipeline(
        raw_query=target_url,
        input_type=InputType.URL,
        claims=claims,
        evidence=evidence,
        start_time_utc=start_time,
    )

    _persist_response_safe(response)
    return response


# In-memory session cache for recently processed media analyses
MEDIA_ANALYSES_CACHE: dict = {}


@router.post(
    "/analyze/image",
    response_model=VerificationResponse,
    summary="Analyze Image Meme, Infographic or Screenshot",
    description="Validates image file, extracts text via OCR, and cross-references claims against news registries.",
)
async def analyze_image_endpoint(
    file: UploadFile = File(...),
    user_text: Optional[str] = Form(None),
) -> VerificationResponse:
    """Handles image upload, runs OCR, extracts visual forensics, and verifies claims."""
    try:
        data = await file.read()
        filename = file.filename or "uploaded_image.jpg"
        response = await process_image_for_analysis(
            image_bytes=data,
            original_filename=filename,
            user_reviewed_text=user_text,
        )
        MEDIA_ANALYSES_CACHE[response.request_id] = response
        _persist_response_safe(response)
        return response
    except MediaSizeExceededError as size_err:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=str(size_err),
        )
    except (MediaValidationError, MediaCorruptedError) as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Image analysis error: {str(exc)}",
        )


@router.post(
    "/analyze/video",
    response_model=VerificationResponse,
    summary="Analyze Video Keyframes and On-Screen Captions",
    description="Samples video frames at intervals, runs OCR on sampled frames, and verifies detected claims.",
)
async def analyze_video_endpoint(
    file: UploadFile = File(...),
    user_text: Optional[str] = Form(None),
) -> VerificationResponse:
    """Handles video upload, samples temporal keyframes, runs OCR, and verifies on-screen text."""
    try:
        data = await file.read()
        filename = file.filename or "uploaded_video.mp4"
        response = await process_video_for_analysis(
            video_bytes=data,
            original_filename=filename,
            user_reviewed_text=user_text,
        )
        MEDIA_ANALYSES_CACHE[response.request_id] = response
        _persist_response_safe(response)
        return response
    except MediaSizeExceededError as size_err:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=str(size_err),
        )
    except (MediaValidationError, MediaCorruptedError) as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Video analysis error: {str(exc)}",
        )


@router.post(
    "/analyze/audio",
    response_model=VerificationResponse,
    summary="Analyze Audio Recording or Voice Note",
    description="Transcribes spoken speech with timestamps and fact-checks spoken statements against registries.",
)
async def analyze_audio_endpoint(
    file: UploadFile = File(...),
    user_transcript: Optional[str] = Form(None),
    user_text: Optional[str] = Form(None),
) -> VerificationResponse:
    """Handles audio upload, transcribes speech with timestamps, and verifies spoken claims."""
    try:
        data = await file.read()
        filename = file.filename or "uploaded_audio.wav"
        user_input = user_transcript or user_text
        response = await process_audio_for_analysis(
            audio_bytes=data,
            original_filename=filename,
            user_reviewed_transcript=user_input,
        )
        MEDIA_ANALYSES_CACHE[response.request_id] = response
        _persist_response_safe(response)
        return response
    except MediaSizeExceededError as size_err:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=str(size_err),
        )
    except (MediaValidationError, MediaCorruptedError) as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Audio analysis error: {str(exc)}",
        )


@router.get(
    "/analyze/media/{analysis_id}",
    response_model=VerificationResponse,
    summary="Retrieve Existing Media Analysis",
    description="Retrieves a previously computed media analysis report by ID.",
)
async def get_media_analysis_endpoint(analysis_id: str) -> VerificationResponse:
    """Retrieves an existing media analysis report by analysis_id."""
    if analysis_id in MEDIA_ANALYSES_CACHE:
        return MEDIA_ANALYSES_CACHE[analysis_id]
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Media analysis report '{analysis_id}' not found.",
    )

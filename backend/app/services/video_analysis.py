"""
Video Misinformation and Forensic Frame Analysis Service (Phase 5).
Extracts temporal keyframes using OpenCV, applies OCR across sampled frames,
timestamps on-screen captions, and verifies extracted claims against news registries.
"""

from datetime import datetime, timezone
from typing import List, Tuple, Optional
import cv2
import numpy as np

from app.config import settings
from app.schemas.analysis import (
    InputType,
    VerificationResponse,
    VerdictType,
    TimestampedFinding,
    MediaAnalysisMetadata,
    AnalysisMetadata,
)
from app.services.media_validation import (
    validate_video_bytes,
    temporary_media_file,
    MediaValidationError,
)
from app.services.image_analysis import get_ocr_reader
from app.services.text_analysis import extract_claims
from app.services.news_search import retrieve_evidence_for_claims
from app.services.claim_verifier import verify_claim_pipeline


def format_seconds(seconds: float) -> str:
    """Formats float seconds into MM:SS string."""
    mins = int(seconds // 60)
    secs = int(seconds % 60)
    return f"{mins:02d}:{secs:02d}"


def sample_frames_and_extract_ocr(
    video_path: str,
) -> Tuple[float, Tuple[int, int], List[TimestampedFinding], List[str]]:
    """
    Opens video via OpenCV, samples frames at configurable intervals,
    runs OCR on sampled frames to detect captions, and returns timestamped findings.
    """
    findings: List[TimestampedFinding] = []
    unique_text_snippets: List[str] = []
    seen_texts = set()

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise MediaValidationError("Failed to open video file. Video stream is corrupted or unreadable.")

    try:
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        duration = round(total_frames / float(fps), 2) if total_frames > 0 and fps > 0 else 0.0

        if duration > settings.MAX_VIDEO_DURATION_SECONDS:
            raise MediaValidationError(
                f"Video duration ({int(duration)}s) exceeds maximum allowed limit of {settings.MAX_VIDEO_DURATION_SECONDS}s."
            )

        reader = get_ocr_reader()
        frame_step = max(1, int(fps * settings.VIDEO_SAMPLE_INTERVAL_SECONDS))
        current_frame = 0
        sampled_count = 0

        while current_frame < total_frames and sampled_count < settings.MAX_VIDEO_FRAMES_SAMPLED:
            cap.set(cv2.CAP_PROP_POS_FRAMES, current_frame)
            ret, frame = cap.read()
            if not ret or frame is None:
                break

            sec = round(current_frame / float(fps), 1)
            time_str = format_seconds(sec)

            if reader is not None:
                # Convert BGR OpenCV frame to RGB numpy array
                rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                ocr_results = reader.readtext(rgb_frame)

                frame_texts = []
                for _, text, conf in ocr_results:
                    clean_t = text.strip()
                    if clean_t and conf > 0.25 and len(clean_t) > 3:
                        frame_texts.append(clean_t)

                if frame_texts:
                    joined = " ".join(frame_texts)
                    norm_joined = joined.lower()
                    if norm_joined not in seen_texts:
                        seen_texts.add(norm_joined)
                        unique_text_snippets.append(joined)
                        findings.append(
                            TimestampedFinding(
                                timestamp_seconds=sec,
                                timestamp_formatted=time_str,
                                finding_type="on_screen_text",
                                text=joined,
                            )
                        )

            sampled_count += 1
            current_frame += frame_step

        return duration, (width, height), findings, unique_text_snippets
    finally:
        cap.release()


async def process_video_for_analysis(
    video_bytes: bytes,
    original_filename: str = "uploaded_video.mp4",
    user_reviewed_text: Optional[str] = None,
) -> VerificationResponse:
    """
    Full video verification pipeline:
    1. Validates magic bytes signature, format, and file size.
    2. Writes to temporary file and samples keyframes at intervals.
    3. Runs OCR across sampled frames to detect on-screen statements and headlines.
    4. Connects extracted claims to the multi-source verification pipeline.
    """
    start_time = datetime.now(timezone.utc)

    # 1. Validation & Format Detection
    fmt = validate_video_bytes(video_bytes, original_filename)

    # 2. Keyframe Sampling & OCR in safe temporary container
    warnings: List[str] = [
        "Sampling inspection: Sampled keyframes at regular intervals rather than processing every frame to conserve resources.",
        "Note: TruthLens verifies factual assertions. Deepfake forensic models are not claimed unless explicitly integrated.",
    ]

    with temporary_media_file(video_bytes, suffix=f".{fmt}") as temp_path:
        duration, (width, height), findings, text_snippets = sample_frames_and_extract_ocr(temp_path)

    # Allow user reviewed text override if provided
    if user_reviewed_text and user_reviewed_text.strip():
        combined_text = user_reviewed_text.strip()
        findings.insert(
            0,
            TimestampedFinding(
                timestamp_seconds=0.0,
                timestamp_formatted="00:00",
                finding_type="user_reviewed_text",
                text=combined_text,
            ),
        )
    else:
        combined_text = " ".join(text_snippets).strip()

    media_meta = MediaAnalysisMetadata(
        filename=original_filename,
        file_size_bytes=len(video_bytes),
        file_type=f"video/{fmt}",
        duration_seconds=duration,
        dimensions=f"{width}x{height}",
        ocr_engine=settings.OCR_ENGINE if text_snippets else "none",
        sampled_frames_count=min(settings.MAX_VIDEO_FRAMES_SAMPLED, len(findings) + 1),
    )

    # 3. Handle Case: No Legible Text or Captions Detected in Sampled Frames
    if not combined_text or len(combined_text) < 4:
        duration_ms = int((datetime.now(timezone.utc) - start_time).total_seconds() * 1000)
        warnings.append(
            "No legible on-screen headlines, tickers, or captions could be detected across sampled video frames."
        )

        return VerificationResponse(
            request_id=f"tl-vid-{start_time.strftime('%Y%m%d%H%M%S')}",
            input_type=InputType.VIDEO,
            original_query=f"[Video Upload: {original_filename}]",
            status="insufficient_evidence",
            extracted_text="",
            extracted_claims=[],
            verdict=VerdictType.UNVERIFIED,
            verdict_label="Unverified / Insufficient On-Screen Evidence",
            confidence_score=None,
            confidence_explanation=(
                "Not enough evidence to score: No readable on-screen headlines, captions, or verifiable factual claims "
                "were detected across sampled video frames to evaluate."
            ),
            summary=(
                f"The submitted video ({original_filename}, duration {duration}s) contains no detected on-screen captions "
                f"or checkable text. Visual keyframes were sampled, but factual verification requires verifiable assertions."
            ),
            key_findings=[
                f"Video resolution: {width}x{height} pixels, duration: {duration}s.",
                f"Inspected sampled keyframes at {settings.VIDEO_SAMPLE_INTERVAL_SECONDS}s intervals.",
                "Zero checkable textual claims detected in sampled frames.",
            ],
            supporting_evidence=[],
            contradicting_evidence=[],
            contextual_evidence=[],
            missing_context=[
                "If this video portrays a breaking news event, you can type the verbal claim into the chat composer."
            ],
            verdict_explanation=(
                "TruthLens cross-references checkable factual assertions against verified databases. Videos without "
                "detectable text or verified audio transcripts cannot be evaluated."
            ),
            recommended_actions=[
                "Provide the accompanying headline or transcript to verify the factual context of this video.",
                "Check whether the clip was edited or taken out of context from an older broadcast.",
            ],
            timestamped_findings=findings,
            processing_warnings=warnings,
            media_metadata=media_meta,
            metadata=AnalysisMetadata(
                analysis_duration_ms=max(duration_ms, 50),
                retrieved_at=datetime.now(timezone.utc).isoformat(),
                sources_count=0,
                engine=f"TruthLens Multimodal Forensic Pipeline v{settings.VERSION}",
                search_provider=settings.SEARCH_PROVIDER,
            ),
            live_search_performed=False,
        )

    # 4. Extract Claims from On-Screen Text
    claims = extract_claims(combined_text)

    # 5. Retrieve Evidence
    evidence = await retrieve_evidence_for_claims(claims)

    # 6. Verify and Synthesize Full Report
    base_response = await verify_claim_pipeline(
        raw_query=combined_text,
        input_type=InputType.VIDEO,
        claims=claims,
        evidence=evidence,
        start_time_utc=start_time,
    )

    base_response.extracted_text = combined_text
    base_response.timestamped_findings = findings
    base_response.processing_warnings = warnings
    base_response.media_metadata = media_meta

    return base_response

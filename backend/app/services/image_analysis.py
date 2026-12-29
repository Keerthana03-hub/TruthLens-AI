"""
Image Forensics and OCR Text Verification Service (Phase 5).
Extracts text from images using EasyOCR, analyzes EXIF and digital creation signals,
and connects extracted claims to the TruthLens verification pipeline.
"""

import io
from datetime import datetime, timezone
from typing import List, Tuple, Optional
import numpy as np
from PIL import Image, ExifTags

from app.config import settings
from app.schemas.analysis import (
    InputType,
    VerificationResponse,
    VerdictType,
    VisualForensicSignal,
    MediaAnalysisMetadata,
    AnalysisMetadata,
    TimestampedFinding,
)
from app.services.media_validation import validate_image_bytes
from app.services.text_analysis import extract_claims
from app.services.news_search import retrieve_evidence_for_claims
from app.services.claim_verifier import verify_claim_pipeline

# Global lazy singleton for EasyOCR Reader
_EASYOCR_READER = None


def get_ocr_reader():
    """Lazy loader for EasyOCR Reader."""
    global _EASYOCR_READER
    if _EASYOCR_READER is None and settings.OCR_ENGINE == "easyocr":
        try:
            import easyocr
            _EASYOCR_READER = easyocr.Reader(["en"], gpu=False)
        except Exception as exc:
            print(f"[Warning] Could not initialize EasyOCR: {exc}")
            _EASYOCR_READER = None
    return _EASYOCR_READER


def extract_text_with_ocr(image_bytes: bytes) -> Tuple[str, List[str]]:
    """
    Runs OCR on image bytes and returns (full_text, list_of_detected_lines).
    Falls back gracefully if OCR engine is unavailable or uninstalled.
    """
    reader = get_ocr_reader()
    if reader is None:
        return "", []

    try:
        with Image.open(io.BytesIO(image_bytes)) as pil_img:
            # Convert to RGB numpy array for EasyOCR
            rgb_img = pil_img.convert("RGB")
            np_arr = np.array(rgb_img)

        results = reader.readtext(np_arr)
        lines = [text.strip() for (_, text, conf) in results if text.strip() and conf > 0.2]
        full_text = " ".join(lines).strip()
        return full_text, lines
    except Exception as exc:
        print(f"[OCR warning]: {exc}")
        return "", []


def extract_image_forensics(image_bytes: bytes) -> List[VisualForensicSignal]:
    """
    Inspects image metadata (EXIF) and digital manipulation indicators.
    Clearly distinguishes visual editing signals from factual misinformation.
    """
    signals: List[VisualForensicSignal] = []

    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            exif_raw = img.getexif()
            if exif_raw:
                exif_dict = {
                    ExifTags.TAGS.get(k, str(k)): v
                    for k, v in exif_raw.items()
                    if k in ExifTags.TAGS
                }

                software = exif_dict.get("Software", "")
                if software:
                    is_editor = any(
                        s in software.lower()
                        for s in ["photoshop", "gimp", "canva", "lightroom", "midjourney", "stable diffusion"]
                    )
                    signals.append(
                        VisualForensicSignal(
                            signal_type="software_edit",
                            label=f"Creation/Editing Software: {software}",
                            description=(
                                f"Image metadata records software attribution to '{software}'. Note that software editing "
                                f"includes routine cropping, re-saving, and compression as well as digital alterations."
                            ),
                            is_suspicious=is_editor,
                        )
                    )

                date_time = exif_dict.get("DateTimeOriginal") or exif_dict.get("DateTime")
                if date_time:
                    signals.append(
                        VisualForensicSignal(
                            signal_type="exif_metadata",
                            label=f"Capture Timestamp: {date_time}",
                            description=f"Original capture or export timestamp recorded in EXIF metadata.",
                            is_suspicious=False,
                        )
                    )

                camera_model = exif_dict.get("Model")
                if camera_model:
                    signals.append(
                        VisualForensicSignal(
                            signal_type="exif_metadata",
                            label=f"Hardware Device: {camera_model}",
                            description=f"Captured via hardware model {camera_model}.",
                            is_suspicious=False,
                        )
                    )
            else:
                signals.append(
                    VisualForensicSignal(
                        signal_type="exif_metadata",
                        label="No EXIF Metadata Present",
                        description=(
                            "Image contains no camera EXIF metadata. Most social media platforms (Twitter, Facebook, WhatsApp) "
                            "automatically strip EXIF metadata on upload to protect user privacy."
                        ),
                        is_suspicious=False,
                    )
                )
    except Exception:
        pass

    return signals


async def process_image_for_analysis(
    image_bytes: bytes,
    original_filename: str = "uploaded_image.jpg",
    user_reviewed_text: Optional[str] = None,
) -> VerificationResponse:
    """
    Full image verification pipeline:
    1. Validates magic bytes, size limits, and image integrity.
    2. Runs OCR to extract text from memes, headlines, or infographics.
    3. Allows user_reviewed_text override if user edited the OCR text.
    4. Extracts image forensic signals (EXIF, software attribution).
    5. Feeds extracted claims into the multi-source verification pipeline.
    """
    start_time = datetime.now(timezone.utc)

    # 1. Validation & Integrity Check
    fmt, (width, height) = validate_image_bytes(image_bytes, original_filename)

    # 2. Forensic Metadata Inspection
    forensic_signals = extract_image_forensics(image_bytes)

    # 3. OCR Text Extraction (or user reviewed override)
    warnings: List[str] = []
    if user_reviewed_text and user_reviewed_text.strip():
        text_to_verify = user_reviewed_text.strip()
        ocr_lines = [text_to_verify]
    else:
        text_to_verify, ocr_lines = extract_text_with_ocr(image_bytes)

    media_meta = MediaAnalysisMetadata(
        filename=original_filename,
        file_size_bytes=len(image_bytes),
        file_type=f"image/{fmt}",
        dimensions=f"{width}x{height}",
        ocr_engine=settings.OCR_ENGINE if text_to_verify else "none",
    )

    # 4. Handle Case: No Legible Text or Claims Detected
    if not text_to_verify or len(text_to_verify.strip()) < 4:
        duration_ms = int((datetime.now(timezone.utc) - start_time).total_seconds() * 1000)
        warnings.append(
            "No legible text, headlines, or captions could be extracted by OCR from this image. "
            "TruthLens fact-checks verifiable claims."
        )

        return VerificationResponse(
            request_id=f"tl-img-{start_time.strftime('%Y%m%d%H%M%S')}",
            input_type=InputType.IMAGE,
            original_query=f"[Image Upload: {original_filename}]",
            status="insufficient_evidence",
            extracted_text="",
            extracted_claims=[],
            verdict=VerdictType.UNVERIFIED,
            verdict_label="Unverified / Insufficient Textual Evidence",
            confidence_score=None,
            confidence_explanation=(
                "Not enough evidence to score: No readable text, headlines, or factual claims were detected "
                "in this image to cross-reference against news registries."
            ),
            summary=(
                f"The submitted image ({original_filename}) contains no detectable textual claims, headlines, "
                f"or captions. Visual metadata was extracted, but factual verification requires checkable statements."
            ),
            key_findings=[
                f"Image dimensions: {width}x{height} pixels ({fmt.upper()}).",
                "OCR scan completed with zero verifiable text passages.",
                "Factual verification cannot proceed without checkable text assertions.",
            ],
            supporting_evidence=[],
            contradicting_evidence=[],
            contextual_evidence=[],
            missing_context=[
                "If this image contains a quote or news event, consider typing the claim directly into the composer."
            ],
            verdict_explanation=(
                "TruthLens cross-references factual statements against official registries. Images without text "
                "cannot be fact-checked without contextual claim input."
            ),
            recommended_actions=[
                "Provide the accompanying social media caption or headline to verify the factual context of this photo.",
                "Check reverse-image registries to find the original publication context.",
            ],
            visual_forensics=forensic_signals,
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

    # 5. Extract Checkable Claims from Extracted Text
    claims = extract_claims(text_to_verify)

    # 6. Retrieve Multi-Source Evidence
    evidence = await retrieve_evidence_for_claims(claims)

    # 7. Synthesize Verification Report
    base_response = await verify_claim_pipeline(
        raw_query=text_to_verify,
        input_type=InputType.IMAGE,
        claims=claims,
        evidence=evidence,
        start_time_utc=start_time,
    )

    # Enrich with Phase 5 Media Specific Metadata
    base_response.extracted_text = text_to_verify
    base_response.visual_forensics = forensic_signals
    base_response.processing_warnings = warnings
    base_response.media_metadata = media_meta
    base_response.timestamped_findings = [
        TimestampedFinding(
            timestamp_seconds=0.0,
            timestamp_formatted="00:00",
            finding_type="on_screen_text",
            text=line,
        )
        for line in ocr_lines
        if line and len(line.strip()) > 0
    ]

    return base_response

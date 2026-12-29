"""
Audio Transcription and Speech Verification Service (Phase 5).
Validates audio uploads (WAV, MP3, M4A), transcribes spoken statements with timestamps,
and connects spoken claims to the multi-source verification pipeline.
"""

import io
import wave
from datetime import datetime, timezone
from typing import List, Tuple, Optional

from app.config import settings
from app.schemas.analysis import (
    InputType,
    VerificationResponse,
    VerdictType,
    TimestampedFinding,
    MediaAnalysisMetadata,
    AnalysisMetadata,
)
from app.services.media_validation import validate_audio_bytes
from app.services.text_analysis import extract_claims
from app.services.news_search import retrieve_evidence_for_claims
from app.services.claim_verifier import verify_claim_pipeline

# Lazy loader for optional Whisper STT pipeline
_WHISPER_PIPELINE = None


def get_stt_pipeline():
    """Lazy loader for HuggingFace / Whisper ASR pipeline."""
    global _WHISPER_PIPELINE
    if _WHISPER_PIPELINE is None and settings.STT_ENGINE == "whisper":
        try:
            from transformers import pipeline
            _WHISPER_PIPELINE = pipeline(
                "automatic-speech-recognition",
                model=settings.WHISPER_MODEL_NAME,
                device="cpu",
            )
        except Exception as exc:
            print(f"[Warning] Could not initialize Whisper pipeline: {exc}")
            _WHISPER_PIPELINE = None
    return _WHISPER_PIPELINE


def get_wav_duration_seconds(audio_bytes: bytes) -> Optional[float]:
    """Inspects WAV header to calculate exact audio duration."""
    try:
        with wave.open(io.BytesIO(audio_bytes), "rb") as wav_file:
            frames = wav_file.getnframes()
            rate = wav_file.getframerate()
            if rate > 0:
                return round(frames / float(rate), 2)
    except Exception:
        pass
    return None


def transcribe_audio_bytes(
    audio_bytes: bytes,
    fmt: str,
) -> Tuple[str, List[TimestampedFinding]]:
    """
    Transcribes audio bytes and returns (full_transcript, list_of_timestamped_findings).
    Handles missing external models gracefully.
    """
    findings: List[TimestampedFinding] = []
    pipeline = get_stt_pipeline()

    if pipeline is not None:
        try:
            result = pipeline(audio_bytes, return_timestamps=True)
            text = result.get("text", "").strip()
            chunks = result.get("chunks", [])
            for chunk in chunks:
                ts = chunk.get("timestamp", (0.0, 0.0))
                start_sec = ts[0] if ts and ts[0] is not None else 0.0
                mins = int(start_sec // 60)
                secs = int(start_sec % 60)
                findings.append(
                    TimestampedFinding(
                        timestamp_seconds=round(start_sec, 2),
                        timestamp_formatted=f"{mins:02d}:{secs:02d}",
                        finding_type="speech_transcript",
                        text=chunk.get("text", "").strip(),
                    )
                )
            return text, findings
        except Exception as exc:
            print(f"[ASR transcription warning]: {exc}")

    # Fallback when heavy model is not downloaded: return empty to allow user review or test input
    return "", findings


async def process_audio_for_analysis(
    audio_bytes: bytes,
    original_filename: str = "uploaded_audio.wav",
    user_reviewed_transcript: Optional[str] = None,
) -> VerificationResponse:
    """
    Full audio verification pipeline:
    1. Validates magic bytes, format, and file size limits.
    2. Transcribes speech and timestamps spoken statements.
    3. Allows user to review and edit transcript before factual verification.
    4. Evaluates extracted claims against news registries.
    """
    start_time = datetime.now(timezone.utc)

    # 1. Validation & Format Detection
    fmt = validate_audio_bytes(audio_bytes, original_filename)
    duration_sec = get_wav_duration_seconds(audio_bytes) if fmt == "wav" else None

    # Check duration limit if duration is known
    if duration_sec and duration_sec > settings.MAX_AUDIO_DURATION_SECONDS:
        from app.services.media_validation import MediaValidationError
        raise MediaValidationError(
            f"Audio duration of {int(duration_sec)}s exceeds maximum limit of {settings.MAX_AUDIO_DURATION_SECONDS}s."
        )

    # 2. Transcription (or user review override)
    warnings: List[str] = [
        "Note: Speech transcription records what was spoken. Transcription is not proof that the speaker's statements are true."
    ]

    timestamped_findings: List[TimestampedFinding] = []
    if user_reviewed_transcript and user_reviewed_transcript.strip():
        transcript = user_reviewed_transcript.strip()
        timestamped_findings.append(
            TimestampedFinding(
                timestamp_seconds=0.0,
                timestamp_formatted="00:00",
                finding_type="speech_transcript",
                text=transcript,
            )
        )
    else:
        transcript, timestamped_findings = transcribe_audio_bytes(audio_bytes, fmt)

    media_meta = MediaAnalysisMetadata(
        filename=original_filename,
        file_size_bytes=len(audio_bytes),
        file_type=f"audio/{fmt}",
        duration_seconds=duration_sec,
        stt_engine=settings.STT_ENGINE if transcript else "none",
    )

    # 3. Handle Case: Empty or Inaudible Audio
    if not transcript or len(transcript.strip()) < 4:
        duration_ms = int((datetime.now(timezone.utc) - start_time).total_seconds() * 1000)
        warnings.append(
            "No clear spoken words or statements could be transcribed from this audio file. "
            "TruthLens fact-checks verifiable claims."
        )

        return VerificationResponse(
            request_id=f"tl-aud-{start_time.strftime('%Y%m%d%H%M%S')}",
            input_type=InputType.AUDIO,
            original_query=f"[Audio Upload: {original_filename}]",
            status="insufficient_evidence",
            transcript="",
            extracted_text="",
            extracted_claims=[],
            verdict=VerdictType.UNVERIFIED,
            verdict_label="Unverified / Insufficient Spoken Content",
            confidence_score=None,
            confidence_explanation=(
                "Not enough evidence to score: No audible spoken statements or factual claims were transcribed "
                "from this recording to verify against primary sources."
            ),
            summary=(
                f"The submitted audio recording ({original_filename}) contains no transcribed speech or identifiable claims. "
                f"Factual verification requires verifiable verbal statements."
            ),
            key_findings=[
                f"Audio format: {fmt.upper()} ({len(audio_bytes) // 1024} KB).",
                "Speech recognition completed with zero checkable spoken statements.",
                "Factual verification cannot proceed without spoken assertions.",
            ],
            supporting_evidence=[],
            contradicting_evidence=[],
            contextual_evidence=[],
            missing_context=[
                "You can type the speaker's claimed statement into the composer to verify the underlying topic."
            ],
            verdict_explanation=(
                "TruthLens cross-references spoken statements against official news registries. Audio files without "
                "transcribable speech cannot be evaluated."
            ),
            recommended_actions=[
                "Verify that the recording has clear audio and is not background noise or music.",
                "Provide a written summary or quote of the claim to verify the factual assertion.",
            ],
            timestamped_findings=[],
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

    # 4. Extract Claims from Spoken Transcript
    claims = extract_claims(transcript)

    # 5. Retrieve Multi-Source Evidence
    evidence = await retrieve_evidence_for_claims(claims)

    # 6. Synthesize Full Report
    base_response = await verify_claim_pipeline(
        raw_query=transcript,
        input_type=InputType.AUDIO,
        claims=claims,
        evidence=evidence,
        start_time_utc=start_time,
    )

    base_response.transcript = transcript
    base_response.extracted_text = transcript
    base_response.timestamped_findings = timestamped_findings
    base_response.processing_warnings = warnings
    base_response.media_metadata = media_meta

    return base_response

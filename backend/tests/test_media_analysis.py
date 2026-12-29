"""
Unit and integration tests for TruthLens AI Step 5 Multimodal Misinformation Analysis.
Tests cover:
- Secure magic-byte and structural validation for image, video, and audio uploads.
- Image OCR text extraction, EXIF digital markers, and claim verification.
- Video keyframe temporal sampling, frame OCR, and duration bounds.
- Audio speech transcription, timestamped findings, and duration enforcement.
- Media cache retrieval (GET /api/analyze/media/{id}).
"""

import io
import struct
import wave
import pytest
from unittest.mock import patch, MagicMock
from PIL import Image
import cv2
import numpy as np
from fastapi.testclient import TestClient

from app.services.media_validation import (
    detect_image_format,
    detect_video_format,
    detect_audio_format,
    validate_image_bytes,
    validate_video_bytes,
    validate_audio_bytes,
    temporary_media_file,
    MediaValidationError,
    MediaSizeExceededError,
    MediaCorruptedError,
)
from app.schemas.analysis import InputType, VerdictType


def make_png_bytes(width=100, height=60, color=(255, 255, 255)) -> bytes:
    """Generate valid in-memory PNG bytes."""
    img = Image.new("RGB", (width, height), color=color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def make_jpeg_bytes(width=100, height=60, color=(200, 200, 200)) -> bytes:
    """Generate valid in-memory JPEG bytes."""
    img = Image.new("RGB", (width, height), color=color)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def make_wav_bytes(duration_sec: float = 1.0, sample_rate: int = 16000) -> bytes:
    """Generate valid in-memory WAV audio bytes with silence."""
    num_frames = int(duration_sec * sample_rate)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        # 16-bit PCM silence
        raw_data = struct.pack(f"<{num_frames}h", *([0] * num_frames))
        wf.writeframes(raw_data)
    return buf.getvalue()


def make_mp4_bytes(num_frames: int = 5, fps: int = 5, width: int = 64, height: int = 64) -> bytes:
    """Generate valid minimal in-memory MP4 video bytes using OpenCV."""
    import tempfile
    import os

    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tf:
        temp_path = tf.name

    try:
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        writer = cv2.VideoWriter(temp_path, fourcc, fps, (width, height))
        for _ in range(num_frames):
            frame = np.zeros((height, width, 3), dtype=np.uint8)
            writer.write(frame)
        writer.release()

        with open(temp_path, "rb") as f:
            data = f.read()
        return data
    finally:
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                pass


# ============================================================================
# 1. Validation & Security Boundaries Tests
# ============================================================================

def test_detect_image_format_png():
    data = make_png_bytes()
    assert detect_image_format(data) == "png"


def test_detect_image_format_jpeg():
    data = make_jpeg_bytes()
    assert detect_image_format(data) == "jpeg"


def test_detect_audio_format_wav():
    data = make_wav_bytes()
    assert detect_audio_format(data) == "wav"


def test_validate_corrupted_image_rejection():
    """Corrupted bytes pretending to be PNG must be rejected with MediaCorruptedError."""
    fake_png = b"\x89PNG\r\n\x1a\n" + b"Corrupted broken bytes that fail PIL"
    with pytest.raises(MediaCorruptedError):
        validate_image_bytes(fake_png, "fake.png")


def test_validate_oversized_file_rejection():
    """Files exceeding size limit must be rejected with MediaSizeExceededError."""
    data = make_png_bytes()
    with patch("app.services.media_validation.settings.MAX_IMAGE_SIZE_BYTES", 10):
        with pytest.raises(MediaSizeExceededError):
            validate_image_bytes(data, "test.png")


def test_validate_disallowed_magic_bytes_rejection():
    """File containing plain text must be rejected with MediaValidationError."""
    data = b"This is just plain text, not a PNG image."
    with pytest.raises(MediaValidationError, match="Unsupported image format"):
        validate_image_bytes(data, "claim.png")


def test_temporary_media_file_cleanup():
    """Verify temporary_media_file creates a temporary file and guarantees removal."""
    import os
    data = b"test temporary media content"
    created_path = None
    with temporary_media_file(data, ".tmp") as filepath:
        created_path = filepath
        assert os.path.exists(created_path)
        with open(created_path, "rb") as f:
            assert f.read() == data
    # Outside context manager, file must be deleted
    assert not os.path.exists(created_path)


# ============================================================================
# 2. Image Analysis Endpoint Tests
# ============================================================================

def test_analyze_image_insufficient_evidence_when_no_text(client: TestClient):
    """An image with no text returns an honest unverified verdict with insufficient evidence."""
    png_data = make_png_bytes(width=80, height=80)
    
    # Mock EasyOCR reader to return no detected text
    with patch("app.services.image_analysis.get_ocr_reader") as mock_get_reader:
        mock_reader = MagicMock()
        mock_reader.readtext.return_value = []
        mock_get_reader.return_value = mock_reader

        files = {"file": ("blank_photo.png", png_data, "image/png")}
        response = client.post("/api/analyze/image", files=files)

        assert response.status_code == 200
        data = response.json()
        assert data["input_type"] == "image"
        assert data["verdict"] == VerdictType.UNVERIFIED.value
        assert data["confidence_score"] is None
        assert data["status"] == "insufficient_evidence"
        assert "no readable text" in data["confidence_explanation"].lower()
        assert data["media_metadata"]["filename"] == "blank_photo.png"
        assert len(data["processing_warnings"]) >= 1


def test_analyze_image_with_extracted_text_success(client: TestClient):
    """An image with detected claim text extracts claims and verifies against news evidence."""
    png_data = make_png_bytes(width=200, height=100)

    # Mock EasyOCR to return a viral breaking claim
    ocr_result = [
        ([[0, 0], [100, 0], [100, 20], [0, 20]], "Breaking: Viral news claims massive solar flare will trigger internet apocalypse", 0.96)
    ]

    with patch("app.services.image_analysis.get_ocr_reader") as mock_get_reader:
        mock_reader = MagicMock()
        mock_reader.readtext.return_value = ocr_result
        mock_get_reader.return_value = mock_reader

        files = {"file": ("news_screenshot.png", png_data, "image/png")}
        response = client.post("/api/analyze/image", files=files)

        assert response.status_code == 200
        data = response.json()
        assert data["input_type"] == "image"
        assert "solar flare" in data["extracted_text"].lower()
        assert "easyocr" in data["media_metadata"]["ocr_engine"].lower()
        assert len(data["extracted_claims"]) >= 1
        assert data["verdict"] in [v.value for v in VerdictType]
        assert isinstance(data["timestamped_findings"], list)
        assert len(data["timestamped_findings"]) >= 1
        assert data["timestamped_findings"][0]["finding_type"] == "on_screen_text"


def test_analyze_image_with_user_text_override(client: TestClient):
    """Allow user to supply review/override text alongside image upload."""
    png_data = make_png_bytes(width=100, height=100)

    files = {"file": ("photo.png", png_data, "image/png")}
    data_form = {"user_text": "Scientists discover revolutionary battery lasting 50 years on single charge"}

    response = client.post("/api/analyze/image", files=files, data=data_form)
    assert response.status_code == 200
    data = response.json()
    assert data["input_type"] == "image"
    assert "battery" in data["extracted_text"].lower()


def test_analyze_image_corrupted_file_rejection(client: TestClient):
    """Corrupted uploads return 400 with a descriptive error message."""
    files = {"file": ("corrupted.png", b"Not an image at all", "image/png")}
    response = client.post("/api/analyze/image", files=files)
    assert response.status_code == 400
    data = response.json()
    assert "error" in data


# ============================================================================
# 3. Video Analysis Endpoint Tests
# ============================================================================

def test_analyze_video_endpoint_success(client: TestClient):
    """Valid video upload is sampled across keyframes, extracts text and verifies."""
    mp4_data = make_mp4_bytes(num_frames=6, fps=5)

    ocr_result = [
        ([[0, 0], [10, 0], [10, 10], [0, 10]], "Emergency announcement: Global grid shutdown scheduled", 0.92)
    ]

    with patch("app.services.video_analysis.get_ocr_reader") as mock_get_reader:
        mock_reader = MagicMock()
        mock_reader.readtext.return_value = ocr_result
        mock_get_reader.return_value = mock_reader

        files = {"file": ("viral_clip.mp4", mp4_data, "video/mp4")}
        response = client.post("/api/analyze/video", files=files)

        assert response.status_code == 200
        data = response.json()
        assert data["input_type"] == "video"
        assert data["media_metadata"]["filename"] == "viral_clip.mp4"
        assert data["media_metadata"]["sampled_frames_count"] >= 1
        assert "grid shutdown" in data["extracted_text"].lower()
        assert len(data["timestamped_findings"]) >= 1
        assert "00:00" in data["timestamped_findings"][0]["timestamp_formatted"]


def test_analyze_video_corrupted_rejection(client: TestClient):
    """Corrupted video upload returns 400 Bad Request."""
    files = {"file": ("bad_video.mp4", b"not a video stream", "video/mp4")}
    response = client.post("/api/analyze/video", files=files)
    assert response.status_code == 400


def test_analyze_video_duration_limit_enforced(client: TestClient):
    """Videos exceeding configured duration limit are rejected."""
    mp4_data = make_mp4_bytes(num_frames=5, fps=5)

    with patch("app.services.video_analysis.settings.MAX_VIDEO_DURATION_SECONDS", 0.1):
        files = {"file": ("too_long.mp4", mp4_data, "video/mp4")}
        response = client.post("/api/analyze/video", files=files)
        assert response.status_code == 400
        msg = response.json().get("detail") or response.json().get("error", {}).get("message", "")
        assert "exceeds maximum" in msg


# ============================================================================
# 4. Audio Analysis Endpoint Tests
# ============================================================================

def test_analyze_audio_endpoint_with_user_transcript(client: TestClient):
    """Audio upload with user-reviewed transcript proceeds directly to factual verification."""
    wav_data = make_wav_bytes(duration_sec=0.5)

    files = {"file": ("interview.wav", wav_data, "audio/wav")}
    data_form = {"user_transcript": "The Prime Minister declared a nationwide currency change yesterday."}

    response = client.post("/api/analyze/audio", files=files, data=data_form)
    assert response.status_code == 200
    data = response.json()
    assert data["input_type"] == "audio"
    assert data["media_metadata"]["filename"] == "interview.wav"
    assert data["media_metadata"]["duration_seconds"] == pytest.approx(0.5, abs=0.1)
    assert "currency change" in data["transcript"]
    assert len(data["timestamped_findings"]) >= 1


def test_analyze_audio_insufficient_evidence_when_silent(client: TestClient):
    """Silent or inaudible audio without user transcript returns an honest unverified verdict."""
    wav_data = make_wav_bytes(duration_sec=0.5)

    files = {"file": ("silent.wav", wav_data, "audio/wav")}
    response = client.post("/api/analyze/audio", files=files)

    assert response.status_code == 200
    data = response.json()
    assert data["input_type"] == "audio"
    assert data["verdict"] == VerdictType.UNVERIFIED.value
    assert data["confidence_score"] is None
    assert "no audible spoken statements" in data["confidence_explanation"].lower() or "transcribed" in data["confidence_explanation"].lower()


def test_analyze_audio_duration_limit_enforced(client: TestClient):
    """Audio exceeding max duration limit is rejected."""
    wav_data = make_wav_bytes(duration_sec=1.0)

    with patch("app.services.audio_analysis.settings.MAX_AUDIO_DURATION_SECONDS", 0.2):
        files = {"file": ("long.wav", wav_data, "audio/wav")}
        response = client.post("/api/analyze/audio", files=files)
        assert response.status_code == 400
        msg = response.json().get("detail") or response.json().get("error", {}).get("message", "")
        assert "exceeds maximum limit" in msg


# ============================================================================
# 5. Media Cache Retrieval Endpoint Tests
# ============================================================================

def test_get_media_analysis_cached_and_404(client: TestClient):
    """Test retrieving existing media analysis by ID and 404 for missing IDs."""
    png_data = make_png_bytes()

    files = {"file": ("cached_test.png", png_data, "image/png")}
    create_res = client.post("/api/analyze/image", files=files)
    assert create_res.status_code == 200
    analysis_id = create_res.json()["request_id"]

    # Retrieve cached analysis
    get_res = client.get(f"/api/analyze/media/{analysis_id}")
    assert get_res.status_code == 200
    assert get_res.json()["request_id"] == analysis_id

    # Non-existent ID returns 404
    not_found_res = client.get("/api/analyze/media/tl-nonexistent-12345")
    assert not_found_res.status_code == 404

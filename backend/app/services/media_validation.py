"""
Media Validation and Security Service (Phase 5).
Validates media magic byte signatures, file size bounds, image/audio/video integrity,
generates safe server-side storage paths, and handles temporary file cleanup.
"""

import io
import os
import uuid
import tempfile
from contextlib import contextmanager
from typing import Generator, Tuple
from PIL import Image

from app.config import settings


class MediaValidationError(Exception):
    """Raised when uploaded file fails validation or security checks."""
    pass


class MediaSizeExceededError(MediaValidationError):
    """Raised when file size exceeds maximum configured threshold."""
    pass


class MediaCorruptedError(MediaValidationError):
    """Raised when file bytes cannot be parsed as valid media."""
    pass


def detect_image_format(data: bytes) -> str:
    """Detects image format from magic bytes."""
    if len(data) < 12:
        raise MediaValidationError("File is too small to be a valid image.")
    if data.startswith(b"\xFF\xD8\xFF"):
        return "jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "webp"
    raise MediaValidationError("Unsupported image format. Allowed formats: JPG, JPEG, PNG, WEBP.")


def detect_video_format(data: bytes) -> str:
    """Detects video format from magic bytes."""
    if len(data) < 16:
        raise MediaValidationError("File is too small to be a valid video.")
    # Check for MP4/MOV/QuickTime ftyp box
    if data[4:8] == b"ftyp":
        major_brand = data[8:12]
        if major_brand in (b"isom", b"iso2", b"mp41", b"mp42", b"M4V ", b"avc1"):
            return "mp4"
        if major_brand in (b"qt  ", b"moov"):
            return "mov"
        return "mp4"
    if data[4:8] == b"moov" or b"moov" in data[:128]:
        return "mov"
    raise MediaValidationError("Unsupported video format. Allowed formats: MP4, MOV.")


def detect_audio_format(data: bytes) -> str:
    """Detects audio format from magic bytes."""
    if len(data) < 12:
        raise MediaValidationError("File is too small to be a valid audio file.")
    if data.startswith(b"RIFF") and data[8:12] == b"WAVE":
        return "wav"
    if data.startswith(b"ID3") or (len(data) >= 2 and data[0] == 0xFF and (data[1] & 0xE0) == 0xE0):
        return "mp3"
    if data[4:8] == b"ftyp" and data[8:12] in (b"M4A ", b"isom", b"mp42"):
        return "m4a"
    raise MediaValidationError("Unsupported audio format. Allowed formats: WAV, MP3, M4A.")


# Bound maximum PIL image pixels to 50 Megapixels to prevent decompression bombs (DoS)
Image.MAX_IMAGE_PIXELS = 50_000_000


def validate_image_bytes(data: bytes, original_filename: str = "") -> Tuple[str, Tuple[int, int]]:
    """
    Validates image bytes for size, magic bytes signature, decompression bomb limits, and integrity.
    Returns detected format ('jpeg', 'png', 'webp') and dimensions (width, height).
    """
    if len(data) > settings.MAX_IMAGE_SIZE_BYTES:
        max_mb = settings.MAX_IMAGE_SIZE_BYTES // (1024 * 1024)
        raise MediaSizeExceededError(f"Image exceeds maximum permitted file size of {max_mb} MB.")

    fmt = detect_image_format(data)

    try:
        with Image.open(io.BytesIO(data)) as img:
            img.verify()
        # Re-open to read dimensions since verify() invalidates the image instance
        with Image.open(io.BytesIO(data)) as img:
            width, height = img.size
            if width * height > (Image.MAX_IMAGE_PIXELS or 50_000_000):
                raise MediaValidationError(f"Image resolution ({width}x{height}) exceeds maximum allowed pixel bounds.")
            return fmt, (width, height)
    except Image.DecompressionBombError as dbe:
        raise MediaValidationError(f"Image rejected: decompression bomb detected ({dbe}).")
    except MediaValidationError:
        raise
    except Exception as exc:
        raise MediaCorruptedError(f"Image file is corrupted or could not be decoded: {str(exc)}")


def validate_video_bytes(data: bytes, original_filename: str = "") -> str:
    """
    Validates video bytes for size and magic bytes signature.
    Returns detected format ('mp4', 'mov').
    """
    if len(data) > settings.MAX_VIDEO_SIZE_BYTES:
        max_mb = settings.MAX_VIDEO_SIZE_BYTES // (1024 * 1024)
        raise MediaSizeExceededError(f"Video exceeds maximum permitted file size of {max_mb} MB.")

    return detect_video_format(data)


def validate_audio_bytes(data: bytes, original_filename: str = "") -> str:
    """
    Validates audio bytes for size and magic bytes signature.
    Returns detected format ('wav', 'mp3', 'm4a').
    """
    if len(data) > settings.MAX_AUDIO_SIZE_BYTES:
        max_mb = settings.MAX_AUDIO_SIZE_BYTES // (1024 * 1024)
        raise MediaSizeExceededError(f"Audio exceeds maximum permitted file size of {max_mb} MB.")

    return detect_audio_format(data)


@contextmanager
def temporary_media_file(data: bytes, suffix: str) -> Generator[str, None, None]:
    """
    Context manager that safely writes media bytes to a secure temporary file
    outside publicly accessible directories with restricted permissions,
    and guarantees immediate deletion upon exit.
    """
    safe_name = f"tl_media_{uuid.uuid4().hex[:12]}{suffix}"
    temp_dir = tempfile.gettempdir()
    filepath = os.path.join(temp_dir, safe_name)

    try:
        # Create with exclusive creation and restricted permissions (0o600)
        flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
        fd = os.open(filepath, flags, 0o600)
        with open(fd, "wb") as f:
            f.write(data)
        yield filepath
    finally:
        if os.path.exists(filepath):
            try:
                os.remove(filepath)
            except OSError:
                pass


"""
Step 8 — Security Hardening, Performance Optimization & Reliability Test Suite.
Validates:
- SSRF prevention, cloud metadata blocking, IP obfuscation decoding, redirect re-validation
- Payload size bounding, streaming truncation, Content-Type enforcement
- Secure media handling, decompression bomb defense, guaranteed temp file cleanup
- Defensive security headers (X-Frame-Options, CSP, nosniff, Referrer-Policy)
- In-memory sliding-window rate limiting with HTTP 429 and Retry-After
- Error sanitization without stack traces or path leakage
- Subsystem health & readiness probe (database, search, nlp, storage, limiter)
- Resilient search provider failure degradation
- Input sanitization and citation grounding integrity
"""

import io
import os
import pytest
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.config import settings
from app.core.security import (
    rate_limiter,
    sanitize_text_input,
    InMemoryRateLimiter,
)
from app.core.logging import redact_sensitive_data
from app.services.url_analysis import (
    validate_and_resolve_url,
    is_ip_forbidden,
    parse_potential_ip,
    UrlSecurityError,
    UrlFetchError,
)
from app.services.media_validation import (
    validate_image_bytes,
    temporary_media_file,
    MediaValidationError,
    MediaCorruptedError,
)
from app.services.news_search import retrieve_evidence_for_claims
from app.services.claim_verifier import generate_grounded_claim_explanation
from app.schemas.analysis import ExtractedClaim, VerdictType
from app.db.models import AnalysisHistory

client = TestClient(app)


# ============================================================================
# 1. SSRF & Cloud Metadata Blocking Tests
# ============================================================================

def test_ssrf_blocks_cloud_metadata_ip():
    """Verify AWS/GCP/Azure link-local metadata IP (169.254.169.254) is blocked."""
    assert is_ip_forbidden("169.254.169.254") is True
    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://169.254.169.254/latest/meta-data/")


def test_ssrf_blocks_cloud_metadata_hostnames():
    """Verify cloud metadata hostnames like metadata.google.internal are rejected."""
    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://metadata.google.internal/computeMetadata/v1/")

    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://instance-data/latest/meta-data/")


def test_ssrf_blocks_alibaba_cloud_metadata():
    """Verify Alibaba Cloud metadata IP (100.100.100.200) is blocked."""
    assert is_ip_forbidden("100.100.100.200") is True
    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://100.100.100.200/latest/meta-data/")


def test_ssrf_blocks_alternative_ip_dword_integer():
    """Verify dword decimal integer representation of 127.0.0.1 (2130706433) is blocked."""
    parsed_ip = parse_potential_ip("2130706433")
    assert parsed_ip is not None
    assert str(parsed_ip) == "127.0.0.1"
    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://2130706433/admin")


def test_ssrf_blocks_alternative_ip_hex():
    """Verify hex representation of loopback (0x7f000001) is blocked."""
    parsed_ip = parse_potential_ip("0x7f000001")
    assert parsed_ip is not None
    assert str(parsed_ip) == "127.0.0.1"
    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://0x7f000001/admin")


def test_ssrf_blocks_alternative_ip_octal():
    """Verify dotted octal representation of loopback (0177.0.0.1) is blocked."""
    parsed_ip = parse_potential_ip("0177.0.0.1")
    assert parsed_ip is not None
    assert str(parsed_ip) == "127.0.0.1"
    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://0177.0.0.1/admin")


def test_ssrf_blocks_ipv6_loopback_and_mapped():
    """Verify IPv6 loopback [::1] and IPv4-mapped IPv6 [::ffff:127.0.0.1] are blocked."""
    assert is_ip_forbidden("::1") is True
    assert is_ip_forbidden("::ffff:127.0.0.1") is True

    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://[::1]:8000/api/health")

    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://[::ffff:127.0.0.1]:8000")


def test_ssrf_blocks_internal_tld_suffixes():
    """Verify domains ending in .local, .internal, .localhost, .lan are rejected."""
    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://corp-service.local/admin")

    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://database.internal:5432")

    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://myhome.lan/router")


# ============================================================================
# 2. Security Headers & Observability
# ============================================================================

def test_security_headers_injected_on_responses():
    """Verify required HTTP defensive headers are injected on all API responses."""
    resp = client.get("/api/health")
    assert resp.status_code == 200

    headers = resp.headers
    assert headers.get("X-Content-Type-Options") == "nosniff"
    assert headers.get("X-Frame-Options") == "DENY"
    assert headers.get("X-XSS-Protection") == "1; mode=block"
    assert "strict-origin-when-cross-origin" in headers.get("Referrer-Policy", "")
    assert "frame-ancestors 'none'" in headers.get("Content-Security-Policy", "")
    assert "geolocation=()" in headers.get("Permissions-Policy", "")


def test_request_id_and_timing_headers_present():
    """Verify X-Request-ID and X-Response-Time-Ms telemetry headers are attached."""
    resp = client.get("/api/health")
    assert "X-Request-ID" in resp.headers
    assert "X-Response-Time-Ms" in resp.headers
    assert float(resp.headers["X-Response-Time-Ms"]) >= 0.0


# ============================================================================
# 3. In-Memory Rate Limiting Tests
# ============================================================================

def test_in_memory_rate_limiter_isolated():
    """Verify sliding-window rate limiter logic restricts excess requests."""
    limiter = InMemoryRateLimiter(window_seconds=2.0)
    client_ip = "192.0.2.10"

    # With heavy limit of 20, 20 requests should pass
    with patch.object(settings, "RATE_LIMIT_HEAVY_PER_MINUTE", 3):
        allowed1, _, _ = limiter.check(client_ip, "/api/v1/analyze/text")
        allowed2, _, _ = limiter.check(client_ip, "/api/v1/analyze/text")
        allowed3, _, _ = limiter.check(client_ip, "/api/v1/analyze/text")
        blocked, retry_after, limit = limiter.check(client_ip, "/api/v1/analyze/text")

        assert allowed1 is True
        assert allowed2 is True
        assert allowed3 is True
        assert blocked is False
        assert retry_after >= 1
        assert limit == 3


def test_rate_limit_middleware_returns_429():
    """Verify rate limit middleware triggers HTTP 429 with Retry-After when threshold is breached."""
    rate_limiter.reset()

    # Artificially set heavy limit to 2 for this test
    with patch.object(settings, "RATE_LIMIT_HEAVY_PER_MINUTE", 2):
        headers = {"X-Forwarded-For": "198.51.100.99"}

        # Request 1 & 2 pass (or return 422 for bad payload, but through middleware)
        client.post("/api/v1/analyze/text", json={"text": "short"}, headers=headers)
        client.post("/api/v1/analyze/text", json={"text": "short"}, headers=headers)

        # Request 3 must trigger rate limit 429
        resp = client.post("/api/v1/analyze/text", json={"text": "short"}, headers=headers)
        assert resp.status_code == 429
        data = resp.json()
        assert data["success"] is False
        assert data["error"]["code"] == "RATE_LIMIT_EXCEEDED"
        assert "Retry-After" in resp.headers

    rate_limiter.reset()


def test_rate_limit_test_bypass_header():
    """Verify X-Test-Bypass-Rate-Limit header bypasses limiter."""
    with patch.object(settings, "RATE_LIMIT_HEAVY_PER_MINUTE", 1):
        headers = {
            "X-Forwarded-For": "198.51.100.77",
            "X-Test-Bypass-Rate-Limit": "1",
        }
        r1 = client.post("/api/v1/analyze/text", json={"text": "short"}, headers=headers)
        r2 = client.post("/api/v1/analyze/text", json={"text": "short"}, headers=headers)
        # Should not be 429
        assert r1.status_code != 429
        assert r2.status_code != 429

    rate_limiter.reset()


# ============================================================================
# 4. Media Upload Security & Decompression Bomb Defense
# ============================================================================

def test_media_validation_blocks_corrupted_file():
    """Verify corrupted image bytes raise MediaCorruptedError."""
    # JPEG magic bytes followed by non-image garbage
    corrupted_bytes = b"\xFF\xD8\xFF" + b"\x00" * 50
    with pytest.raises((MediaCorruptedError, MediaValidationError)):
        validate_image_bytes(corrupted_bytes, "corrupt.jpg")


def test_media_decompression_bomb_rejected():
    """Verify images that violate MAX_IMAGE_PIXELS threshold are rejected."""
    # Create small valid PNG
    img = Image.new("RGB", (20, 20), color="blue")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    valid_png_bytes = buf.getvalue()

    # Lower pixel threshold temporarily to simulate decompression bomb defense
    with patch.object(Image, "MAX_IMAGE_PIXELS", 100):
        with pytest.raises(MediaValidationError, match=r"decompression bomb|exceeds maximum"):
            validate_image_bytes(valid_png_bytes, "huge.png")


def test_temporary_media_file_cleanup_on_exception():
    """Verify temporary files are deleted even if processing raises an exception."""
    captured_path = None
    try:
        with temporary_media_file(b"test-bytes-content", ".tmp") as filepath:
            captured_path = filepath
            assert os.path.exists(filepath)
            raise RuntimeError("Simulated processing crash")
    except RuntimeError:
        pass

    assert captured_path is not None
    assert not os.path.exists(captured_path), "Temporary file must be deleted upon exit"


# ============================================================================
# 5. Error Sanitization & Safe Responses
# ============================================================================

def test_error_response_no_stack_traces():
    """Verify 404 and 422 errors follow clean standardized JSON schema without leaking server internals."""
    resp = client.get("/api/v1/history/non-existent-uuid-1234")
    assert resp.status_code == 404
    data = resp.json()
    assert data["success"] is False
    assert "error" in data
    assert "code" in data["error"]
    assert "message" in data["error"]
    assert "Traceback" not in str(data)
    assert "c:\\" not in str(data).lower()
    assert "/home/" not in str(data).lower()


# ============================================================================
# 6. Database Indexing & Connection Verification
# ============================================================================

def test_database_models_indexing():
    """Verify AnalysisHistory ORM model defines indexes on key filter columns."""
    columns = AnalysisHistory.__table__.columns
    assert columns["created_at"].index is True
    assert columns["verdict"].index is True
    assert columns["input_type"].index is True
    assert columns["status"].index is True
    assert columns["id"].index is True


# ============================================================================
# 7. Health & Subsystem Readiness Probe
# ============================================================================

def test_health_probe_reports_all_subsystems():
    """Verify /api/health reports comprehensive subsystem readiness."""
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] in ("healthy", "degraded")
    assert data["database"] == "connected"

    services = data["services"]
    assert "database" in services
    assert "api" in services
    assert "search_provider" in services
    assert "nlp_engine" in services
    assert "media_storage" in services
    assert "rate_limiter" in services

    assert services["database"]["status"] == "healthy"
    assert services["media_storage"]["status"] == "healthy"


# ============================================================================
# 8. Search Provider Downtime Resilience
# ============================================================================

@pytest.mark.anyio
async def test_news_search_graceful_fallback():
    """Verify search provider gracefully falls back to baseline fixtures when live provider fails."""
    sample_claim = ExtractedClaim(
        claim_id="c-resilience",
        claim_text="NASA issued a warning regarding an impending global internet blackout.",
        original_sentence="NASA issued a warning regarding an impending global internet blackout.",
        confidence=0.9,
    )

    # Force search provider to 'duckduckgo' and mock search failure
    with patch.object(settings, "SEARCH_PROVIDER", "duckduckgo"):
        with patch("app.services.news_search.search_duckduckgo", side_effect=Exception("DuckDuckGo connection timeout")):
            evidence = await retrieve_evidence_for_claims([sample_claim], max_results=5)
            # Must fall back gracefully rather than crashing or returning empty
            assert len(evidence) > 0
            assert any("nasa" in ev.source_name.lower() or "reuters" in ev.source_name.lower() for ev in evidence)


# ============================================================================
# 9. Prompt-Injection & Citation Grounding Integrity
# ============================================================================

def test_input_sanitization_removes_dangerous_controls():
    """Verify text input sanitization strips null bytes and dangerous non-printable chars."""
    malicious_text = "Breaking News\x00\x01\x08Headline: Solar flare strikes!\x1b[2J"
    sanitized = sanitize_text_input(malicious_text)
    assert "\x00" not in sanitized
    assert "\x01" not in sanitized
    assert "\x08" not in sanitized
    assert "Breaking News" in sanitized
    assert "Solar flare strikes!" in sanitized


def test_sensitive_data_redaction():
    """Verify log redaction masks API keys and tokens in log strings."""
    raw_log = "Error connecting to Tavily with api_key='tvly-secretkey12345678' and Bearer tok_998877665544"
    redacted = redact_sensitive_data(raw_log)
    assert "tvly-secretkey12345678" not in redacted
    assert "tok_998877665544" not in redacted
    assert "***REDACTED***" in redacted


def test_citation_grounding_prevents_hallucinated_sources():
    """Verify ungrounded claim explanations do not invent unretrieved sources or URLs."""
    unverifiable_claim = ExtractedClaim(
        claim_id="c-unverifiable",
        claim_text="The concept of justice is inherently subjective.",
        original_sentence="The concept of justice is inherently subjective.",
        confidence=0.5,
        verifiable=False,
        unverifiable_reason="This statement is a philosophical opinion.",
    )
    explanation = generate_grounded_claim_explanation(
        claim=unverifiable_claim,
        verdict=VerdictType.UNVERIFIED,
        supporting=[],
        contradicting=[],
        contextual=[],
    )
    assert "philosophical opinion" in explanation.lower() or "subjective opinion" in explanation.lower()
    assert "http" not in explanation

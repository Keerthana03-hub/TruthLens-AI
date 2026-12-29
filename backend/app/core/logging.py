"""
Structured Logging, Sensitive Data Redaction, and Request Tracing Middleware (Step 8).
Ensures observability without leaking credentials, API keys, or raw personal data.
"""

import logging
import re
import time
import uuid
from typing import Any, Dict
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response

# Configure base logger
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [%(name)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("truthlens")

# Patterns for sensitive token redaction
SENSITIVE_PATTERNS = [
    (re.compile(r"(?i)(api[_-]?key\s*[:=]\s*['\"]?)([A-Za-z0-9_\-]{8,})(['\"]?)"), r"\1***REDACTED***\3"),
    (re.compile(r"(?i)(bearer\s+)([A-Za-z0-9_\.\-]{8,})"), r"\1***REDACTED***"),
    (re.compile(r"(?i)(password\s*[:=]\s*['\"]?)([^'\"\s&]+)(['\"]?)"), r"\1***REDACTED***\3"),
    (re.compile(r"(?i)(secret\s*[:=]\s*['\"]?)([^'\"\s&]+)(['\"]?)"), r"\1***REDACTED***\3"),
]


def redact_sensitive_data(text: str) -> str:
    """Replaces secrets, API keys, and authorization headers with safe redaction masks."""
    if not isinstance(text, str):
        return str(text)
    redacted = text
    for pattern, replacement in SENSITIVE_PATTERNS:
        redacted = pattern.sub(replacement, redacted)
    return redacted


def log_audit_event(event_type: str, details: Dict[str, Any]) -> None:
    """Logs a structured security audit event."""
    safe_details = {k: redact_sensitive_data(str(v)) for k, v in details.items()}
    logger.info(f"[AUDIT] event={event_type} {safe_details}")


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """
    Middleware that attaches request IDs, tracks response latencies,
    and logs structured request telemetry.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        start_time = time.perf_counter()
        request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]

        # Store in request state for downstream handlers
        request.state.request_id = request_id

        try:
            response = await call_next(request)
            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

            response.headers["X-Request-ID"] = request_id
            response.headers["X-Response-Time-Ms"] = str(duration_ms)

            # Avoid spamming logs with routine static/docs polling
            path = request.url.path
            if not path.startswith("/static") and path != "/favicon.ico":
                logger.info(
                    f"[REQ {request_id}] {request.method} {path} "
                    f"-> {response.status_code} ({duration_ms}ms)"
                )

            return response
        except Exception as exc:
            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
            logger.error(
                f"[REQ {request_id}] {request.method} {request.url.path} "
                f"FAILED after {duration_ms}ms: {exc.__class__.__name__}: {str(exc)}"
            )
            raise

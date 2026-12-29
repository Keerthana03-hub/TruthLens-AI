"""
Security Utilities, Defensive Headers Middleware, and In-Memory Rate Limiter (Step 8).
Provides production-grade defenses against abuse, clickjacking, MIME sniffing, and DoS.
"""

import time
import threading
from typing import Dict, Tuple, Deque
from collections import deque
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response, JSONResponse

from app.config import settings


def sanitize_text_input(raw: str, max_chars: int = 50000) -> str:
    """
    Sanitizes user or scraped text inputs:
    - Removes null bytes and dangerous control characters.
    - Preserves normal printable characters, spaces, and line breaks.
    - Limits string length to bounded maximum.
    """
    if not raw:
        return ""

    # Remove null bytes and non-printable control characters (ASCII 0-8, 11-12, 14-31, 127)
    cleaned = "".join(
        ch for ch in raw
        if ch in ("\n", "\r", "\t") or (ord(ch) >= 32 and ord(ch) != 127)
    )

    return cleaned[:max_chars].strip()


class InMemoryRateLimiter:
    """
    Thread-safe, sliding-window in-memory rate limiter.
    Maintains separate request limits for heavy analytical workloads
    versus lightweight discovery or telemetry queries.
    """

    def __init__(self, window_seconds: float = 60.0):
        self.window_seconds = window_seconds
        self._lock = threading.Lock()
        self._history: Dict[str, Deque[float]] = {}

    def _get_category(self, path: str) -> str:
        """Determines if path represents an expensive AI or scraping operation."""
        p = path.lower()
        if (
            "/api/v1/analyze" in p
            or "/api/v1/media" in p
            or "/api/v1/claims" in p
            or ("/api/v1/history" in p and p.endswith("/report"))
            or "/evaluation/run" in p
        ):
            return "heavy"
        return "general"

    def check(self, client_ip: str, path: str) -> Tuple[bool, int, int]:
        """
        Checks whether client IP is allowed to proceed.
        Returns: (is_allowed, retry_after_seconds, limit_applied)
        """
        now = time.time()
        category = self._get_category(path)
        limit = (
            settings.RATE_LIMIT_HEAVY_PER_MINUTE
            if category == "heavy"
            else settings.RATE_LIMIT_GENERAL_PER_MINUTE
        )

        key = f"{client_ip}:{category}"

        with self._lock:
            if key not in self._history:
                self._history[key] = deque()

            bucket = self._history[key]

            # Expire timestamps older than sliding window
            cutoff = now - self.window_seconds
            while bucket and bucket[0] < cutoff:
                bucket.popleft()

            if len(bucket) >= limit:
                oldest = bucket[0]
                retry_after = max(1, int(self.window_seconds - (now - oldest)))
                return False, retry_after, limit

            # Record current request timestamp
            bucket.append(now)
            return True, 0, limit

    def reset(self) -> None:
        """Resets all recorded rate limit history (useful in test teardown)."""
        with self._lock:
            self._history.clear()

    @property
    def active_keys_count(self) -> int:
        """Returns number of active client keys currently tracked."""
        with self._lock:
            return len(self._history)


# Global singleton instance
rate_limiter = InMemoryRateLimiter()


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """
    Middleware injecting strict security headers on all HTTP responses:
    - X-Content-Type-Options: nosniff
    - X-Frame-Options: DENY
    - X-XSS-Protection: 1; mode=block
    - Referrer-Policy: strict-origin-when-cross-origin
    - Permissions-Policy: restricted features
    - Content-Security-Policy: frame-ancestors 'none'
    - Strict-Transport-Security: HSTS when configured
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        response = await call_next(request)

        if settings.SECURITY_HEADERS_ENABLED:
            response.headers["X-Content-Type-Options"] = "nosniff"
            response.headers["X-Frame-Options"] = "DENY"
            response.headers["X-XSS-Protection"] = "1; mode=block"
            response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
            response.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
            response.headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none';"

            if settings.HSTS_ENABLED:
                response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

        return response


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Middleware enforcing rate limits on incoming API requests.
    Returns HTTP 429 Too Many Requests with Retry-After when thresholds are crossed.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        # Skip rate limiting if globally disabled
        if not settings.RATE_LIMIT_ENABLED:
            return await call_next(request)

        # Allow explicit test bypass header if present
        if request.headers.get("X-Test-Bypass-Rate-Limit") == "1":
            return await call_next(request)

        # Skip docs and openapi schema endpoints
        path = request.url.path
        if path in ("/docs", "/redoc", "/openapi.json"):
            return await call_next(request)

        # Determine client IP address safely
        forwarded = request.headers.get("X-Forwarded-For")
        if forwarded:
            client_ip = forwarded.split(",")[0].strip()
        elif request.client and request.client.host:
            client_ip = request.client.host
        else:
            client_ip = "127.0.0.1"

        allowed, retry_after, limit = rate_limiter.check(client_ip, path)

        if not allowed:
            return JSONResponse(
                status_code=429,
                content={
                    "success": False,
                    "error": {
                        "code": "RATE_LIMIT_EXCEEDED",
                        "message": "Too many requests. Please slow down and try again shortly.",
                        "details": {
                            "retry_after_seconds": retry_after,
                            "limit_per_minute": limit,
                        },
                    },
                },
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(limit),
                },
            )

        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(limit)
        return response

"""
Shared HTTP Client and Connection Pool Manager (Step 8).
Reuses TCP and TLS connections across asynchronous requests,
preventing socket starvation, handshake latency, and unbounded connection churn.
"""

from typing import Optional
import httpx

_SHARED_HTTP_CLIENT: Optional[httpx.AsyncClient] = None


def get_shared_http_client() -> httpx.AsyncClient:
    """
    Returns the shared singleton httpx.AsyncClient instance.
    Configured with keepalive pooling, reasonable limits, and default timeouts.
    """
    global _SHARED_HTTP_CLIENT
    if _SHARED_HTTP_CLIENT is None or _SHARED_HTTP_CLIENT.is_closed:
        limits = httpx.Limits(
            max_connections=50,
            max_keepalive_connections=20,
            keepalive_expiry=30.0,
        )
        timeout = httpx.Timeout(
            timeout=10.0,
            connect=3.0,
            read=5.0,
            write=3.0,
        )
        _SHARED_HTTP_CLIENT = httpx.AsyncClient(
            limits=limits,
            timeout=timeout,
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) TruthLens/2.0 FactCheckEngine",
            },
        )
    return _SHARED_HTTP_CLIENT


async def close_shared_http_client() -> None:
    """Gracefully closes the shared HTTP connection pool."""
    global _SHARED_HTTP_CLIENT
    if _SHARED_HTTP_CLIENT is not None and not _SHARED_HTTP_CLIENT.is_closed:
        await _SHARED_HTTP_CLIENT.aclose()
        _SHARED_HTTP_CLIENT = None

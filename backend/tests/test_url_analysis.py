"""
Tests for URL validation, SSRF protection, and article content extraction.
"""

import pytest
from app.services.url_analysis import (
    validate_and_resolve_url,
    is_ip_forbidden,
    extract_article_content,
    UrlSecurityError,
)


def test_ip_forbidden_blocks_private_and_loopback():
    """Verify is_ip_forbidden catches all internal, private, and loopback ranges."""
    assert is_ip_forbidden("127.0.0.1") is True
    assert is_ip_forbidden("127.0.1.5") is True
    assert is_ip_forbidden("10.0.0.1") is True
    assert is_ip_forbidden("172.16.0.1") is True
    assert is_ip_forbidden("192.168.1.1") is True
    assert is_ip_forbidden("169.254.169.254") is True
    assert is_ip_forbidden("::1") is True

    # Public IP should not be forbidden
    assert is_ip_forbidden("8.8.8.8") is False
    assert is_ip_forbidden("1.1.1.1") is False


def test_validate_and_resolve_url_rejects_invalid_schemes():
    """Verify schemes other than http and https are rejected."""
    with pytest.raises(UrlSecurityError, match="Unsupported URL scheme"):
        validate_and_resolve_url("ftp://example.com/file.txt")

    with pytest.raises(UrlSecurityError, match="Unsupported URL scheme"):
        validate_and_resolve_url("file:///etc/passwd")

    with pytest.raises(UrlSecurityError, match="Unsupported URL scheme"):
        validate_and_resolve_url("javascript:alert(1)")


def test_validate_and_resolve_url_rejects_localhost_and_internal_ips():
    """Verify SSRF protection rejects localhost and private IPs."""
    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://localhost:8000/api/health")

    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://127.0.0.1:8000")

    with pytest.raises(UrlSecurityError):
        validate_and_resolve_url("http://192.168.1.50/admin")


def test_extract_article_content_from_html():
    """Verify BeautifulSoup extracts title, publisher, and clean body text from HTML."""
    sample_html = """
    <!DOCTYPE html>
    <html>
      <head>
        <title>Major Scientific Breakthrough Reported</title>
        <meta property="og:title" content="Major Scientific Breakthrough Reported" />
        <meta property="og:site_name" content="Tech Science Daily" />
        <meta property="article:published_time" content="2026-10-01T12:00:00Z" />
      </head>
      <body>
        <nav><a href="/">Home</a><a href="/news">News</a></nav>
        <header><h1>Header Banner</h1></header>
        <article>
          <p>Researchers at the university announced the successful development of a new ambient battery technology.</p>
          <p>The device operates at ambient room temperature and demonstrates exceptional energy density in trials.</p>
        </article>
        <script>console.log("unwanted script");</script>
        <footer><p>Copyright 2026</p></footer>
      </body>
    </html>
    """
    data = extract_article_content(sample_html, "https://techsciencedaily.com/battery-tech")
    assert data["title"] == "Major Scientific Breakthrough Reported"
    assert data["publisher"] == "Tech Science Daily"
    assert data["published_date"] == "2026-10-01"
    assert "battery technology" in data["text"]
    assert "unwanted script" not in data["text"]
    assert "Home" not in data["text"]

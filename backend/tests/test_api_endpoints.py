"""
Integration tests for FastAPI /api/analyze/text and /api/analyze/url endpoints.
"""

from fastapi.testclient import TestClient


def test_analyze_text_endpoint_success(client: TestClient):
    """Verify POST /api/analyze/text extracts claims, evidence, and returns valid schema."""
    payload = {
        "text": "Viral social media posts claim that a massive solar flare this week will trigger a global internet apocalypse lasting for months."
    }
    response = client.post("/api/analyze/text", json=payload)
    assert response.status_code == 200
    data = response.json()

    assert data["request_id"].startswith("tl-")
    assert data["input_type"] in ("claim", "article")
    assert len(data["extracted_claims"]) >= 1
    assert data["verdict"] in ("contradicted", "misleading", "supported", "mostly_supported", "unverified")
    assert "confidence_explanation" in data
    assert "summary" in data
    assert "key_findings" in data
    assert isinstance(data["supporting_evidence"], list)
    assert isinstance(data["contradicting_evidence"], list)
    assert isinstance(data["contextual_evidence"], list)
    assert "metadata" in data
    assert data["metadata"]["sources_count"] >= 0


def test_analyze_text_too_short(client: TestClient):
    """Verify short text triggers 422 Unprocessable Entity."""
    response = client.post("/api/analyze/text", json={"text": "hi"})
    assert response.status_code == 422


def test_analyze_url_ssrf_rejection(client: TestClient):
    """Verify submitting a private/localhost destination is rejected with 400 Bad Request."""
    payload = {"url": "http://127.0.0.1:8000/internal-data"}
    response = client.post("/api/analyze/url", json=payload)
    assert response.status_code == 400
    data = response.json()
    assert data["success"] is False
    assert "Security violation" in data["error"]["message"]


def test_analyze_url_invalid_scheme(client: TestClient):
    """Verify non-HTTP schemes are rejected with 400 Bad Request."""
    payload = {"url": "ftp://files.example.com/claim.html"}
    response = client.post("/api/analyze/url", json=payload)
    assert response.status_code == 400

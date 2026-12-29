"""
Integration tests for backend health check and root endpoints.
"""

from fastapi.testclient import TestClient


def test_root_endpoint(client: TestClient):
    """Test that root endpoint returns app metadata and 200 OK."""
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert "TruthLens AI" in data["message"]
    assert data["docs_url"] == "/docs"
    assert data["health_check"] == "/api/health"


def test_api_health_endpoint(client: TestClient):
    """Test /api/health returns healthy status and database connection."""
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()

    assert data["status"] == "healthy"
    assert data["app_name"] == "TruthLens AI"
    assert "version" in data and len(data["version"]) > 0
    assert data["environment"] == "development"
    assert data["database"] == "connected"
    assert "timestamp" in data
    assert "services" in data
    assert data["services"]["database"]["status"] == "healthy"
    assert data["services"]["api"]["status"] == "healthy"


def test_api_v1_health_endpoint(client: TestClient):
    """Test versioned /api/v1/health endpoint returns identical status."""
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()

    assert data["status"] == "healthy"
    assert data["app_name"] == "TruthLens AI"


def test_custom_error_handling(client: TestClient):
    """Test that unmatched routes return standardized JSON error format."""
    response = client.get("/api/nonexistent-route-xyz")
    assert response.status_code == 404
    data = response.json()

    assert data["success"] is False
    assert "error" in data
    assert data["error"]["code"] == "HTTP_404"

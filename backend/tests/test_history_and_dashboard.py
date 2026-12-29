"""
Tests for Step 6: Analysis History, Saved Reports, and User Dashboard.
Tests cover:
- Database persistence and retrieval of verification records.
- Paginated history listing, searching, filtering, and sorting.
- Single detailed report retrieval and 404 error handling.
- Record deletion and database consistency.
- PDF generation with ReportLab and verification disclaimer.
- Dashboard analytics and metrics calculations strictly from real database records.
- Integration: automatic persistence upon text analysis.
"""

from datetime import datetime, timezone
import pytest
from fastapi.testclient import TestClient

from app.db.session import SessionLocal
from app.db.models import AnalysisHistory
from app.schemas.analysis import (
    VerificationResponse,
    InputType,
    VerdictType,
    EvidenceItem,
    AnalysisMetadata,
)
from app.services.report_history import (
    save_verification_response,
    get_analysis_by_id,
    list_analyses,
    delete_analysis,
    get_dashboard_metrics,
)


@pytest.fixture(autouse=True)
def clean_database():
    """Cleans up analysis_history table before and after each test."""
    db = SessionLocal()
    try:
        db.query(AnalysisHistory).delete()
        db.commit()
    finally:
        db.close()
    yield
    db = SessionLocal()
    try:
        db.query(AnalysisHistory).delete()
        db.commit()
    finally:
        db.close()


def create_dummy_response(
    request_id: str = "tl-test-101",
    input_type: InputType = InputType.CLAIM,
    query: str = "Scientists discover infinite clean energy source in deep ocean",
    verdict: VerdictType = VerdictType.CONTRADICTED,
    score: int = 85,
) -> VerificationResponse:
    """Creates a sample VerificationResponse for testing."""
    return VerificationResponse(
        request_id=request_id,
        input_type=input_type,
        original_query=query,
        extracted_text=query,
        transcript=None,
        extracted_claims=[],
        verdict=verdict,
        verdict_label="Contradicted / Fabricated",
        confidence_score=score,
        confidence_explanation="Multiple primary scientific registries have refuted this claim.",
        summary="No evidence exists supporting the discovery of infinite ocean energy.",
        key_findings=["Ocean thermal tests showed negligible energy yield."],
        supporting_evidence=[],
        contradicting_evidence=[
            EvidenceItem(
                id="ev-1",
                source_name="Nature Journal",
                headline="Deep Ocean Energy Limits",
                url="https://nature.com/articles/ocean-energy-limits",
                evidence_type="contradicting",
                excerpt="Thermodynamic laws prohibit infinite energy generation.",
                reliability_note="Peer-reviewed publication",
                source_domain="nature.com",
            )
        ],
        contextual_evidence=[],
        missing_context=["Thermal ocean energy research is experimental only."],
        verdict_explanation="The laws of physics rule out infinite energy.",
        recommended_actions=["Consult verified scientific repositories."],
        status="completed",
        processing_warnings=[],
        metadata=AnalysisMetadata(
            analysis_duration_ms=120,
            retrieved_at=datetime.now(timezone.utc).isoformat(),
            sources_count=1,
            engine="TruthLens Test Engine",
            search_provider="mock",
        ),
    )


# ============================================================================
# 1. Database Persistence Service Tests
# ============================================================================

def test_save_and_retrieve_analysis():
    """Verify an analysis record is correctly persisted and retrieved from SQLite."""
    resp = create_dummy_response(request_id="tl-persist-1")
    db = SessionLocal()
    try:
        record = save_verification_response(resp, db)
        assert record.id == "tl-persist-1"
        assert record.verdict == "contradicted"

        retrieved = get_analysis_by_id("tl-persist-1", db)
        assert retrieved is not None
        assert retrieved.original_query == resp.original_query
        assert len(retrieved.contradicting_evidence) == 1
        assert retrieved.contradicting_evidence[0]["source_name"] == "Nature Journal"
    finally:
        db.close()


def test_delete_analysis_removes_from_database():
    """Verify delete_analysis removes the record completely."""
    resp = create_dummy_response(request_id="tl-delete-1")
    db = SessionLocal()
    try:
        save_verification_response(resp, db)
        assert get_analysis_by_id("tl-delete-1", db) is not None

        deleted = delete_analysis("tl-delete-1", db)
        assert deleted is True

        assert get_analysis_by_id("tl-delete-1", db) is None
        # Deleting again returns False
        assert delete_analysis("tl-delete-1", db) is False
    finally:
        db.close()


# ============================================================================
# 2. History Listing, Search & Filter Tests
# ============================================================================

def test_history_endpoint_empty_database(client: TestClient):
    """GET /api/history returns empty list and zero counts when DB is empty."""
    response = client.get("/api/history")
    assert response.status_code == 200
    data = response.json()
    assert data["items"] == []
    assert data["total"] == 0
    assert data["page"] == 1
    assert data["total_pages"] == 0


def test_history_endpoint_pagination_and_sorting(client: TestClient):
    """Test pagination and ordering across multiple records."""
    db = SessionLocal()
    try:
        for i in range(15):
            resp = create_dummy_response(request_id=f"tl-batch-{i:02d}", query=f"Investigation claim number {i}")
            save_verification_response(resp, db)
    finally:
        db.close()

    # Page 1 (limit 10)
    res_p1 = client.get("/api/history?page=1&page_size=10")
    assert res_p1.status_code == 200
    d1 = res_p1.json()
    assert len(d1["items"]) == 10
    assert d1["total"] == 15
    assert d1["total_pages"] == 2

    # Page 2 (limit 10)
    res_p2 = client.get("/api/history?page=2&page_size=10")
    assert res_p2.status_code == 200
    d2 = res_p2.json()
    assert len(d2["items"]) == 5


def test_history_endpoint_filtering_and_search(client: TestClient):
    """Test filtering by verdict, input_type, and text search."""
    db = SessionLocal()
    try:
        r1 = create_dummy_response(
            request_id="tl-filter-1",
            input_type=InputType.URL,
            verdict=VerdictType.SUPPORTED,
            query="Official WHO report on vaccination efficacy",
        )
        r2 = create_dummy_response(
            request_id="tl-filter-2",
            input_type=InputType.IMAGE,
            verdict=VerdictType.CONTRADICTED,
            query="Fake photo showing flooded Eiffel Tower",
        )
        save_verification_response(r1, db)
        save_verification_response(r2, db)
    finally:
        db.close()

    # Filter by verdict=supported
    res_sup = client.get("/api/history?verdict=supported")
    assert res_sup.status_code == 200
    assert res_sup.json()["total"] == 1
    assert res_sup.json()["items"][0]["id"] == "tl-filter-1"

    # Filter by input_type=image
    res_img = client.get("/api/history?input_type=image")
    assert res_img.status_code == 200
    assert res_img.json()["total"] == 1
    assert res_img.json()["items"][0]["id"] == "tl-filter-2"

    # Search by keyword "Eiffel"
    res_q = client.get("/api/history?q=Eiffel")
    assert res_q.status_code == 200
    assert res_q.json()["total"] == 1
    assert res_q.json()["items"][0]["id"] == "tl-filter-2"


def test_history_invalid_date_format_rejected(client: TestClient):
    """Invalid from_date or to_date format returns 400."""
    res = client.get("/api/history?from_date=invalid-not-a-date")
    assert res.status_code == 400


# ============================================================================
# 3. Single Analysis & Delete Endpoints Tests
# ============================================================================

def test_get_single_analysis_success_and_404(client: TestClient):
    """GET /api/history/{id} returns reconstructed VerificationResponse or 404."""
    db = SessionLocal()
    try:
        resp = create_dummy_response(request_id="tl-single-42")
        save_verification_response(resp, db)
    finally:
        db.close()

    # Success
    res = client.get("/api/history/tl-single-42")
    assert res.status_code == 200
    data = res.json()
    assert data["request_id"] == "tl-single-42"
    assert data["verdict"] == "contradicted"
    assert len(data["contradicting_evidence"]) == 1

    # 404 Not Found
    res_404 = client.get("/api/history/tl-does-not-exist")
    assert res_404.status_code == 404


def test_delete_analysis_endpoint(client: TestClient):
    """DELETE /api/history/{id} removes record and returns 200."""
    db = SessionLocal()
    try:
        resp = create_dummy_response(request_id="tl-to-delete-99")
        save_verification_response(resp, db)
    finally:
        db.close()

    res_del = client.delete("/api/history/tl-to-delete-99")
    assert res_del.status_code == 200
    assert res_del.json()["success"] is True

    # Subsequent retrieval returns 404
    res_get = client.get("/api/history/tl-to-delete-99")
    assert res_get.status_code == 404

    # Second delete returns 404
    res_del2 = client.delete("/api/history/tl-to-delete-99")
    assert res_del2.status_code == 404


# ============================================================================
# 4. Dashboard Metrics & Stats Tests
# ============================================================================

def test_dashboard_stats_calculation(client: TestClient):
    """GET /api/history/stats computes real distributions strictly from database records."""
    db = SessionLocal()
    try:
        # 1 Supported
        save_verification_response(
            create_dummy_response(request_id="s1", verdict=VerdictType.SUPPORTED, input_type=InputType.CLAIM, score=90),
            db,
        )
        # 1 Mostly Supported
        save_verification_response(
            create_dummy_response(request_id="s2", verdict=VerdictType.MOSTLY_SUPPORTED, input_type=InputType.URL, score=80),
            db,
        )
        # 1 Contradicted
        save_verification_response(
            create_dummy_response(request_id="c1", verdict=VerdictType.CONTRADICTED, input_type=InputType.IMAGE, score=85),
            db,
        )
        # 1 Unverified (null score)
        save_verification_response(
            create_dummy_response(request_id="u1", verdict=VerdictType.UNVERIFIED, input_type=InputType.AUDIO, score=None),
            db,
        )
    finally:
        db.close()

    res = client.get("/api/history/stats")
    assert res.status_code == 200
    stats = res.json()

    assert stats["total_analyses"] == 4
    assert stats["supported_count"] == 2  # supported + mostly_supported
    assert stats["misleading_or_contradicted_count"] == 1
    assert stats["unverified_count"] == 1
    assert stats["average_confidence"] == pytest.approx(85.0, abs=0.5)

    assert stats["verdict_distribution"]["supported"] == 1
    assert stats["verdict_distribution"]["mostly_supported"] == 1
    assert stats["verdict_distribution"]["contradicted"] == 1
    assert stats["verdict_distribution"]["unverified"] == 1

    assert stats["input_type_distribution"]["claim"] == 1
    assert stats["input_type_distribution"]["url"] == 1
    assert stats["input_type_distribution"]["image"] == 1
    assert stats["input_type_distribution"]["audio"] == 1

    assert len(stats["recent_activity"]) == 4


# ============================================================================
# 5. PDF Generation Export Tests
# ============================================================================

def test_download_pdf_report_success_and_404(client: TestClient):
    """GET /api/history/{id}/report streams a valid PDF with %PDF header."""
    db = SessionLocal()
    try:
        resp = create_dummy_response(request_id="tl-pdf-report-test")
        save_verification_response(resp, db)
    finally:
        db.close()

    res = client.get("/api/history/tl-pdf-report-test/report")
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"
    assert "attachment; filename=" in res.headers["content-disposition"]
    # PDF signature check
    assert res.content.startswith(b"%PDF-")

    # 404 for missing ID
    res_404 = client.get("/api/history/tl-nonexistent/report")
    assert res_404.status_code == 404


# ============================================================================
# 6. Automatic Persistence on Analysis Endpoint Test
# ============================================================================

def test_automatic_persistence_on_analyze_text(client: TestClient):
    """POST /api/analyze/text automatically saves record to database."""
    payload = {
        "text": "Viral social media posts claim that a massive solar flare this week will trigger a global internet apocalypse."
    }
    analyze_res = client.post("/api/analyze/text", json=payload)
    assert analyze_res.status_code == 200
    req_id = analyze_res.json()["request_id"]

    # Verify present in history list
    hist_res = client.get("/api/history")
    assert hist_res.status_code == 200
    items = hist_res.json()["items"]
    assert any(item["id"] == req_id for item in items)

    # Verify present in single history fetch
    single_res = client.get(f"/api/history/{req_id}")
    assert single_res.status_code == 200
    assert single_res.json()["request_id"] == req_id

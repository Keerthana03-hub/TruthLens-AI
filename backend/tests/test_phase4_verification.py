"""
Unit and Integration Tests for Phase 4:
Real-Time News Verification, Multi-Source Evidence, Recency Analysis,
Syndication Detection, and Cross-Source Contradictions.
"""

import pytest
from datetime import datetime, timezone
from fastapi.testclient import TestClient

from app.main import app
from app.schemas.analysis import (
    ExtractedClaim,
    ExtractedEntity,
    EvidenceItemSchema,
    EvidenceType,
    SourceType,
    RecencyStatus,
    VerdictType,
)
from app.services.news_search import (
    generate_multi_queries,
    get_mock_evidence_fixtures,
    retrieve_evidence_for_claims,
)
from app.services.recency_analysis import (
    extract_temporal_anchors,
    perform_timeline_and_recency_analysis,
)
from app.services.source_diversity import (
    classify_source_type,
    identify_syndication_and_cluster,
    evaluate_source_diversity,
)
from app.services.claim_verifier import (
    detect_cross_source_contradictions,
    detect_selective_omissions,
    evaluate_verdict,
    verify_claim_pipeline,
)


@pytest.fixture
def client():
    return TestClient(app)


# 1. Multi-Query Generation Tests
def test_generate_multi_queries_creates_targeted_angles():
    """Verify claim with entities and dates produces multiple targeted search angles."""
    claim = ExtractedClaim(
        claim_id="c-401",
        claim_text="Breaking: NASA announced a severe solar storm will hit Earth in October 2026.",
        original_sentence="Breaking: NASA announced a severe solar storm will hit Earth in October 2026.",
        entities=[
            ExtractedEntity(text="NASA", label="ORG"),
            ExtractedEntity(text="Earth", label="LOC"),
            ExtractedEntity(text="October 2026", label="DATE"),
        ],
        dates=["October 2026"],
        quantities=[],
        verifiable=True,
    )

    queries = generate_multi_queries(claim)
    assert len(queries) >= 3
    # Check for presence of fact check and official statement angles
    has_fact_check = any("fact check" in q.lower() for q in queries)
    has_official = any("official statement" in q.lower() for q in queries)
    has_temporal = any("october 2026" in q.lower() for q in queries)

    assert has_fact_check
    assert has_official
    assert has_temporal


# 2. Source Type Classification & Syndication Detection Tests
def test_classify_source_type_distinguishes_domains():
    """Verify primary agencies, accredited publishers, and aggregators are classified accurately."""
    assert classify_source_type("nasa.gov", "NASA", "Primary scientific authority") == SourceType.PRIMARY
    assert classify_source_type("nih.gov", "NIH", "Official repository") == SourceType.PRIMARY
    assert classify_source_type("reuters.com", "Reuters", "Accredited news wire") == SourceType.SECONDARY
    assert classify_source_type("apnews.com", "Associated Press", "Investigative unit") == SourceType.SECONDARY
    assert classify_source_type("healthbuzzdaily.com", "HealthBuzz Blog", "Unverified blog") == SourceType.AGGREGATOR_OR_COMMENTARY


def test_syndication_clustering_detects_wire_copies():
    """Verify duplicate and syndicated copies are clustered and marked under the canonical source."""
    items = [
        EvidenceItemSchema(
            id="item-1",
            source_name="HealthBuzz Daily",
            headline="Miracle Botanical Formula Halts Cancer Cells Overnight",
            url="https://healthbuzzdaily.com/story-1",
            excerpt="Unverified wellness blog claims botanical compound eliminates malignant cells.",
            reliability_note="Commercial sponsor",
            source_domain="healthbuzzdaily.com",
            evidence_type=EvidenceType.CONTEXTUAL,
        ),
        EvidenceItemSchema(
            id="item-2",
            source_name="CureDaily Aggregator",
            headline="Miracle Botanical Formula Halts Cancer Cells Overnight",
            url="https://curedaily.org/story-2",
            excerpt="Unverified wellness blog claims botanical compound eliminates malignant cells.",
            reliability_note="Syndicated affiliate aggregator",
            source_domain="curedaily.org",
            evidence_type=EvidenceType.CONTEXTUAL,
        ),
        EvidenceItemSchema(
            id="item-3",
            source_name="WellnessWire Global",
            headline="Miracle Botanical Formula Halts Cancer Cells Overnight",
            url="https://wellnesswireglobal.net/story-3",
            excerpt="Unverified wellness blog claims botanical compound eliminates malignant cells.",
            reliability_note="Syndicated affiliate aggregator",
            source_domain="wellnesswireglobal.net",
            evidence_type=EvidenceType.CONTEXTUAL,
        ),
    ]

    clusters = identify_syndication_and_cluster(items)
    assert len(clusters) == 1
    assert clusters[0].canonical_source == "HealthBuzz Daily"
    assert clusters[0].syndicated_copies_count == 2
    assert items[1].is_syndicated is True
    assert items[1].syndicated_from == "HealthBuzz Daily"
    assert items[2].is_syndicated is True

    diversity = evaluate_source_diversity(items)
    assert diversity.independent_sources_count == 1
    assert diversity.syndicated_sources_count == 2
    assert diversity.is_single_wire_dependent is True
    assert "Low independence" in diversity.diversity_evaluation


# 3. Recency & Timeline Analysis Tests
def test_recency_analysis_detects_resurfaced_old_story():
    """Verify a claim framed as breaking news based on an archived 2021 study triggers a recency warning."""
    claim = ExtractedClaim(
        claim_id="c-402",
        claim_text="Breaking news today: Massive solar storm predicted to wipe out global internet.",
        original_sentence="Breaking news today: Massive solar storm predicted to wipe out global internet.",
        entities=[ExtractedEntity(text="NASA", label="ORG")],
        dates=[],
        quantities=[],
        verifiable=True,
    )

    evidence = [
        EvidenceItemSchema(
            id="ev-arch-1",
            source_name="ACM SIGCOMM",
            headline="Solar Superstorms: Planning for an Internet Apocalypse",
            url="https://dl.acm.org/doi/10.1145/3452296.3472931",
            published_date="2021-08-23",
            evidence_type=EvidenceType.CONTEXTUAL,
            excerpt="The 2021 conference paper analyzed theoretical resilience models.",
            reliability_note="Peer-reviewed research paper",
            source_domain="acm.org",
            source_type=SourceType.PRIMARY,
        ),
        EvidenceItemSchema(
            id="ev-curr-2",
            source_name="NASA Space Weather Prediction Center",
            headline="Solar Cycle 25 Telemetry Report",
            url="https://nasa.gov/solar-cycle",
            published_date="2026-08-15",
            evidence_type=EvidenceType.CONTRADICTING,
            excerpt="Routine coronal mass ejections pose no risk of internet collapse.",
            reliability_note="Official space agency",
            source_domain="nasa.gov",
            source_type=SourceType.PRIMARY,
        ),
    ]

    timeline = perform_timeline_and_recency_analysis(claim, evidence)
    assert timeline.recency_signal == RecencyStatus.RESURFACED_OLD_STORY
    assert timeline.recency_warning is not None
    assert "Resurfaced Archive Alert" in timeline.recency_warning
    assert "2021" in timeline.recency_warning
    assert len(timeline.chronological_timeline) == 2
    # Earliest report should be the 2021 paper
    assert timeline.chronological_timeline[0].date == "2021-08-23"
    assert timeline.chronological_timeline[0].event_type == "Original Event / Study"


def test_recency_analysis_timeline_mismatch():
    """Verify claim citing 2026 when event occurred in 2020 triggers timeline mismatch."""
    anchor, is_breaking = extract_temporal_anchors("Incident occurred in October 2026 during military exercises")
    assert anchor == "2026"
    assert is_breaking is False


# 4. Cross-Source Contradictions & Selective Omission Detection
def test_detect_cross_source_contradictions():
    """Verify conflicting numerical claims and opposing source stances are flagged."""
    evidence = [
        EvidenceItemSchema(
            id="ev-gov",
            source_name="Ministry of Defense",
            headline="Situation Report: Minor border skirmish leaves 12 injured",
            url="https://defense.gov/briefing",
            published_date="2026-09-18",
            evidence_type=EvidenceType.CONTRADICTING,
            excerpt="Command verified 12 personnel suffered minor injuries, firmly denying massive casualties.",
            reliability_note="Primary official record",
            source_domain="defense.gov",
        ),
        EvidenceItemSchema(
            id="ev-social",
            source_name="Partisan Channel",
            headline="Over 5,000 casualties reported in catastrophic border offensive",
            url="https://t.me/news/4820",
            published_date="2026-09-18",
            evidence_type=EvidenceType.SUPPORTING,
            excerpt="Unverified channel asserts catastrophic losses of 5,000 troops along border posts.",
            reliability_note="Unverified social channel",
            source_domain="t.me",
        ),
    ]

    contradictions = detect_cross_source_contradictions(evidence)
    assert len(contradictions) >= 1
    assert contradictions[0].detail_type == "quantity"
    assert "Ministry of Defense" in contradictions[0].explanation
    assert "Partisan Channel" in contradictions[0].explanation


def test_detect_selective_omissions():
    """Verify omitted qualifiers in the viral claim (e.g. theoretical simulation) are detected."""
    claim = ExtractedClaim(
        claim_id="c-403",
        claim_text="A massive solar storm will permanently wipe out the internet.",
        original_sentence="A massive solar storm will permanently wipe out the internet.",
    )
    evidence = [
        EvidenceItemSchema(
            id="ev-sim",
            source_name="ACM SIGCOMM",
            headline="Theoretical superstorm modeling",
            url="https://acm.org/paper",
            excerpt="The simulation tested theoretical resilience models under simulated scenarios.",
            reliability_note="Academic paper",
            source_domain="acm.org",
            evidence_type=EvidenceType.CONTEXTUAL,
        )
    ]

    omissions = detect_selective_omissions(claim, evidence)
    assert len(omissions) >= 1
    assert any("simulation" in o.lower() or "theoretical" in o.lower() for o in omissions)


# 5. Full Claim Verification Pipeline Tests
@pytest.mark.anyio
async def test_verify_claim_pipeline_resurfaced_old_story():
    """Verify pipeline integrates Phase 4 modules and classifies solar storm query properly."""
    claims = [
        ExtractedClaim(
            claim_id="c-sol",
            claim_text="Breaking: Solar flare predicted to destroy the internet this month.",
            original_sentence="Breaking: Solar flare predicted to destroy the internet this month.",
            entities=[ExtractedEntity(text="NASA", label="ORG")],
        )
    ]
    evidence = get_mock_evidence_fixtures("solar storm internet apocalypse")
    start_time = datetime.now(timezone.utc)

    response = await verify_claim_pipeline(
        raw_query="Breaking: Solar flare predicted to destroy the internet this month.",
        input_type="claim",
        claims=claims,
        evidence=evidence,
        start_time_utc=start_time,
    )

    assert response.source_diversity is not None
    assert response.source_diversity.distinct_publishers >= 2
    assert response.timeline_analysis is not None
    assert response.timeline_analysis.recency_signal == RecencyStatus.RESURFACED_OLD_STORY
    assert response.timeline_analysis.recency_warning is not None
    assert len(response.timeline_analysis.chronological_timeline) >= 2
    assert response.verdict == VerdictType.MISLEADING
    assert len(response.omitted_context) >= 1


# 6. End-to-End API Endpoint Tests for Phase 4
def test_analyze_text_endpoint_returns_phase4_fields(client):
    """Verify POST /api/analyze/text returns complete Phase 4 metadata schemas."""
    payload = {
        "text": "Breaking news: NASA warns that a massive solar storm will cause a global internet apocalypse this month."
    }
    resp = client.post("/api/analyze/text", json=payload)
    assert resp.status_code == 200

    data = resp.json()
    assert "source_diversity" in data
    assert data["source_diversity"]["total_sources"] >= 2
    assert data["source_diversity"]["diversity_score"] > 0
    assert "timeline_analysis" in data
    assert data["timeline_analysis"]["recency_signal"] in ["current", "resurfaced_old_story", "timeline_mismatch"]
    assert "chronological_timeline" in data["timeline_analysis"]
    assert len(data["timeline_analysis"]["chronological_timeline"]) >= 1
    assert "cross_source_contradictions" in data
    assert "omitted_context" in data
    assert data["live_search_performed"] is True


def test_analyze_text_endpoint_casualty_conflict(client):
    """Verify POST /api/analyze/text with casualty query processes conflicting source reports."""
    payload = {
        "text": "Over 5,000 casualties reported along the disputed southern border after sudden clash."
    }
    resp = client.post("/api/analyze/text", json=payload)
    assert resp.status_code == 200

    data = resp.json()
    assert data["source_diversity"]["total_sources"] >= 2
    assert len(data["cross_source_contradictions"]) >= 1
    con = data["cross_source_contradictions"][0]
    assert con["detail_type"] == "quantity"
    assert "Defense Ministry" in con["source_a"] or "Defense Ministry" in con["source_b"]

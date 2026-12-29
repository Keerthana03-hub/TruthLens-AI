"""
Tests for NLP text preprocessing, sentence segmentation, entity recognition,
claim extraction, semantic ranking, and evidence stance classification.
"""

import pytest
from app.services.text_analysis import (
    clean_text,
    extract_claims,
    is_subjective_or_opinion,
    rank_passages_by_similarity,
)
from app.services.claim_verifier import (
    classify_evidence_stance,
    evaluate_verdict,
)
from app.schemas.analysis import (
    ExtractedClaim,
    ExtractedEntity,
    EvidenceItemSchema,
    EvidenceType,
    VerdictType,
)


def test_text_cleaning_normalizes_unicode_and_spaces():
    """Verify clean_text normalizes fancy quotes, excess spaces, and Unicode."""
    raw = "  \u201cBreaking  News:\u201d  Solar  flare   destroys\u2026  everything!  \n\n\n\nNext line.  "
    cleaned = clean_text(raw)
    assert cleaned == '"Breaking News:" Solar flare destroys... everything!\n\nNext line.'


def test_sentence_segmentation_and_entity_extraction():
    """Verify sentence boundary segmentation and named entity extraction."""
    text = "NASA confirmed that astronaut John Smith returned to Houston on October 5, 2026."
    claims = extract_claims(text)
    assert len(claims) >= 1

    primary = claims[0]
    assert "NASA" in primary.claim_text
    assert primary.verifiable is True

    # Check extracted entities (ORG, PERSON, GPE, DATE)
    entity_texts = [e.text for e in primary.entities]
    assert any("NASA" in ent for ent in entity_texts)
    assert any("John Smith" in ent for ent in entity_texts)


def test_subjective_and_opinion_detection():
    """Verify distinguishing subjective opinions/questions from factual claims."""
    assert is_subjective_or_opinion("Why are solar flares so dangerous?") is True
    assert is_subjective_or_opinion("In my opinion this movie was awful.") is True
    assert is_subjective_or_opinion("I believe politicians should do better.") is True
    assert is_subjective_or_opinion("The Federal Reserve increased interest rates by 25 basis points.") is False


def test_semantic_ranking_returns_top_passages():
    """Verify semantic similarity ranking orders passages by relevance."""
    query = "solar storm geomagnetic internet blackout"
    passages = [
        "A recipe for chocolate chip cookies with organic butter.",
        "A high school football team won the state championship.",
        "Space weather scientists evaluate geomagnetic storm resilience on undersea communication cables.",
    ]
    ranked = rank_passages_by_similarity(query, passages)
    assert len(ranked) == 3
    # Most relevant passage should be index 2
    top_idx, top_score = ranked[0]
    assert top_idx == 2
    assert top_score > ranked[1][1]
    assert top_score > ranked[2][1]


def test_claim_verification_contradicted_scenario():
    """Verify contradicting evidence produces Contradicted verdict with valid score."""
    claim = ExtractedClaim(
        claim_id="c-1",
        claim_text="NASA warned that a massive solar flare will permanently terminate the internet.",
        original_sentence="NASA warned that a massive solar flare will permanently terminate the internet.",
    )
    contradicting_evidence = [
        EvidenceItemSchema(
            id="e-1",
            source_name="Reuters Fact Check",
            headline="Fact Check: False claims that NASA warned of impending internet collapse",
            url="https://reuters.com/fact-check/solar-warning",
            evidence_type=EvidenceType.CONTRADICTING,
            excerpt="NASA officials confirmed no such warning was issued.",
            reliability_note="IFCN Signatory",
            source_domain="reuters.com",
        )
    ]

    supporting, contradicting, contextual = classify_evidence_stance(claim, contradicting_evidence)
    assert len(contradicting) == 1

    verdict, label, score, coverage, explanation = evaluate_verdict(
        [claim], supporting, contradicting, contextual
    )
    assert verdict == VerdictType.CONTRADICTED
    assert score is not None
    assert score >= 75
    assert coverage is not None


def test_claim_verification_supported_scenario():
    """Verify multiple supporting evidence items yield Supported verdict."""
    claim = ExtractedClaim(
        claim_id="c-2",
        claim_text="The James Webb Space Telescope detected atmospheric water vapor on exoplanet K2-18b.",
        original_sentence="The James Webb Space Telescope detected atmospheric water vapor on exoplanet K2-18b.",
    )
    supporting_evidence = [
        EvidenceItemSchema(
            id="e-sup-1",
            source_name="NASA Exoplanet Archive",
            headline="Webb Discovers Water Vapor in Atmosphere of Habitable-Zone Exoplanet",
            url="https://nasa.gov/webb-k2-18b",
            evidence_type=EvidenceType.SUPPORTING,
            excerpt="Spectral analysis by the NIRISS instrument confirmed water vapor signatures.",
            reliability_note="Primary space observatory",
            source_domain="nasa.gov",
        ),
        EvidenceItemSchema(
            id="e-sup-2",
            source_name="Nature Astronomy",
            headline="Atmospheric Characterization of Sub-Neptune Exoplanet K2-18b",
            url="https://nature.com/articles/s41550",
            evidence_type=EvidenceType.SUPPORTING,
            excerpt="Independent peer-reviewed findings confirm transmission spectroscopy detections.",
            reliability_note="Peer-reviewed scientific journal",
            source_domain="nature.com",
        ),
    ]

    supporting, contradicting, contextual = classify_evidence_stance(claim, supporting_evidence)
    assert len(supporting) == 2

    verdict, label, score, coverage, explanation = evaluate_verdict(
        [claim], supporting, contradicting, contextual
    )
    assert verdict in (VerdictType.SUPPORTED, VerdictType.MOSTLY_SUPPORTED)
    assert score is not None
    assert score >= 70


def test_claim_verification_insufficient_evidence():
    """Verify empty or purely contextual evidence returns Unverified with score=None."""
    claim = ExtractedClaim(
        claim_id="c-3",
        claim_text="Anonymous leaks allege an undisclosed meeting occurred in a private residence.",
        original_sentence="Anonymous leaks allege an undisclosed meeting occurred in a private residence.",
    )
    verdict, label, score, coverage, explanation = evaluate_verdict([claim], [], [], [])
    assert verdict == VerdictType.UNVERIFIED
    assert score is None
    assert "Not enough evidence to score" in explanation

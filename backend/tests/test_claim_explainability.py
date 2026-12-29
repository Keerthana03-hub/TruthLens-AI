"""
Tests for Step 7: Explainable AI and Claim-Level Evidence Verification.
Covers claim segmentation, statement verifiability, evidence quality evaluation,
deterministic grounded explanations, evidence assessment score calibration,
API endpoints, and backwards compatibility.
"""

import pytest
from datetime import datetime, timezone
from fastapi.testclient import TestClient

from app.main import app
from app.db.session import SessionLocal
from app.schemas.analysis import (
    ExtractedClaim,
    EvidenceItemSchema,
    EvidenceType,
    VerdictType,
    InputType,
    SourceDiversityMetrics,
    TimelineAnalysis,
    RecencyStatus,
)
from app.services.text_analysis import (
    extract_claims,
    classify_statement_verifiability,
)
from app.services.claim_verifier import (
    evaluate_claim_evidence_quality,
    extract_key_quote_for_claim,
    generate_grounded_claim_explanation,
    identify_unresolved_questions,
    verify_single_claim,
    calculate_evidence_assessment_score,
    verify_claim_pipeline,
)
from app.services.report_history import (
    save_verification_response,
    get_analysis_by_id,
    reconstruct_verification_response,
)
from app.services.pdf_export import generate_analysis_pdf

client = TestClient(app)


def test_multi_claim_extraction_and_source_location():
    """Verify segmenting multi-paragraph text into claims with accurate paragraph & sentence locations."""
    text = (
        "The Federal Reserve lowered benchmark interest rates by 50 basis points on Wednesday.\n\n"
        "Chairman Jerome Powell stated that employment metrics remained stable throughout the quarter."
    )
    claims = extract_claims(text, source_type="text")
    assert len(claims) >= 2

    c1 = claims[0]
    assert "Federal Reserve" in c1.claim_text
    assert c1.paragraph_index == 1
    assert c1.sentence_index == 1
    assert c1.source_location == "Paragraph 1, Sentence 1"
    assert c1.verifiable is True
    assert c1.claim_type == "factual"

    c2 = claims[1]
    assert "Jerome Powell" in c2.claim_text
    assert c2.paragraph_index == 2
    assert c2.sentence_index == 1
    assert c2.source_location == "Paragraph 2, Sentence 1"
    assert c2.verifiable is True


def test_verifiability_classification_filters_opinions_questions_predictions():
    """Verify distinguishing verifiable factual assertions from opinions, questions, predictions, commands, satire, and vague fragments."""
    # 1. Questions
    v, ctype, reason = classify_statement_verifiability("Why did the stock market crash today?")
    assert v is False
    assert ctype == "question"
    assert "question" in reason.lower()

    # 2. Opinions
    v, ctype, reason = classify_statement_verifiability("In my opinion this is the worst economic policy ever.")
    assert v is False
    assert ctype == "opinion"
    assert "opinion" in reason.lower()

    # 3. Predictions
    v, ctype, reason = classify_statement_verifiability("Artificial intelligence will definitely destroy humanity by 2040.")
    assert v is False
    assert ctype == "prediction"
    assert "prediction" in reason.lower()

    # 4. Commands / calls-to-action
    v, ctype, reason = classify_statement_verifiability("Please share this with everyone before it gets deleted!")
    assert v is False
    assert ctype == "command"
    assert "command" in reason.lower()

    # 5. Satire
    v, ctype, reason = classify_statement_verifiability("Congress passes bill banning Mondays nationwide #satire")
    assert v is False
    assert ctype == "satire"

    # 6. Vague / Fragment
    v, ctype, reason = classify_statement_verifiability("Look now")
    assert v is False
    assert ctype == "vague"

    # 7. Verifiable factual assertion
    v, ctype, reason = classify_statement_verifiability("The European Central Bank raised key interest rates to 4.0% in Frankfurt.")
    assert v is True
    assert ctype == "factual"
    assert reason is None


def test_evidence_quality_assessment_criteria():
    """Verify calculating source authority, directness, recency, independence, consensus, and overall quality."""
    claim = ExtractedClaim(
        claim_id="claim-1",
        claim_text="NASA confirmed water ice on the Moon.",
        original_sentence="NASA confirmed water ice on the Moon.",
        source_location="Paragraph 1, Sentence 1",
    )

    ev_tier1 = EvidenceItemSchema(
        id="ev-1",
        source_name="Reuters Science",
        headline="NASA lunar probe confirms water ice in shadowed craters",
        url="https://www.reuters.com/science/nasa-water-ice",
        published_date="2026-05-12",
        evidence_type=EvidenceType.SUPPORTING,
        excerpt="NASA instruments confirmed significant deposits of subsurface water ice in polar craters.",
        reliability_note="Tier 1 Wire Registry",
        source_domain="reuters.com",
    )

    ev_tier2 = EvidenceItemSchema(
        id="ev-2",
        source_name="Associated Press",
        headline="Scientists corroborate lunar ice findings from NASA orbiter",
        url="https://apnews.com/article/moon-water-nasa",
        published_date="2026-05-13",
        evidence_type=EvidenceType.SUPPORTING,
        excerpt="Independent astronomers verified data released by NASA mission controllers.",
        reliability_note="Tier 1 Wire Registry",
        source_domain="apnews.com",
    )

    diversity = SourceDiversityMetrics(
        total_sources=2,
        distinct_publishers=2,
        independent_sources_count=2,
        syndicated_sources_count=0,
        primary_sources_count=1,
        secondary_sources_count=1,
        diversity_score=0.9,
        diversity_evaluation="Strong independent press corroboration",
        is_single_wire_dependent=False,
    )

    quality = evaluate_claim_evidence_quality(claim, [ev_tier1, ev_tier2], [], [], diversity)
    assert "Tier 1" in quality.authority_tier
    assert "Direct Empirical Corroboration" in quality.directness
    assert "Current & Timely" in quality.recency_tier
    assert "Independent" in quality.independence
    assert "High Evidence Quality" in quality.overall_quality
    assert len(quality.quality_notes) >= 1


def test_single_claim_verification_key_quote_and_grounded_explanation():
    """Verify single-claim verification produces grounded explanation, key quote, source url, and open questions."""
    claim = ExtractedClaim(
        claim_id="c-debunk",
        claim_text="WHO declared chocolate a hazardous toxin.",
        original_sentence="WHO declared chocolate a hazardous toxin.",
        source_location="Paragraph 1, Sentence 1",
        verifiable=True,
    )

    ev_refute = EvidenceItemSchema(
        id="ev-who",
        source_name="Reuters Fact Check",
        headline="Fact Check: WHO did not classify chocolate as a toxin",
        url="https://www.reuters.com/fact-check/who-chocolate-claim",
        published_date="2026-03-01",
        evidence_type=EvidenceType.CONTRADICTING,
        excerpt="A spokesperson for the World Health Organization confirmed that no advisory or classification has been issued against chocolate.",
        reliability_note="Fact check desk",
        source_domain="reuters.com",
    )

    cv = verify_single_claim(claim, [ev_refute])
    assert cv.verdict == VerdictType.CONTRADICTED
    assert cv.key_quote is not None
    assert "World Health Organization" in cv.key_quote
    assert cv.quote_source_url == "https://www.reuters.com/fact-check/who-chocolate-claim"
    assert "Reuters Fact Check" in cv.verdict_explanation
    assert len(cv.unresolved_questions) >= 1


def test_evidence_assessment_score_absence_of_evidence_rule():
    """Verify deterministic evidence assessment score: absence of evidence yields None / Insufficient Evidence, never falsity."""
    unverifiable_claim = ExtractedClaim(
        claim_id="c-vague",
        claim_text="The vibe yesterday was weird.",
        original_sentence="The vibe yesterday was weird.",
        is_vague_or_subjective=True,
        verifiable=False,
        claim_type="opinion",
    )

    cv = verify_single_claim(unverifiable_claim, [])
    assert cv.verdict == VerdictType.UNVERIFIED
    assert cv.confidence_score is None

    score, label = calculate_evidence_assessment_score([cv])
    assert score is None
    assert label == "Insufficient Evidence"


def test_evidence_assessment_score_bounds_and_single_wire_discount():
    """Verify score discounts for single-wire syndication dependency."""
    c = ExtractedClaim(
        claim_id="c-wire",
        claim_text="Local tech firm secures venture funding.",
        original_sentence="Local tech firm secures venture funding.",
        verifiable=True,
    )

    ev = EvidenceItemSchema(
        id="ev-1",
        source_name="Newswire Alpha",
        headline="Funding Announcement",
        url="https://wire.com/story",
        evidence_type=EvidenceType.SUPPORTING,
        excerpt="Alpha Ventures invested 10 million dollars.",
        reliability_note="Newswire",
        source_domain="wire.com",
    )

    diversity_syndicated = SourceDiversityMetrics(
        total_sources=4,
        distinct_publishers=4,
        independent_sources_count=1,
        syndicated_sources_count=3,
        primary_sources_count=0,
        secondary_sources_count=4,
        diversity_score=0.35,
        diversity_evaluation="Syndicated wire duplication",
        is_single_wire_dependent=True,
    )

    cv = verify_single_claim(c, [ev], diversity=diversity_syndicated)
    score, label = calculate_evidence_assessment_score([cv], diversity=diversity_syndicated)

    assert score is not None
    assert 15 <= score <= 96
    # Wire syndication should result in moderate rather than high strength
    assert label in ("Moderate Evidence Strength", "Preliminary / Weak Evidence")


@pytest.mark.anyio
async def test_verify_claim_pipeline_aggregates_claim_verifications():
    """Verify verify_claim_pipeline populates claim_verifications, evidence assessment score, and claims summary."""
    text = (
        "NASA detected water on the Moon. "
        "Also, the Moon is made of green cheese."
    )
    claims = extract_claims(text)
    assert len(claims) >= 2

    evidence = [
        EvidenceItemSchema(
            id="ev-nasa",
            source_name="NASA News",
            headline="Lunar Reconnaissance Orbiter confirms water molecules on sunlit lunar surface",
            url="https://nasa.gov/water-moon",
            evidence_type=EvidenceType.SUPPORTING,
            excerpt="NASA confirms molecular water H2O detected across high southern latitudes.",
            reliability_note="Agency repository",
            source_domain="nasa.gov",
        ),
        EvidenceItemSchema(
            id="ev-cheese",
            source_name="Reuters Fact Check",
            headline="Debunk: Moon is composed of silicate rock and basalts, not dairy products",
            url="https://reuters.com/fact-check/moon-cheese",
            evidence_type=EvidenceType.CONTRADICTING,
            excerpt="Astronomical spectroscopy proves lunar crust consists of anorthosite and basaltic rock.",
            reliability_note="Accredited news desk",
            source_domain="reuters.com",
        ),
    ]

    response = await verify_claim_pipeline(
        raw_query=text,
        input_type=InputType.CLAIM,
        claims=claims,
        evidence=evidence,
        start_time_utc=datetime.now(timezone.utc),
    )

    assert len(response.claim_verifications) >= 2
    assert response.evidence_assessment_score is not None
    assert response.evidence_strength_label is not None
    assert response.claims_summary is not None
    assert response.claims_summary["total_claims"] >= 2


def test_claims_endpoints_extract_and_verify():
    """Verify POST /api/claims/extract and POST /api/claims/verify."""
    # 1. Extract
    extract_payload = {
        "text": (
            "The World Bank approved a $200 million grant for clean energy infrastructure on Tuesday.\n\n"
            "In my personal opinion this investment will solve all energy problems forever."
        ),
        "source_type": "text",
    }
    res_extract = client.post("/api/claims/extract", json=extract_payload)
    assert res_extract.status_code == 200
    data_extract = res_extract.json()
    assert "claims" in data_extract
    assert data_extract["total_claims"] >= 2
    assert data_extract["verifiable_count"] >= 1
    assert data_extract["unverifiable_count"] >= 1

    extracted = data_extract["claims"]

    # 2. Verify edited claims
    verify_payload = {
        "claims": extracted,
        "query": "World Bank $200M grant clean energy",
    }
    res_verify = client.post("/api/claims/verify", json=verify_payload)
    assert res_verify.status_code == 200
    data_verify = res_verify.json()
    assert "claim_verifications" in data_verify
    assert len(data_verify["claim_verifications"]) == len(extracted)
    assert "evidence_assessment_score" in data_verify
    assert "claims_summary" in data_verify


def test_history_claims_endpoint_and_db_persistence():
    """Verify persisting claim verifications in database and retrieving via GET /api/history/{id}/claims."""
    db = SessionLocal()
    try:
        # Create and save a verification response
        claim = ExtractedClaim(
            claim_id="c-saved-1",
            claim_text="Vaccines contain microchips.",
            original_sentence="Vaccines contain microchips.",
            source_location="Paragraph 1, Sentence 1",
            verifiable=True,
        )
        ev = EvidenceItemSchema(
            id="ev-fact-1",
            source_name="AP News Fact Check",
            headline="False: Vaccines do not contain tracking microchips",
            url="https://apnews.com/article/fact-check-vaccines-microchips",
            evidence_type=EvidenceType.CONTRADICTING,
            excerpt="Medical authorities and biomedical engineers confirmed vaccine vials contain standard saline and mRNA lipid nanoparticles without electronic circuitry.",
            reliability_note="AP Fact Check",
            source_domain="apnews.com",
        )

        cv = verify_single_claim(claim, [ev])
        score, label = calculate_evidence_assessment_score([cv])

        from app.schemas.analysis import VerificationResponse, AnalysisMetadata
        resp = VerificationResponse(
            request_id=f"tl-test-step7-{int(datetime.now().timestamp())}",
            input_type=InputType.CLAIM,
            original_query="Vaccines contain microchips.",
            extracted_claims=[claim],
            verdict=VerdictType.CONTRADICTED,
            verdict_label="Contradicted",
            confidence_score=94,
            confidence_explanation="Assessment confidence: 94%. Direct refutations by accredited medical registries.",
            evidence_coverage=0.9,
            summary="Investigative analysis confirms the claim is completely false.",
            key_findings=["Biomedical composition verified."],
            supporting_evidence=[],
            contradicting_evidence=[ev],
            contextual_evidence=[],
            missing_context=[],
            verdict_explanation="Medical authorities confirmed no electronic components exist.",
            recommended_actions=["Review medical disclosures."],
            metadata=AnalysisMetadata(
                analysis_duration_ms=80,
                retrieved_at=datetime.now(timezone.utc).isoformat(),
                sources_count=1,
                engine="TruthLens Step 7 Engine",
                search_provider="mock",
            ),
            claim_verifications=[cv],
            evidence_assessment_score=score,
            evidence_strength_label=label,
            claims_summary={"total_claims": 1, "verifiable_claims": 1, "contradicted_count": 1},
        )

        record = save_verification_response(resp, db)
        assert record is not None

        # Reconstruct
        reconstructed = reconstruct_verification_response(record)
        assert len(reconstructed.claim_verifications) == 1
        assert reconstructed.claim_verifications[0].verdict == VerdictType.CONTRADICTED
        assert reconstructed.claim_verifications[0].key_quote is not None

        # Test API endpoint GET /api/history/{id}/claims
        api_res = client.get(f"/api/history/{record.id}/claims")
        assert api_res.status_code == 200
        api_data = api_res.json()
        assert api_data["analysis_id"] == record.id
        assert len(api_data["claim_verifications"]) == 1
        assert api_data["claim_verifications"][0]["claim"]["claim_id"] == "c-saved-1"
        assert api_data["evidence_assessment_score"] is not None

    finally:
        db.close()


def test_pdf_export_includes_claim_audit_section():
    """Verify PDF generator renders the Claim-by-Claim audit table without error."""
    claim = ExtractedClaim(
        claim_id="c-pdf",
        claim_text="Electric vehicles emit zero tailpipe emissions.",
        original_sentence="Electric vehicles emit zero tailpipe emissions.",
        source_location="Paragraph 1, Sentence 1",
        verifiable=True,
    )
    ev = EvidenceItemSchema(
        id="ev-epa",
        source_name="US EPA",
        headline="Electric Vehicle Emission Specifications",
        url="https://epa.gov/ev-emissions",
        evidence_type=EvidenceType.SUPPORTING,
        excerpt="Battery electric vehicles produce zero direct tailpipe carbon emissions during operation.",
        reliability_note="Federal environmental agency",
        source_domain="epa.gov",
    )
    cv = verify_single_claim(claim, [ev])
    score, label = calculate_evidence_assessment_score([cv])

    from app.schemas.analysis import VerificationResponse, AnalysisMetadata
    resp = VerificationResponse(
        request_id="tl-pdf-audit-test",
        input_type=InputType.CLAIM,
        original_query="Electric vehicles emit zero tailpipe emissions.",
        extracted_claims=[claim],
        verdict=VerdictType.SUPPORTED,
        verdict_label="Supported",
        confidence_score=92,
        confidence_explanation="Assessment confidence: 92%. Corroborated by EPA regulatory data.",
        summary="EV tailpipe emissions are zero by regulatory specification.",
        key_findings=["EPA certification confirmed."],
        supporting_evidence=[ev],
        contradicting_evidence=[],
        contextual_evidence=[],
        missing_context=[],
        verdict_explanation="Regulatory testing confirms zero tailpipe exhaust emissions.",
        recommended_actions=["Review EPA vehicle guidelines."],
        metadata=AnalysisMetadata(
            analysis_duration_ms=65,
            retrieved_at=datetime.now(timezone.utc).isoformat(),
            sources_count=1,
            engine="TruthLens Step 7 Engine",
            search_provider="mock",
        ),
        claim_verifications=[cv],
        evidence_assessment_score=score,
        evidence_strength_label=label,
        claims_summary={"total_claims": 1, "supported_count": 1},
    )

    pdf_buffer = generate_analysis_pdf(resp)
    assert pdf_buffer is not None
    pdf_bytes = pdf_buffer.getvalue()
    assert len(pdf_bytes) > 1000
    assert pdf_bytes.startswith(b"%PDF-")

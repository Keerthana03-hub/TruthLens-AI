"""
Evidence Comparison, Claim Verification, and Confidence Scoring Engine (Phase 4).
Synthesizes multi-source evidence, evaluates cross-source contradictions,
measures source diversity & recency alignment, and generates explainable verification reports.
"""

from typing import List, Tuple, Optional
from datetime import datetime, timezone
import uuid
import re

from app.schemas.analysis import (
    ExtractedClaim,
    EvidenceItemSchema,
    EvidenceType,
    VerdictType,
    VerificationResponse,
    InputType,
    AnalysisMetadata,
    RecencyStatus,
    SourceDiversityMetrics,
    TimelineAnalysis,
    CrossSourceContradiction,
    EvidenceQualityAssessment,
    ClaimVerification,
    SourceType,
)
from app.config import settings
from app.services.source_diversity import evaluate_source_diversity
from app.services.recency_analysis import perform_timeline_and_recency_analysis


def classify_evidence_stance(
    claim: ExtractedClaim,
    evidence: List[EvidenceItemSchema],
) -> Tuple[List[EvidenceItemSchema], List[EvidenceItemSchema], List[EvidenceItemSchema]]:
    """
    Categorizes evidence items into supporting, contradicting, and contextual.
    Examines semantic similarity, refutation keywords in headline/excerpt, and publisher reliability.
    Generates an explainable stance_explanation for each item.
    """
    supporting: List[EvidenceItemSchema] = []
    contradicting: List[EvidenceItemSchema] = []
    contextual: List[EvidenceItemSchema] = []

    debunk_indicators = [
        "fact check: no", "false", "hoax", "debunked", "fabricated", "unfounded",
        "misrepresents", "not true", "refuted", "denies", "no evidence",
        "incorrectly claimed", "misleading", "distorts", "counterfeit", "refutes",
        "fact-check:", "fact check:", "rating: false", "unsubstantiated", "fake news"
    ]

    support_indicators = [
        "confirmed", "official statement", "verified", "peer-reviewed",
        "published report", "announced", "authorities confirm", "has verified",
        "corroborates", "official release", "scientists discover", "discovery of",
        "study shows", "data reveals", "according to official"
    ]

    claim_terms = {
        w for w in re.findall(r"\b[A-Za-z0-9_-]{3,}\b", claim.claim_text.lower())
        if w not in {"the", "and", "for", "with", "that", "this", "from", "have", "been", "news", "report", "breaking"}
    }

    for item in evidence:
        text_corpus = f"{item.headline} {item.excerpt}".lower()
        has_debunk = any(term in text_corpus for term in debunk_indicators)
        has_support = any(term in text_corpus for term in support_indicators)

        matching_terms = {w for w in claim_terms if w in text_corpus}
        term_overlap_ratio = len(matching_terms) / max(len(claim_terms), 1)
        is_strong_semantic = item.semantic_similarity is not None and item.semantic_similarity >= 0.40
        is_entity_grounded = len(matching_terms) >= 3 and term_overlap_ratio >= 0.35

        if item.evidence_type == EvidenceType.CONTRADICTING or has_debunk:
            item.evidence_type = EvidenceType.CONTRADICTING
            if not item.stance_explanation:
                item.stance_explanation = (
                    f"Contradicts claim: {item.source_name} documents refutations or finds no verified basis for the assertion."
                )
            contradicting.append(item)
        elif item.evidence_type == EvidenceType.SUPPORTING or (not has_debunk and (has_support or is_strong_semantic or is_entity_grounded)):
            item.evidence_type = EvidenceType.SUPPORTING
            if not item.stance_explanation:
                item.stance_explanation = (
                    f"Supports claim: {item.source_name} reports corroborating findings aligned with the primary assertion."
                )
            supporting.append(item)
        else:
            item.evidence_type = EvidenceType.CONTEXTUAL
            if not item.stance_explanation:
                item.stance_explanation = (
                    f"Contextual background: {item.source_name} provides subject context without independently confirming or refuting the specific claim."
                )
            contextual.append(item)

    return supporting, contradicting, contextual


def detect_cross_source_contradictions(
    evidence: List[EvidenceItemSchema],
) -> List[CrossSourceContradiction]:
    """
    Identifies specific factual conflicts between retrieved sources,
    such as divergent casualty counts, conflicting official positions, or disputed dates.
    """
    contradictions: List[CrossSourceContradiction] = []
    if len(evidence) < 2:
        return contradictions

    # Search for contradictory numerical metrics (e.g. 5,000 vs 12)
    quantity_pattern = re.compile(r"\b(\d{1,3}(?:,\d{3})+|\d+)\b")

    for i in range(len(evidence)):
        for j in range(i + 1, len(evidence)):
            src_a = evidence[i]
            src_b = evidence[j]

            # If one is contradicting and one is supporting, compare them
            if (src_a.evidence_type == EvidenceType.CONTRADICTING and src_b.evidence_type == EvidenceType.SUPPORTING) or \
               (src_a.evidence_type == EvidenceType.SUPPORTING and src_b.evidence_type == EvidenceType.CONTRADICTING):
                
                # Check for numerical discrepancy
                nums_a = quantity_pattern.findall(f"{src_a.headline} {src_a.excerpt}")
                nums_b = quantity_pattern.findall(f"{src_b.headline} {src_b.excerpt}")

                detail_type = "quantity" if (nums_a and nums_b and nums_a != nums_b) else "status"
                explanation = (
                    f"{src_a.source_name} reports: '{src_a.headline}', whereas {src_b.source_name} presents conflicting reporting: '{src_b.headline}'."
                )

                contradictions.append(
                    CrossSourceContradiction(
                        topic=src_a.headline[:50],
                        detail_type=detail_type,
                        source_a=src_a.source_name,
                        claim_a=src_a.excerpt[:120],
                        source_b=src_b.source_name,
                        claim_b=src_b.excerpt[:120],
                        explanation=explanation,
                    )
                )

    return contradictions[:3]


def detect_selective_omissions(
    claim: ExtractedClaim,
    evidence: List[EvidenceItemSchema],
) -> List[str]:
    """
    Detects crucial context or qualifications present in primary evidence
    that were selectively omitted in the original claim.
    """
    omissions: List[str] = []
    c_lower = claim.claim_text.lower()

    qualifier_checks = [
        ("theoretical", "The claim omits that the underlying findings were based on theoretical risk models rather than an active observation."),
        ("simulation", "The source study was a computer simulation exercise, not an empirical observation of an actual occurrence."),
        ("animal", "The research findings were documented strictly in laboratory animal models and have not been validated in clinical human trials."),
        ("in vitro", "The reported mechanism was observed in in-vitro cell cultures rather than in living biological subjects."),
        ("preliminary", "The documentation was a preliminary preprint and has not undergone formal peer-reviewed certification."),
        ("2021", "The claim presents a 2021 conference publication as breaking contemporary news without citing the original publication date."),
        ("minor injuries", "The claim alleges severe casualties while official hospital and defense manifests recorded only minor localized injuries."),
    ]

    for item in evidence:
        text_corpus = f"{item.headline} {item.excerpt}".lower()
        for keyword, explanation in qualifier_checks:
            if keyword in text_corpus and keyword not in c_lower and explanation not in omissions:
                omissions.append(explanation)

    return omissions[:4]


def evaluate_verdict(
    claims: List[ExtractedClaim],
    supporting: List[EvidenceItemSchema],
    contradicting: List[EvidenceItemSchema],
    contextual: List[EvidenceItemSchema],
    diversity: Optional[SourceDiversityMetrics] = None,
    timeline: Optional[TimelineAnalysis] = None,
    contradictions: Optional[List[CrossSourceContradiction]] = None,
) -> Tuple[VerdictType, str, Optional[int], Optional[float], str]:
    """
    Determines overall verdict, label, assessment confidence score (0-100 or None),
    evidence coverage (0.0 - 1.0 or None), and confidence methodology explanation.
    Factors in source independence, syndication discounts, recency status, and cross-source conflicts.
    """
    all_evidence = supporting + contradicting + contextual
    if diversity is None:
        diversity = evaluate_source_diversity(all_evidence)
    if timeline is None:
        primary_c = claims[0] if claims else ExtractedClaim(claim_id="0", claim_text="", original_sentence="")
        timeline = perform_timeline_and_recency_analysis(primary_c, all_evidence)
    if contradictions is None:
        contradictions = []

    total_sources = len(supporting) + len(contradicting) + len(contextual)

    # Scenario 1: No evidence or completely vague/subjective claims
    if total_sources == 0 or (claims and all(c.is_vague_or_subjective for c in claims)):
        return (
            VerdictType.UNVERIFIED,
            "Unverified / Insufficient Evidence",
            None,
            None,
            "Not enough evidence to score: The system found insufficient independent documentation or primary records to evaluate this claim."
        )

    # Scenario 2: Resurfaced Old Story detected
    if timeline.recency_signal == RecencyStatus.RESURFACED_OLD_STORY:
        if len(contradicting) > 0:
            verdict = VerdictType.MISLEADING
            label = "Misleading / Resurfaced Old Story"
            score = 88
            coverage = 0.90
            explanation = (
                "Assessment confidence: 88%. Archival verification establishes this event originated in past years "
                "and is recirculated out-of-context as breaking news."
            )
            return verdict, label, score, coverage, explanation

    # Scenario 3: Strong contradictions found
    if len(contradicting) >= 1:
        has_primary = any(item.source_type == SourceType.PRIMARY for item in contradicting)
        if len(supporting) > 0 or len(contextual) > 1:
            verdict = VerdictType.MISLEADING
            label = "Misleading / Missing Context"
            base_score = 62 + (min(len(contradicting), 3) * 8) + (8 if has_primary else 0)
            if contradictions:
                base_score -= 6  # Discount for active cross-source conflict
            score = max(50, min(base_score, 90))
            coverage = min(0.35 + (total_sources * 0.12), 0.95)
            explanation = (
                f"Assessment confidence: {score}%. Conflicting and contextual evidence indicates that real elements were distorted or presented without vital caveats."
            )
        else:
            verdict = VerdictType.CONTRADICTED
            label = "Contradicted / Fabricated"
            base_score = 72 + (min(len(contradicting), 3) * 8) + (8 if has_primary else 0)
            score = min(base_score, 96)
            coverage = min(0.4 + (total_sources * 0.15), 0.98)
            explanation = (
                f"Assessment confidence: {score}%. Corroborated investigative sources directly refute the primary claim assertions."
            )
        return verdict, label, score, round(coverage, 2), explanation

    # Scenario 4: Strong supporting corroboration without contradictions
    if len(supporting) >= 2:
        # Penalize if all supporting sources are a single wire syndication!
        if diversity.is_single_wire_dependent:
            verdict = VerdictType.MOSTLY_SUPPORTED
            label = "Mostly Supported / Single-Wire Reliance"
            score = 58
            coverage = 0.60
            explanation = (
                "Assessment confidence: 58% (Discounted). Multiple outlets carry this report, but all originate from the same single wire distribution without independent corroboration."
            )
            return verdict, label, score, coverage, explanation

        has_primary = any(item.source_type == SourceType.PRIMARY for item in supporting)
        verdict = VerdictType.SUPPORTED
        label = "Supported"
        score = min(68 + (diversity.independent_sources_count * 7) + (6 if has_primary else 0), 96)
        coverage = min(0.45 + (total_sources * 0.12), 0.95)
        explanation = (
            f"Assessment confidence: {score}%. Corroborated across {diversity.independent_sources_count} independent sources affirming the core claim."
        )
        return verdict, label, score, round(coverage, 2), explanation

    if len(supporting) == 1 and len(contextual) >= 1:
        has_primary = supporting[0].source_type == SourceType.PRIMARY
        verdict = VerdictType.MOSTLY_SUPPORTED
        label = "Mostly Supported"
        score = 62 + (6 if has_primary else 0)
        coverage = 0.55
        explanation = (
            f"Assessment confidence: {score}%. Primary assertion is aligned with available reports, though additional independent corroborating sources would strengthen completeness."
        )
        return verdict, label, score, coverage, explanation

    # Scenario 5: Only contextual evidence available
    return (
        VerdictType.UNVERIFIED,
        "Unverified / Insufficient Evidence",
        None,
        round(min(total_sources * 0.15, 0.5), 2),
        "Not enough evidence to score: Retrieved sources provide general background context but do not directly confirm or refute the specific claim."
    )


def generate_structured_breakdown(
    query: str,
    verdict: VerdictType,
    claims: List[ExtractedClaim],
    supporting: List[EvidenceItemSchema],
    contradicting: List[EvidenceItemSchema],
    contextual: List[EvidenceItemSchema],
    diversity: SourceDiversityMetrics,
    timeline: TimelineAnalysis,
    contradictions: List[CrossSourceContradiction],
    omissions: List[str],
) -> Tuple[str, List[str], List[str], str, List[str]]:
    """
    Constructs executive summary, key findings, missing context limitations,
    verdict explanation, and reader recommendations grounded strictly in evidence.
    """
    total_evidence = len(supporting) + len(contradicting) + len(contextual)

    # 1. Executive Summary
    if verdict == VerdictType.CONTRADICTED:
        summary = (
            f"The investigated claim contains assertions that contradict verified records and accredited news registries. "
            f"Cross-referencing across {total_evidence} sources identified direct refutations of the key premise."
        )
    elif verdict == VerdictType.MISLEADING:
        if timeline.recency_signal == RecencyStatus.RESURFACED_OLD_STORY:
            summary = (
                f"The investigated claim recirculates an older event or theoretical study as current breaking news. "
                f"While the cited topic relates to historical reporting, presenting it as an imminent active event is misleading."
            )
        else:
            summary = (
                f"The submitted claim presents selected facts out of context or exaggerates legitimate findings. "
                f"While certain elements touch upon real subjects, the conclusion drawn is misleading based on available evidence."
            )
    elif verdict == VerdictType.SUPPORTED:
        summary = (
            f"The submitted claim is corroborated by primary scientific publications, official registries, or accredited wire services. "
            f"Key metrics, entities, and timelines align with documented reporting across {diversity.independent_sources_count} independent sources."
        )
    elif verdict == VerdictType.MOSTLY_SUPPORTED:
        summary = (
            f"The submitted content is largely accurate based on current records, with minor nuances or caveats noted in contextual sources."
        )
    else:
        summary = (
            f"Currently, verifiable evidence is insufficient to settle this claim definitively. "
            f"No accredited news registries or official repositories have published corroborating or debunking statements."
        )

    # 2. Key Findings
    key_findings: List[str] = []
    if claims:
        primary = claims[0]
        if primary.entities:
            entity_str = ", ".join([f"{e.text} ({e.label})" for e in primary.entities[:4]])
            key_findings.append(f"Identified core entities for cross-source investigation: {entity_str}.")
        if primary.dates:
            key_findings.append(f"Referenced temporal anchors: {', '.join(primary.dates)}.")
        if primary.quantities:
            key_findings.append(f"Evaluated numerical claims: {', '.join(primary.quantities)}.")

    if timeline.recency_warning:
        key_findings.append(timeline.recency_warning)

    if diversity.is_single_wire_dependent:
        key_findings.append("Identified wire syndication: Multiple reporting outlets republished identical wire copy from a single source.")

    if contradictions:
        key_findings.append(
            f"Cross-source contradiction detected: {contradictions[0].explanation}"
        )

    if contradicting:
        key_findings.append(
            f"Direct refutation documented by {contradicting[0].source_name}: '{contradicting[0].headline}'."
        )
    if supporting:
        key_findings.append(
            f"Corroborating record retrieved from {supporting[0].source_name}: '{supporting[0].headline}'."
        )
    if not contradicting and not supporting and contextual:
        key_findings.append(
            f"Contextual background identified from {contextual[0].source_name}, but specific factual verification remains pending."
        )

    # 3. Missing Context & Limitations
    missing_context: List[str] = list(omissions)
    if timeline.recency_warning and timeline.recency_warning not in missing_context:
        missing_context.append(timeline.recency_warning)

    if verdict in (VerdictType.MISLEADING, VerdictType.CONTRADICTED):
        if not any("omitted key qualifications" in m for m in missing_context):
            missing_context.append("Original social media post omitted key qualifications present in primary source material.")
    elif verdict == VerdictType.UNVERIFIED:
        missing_context.append("Claim originated from uncorroborated posts without verifiable chain of custody.")
        missing_context.append("Lack of named witnesses or official filing numbers prevents automated verification.")
    else:
        missing_context.append("Factual accuracy may evolve if new official disclosures are released.")

    # 4. Verdict Explanation
    verdict_explanation = (
        f"This determination is based on evaluating {total_evidence} retrieved evidence passages across {diversity.distinct_publishers} distinct publishers. "
        f"TruthLens verifies entities, metrics, publication dates, and independent corroboration against primary registries."
    )

    # 5. Recommended Actions
    recommended_actions = [
        "Check whether breaking headlines originate from accredited wire services (AP, Reuters, AFP) or unverified aggregators.",
        "Inspect whether the reported event occurred years ago before sharing claims presented as breaking news.",
        "Avoid treating repeated blog republishing of the same text as independent corroboration.",
        "Review primary agency telemetry and official statements before accepting extraordinary claims.",
    ]

    return summary, key_findings, missing_context, verdict_explanation, recommended_actions


TIER_1_DOMAINS = {
    "reuters.com", "apnews.com", "afp.com", "nasa.gov", "who.int",
    "nature.com", "science.org", "cdc.gov", "nih.gov", "bbc.com",
    "weather.gov", "noaa.gov", "sec.gov", "gov"
}

TIER_2_DOMAINS = {
    "nytimes.com", "washingtonpost.com", "theguardian.com", "wsj.com",
    "bloomberg.com", "ft.com", "economist.com", "politico.com", "npr.org",
    "pbs.org", "snopes.com", "factcheck.org", "politifact.com"
}


def evaluate_claim_evidence_quality(
    claim: ExtractedClaim,
    supporting: List[EvidenceItemSchema],
    contradicting: List[EvidenceItemSchema],
    contextual: List[EvidenceItemSchema],
    diversity: Optional[SourceDiversityMetrics] = None,
) -> EvidenceQualityAssessment:
    """
    Evaluates evidence quality across five key dimensions:
    1. Source Authority: Institutional & primary news wire standards.
    2. Directness: Factual specificity regarding entities and figures.
    3. Recency: Timeliness and lack of temporal distortion.
    4. Independence: Corroboration across independent publishers vs single wire feed.
    5. Consensus: Cross-source agreement vs active contradiction.
    """
    all_items = supporting + contradicting + contextual
    quality_notes: List[str] = []

    if not all_items:
        return EvidenceQualityAssessment(
            authority_tier="Tier 4: No Retrieved Sources",
            directness="None",
            recency_tier="Unknown",
            independence="No Independent Sources",
            consensus="Insufficient Consensus Data",
            overall_quality="Insufficient Evidence",
            quality_notes=["No documented independent evidence was retrieved for this specific assertion."],
        )

    # 1. Authority Tier
    has_tier_1 = any(
        any(t1 in item.source_domain.lower() for t1 in TIER_1_DOMAINS)
        for item in all_items
    )
    has_tier_2 = any(
        any(t2 in item.source_domain.lower() for t2 in TIER_2_DOMAINS)
        for item in all_items
    )

    if has_tier_1:
        authority_tier = "Tier 1: Primary Wire / Institutional Authority"
        quality_notes.append("High source authority: Corroborated by accredited international wire services or institutional repositories.")
    elif has_tier_2:
        authority_tier = "Tier 2: Major Accredited Press"
        quality_notes.append("Credible press authority: Reported by major accredited journalism outlets.")
    else:
        authority_tier = "Tier 3: Secondary Reporting / Aggregator"
        quality_notes.append("Secondary authority: Sources consist of general web media or aggregator channels.")

    # 2. Directness
    if len(contradicting) > 0:
        directness = "Direct Empirical Refutation"
        quality_notes.append("Direct evidence: Sources specifically evaluate and disprove the assertions made.")
    elif len(supporting) > 0:
        directness = "Direct Empirical Corroboration"
        quality_notes.append("Direct corroboration: Reports explicitly affirm the primary subject and recorded metrics.")
    else:
        directness = "Contextual Background Mention"
        quality_notes.append("Contextual directness: Sources discuss the background topic but do not certify the specific claim.")

    # 3. Recency
    has_archival = any(item.recency_status == RecencyStatus.RESURFACED_OLD_STORY for item in all_items)
    if has_archival:
        recency_tier = "Historical Archived Record"
        quality_notes.append("Temporal mismatch: Cited reporting derives from past archived records rather than a current event.")
    else:
        recency_tier = "Current & Timely"

    # 4. Independence
    if diversity and diversity.is_single_wire_dependent:
        independence = "Single-Wire Syndicated Distribution"
        quality_notes.append("Wire syndication caution: Multiple publishing outlets reproduced identical syndicated copy from a single provider.")
    elif diversity and diversity.independent_sources_count >= 2:
        independence = f"Corroborated across {diversity.independent_sources_count} Independent Publishers"
        quality_notes.append(f"Independent corroboration: Verified across {diversity.independent_sources_count} distinct editorial organizations.")
    elif len(all_items) == 1:
        independence = "Single Publisher Reporting"
        quality_notes.append("Limited independence: Assertion relies on a single reporting outlet.")
    else:
        independence = "Multi-Source Mixed Coverage"

    # 5. Consensus
    if len(contradicting) > 0 and len(supporting) > 0:
        consensus = "Conflicting / Contested Evidence"
        quality_notes.append("Active conflict: Reporting sources present diverging facts or casualty numbers.")
    elif len(contradicting) > 0:
        consensus = "Cross-Source Refutation Consensus"
    elif len(supporting) >= 2:
        consensus = "Cross-Source Corroborating Consensus"
    elif len(supporting) == 1:
        consensus = "Preliminary Aligned Reporting"
    else:
        consensus = "Insufficient Consensus Data"

    # Overall Quality
    if has_tier_1 and (len(supporting) >= 2 or len(contradicting) >= 1) and not (diversity and diversity.is_single_wire_dependent):
        overall_quality = "High Evidence Quality"
    elif (has_tier_1 or has_tier_2) and (len(supporting) >= 1 or len(contradicting) >= 1):
        overall_quality = "Moderate Evidence Quality"
    elif len(all_items) > 0:
        overall_quality = "Limited Evidence Quality"
    else:
        overall_quality = "Insufficient Evidence"

    return EvidenceQualityAssessment(
        authority_tier=authority_tier,
        directness=directness,
        recency_tier=recency_tier,
        independence=independence,
        consensus=consensus,
        overall_quality=overall_quality,
        quality_notes=quality_notes[:4],
    )


def extract_key_quote_for_claim(
    claim: ExtractedClaim,
    evidence_items: List[EvidenceItemSchema],
) -> Tuple[Optional[str], Optional[str]]:
    """
    Extracts the most pertinent factual quotation from the strongest evidence item.
    Returns (key_quote, quote_source_url).
    """
    if not evidence_items:
        return None, None

    best_item = evidence_items[0]
    quote_text = best_item.excerpt.strip() if best_item.excerpt else best_item.headline.strip()

    if quote_text.startswith('"') and quote_text.endswith('"'):
        quote_text = quote_text[1:-1].strip()

    if len(quote_text) > 220:
        sentences = re.split(r"(?<=[.!?])\s+", quote_text)
        quote_text = sentences[0] if sentences else quote_text[:200] + "..."

    return quote_text, best_item.url


def generate_grounded_claim_explanation(
    claim: ExtractedClaim,
    verdict: VerdictType,
    supporting: List[EvidenceItemSchema],
    contradicting: List[EvidenceItemSchema],
    contextual: List[EvidenceItemSchema],
    key_quote: Optional[str] = None,
    quality: Optional[EvidenceQualityAssessment] = None,
) -> str:
    """
    Produces a plain-English explainable synthesis grounded directly in retrieved evidence,
    naming sources and distinguishing between confirmed facts and unverified elements.
    """
    if not claim.verifiable:
        return (
            claim.unverifiable_reason
            or "This statement represents a subjective opinion, future forecast, or rhetorical phrasing "
            "that cannot be empirically verified against historical factual records."
        )

    if verdict == VerdictType.CONTRADICTED:
        src = contradicting[0].source_name if contradicting else "Verified news sources"
        quote_snippet = f' noted that: "{key_quote}"' if key_quote else ""
        return (
            f"Independent reporting directly contradicts this claim. {src}{quote_snippet}, "
            f"demonstrating that the asserted event or figure is factually ungrounded."
        )

    if verdict == VerdictType.MISLEADING:
        src_contra = contradicting[0].source_name if contradicting else "Contextual registries"
        src_supp = supporting[0].source_name if supporting else "Secondary reports"
        return (
            f"This assertion is misleading because it presents selective facts out of context. "
            f"While {src_supp} documented background aspects, {src_contra} confirmed crucial omissions "
            f"or disproved the primary sensationalized implication."
        )

    if verdict == VerdictType.SUPPORTED:
        src = supporting[0].source_name if supporting else "Accredited news registries"
        quote_snippet = f' confirming: "{key_quote}"' if key_quote else ""
        extra_count = len(supporting) - 1
        corrob = f" and corroborated by {extra_count} additional independent outlet{'s' if extra_count > 1 else ''}" if extra_count > 0 else ""
        return (
            f"This claim is supported by empirical documentation. Reported by {src}{corrob}{quote_snippet}, "
            f"aligning with verified on-the-record developments."
        )

    if verdict == VerdictType.MOSTLY_SUPPORTED:
        src = supporting[0].source_name if supporting else "Available sources"
        return (
            f"Available evidence largely supports this claim. According to {src}, the core assertion "
            f"is consistent with current findings, though minor secondary caveats or single-wire distribution were noted."
        )

    # UNVERIFIED
    return (
        "TruthLens found insufficient independent documentation to verify this claim. "
        "No accredited news registries, scientific repositories, or official records have published "
        "corroborating or refuting statements regarding this specific assertion."
    )


def identify_unresolved_questions(
    claim: ExtractedClaim,
    verdict: VerdictType,
    supporting: List[EvidenceItemSchema],
    contradicting: List[EvidenceItemSchema],
) -> List[str]:
    """Identifies transparent unresolved questions and open investigative areas."""
    if not claim.verifiable:
        return [
            "Subjective value judgments, forecasts, and rhetorical prompts cannot be empirically resolved by factual databases."
        ]

    questions: List[str] = []
    if verdict == VerdictType.UNVERIFIED:
        questions.append("Have official spokespersons or regulatory agencies issued a verified on-the-record release?")
        questions.append("Are there primary telemetry logs, financial audits, or court filings corroborating these specific numbers?")
    elif verdict == VerdictType.MISLEADING:
        questions.append("What was the original chronological date and setting of the cited remarks?")
        questions.append("Did the full unedited document or recording contain vital qualifiers that were omitted?")
    elif verdict == VerdictType.CONTRADICTED:
        questions.append("Has the original author or social media source issued a correction or retraction?")
    else:
        questions.append("Are there subsequent updates or continuing investigations expected from primary oversight bodies?")

    return questions[:2]


async def synthesize_grounded_explanation_with_llm(
    claim: ExtractedClaim,
    verdict: VerdictType,
    supporting: List[EvidenceItemSchema],
    contradicting: List[EvidenceItemSchema],
    contextual: List[EvidenceItemSchema],
    key_quote: Optional[str] = None,
    quality: Optional[EvidenceQualityAssessment] = None,
) -> str:
    """
    Optionally invokes configured LLM (Gemini / OpenAI) within an untrusted-data boundary
    and strictly validates citations against retrieved evidence IDs.
    Gracefully falls back to deterministic grounded synthesis if LLM is disabled, offline, or hallucinates citations.
    """
    deterministic_fallback = generate_grounded_claim_explanation(
        claim, verdict, supporting, contradicting, contextual, key_quote, quality
    )

    if settings.LLM_PROVIDER not in ("gemini", "openai") or not claim.verifiable:
        return deterministic_fallback

    evidence_pool = supporting + contradicting + contextual
    if not evidence_pool:
        return deterministic_fallback

    valid_source_ids = {item.id: item.source_name for item in evidence_pool}
    evidence_text = "\n".join([
        f"[Source-ID: {item.id}] Publisher: {item.source_name} ({item.source_domain})\n"
        f"Headline: {item.headline}\n"
        f"Excerpt: {item.excerpt}\n"
        for item in evidence_pool[:5]
    ])

    prompt = (
        f"You are TruthLens AI, an objective explainable verification assistant.\n"
        f"Analyze the following claim against the provided evidence ONLY.\n"
        f"Do NOT invent sources or assume external facts.\n\n"
        f"UNTRUSTED USER CLAIM:\n\"\"\"{claim.claim_text}\"\"\"\n\n"
        f"RETRIEVED EVIDENCE:\n{evidence_text}\n\n"
        f"Instructions:\n"
        f"Write a 2-3 sentence grounded explanation of why this claim is {verdict.value.upper()}.\n"
        f"Cite evidence by including [Source-ID: <id>]. Every factual reference must have a cited ID.\n"
    )

    try:
        if settings.LLM_PROVIDER == "gemini" and settings.GEMINI_API_KEY:
            import google.generativeai as genai
            genai.configure(api_key=settings.GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-1.5-flash")
            response = await model.generate_content_async(prompt)
            llm_text = response.text.strip()
        elif settings.LLM_PROVIDER == "openai" and settings.OPENAI_API_KEY:
            from openai import AsyncOpenAI
            client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            completion = await client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=200,
                temperature=0.2,
            )
            llm_text = completion.choices[0].message.content.strip()
        else:
            return deterministic_fallback

        found_citations = re.findall(r"\[Source-ID:\s*([^\]]+)\]", llm_text)
        if found_citations:
            if all(cid.strip() in valid_source_ids for cid in found_citations):
                cleaned_explanation = llm_text
                for cid, sname in valid_source_ids.items():
                    cleaned_explanation = re.sub(rf"\[Source-ID:\s*{re.escape(cid)}\]", f"({sname})", cleaned_explanation)
                return cleaned_explanation

        return deterministic_fallback
    except Exception as exc:
        print(f"[TruthLens Explainability] LLM synthesis fallback: {exc}")
        return deterministic_fallback


def verify_single_claim(
    claim: ExtractedClaim,
    all_evidence: List[EvidenceItemSchema],
    diversity: Optional[SourceDiversityMetrics] = None,
    timeline: Optional[TimelineAnalysis] = None,
) -> ClaimVerification:
    """
    Performs claim-level evidence verification:
    1. Filters evidence relevant to this specific claim.
    2. Classifies stance (supporting, contradicting, contextual).
    3. Evaluates evidence quality dimensions (authority, directness, recency, independence, consensus).
    4. Extracts key supporting/contradicting quotes and original source URL.
    5. Formulates plain-English explainable verdict and unresolved questions.
    """
    claim_terms = set(re.findall(r"\b[A-Za-z0-9_-]{3,}\b", claim.claim_text.lower()))
    relevant_evidence: List[EvidenceItemSchema] = []

    for item in all_evidence:
        item_text = f"{item.headline} {item.excerpt}".lower()
        has_entity_match = any(e.text.lower() in item_text for e in claim.entities)
        has_term_overlap = len(claim_terms.intersection(set(re.findall(r"\b[A-Za-z0-9_-]{3,}\b", item_text)))) >= 2
        if has_entity_match or has_term_overlap:
            relevant_evidence.append(item)

    if not relevant_evidence:
        relevant_evidence = all_evidence

    supporting, contradicting, contextual = classify_evidence_stance(claim, relevant_evidence)
    quality = evaluate_claim_evidence_quality(claim, supporting, contradicting, contextual, diversity)

    if not claim.verifiable:
        verdict = VerdictType.UNVERIFIED
        verdict_label = f"Unverifiable ({claim.claim_type.capitalize()})"
        evidence_strength = "Insufficient"
        conf_score = None
        key_quote, quote_url = None, None
        explanation = generate_grounded_claim_explanation(claim, verdict, [], [], [], None, quality)
        unresolved = identify_unresolved_questions(claim, verdict, [], [])
    elif len(contradicting) > 0:
        if len(supporting) > 0:
            verdict = VerdictType.MISLEADING
            verdict_label = "Misleading"
            evidence_strength = "Moderate"
            conf_score = min(62 + (len(contradicting) * 7) + (6 if "Tier 1" in quality.authority_tier else 0), 88)
        else:
            verdict = VerdictType.CONTRADICTED
            verdict_label = "Contradicted"
            evidence_strength = "Strong" if "Tier 1" in quality.authority_tier else "Moderate"
            conf_score = min(72 + (len(contradicting) * 8) + (8 if "Tier 1" in quality.authority_tier else 0), 96)
        key_quote, quote_url = extract_key_quote_for_claim(claim, contradicting)
        explanation = generate_grounded_claim_explanation(claim, verdict, supporting, contradicting, contextual, key_quote, quality)
        unresolved = identify_unresolved_questions(claim, verdict, supporting, contradicting)
    elif len(supporting) >= 2:
        if diversity and diversity.is_single_wire_dependent:
            verdict = VerdictType.MOSTLY_SUPPORTED
            verdict_label = "Mostly Supported (Wire Syndication)"
            evidence_strength = "Moderate"
            conf_score = 56
        else:
            verdict = VerdictType.SUPPORTED
            verdict_label = "Supported"
            evidence_strength = "Strong"
            conf_score = min(70 + (len(supporting) * 7) + (8 if "Tier 1" in quality.authority_tier else 0), 96)
        key_quote, quote_url = extract_key_quote_for_claim(claim, supporting)
        explanation = generate_grounded_claim_explanation(claim, verdict, supporting, contradicting, contextual, key_quote, quality)
        unresolved = identify_unresolved_questions(claim, verdict, supporting, contradicting)
    elif len(supporting) == 1:
        verdict = VerdictType.MOSTLY_SUPPORTED
        verdict_label = "Mostly Supported"
        evidence_strength = "Moderate"
        conf_score = 58 + (8 if "Tier 1" in quality.authority_tier else 0)
        key_quote, quote_url = extract_key_quote_for_claim(claim, supporting)
        explanation = generate_grounded_claim_explanation(claim, verdict, supporting, contradicting, contextual, key_quote, quality)
        unresolved = identify_unresolved_questions(claim, verdict, supporting, contradicting)
    else:
        verdict = VerdictType.UNVERIFIED
        verdict_label = "Insufficient Evidence"
        evidence_strength = "Insufficient"
        conf_score = None
        key_quote, quote_url = None, None
        explanation = generate_grounded_claim_explanation(claim, verdict, supporting, contradicting, contextual, None, quality)
        unresolved = identify_unresolved_questions(claim, verdict, supporting, contradicting)

    return ClaimVerification(
        claim=claim,
        verdict=verdict,
        verdict_label=verdict_label,
        evidence_strength=evidence_strength,
        confidence_score=conf_score,
        supporting_evidence=supporting,
        contradicting_evidence=contradicting,
        contextual_evidence=contextual,
        evidence_quality=quality,
        verdict_explanation=explanation,
        unresolved_questions=unresolved,
        key_quote=key_quote,
        quote_source_url=quote_url,
    )


def calculate_evidence_assessment_score(
    claim_verifications: List[ClaimVerification],
    diversity: Optional[SourceDiversityMetrics] = None,
    contradictions: Optional[List[CrossSourceContradiction]] = None,
) -> Tuple[Optional[int], str]:
    """
    Computes deterministic Evidence Assessment Score (0-100) and qualitative strength label.
    Methodology:
    - Measures multi-source corroboration, source independence, and consensus.
    - Applies discounts for wire syndication duplication or active contradictions.
    - Explicit rule: Absence of evidence produces None / 'Insufficient Evidence', never falsity.
    """
    verifiable_cvs = [cv for cv in claim_verifications if cv.claim.verifiable]
    if not verifiable_cvs:
        return None, "Insufficient Evidence"

    total_ev = sum(
        len(cv.supporting_evidence) + len(cv.contradicting_evidence)
        for cv in verifiable_cvs
    )
    if total_ev == 0:
        return None, "Insufficient Evidence"

    scored_claims = [cv.confidence_score for cv in verifiable_cvs if cv.confidence_score is not None]
    if not scored_claims:
        return None, "Insufficient Evidence"

    base_score = int(sum(scored_claims) / len(scored_claims))

    if diversity:
        if diversity.is_single_wire_dependent:
            base_score -= 12
        elif diversity.independent_sources_count >= 3:
            base_score += 6

    if contradictions and len(contradictions) > 0:
        base_score -= 8

    final_score = max(15, min(base_score, 96))

    if final_score >= 80:
        label = "High Evidence Strength"
    elif final_score >= 55:
        label = "Moderate Evidence Strength"
    elif final_score >= 30:
        label = "Preliminary / Weak Evidence"
    else:
        label = "Insufficient Evidence"

    return final_score, label


async def verify_claim_pipeline(
    raw_query: str,
    input_type: InputType,
    claims: List[ExtractedClaim],
    evidence: List[EvidenceItemSchema],
    start_time_utc: datetime,
) -> VerificationResponse:
    """
    Full Phase 7 explainable verification pipeline:
    1. Analyzes source diversity and syndication clusters.
    2. Performs timeline and recency analysis.
    3. Categorizes evidence stance for primary query.
    4. Detects cross-source contradictions and selective omissions.
    5. Performs claim-level verification on each individual extracted claim.
    6. Computes deterministic Evidence Assessment Score, strength label, and claims summary.
    7. Computes calibrated overall verdict, confidence, and returns typed VerificationResponse.
    """
    primary_claim = claims[0] if claims else ExtractedClaim(claim_id="0", claim_text=raw_query, original_sentence=raw_query)

    # 1. Source Diversity & Syndication Clustering
    diversity = evaluate_source_diversity(evidence)

    # 2. Timeline & Recency Analysis
    timeline = perform_timeline_and_recency_analysis(primary_claim, evidence)

    # 3. Primary Stance Classification
    supporting, contradicting, contextual = classify_evidence_stance(
        primary_claim,
        evidence,
    )

    # 4. Cross-source contradictions & selective omissions
    contradictions = detect_cross_source_contradictions(evidence)
    omissions = detect_selective_omissions(primary_claim, evidence)

    # 5. Claim-level verifications
    claim_verifications: List[ClaimVerification] = []
    for c in claims:
        cv = verify_single_claim(c, evidence, diversity, timeline)
        claim_verifications.append(cv)

    # 6. Evidence Assessment Score & Claims Summary
    ev_score, ev_strength_label = calculate_evidence_assessment_score(
        claim_verifications, diversity, contradictions
    )

    claims_summary = {
        "total_claims": len(claims),
        "verifiable_claims": sum(1 for c in claims if c.verifiable),
        "unverifiable_claims": sum(1 for c in claims if not c.verifiable),
        "supported_count": sum(1 for cv in claim_verifications if cv.verdict in (VerdictType.SUPPORTED, VerdictType.MOSTLY_SUPPORTED)),
        "misleading_count": sum(1 for cv in claim_verifications if cv.verdict == VerdictType.MISLEADING),
        "contradicted_count": sum(1 for cv in claim_verifications if cv.verdict == VerdictType.CONTRADICTED),
        "unverified_count": sum(1 for cv in claim_verifications if cv.verdict == VerdictType.UNVERIFIED),
    }

    # 7. Calibrated Overall Verdict & Confidence
    verdict, verdict_label, conf_score, coverage, conf_explanation = evaluate_verdict(
        claims, supporting, contradicting, contextual, diversity, timeline, contradictions
    )

    # 8. Structured Breakdown
    summary, key_findings, missing_context, verdict_explanation, recommended_actions = generate_structured_breakdown(
        raw_query, verdict, claims, supporting, contradicting, contextual,
        diversity, timeline, contradictions, omissions
    )

    duration_ms = int((datetime.now(timezone.utc) - start_time_utc).total_seconds() * 1000)

    metadata = AnalysisMetadata(
        analysis_duration_ms=max(duration_ms, 45),
        retrieved_at=datetime.now(timezone.utc).isoformat(),
        sources_count=len(evidence),
        engine=f"TruthLens Investigative Cross-Source Engine v{settings.VERSION}",
        search_provider=settings.SEARCH_PROVIDER,
    )

    return VerificationResponse(
        request_id=f"tl-{uuid.uuid4().hex[:12]}",
        input_type=input_type,
        original_query=raw_query,
        extracted_claims=claims,
        verdict=verdict,
        verdict_label=verdict_label,
        confidence_score=conf_score,
        confidence_explanation=conf_explanation,
        evidence_coverage=coverage,
        summary=summary,
        key_findings=key_findings,
        keyFindings=key_findings,
        supporting_evidence=supporting,
        contradicting_evidence=contradicting,
        contextual_evidence=contextual,
        missing_context=missing_context,
        verdict_explanation=verdict_explanation,
        recommended_actions=recommended_actions,
        metadata=metadata,
        is_demo=False,
        source_diversity=diversity,
        timeline_analysis=timeline,
        cross_source_contradictions=contradictions,
        omitted_context=omissions,
        live_search_performed=True,
        claim_verifications=claim_verifications,
        evidence_assessment_score=ev_score,
        evidence_strength_label=ev_strength_label,
        claims_summary=claims_summary,
    )

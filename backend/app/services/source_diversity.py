"""
Source Diversity and Syndication Detection Engine.
Identifies wire syndication and copy-paste republishing across outlets,
categorizes sources into primary, secondary, and aggregator/commentary,
and calculates independent source diversity metrics.
"""

import re
from typing import List, Set
from urllib.parse import urlparse

from app.schemas.analysis import (
    EvidenceItemSchema,
    SourceDiversityMetrics,
    SyndicationCluster,
    SourceType,
)

# Known wire services and syndicated distribution networks
WIRE_AGENCIES = [
    "reuters",
    "associated press",
    "ap news",
    "afp",
    "agence france-presse",
    "pr newswire",
    "business wire",
    "globe newswire",
    "united press international",
    "upi",
]

# Domains known for authoritative primary records
PRIMARY_DOMAINS = {
    "nasa.gov", "nih.gov", "who.int", "cdc.gov", "fda.gov", "sec.gov",
    "whitehouse.gov", "gov.uk", "europa.eu", "un.org", "acm.org",
    "nature.com", "science.org", "thelancet.com", "nejm.org", "arxiv.org",
    "pnas.org", "clinicaltrials.gov", "biorxiv.org", "medrxiv.org",
}

# Accredited investigative and international newsrooms
ACCREDITED_NEWS_DOMAINS = {
    "reuters.com", "apnews.com", "bbc.com", "bbc.co.uk", "nytimes.com",
    "wsj.com", "washingtonpost.com", "theguardian.com", "bloomberg.com",
    "snopes.com", "politifact.com", "factcheck.org", "aljazeera.com",
    "ft.com", "npr.org", "afp.com", "time.com",
}


def classify_source_type(domain: str, source_name: str, reliability_note: str) -> SourceType:
    """
    Classifies a source into Primary, Secondary, or Aggregator/Commentary.
    """
    dom_clean = domain.lower().replace("www.", "").strip()
    name_clean = source_name.lower().strip()
    note_clean = reliability_note.lower().strip()

    # Primary check: TLD or authoritative domains or government/academic note
    if (
        dom_clean.endswith(".gov")
        or dom_clean.endswith(".mil")
        or dom_clean.endswith(".edu")
        or dom_clean in PRIMARY_DOMAINS
        or "primary" in note_clean
        or "official" in note_clean
        or "peer-reviewed" in note_clean
        or "agency" in name_clean
        or "institute" in name_clean
    ):
        return SourceType.PRIMARY

    # Secondary check: Accredited journalistic and wire publishers
    if (
        dom_clean in ACCREDITED_NEWS_DOMAINS
        or any(w in name_clean for w in ["reuters", "associated press", "ap ", "fact check", "investigative"])
        or "accredited" in note_clean
        or "fact-checking" in note_clean
    ):
        return SourceType.SECONDARY

    # Aggregator / Commentary check
    if (
        dom_clean in {"twitter.com", "x.com", "facebook.com", "reddit.com", "medium.com", "substack.com", "tiktok.com"}
        or "blog" in dom_clean
        or "buzz" in dom_clean
        or "feed" in dom_clean
        or "forum" in note_clean
    ):
        return SourceType.AGGREGATOR_OR_COMMENTARY

    return SourceType.SECONDARY


def tokenize_text(text: str) -> Set[str]:
    """Extracts lowercase alphabetic words from text for similarity comparison."""
    words = re.findall(r"\b[a-z]{3,}\b", text.lower())
    # Exclude common stopwords
    stopwords = {"the", "and", "for", "that", "this", "with", "from", "have", "were", "been"}
    return {w for w in words if w not in stopwords}


def jaccard_similarity(set_a: Set[str], set_b: Set[str]) -> float:
    """Computes Jaccard token overlap between two sets."""
    if not set_a or not set_b:
        return 0.0
    intersection = len(set_a.intersection(set_b))
    union = len(set_a.union(set_b))
    return intersection / union if union > 0 else 0.0


def identify_syndication_and_cluster(
    evidence: List[EvidenceItemSchema],
) -> List[SyndicationCluster]:
    """
    Detects syndicated wire republishing and clusters near-duplicate stories.
    Updates EvidenceItemSchema with is_syndicated and syndicated_from attributes.
    """
    if len(evidence) <= 1:
        return []

    clusters: List[SyndicationCluster] = []
    clustered_indices = set()

    for i in range(len(evidence)):
        if i in clustered_indices:
            continue

        item_i = evidence[i]
        tokens_i = tokenize_text(f"{item_i.headline} {item_i.excerpt}")

        cluster_group = [item_i]
        group_indices = {i}

        for j in range(i + 1, len(evidence)):
            if j in clustered_indices:
                continue

            item_j = evidence[j]
            tokens_j = tokenize_text(f"{item_j.headline} {item_j.excerpt}")
            similarity = jaccard_similarity(tokens_i, tokens_j)

            # Check if both explicitly mention the same wire agency
            text_i_low = (item_i.headline + " " + item_i.excerpt).lower()
            text_j_low = (item_j.headline + " " + item_j.excerpt).lower()
            shared_wire = any(w in text_i_low and w in text_j_low for w in WIRE_AGENCIES)

            # Syndication criteria:
            # 1. Headline/excerpt similarity >= 0.70
            # 2. Or shared wire citation with moderate similarity >= 0.45
            # 3. Or identical normalized headline
            identical_headline = item_i.headline.strip().lower() == item_j.headline.strip().lower()

            if similarity >= 0.70 or (shared_wire and similarity >= 0.45) or identical_headline:
                cluster_group.append(item_j)
                group_indices.add(j)

        if len(cluster_group) > 1:
            clustered_indices.update(group_indices)
            canonical = cluster_group[0]
            outlets = [c.source_domain or c.source_name for c in cluster_group]

            # Mark all secondary copies as syndicated
            for copy_item in cluster_group[1:]:
                copy_item.is_syndicated = True
                copy_item.syndicated_from = canonical.source_name

            clusters.append(
                SyndicationCluster(
                    canonical_source=canonical.source_name,
                    original_headline=canonical.headline,
                    syndicated_copies_count=len(cluster_group) - 1,
                    outlets=outlets,
                )
            )

    return clusters


def evaluate_source_diversity(
    evidence: List[EvidenceItemSchema],
) -> SourceDiversityMetrics:
    """
    Evaluates source diversity, independence, and identifies circular/syndicated reporting.
    """
    if not evidence:
        return SourceDiversityMetrics(
            total_sources=0,
            distinct_publishers=0,
            independent_sources_count=0,
            syndicated_sources_count=0,
            primary_sources_count=0,
            secondary_sources_count=0,
            diversity_score=0.0,
            diversity_evaluation="No sources available to evaluate.",
            is_single_wire_dependent=False,
            syndication_clusters=[],
        )

    # 1. Classify source types for all items
    for item in evidence:
        item.source_type = classify_source_type(
            item.source_domain, item.source_name, item.reliability_note
        )

    # 2. Identify syndication and near-duplicate republishing
    syndication_clusters = identify_syndication_and_cluster(evidence)

    # 3. Count unique domains and independent reporting streams
    distinct_domains = {item.source_domain.lower() for item in evidence if item.source_domain}
    distinct_publishers = len(distinct_domains) if distinct_domains else len(evidence)

    syndicated_count = sum(1 for item in evidence if item.is_syndicated)
    independent_count = max(1, len(evidence) - syndicated_count)

    primary_count = sum(1 for item in evidence if item.source_type == SourceType.PRIMARY)
    secondary_count = sum(1 for item in evidence if item.source_type == SourceType.SECONDARY)

    # 4. Check for single-wire dependency
    # If 2 or more sources exist, but all belong to a single wire syndicate or single publisher
    is_single_wire = False
    if len(evidence) >= 2:
        if len(syndication_clusters) == 1 and independent_count == 1:
            is_single_wire = True
        elif distinct_publishers == 1:
            is_single_wire = True

    # 5. Compute diversity score (0.0 to 1.0)
    # Rewards independent outlets, distinct domains, and primary sources
    raw_score = (
        (min(distinct_publishers, 4) * 0.20)
        + (min(independent_count, 4) * 0.15)
        + (min(primary_count, 2) * 0.20)
    )
    if is_single_wire:
        raw_score *= 0.6  # Discount for wire repetition

    diversity_score = round(min(max(raw_score, 0.1), 1.0), 2)

    # 6. Generate explainable evaluation text
    if is_single_wire:
        diversity_eval = (
            f"Low independence: The retrieved reports rely heavily on syndicated distribution from a single wire source "
            f"({syndication_clusters[0].canonical_source if syndication_clusters else 'single publisher'}). "
            f"Repeated republication does not constitute independent corroboration."
        )
    elif primary_count >= 1 and independent_count >= 2:
        diversity_eval = (
            f"High diversity: Evidence is corroborated across {independent_count} independent sources, including "
            f"primary records ({primary_count}) and accredited journalistic reporting."
        )
    elif independent_count >= 2:
        diversity_eval = (
            f"Moderate diversity: Found {independent_count} independent reporting outlets across {distinct_publishers} "
            f"distinct domains without circular syndication."
        )
    else:
        diversity_eval = (
            f"Limited diversity: The evidence pool contains only {len(evidence)} reporting source. Corroboration "
            f"from independent registries is recommended."
        )

    return SourceDiversityMetrics(
        total_sources=len(evidence),
        distinct_publishers=distinct_publishers,
        independent_sources_count=independent_count,
        syndicated_sources_count=syndicated_count,
        primary_sources_count=primary_count,
        secondary_sources_count=secondary_count,
        diversity_score=diversity_score,
        diversity_evaluation=diversity_eval,
        is_single_wire_dependent=is_single_wire,
        syndication_clusters=syndication_clusters,
    )

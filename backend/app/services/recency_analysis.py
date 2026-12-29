"""
Recency and Timeline Analysis Engine.
Detects out-of-context resurfaced old stories, timeline mismatches,
and constructs chronological reporting timelines across evidence sources.
"""

import re
from typing import List, Optional, Tuple
from datetime import datetime

from app.schemas.analysis import (
    ExtractedClaim,
    EvidenceItemSchema,
    RecencyStatus,
    TimelineAnalysis,
    TimelineItem,
)


def extract_temporal_anchors(claim_text: str) -> Tuple[Optional[str], bool]:
    """
    Extracts explicit years/dates and breaking news markers from claim text.
    Returns (detected_date_or_year, is_claimed_as_breaking).
    """
    c_lower = claim_text.lower()
    is_breaking = any(
        marker in c_lower
        for marker in [
            "breaking",
            "just in",
            "today",
            "yesterday",
            "this week",
            "just now",
            "recently",
            "currently",
            "developing story",
        ]
    )

    # Search for 4-digit years between 1990 and 2030
    year_match = re.search(r"\b(199\d|20[0-2]\d|2030)\b", claim_text)
    detected_year = year_match.group(1) if year_match else None

    # Search for explicit month + day/year patterns (e.g. "October 2021", "Aug 15, 2026")
    date_match = re.search(
        r"\b(january|february|march|april|may|june|july|august|september|october|november|december|"
        r"jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b",
        c_lower,
    )
    if date_match:
        detected_year = date_match.group(0).title()

    return detected_year, is_breaking


def parse_date_string(date_str: Optional[str]) -> Optional[datetime]:
    """Attempts to parse common date formats into a datetime object for sorting."""
    if not date_str:
        return None
    date_str = date_str.strip()
    formats = [
        "%Y-%m-%d",
        "%Y-%m-%dT%H:%M:%SZ",
        "%Y-%m-%dT%H:%M:%S%z",
        "%B %d, %Y",
        "%b %d, %Y",
        "%Y",
    ]
    for fmt in formats:
        try:
            return datetime.strptime(date_str, fmt)
        except ValueError:
            continue
    # Try year extraction
    year_match = re.search(r"\b(199\d|20[0-2]\d|2030)\b", date_str)
    if year_match:
        try:
            return datetime(int(year_match.group(1)), 1, 1)
        except Exception:
            pass
    return None


def perform_timeline_and_recency_analysis(
    claim: ExtractedClaim,
    evidence: List[EvidenceItemSchema],
) -> TimelineAnalysis:
    """
    Evaluates temporal consistency between the claim and the retrieved evidence.
    Identifies if an archived story is being recirculated as breaking news.
    """
    claimed_date, is_breaking = extract_temporal_anchors(claim.claim_text)
    if not claimed_date and claim.dates:
        claimed_date = claim.dates[0]

    if not evidence:
        return TimelineAnalysis(
            recency_signal=RecencyStatus.UNKNOWN,
            claimed_date=claimed_date,
            recency_warning=None,
            chronological_timeline=[],
        )

    # Collect valid dates from evidence
    valid_dates: List[Tuple[str, Optional[datetime], EvidenceItemSchema]] = []
    for item in evidence:
        target_date_str = item.published_date or item.event_date
        parsed = parse_date_string(target_date_str) if target_date_str else None
        valid_dates.append((target_date_str or "Unknown date", parsed, item))

    # Sort evidence items chronologically (earliest to latest; items without dates go last)
    valid_dates.sort(
        key=lambda x: x[1] if x[1] is not None else datetime(2099, 1, 1)
    )

    earliest_date_str = None
    latest_date_str = None
    earliest_dt = None
    latest_dt = None

    dates_with_dt = [item for item in valid_dates if item[1] is not None]
    if dates_with_dt:
        earliest_date_str = dates_with_dt[0][0]
        earliest_dt = dates_with_dt[0][1]
        latest_date_str = dates_with_dt[-1][0]
        latest_dt = dates_with_dt[-1][1]

    recency_signal = RecencyStatus.CURRENT
    recency_warning: Optional[str] = None

    # Check for Resurfaced Old Story:
    # If the earliest substantive source/event is > 2 years prior to the latest debunk or current date,
    # and either the claim is framed as breaking/recent or no past year is mentioned
    current_year = 2026
    if earliest_dt and latest_dt:
        span_years = (latest_dt.year - earliest_dt.year)
        if span_years >= 2:
            # Check if an old paper/incident from >= 2 years ago is the origin
            is_origin_old = earliest_dt.year <= (current_year - 2)
            if is_origin_old:
                if is_breaking or not claimed_date:
                    recency_signal = RecencyStatus.RESURFACED_OLD_STORY
                    recency_warning = (
                        f"Resurfaced Archive Alert: This claim recirculates an older event or research from "
                        f"{earliest_dt.year} as breaking or current news without disclosing the original timeline."
                    )
                elif claimed_date and str(earliest_dt.year) not in claimed_date:
                    recency_signal = RecencyStatus.TIMELINE_MISMATCH
                    recency_warning = (
                        f"Timeline Mismatch: Claim specifies '{claimed_date}', but documented archival records "
                        f"show the primary occurrence dates back to {earliest_dt.year}."
                    )
        elif earliest_dt.year <= (current_year - 4):
            recency_signal = RecencyStatus.OUTDATED
            recency_warning = (
                f"Outdated Reporting: The cited records originate from {earliest_dt.year} and may not reflect current findings."
            )

    # Build chronological timeline
    chronological_timeline: List[TimelineItem] = []
    for date_str, dt, item in valid_dates:
        # Determine event type
        has_span = (earliest_dt is not None and latest_dt is not None and (latest_dt.year - earliest_dt.year) >= 2)
        if "fact check" in item.headline.lower() or "fact-check" in item.headline.lower():
            event_type = "Fact Check / Debunk"
            significance = f"Investigative review by {item.source_name}"
        elif dt and earliest_dt and dt.year == earliest_dt.year and has_span:
            event_type = "Original Event / Study"
            significance = "Earliest identified publication or theoretical model"
        elif item.is_syndicated:
            event_type = "Syndicated Coverage"
            significance = f"Wire distribution across {item.source_domain}"
        elif item.source_type.value == "primary":
            event_type = "Official Statement"
            significance = f"Primary repository record from {item.source_name}"
        else:
            event_type = "News Reporting"
            significance = f"Coverage published by {item.source_name}"

        # Assign recency status to individual item
        if recency_signal == RecencyStatus.RESURFACED_OLD_STORY and dt and dt.year <= (current_year - 2):
            item.recency_status = RecencyStatus.RESURFACED_OLD_STORY
        else:
            item.recency_status = RecencyStatus.CURRENT

        chronological_timeline.append(
            TimelineItem(
                date=date_str,
                headline=item.headline,
                source_name=item.source_name,
                event_type=event_type,
                significance=significance,
            )
        )

    return TimelineAnalysis(
        recency_signal=recency_signal,
        recency_warning=recency_warning,
        claimed_date=claimed_date,
        earliest_report_date=earliest_date_str,
        latest_report_date=latest_date_str,
        chronological_timeline=chronological_timeline,
    )

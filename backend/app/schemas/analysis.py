"""
Pydantic schemas for text claim verification, URL extraction, and forensic analysis reports.
"""

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class InputType(str, Enum):
    CLAIM = "claim"
    ARTICLE = "article"
    URL = "url"
    IMAGE = "image"
    VIDEO = "video"
    AUDIO = "audio"


class VerdictType(str, Enum):
    SUPPORTED = "supported"
    MOSTLY_SUPPORTED = "mostly_supported"
    MISLEADING = "misleading"
    CONTRADICTED = "contradicted"
    UNVERIFIED = "unverified"


class EvidenceType(str, Enum):
    SUPPORTING = "supporting"
    CONTRADICTING = "contradicting"
    CONTEXTUAL = "contextual"


class RecencyStatus(str, Enum):
    CURRENT = "current"
    RESURFACED_OLD_STORY = "resurfaced_old_story"
    OUTDATED = "outdated"
    TIMELINE_MISMATCH = "timeline_mismatch"
    UNKNOWN = "unknown"


class SourceType(str, Enum):
    PRIMARY = "primary"
    SECONDARY = "secondary"
    AGGREGATOR_OR_COMMENTARY = "aggregator_or_commentary"


class ExtractedEntity(BaseModel):
    text: str = Field(..., description="Entity surface text")
    label: str = Field(..., description="Named entity label (PERSON, ORG, GPE, DATE, etc.)")


class ExtractedClaim(BaseModel):
    claim_id: str
    claim_text: str
    original_sentence: str
    source_location: Optional[str] = None
    paragraph_index: Optional[int] = None
    sentence_index: Optional[int] = None
    timestamp_seconds: Optional[float] = None
    entities: List[ExtractedEntity] = Field(default_factory=list)
    dates: List[str] = Field(default_factory=list)
    quantities: List[str] = Field(default_factory=list)
    is_vague_or_subjective: bool = False
    verifiable: bool = True
    claim_type: str = "factual"
    unverifiable_reason: Optional[str] = None


class EvidenceQualityAssessment(BaseModel):
    authority_tier: str = "Secondary Aggregator"
    directness: str = "Direct Corroboration"
    recency_tier: str = "Current & Timely"
    independence: str = "Independent Corroboration"
    consensus: str = "Cross-Source Consensus"
    overall_quality: str = "Moderate Evidence"
    quality_notes: List[str] = Field(default_factory=list)


class ClaimVerification(BaseModel):
    claim: ExtractedClaim
    verdict: VerdictType
    verdict_label: str
    evidence_strength: str = "Moderate"
    confidence_score: Optional[int] = None
    supporting_evidence: List["EvidenceItemSchema"] = Field(default_factory=list)
    contradicting_evidence: List["EvidenceItemSchema"] = Field(default_factory=list)
    contextual_evidence: List["EvidenceItemSchema"] = Field(default_factory=list)
    evidence_quality: EvidenceQualityAssessment = Field(default_factory=EvidenceQualityAssessment)
    verdict_explanation: str
    unresolved_questions: List[str] = Field(default_factory=list)
    key_quote: Optional[str] = None
    quote_source_url: Optional[str] = None



class EvidenceItemSchema(BaseModel):
    id: str
    source_name: str
    headline: str
    url: str
    published_date: Optional[str] = None
    event_date: Optional[str] = None
    evidence_type: EvidenceType
    excerpt: str
    reliability_note: str
    source_domain: str
    semantic_similarity: Optional[float] = None
    is_syndicated: bool = False
    syndicated_from: Optional[str] = None
    source_type: SourceType = SourceType.SECONDARY
    recency_status: RecencyStatus = RecencyStatus.CURRENT
    stance_explanation: Optional[str] = None


# Backward-compatible alias
EvidenceItem = EvidenceItemSchema


class SyndicationCluster(BaseModel):
    canonical_source: str
    original_headline: str
    syndicated_copies_count: int
    outlets: List[str] = Field(default_factory=list)


class SourceDiversityMetrics(BaseModel):
    total_sources: int
    distinct_publishers: int
    independent_sources_count: int
    syndicated_sources_count: int
    primary_sources_count: int
    secondary_sources_count: int
    diversity_score: float = 0.0
    diversity_evaluation: str
    is_single_wire_dependent: bool = False
    syndication_clusters: List[SyndicationCluster] = Field(default_factory=list)


class TimelineItem(BaseModel):
    date: str
    headline: str
    source_name: str
    event_type: str
    significance: str


class TimelineAnalysis(BaseModel):
    recency_signal: RecencyStatus = RecencyStatus.CURRENT
    recency_warning: Optional[str] = None
    claimed_date: Optional[str] = None
    earliest_report_date: Optional[str] = None
    latest_report_date: Optional[str] = None
    chronological_timeline: List[TimelineItem] = Field(default_factory=list)


class CrossSourceContradiction(BaseModel):
    topic: str
    detail_type: str  # who, what, when, quantity, cause
    source_a: str
    claim_a: str
    source_b: str
    claim_b: str
    explanation: str


class AnalysisMetadata(BaseModel):
    analysis_duration_ms: int
    retrieved_at: str
    sources_count: int
    engine: str
    search_provider: str


class TextAnalysisRequest(BaseModel):
    text: str = Field(..., min_length=3, max_length=50000, description="News text or claim to verify")


class UrlAnalysisRequest(BaseModel):
    url: str = Field(..., min_length=5, max_length=2048, description="Target news article or post URL")


class TimestampedFinding(BaseModel):
    timestamp_seconds: float
    timestamp_formatted: str
    finding_type: str  # on_screen_text, speech_transcript, frame_caption
    text: str
    confidence: Optional[float] = None


class VisualForensicSignal(BaseModel):
    signal_type: str  # exif_metadata, software_edit, ai_generation_indicator, compression_artifact
    label: str
    description: str
    is_suspicious: bool = False


class MediaAnalysisMetadata(BaseModel):
    filename: str
    file_size_bytes: int
    file_type: str
    duration_seconds: Optional[float] = None
    dimensions: Optional[str] = None
    ocr_engine: Optional[str] = None
    stt_engine: Optional[str] = None
    sampled_frames_count: Optional[int] = None


class VerificationResponse(BaseModel):
    request_id: str
    input_type: InputType
    original_query: str
    extracted_claims: List[ExtractedClaim]
    verdict: VerdictType
    verdict_label: str
    confidence_score: Optional[int] = None
    confidence_explanation: str
    evidence_coverage: Optional[float] = None
    summary: str
    keyFindings: Optional[List[str]] = None
    key_findings: List[str]
    supporting_evidence: List[EvidenceItemSchema]
    contradicting_evidence: List[EvidenceItemSchema]
    contextual_evidence: List[EvidenceItemSchema]
    missing_context: List[str]
    verdict_explanation: str
    recommended_actions: List[str]
    metadata: AnalysisMetadata
    is_demo: bool = False
    source_diversity: Optional[SourceDiversityMetrics] = None
    timeline_analysis: Optional[TimelineAnalysis] = None
    cross_source_contradictions: List[CrossSourceContradiction] = Field(default_factory=list)
    omitted_context: List[str] = Field(default_factory=list)
    live_search_performed: bool = True
    # Phase 5 Multimodal Analysis Fields
    status: str = "completed"
    extracted_text: Optional[str] = None
    transcript: Optional[str] = None
    timestamped_findings: List[TimestampedFinding] = Field(default_factory=list)
    visual_forensics: List[VisualForensicSignal] = Field(default_factory=list)
    processing_warnings: List[str] = Field(default_factory=list)
    media_metadata: Optional[MediaAnalysisMetadata] = None
    # Phase 7 Explainable AI & Claim-Level Fields
    claim_verifications: List[ClaimVerification] = Field(default_factory=list)
    evidence_assessment_score: Optional[int] = None
    evidence_strength_label: Optional[str] = None
    claims_summary: Optional[dict] = None


class ClaimExtractionRequest(BaseModel):
    text: str = Field(..., min_length=3, max_length=50000, description="Submitted text, transcript, or document content")
    source_type: Optional[str] = Field("text", description="Source modality: text, url, image, video, audio")
    url: Optional[str] = Field(None, description="Optional source URL if extracted from web page")


class ClaimExtractionResponse(BaseModel):
    claims: List[ExtractedClaim]
    total_claims: int
    verifiable_count: int
    unverifiable_count: int


class ClaimVerificationRequest(BaseModel):
    claims: List[ExtractedClaim]
    query: Optional[str] = None


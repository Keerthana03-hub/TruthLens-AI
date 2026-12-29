/**
 * TruthLens AI - Shared TypeScript Type Definitions
 */

export interface ServiceHealthInfo {
  status: 'healthy' | 'degraded' | 'unhealthy';
  message?: string;
}

export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  app_name: string;
  version: string;
  environment: string;
  timestamp: string;
  database: 'connected' | 'disconnected';
  services: Record<string, ServiceHealthInfo>;
}

export interface PlannedModule {
  id: string;
  title: string;
  phase: string;
  description: string;
  status: 'Planned' | 'In Foundation' | 'Completed';
  category: 'Core Analysis' | 'Multimodal AI' | 'Knowledge & Storage';
  capabilities: string[];
}

export type VerdictType =
  | 'supported'
  | 'mostly_supported'
  | 'misleading'
  | 'contradicted'
  | 'unverified';

export type EvidenceType = 'supporting' | 'contradicting' | 'contextual';

export type RecencyStatus =
  | 'current'
  | 'resurfaced_old_story'
  | 'outdated'
  | 'timeline_mismatch'
  | 'unknown';

export type SourceType = 'primary' | 'secondary' | 'aggregator_or_commentary';

export interface EvidenceItem {
  id: string;
  sourceName: string;
  headline: string;
  url: string;
  publishedDate?: string;
  eventDate?: string;
  evidenceType: EvidenceType;
  excerpt: string;
  reliabilityNote: string;
  sourceDomain: string;
  isSyndicated?: boolean;
  syndicatedFrom?: string;
  sourceType?: SourceType;
  recencyStatus?: RecencyStatus;
  stanceExplanation?: string;
}

export interface SyndicationCluster {
  canonicalSource: string;
  originalHeadline: string;
  syndicatedCopiesCount: number;
  outlets: string[];
}

export interface SourceDiversityMetrics {
  totalSources: number;
  distinctPublishers: number;
  independentSourcesCount: number;
  syndicatedSourcesCount: number;
  primarySourcesCount: number;
  secondarySourcesCount: number;
  diversityScore: number;
  diversityEvaluation: string;
  isSingleWireDependent: boolean;
  syndicationClusters: SyndicationCluster[];
}

export interface TimelineItem {
  date: string;
  headline: string;
  sourceName: string;
  eventType: string;
  significance: string;
}

export interface TimelineAnalysis {
  recencySignal: RecencyStatus;
  recencyWarning?: string;
  claimedDate?: string;
  earliestReportDate?: string;
  latestReportDate?: string;
  chronologicalTimeline: TimelineItem[];
}

export interface CrossSourceContradiction {
  topic: string;
  detailType: string;
  sourceA: string;
  claimA: string;
  sourceB: string;
  claimB: string;
  explanation: string;
}

export interface TimestampedFinding {
  timestampSeconds: number;
  timestampFormatted: string;
  findingType: string;
  text: string;
  confidence?: number;
}

export interface VisualForensicSignal {
  signalType: string;
  label: string;
  description: string;
  isSuspicious?: boolean;
}

export interface MediaAnalysisMetadata {
  filename: string;
  fileSizeBytes: number;
  fileType: string;
  durationSeconds?: number;
  dimensions?: string;
  ocrEngine?: string;
  sttEngine?: string;
  sampledFramesCount?: number;
}

export interface ExtractedEntity {
  text: string;
  label: string;
}

export interface ExtractedClaim {
  claim_id: string;
  claim_text: string;
  original_sentence: string;
  source_location?: string;
  paragraph_index?: number;
  sentence_index?: number;
  timestamp_seconds?: number;
  entities?: ExtractedEntity[];
  dates?: string[];
  quantities?: string[];
  is_vague_or_subjective: boolean;
  verifiable: boolean;
  claim_type?: string;
  unverifiable_reason?: string;
}

export interface EvidenceQualityAssessment {
  authority_tier: string;
  directness: string;
  recency_tier: string;
  independence: string;
  consensus: string;
  overall_quality: string;
  quality_notes: string[];
}

export interface ClaimVerification {
  claim: ExtractedClaim;
  verdict: VerdictType;
  verdict_label: string;
  evidence_strength: string;
  confidence_score?: number | null;
  supporting_evidence: EvidenceItem[];
  contradicting_evidence: EvidenceItem[];
  contextual_evidence: EvidenceItem[];
  evidence_quality: EvidenceQualityAssessment;
  verdict_explanation: string;
  unresolved_questions: string[];
  key_quote?: string | null;
  quote_source_url?: string | null;
}

export interface ClaimsSummary {
  total_claims: number;
  verifiable_claims: number;
  unverifiable_claims: number;
  supported_count: number;
  misleading_count: number;
  contradicted_count: number;
  unverified_count: number;
}

export interface VerificationResult {
  id: string;
  query: string;
  queryType: 'claim' | 'url' | 'media' | 'image' | 'video' | 'audio';
  submittedAt: string;
  verdict: VerdictType;
  verdictLabel: string;
  confidenceScore: number | null; // 0-100 or null if insufficient evidence
  confidenceExplanation: string;
  summary: string;
  keyFindings: string[];
  supportingEvidence: EvidenceItem[];
  contradictingEvidence: EvidenceItem[];
  contextualEvidence: EvidenceItem[];
  missingContext: string[];
  verdictExplanation: string;
  recommendedActions: string[];
  metadata: {
    analysisDurationMs?: number;
    sourcesCount?: number;
    retrievedAt?: string;
    engine?: string;
  };
  isDemo?: boolean;
  sourceDiversity?: SourceDiversityMetrics;
  timelineAnalysis?: TimelineAnalysis;
  crossSourceContradictions?: CrossSourceContradiction[];
  omittedContext?: string[];
  liveSearchPerformed?: boolean;
  // Phase 5 Multimodal Analysis Fields
  status?: string;
  extractedText?: string;
  transcript?: string;
  timestampedFindings?: TimestampedFinding[];
  visualForensics?: VisualForensicSignal[];
  processingWarnings?: string[];
  mediaMetadata?: MediaAnalysisMetadata;
  // Step 7 Explainable AI & Claim Verification Fields
  claimVerifications?: ClaimVerification[];
  evidenceAssessmentScore?: number | null;
  evidenceStrengthLabel?: string;
  claimsSummary?: ClaimsSummary;
  extractedClaims?: ExtractedClaim[];
}

export type MediaType = 'image' | 'video' | 'audio';

export interface UploadedMediaItem {
  id: string;
  file: File;
  previewUrl?: string;
  mediaType: MediaType;
  name: string;
  sizeFormatted: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  timestamp: string;
  text: string;
  attachedMedia?: {
    id: string;
    name: string;
    mediaType: MediaType;
    sizeFormatted: string;
    previewUrl?: string;
  }[];
  attachedUrl?: string;
  verificationResult?: VerificationResult;
  isLoading?: boolean;
  loadingStage?: string;
  error?: string;
}

export interface HistorySession {
  id: string;
  title: string;
  timestamp: string;
  verdict?: VerdictType;
  queryType: 'claim' | 'url' | 'media' | 'image' | 'video' | 'audio';
  snippet: string;
  result: VerificationResult;
}

export type NavigationTab = 'home' | 'dashboard' | 'history' | 'evaluation' | 'about';

export interface HistorySummaryItem {
  id: string;
  input_type: string;
  original_query: string;
  verdict: VerdictType;
  verdict_label: string;
  confidence_score: number | null;
  confidence_explanation?: string;
  summary: string;
  status: string;
  created_at: string | null;
  completed_at: string | null;
  sources_count: number;
}

export interface HistoryListResponse {
  items: HistorySummaryItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface HistoryFilterParams {
  page?: number;
  page_size?: number;
  verdict?: string;
  input_type?: string;
  q?: string;
  from_date?: string;
  to_date?: string;
  sort_order?: 'asc' | 'desc';
}

export interface DashboardMetrics {
  total_analyses: number;
  supported_count: number;
  misleading_or_contradicted_count: number;
  unverified_count: number;
  average_confidence: number | null;
  verdict_distribution: {
    supported: number;
    mostly_supported: number;
    misleading: number;
    contradicted: number;
    unverified: number;
    [key: string]: number;
  };
  input_type_distribution: {
    claim: number;
    article: number;
    url: number;
    image: number;
    video: number;
    audio: number;
    [key: string]: number;
  };
  analyses_over_time: {
    date: string;
    count: number;
  }[];
  recent_activity: HistorySummaryItem[];
}

/** Step 9 Evaluation & Benchmarking Types */
export interface EvaluationDatasetItem {
  id: string;
  claim: string;
  reference_label: string;
  explanation: string;
  reference_sources: string[];
  publication_date?: string;
  topic: string;
  is_time_sensitive: boolean;
  input_type: string;
  unverifiable: boolean;
  provenance: string;
}

export interface PerClassMetric {
  label: string;
  precision: number;
  recall: number;
  f1_score: number;
  support: number;
  true_positives: number;
  false_positives: number;
  false_negatives: number;
}

export interface ConfusionMatrixData {
  labels: string[];
  matrix: number[][];
}

export interface EvidenceQualityEvaluation {
  total_citations_evaluated: number;
  valid_citation_url_rate: number;
  citation_hallucination_rate: number;
  multi_source_corroboration_rate: number;
  syndication_detection_rate: number;
  average_sources_per_claim: number;
  evidence_assessment_average: number;
}

export interface ModalityEvaluation {
  modality: string;
  sample_count: number;
  accuracy: number | null;
  macro_f1: number | null;
  coverage: number;
  failure_rate: number;
  status: 'EVALUATED' | 'NOT EVALUATED';
}

export interface EvaluationResultItem {
  item_id: string;
  claim: string;
  reference_label: string;
  predicted_verdict: string;
  verdict_label: string;
  confidence_score: number | null;
  is_correct: boolean;
  is_abstention: boolean;
  is_unverifiable_handled: boolean;
  input_type: string;
  topic: string;
  evidence_count: number;
  citations: string[];
  duration_ms: number;
  status: 'success' | 'failed';
  error_message?: string | null;
}

export interface EvaluationRunSummary {
  id: string;
  mode: string;
  dataset_name: string;
  dataset_version: string;
  total_examples: number;
  evaluated_count: number;
  skipped_count: number;
  failed_count: number;
  accuracy: number | null;
  macro_f1: number | null;
  macro_precision: number | null;
  macro_recall: number | null;
  coverage: number;
  abstention_rate: number;
  insufficient_evidence_rate: number;
  high_confidence_error_rate: number;
  brier_score: number | null;
  duration_seconds: number;
  created_at: string | null;
}

export interface EvaluationRunDetail extends EvaluationRunSummary {
  per_class_metrics: Record<string, PerClassMetric>;
  confusion_matrix: ConfusionMatrixData;
  evidence_quality_metrics: EvidenceQualityEvaluation;
  modality_metrics: Record<string, ModalityEvaluation>;
  results: EvaluationResultItem[];
  config_metadata: Record<string, any>;
}

export interface MetricDelta {
  metric_name: string;
  run_a_value: number | null;
  run_b_value: number | null;
  delta: number | null;
  improved: boolean | null;
}

export interface RunComparisonReport {
  run_a_id: string;
  run_b_id: string;
  run_a_date: string | null;
  run_b_date: string | null;
  run_a_mode: string;
  run_b_mode: string;
  dataset_name: string;
  sample_count: number;
  metrics_deltas: MetricDelta[];
  regressions_count: number;
  improvements_count: number;
  regression_items: Array<{
    item_id: string;
    claim: string;
    reference: string;
    run_a_verdict: string;
    run_b_verdict: string;
    note: string;
  }>;
  improved_items: Array<{
    item_id: string;
    claim: string;
    reference: string;
    run_a_verdict: string;
    run_b_verdict: string;
    note: string;
  }>;
  per_class_f1_deltas: Record<string, number>;
  summary_verdict: string;
}



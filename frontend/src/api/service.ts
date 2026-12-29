/**
 * TruthLens AI - API Service Layer
 * Connects React frontend to FastAPI NLP and URL analysis endpoints.
 */

import type {
  VerificationResult,
  HistorySession,
  EvidenceItem,
  DashboardMetrics,
  HistoryListResponse,
  HistoryFilterParams,
  ExtractedClaim,
  ClaimVerification,
  EvaluationRunDetail,
  EvaluationRunSummary,
  RunComparisonReport,
} from '../types';
import { SAMPLE_REPORTS } from '../data/demoData';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export interface ServiceResponse<T> {
  success: boolean;
  data: T | null;
  error?: string;
  isDemoFallback?: boolean;
}

/**
 * Maps backend Pydantic snake_case payload into frontend VerificationResult.
 */
export function mapBackendResponseToResult(data: any): VerificationResult {
  const mapEvidence = (ev: any): EvidenceItem => ({
    id: ev.id,
    sourceName: ev.source_name || ev.sourceName || 'Unknown Source',
    headline: ev.headline || 'News Report',
    url: ev.url || '',
    publishedDate: ev.published_date || ev.publishedDate,
    eventDate: ev.event_date || ev.eventDate,
    evidenceType: ev.evidence_type || ev.evidenceType || 'contextual',
    excerpt: ev.excerpt || '',
    reliabilityNote: ev.reliability_note || ev.reliabilityNote || 'Verified source',
    sourceDomain: ev.source_domain || ev.sourceDomain || '',
    isSyndicated: ev.is_syndicated ?? ev.isSyndicated ?? false,
    syndicatedFrom: ev.syndicated_from || ev.syndicatedFrom,
    sourceType: ev.source_type || ev.sourceType || 'secondary',
    recencyStatus: ev.recency_status || ev.recencyStatus || 'current',
    stanceExplanation: ev.stance_explanation || ev.stanceExplanation,
  });

  const mapDiversity = (div: any) => {
    if (!div) return undefined;
    return {
      totalSources: div.total_sources ?? div.totalSources ?? 0,
      distinctPublishers: div.distinct_publishers ?? div.distinctPublishers ?? 0,
      independentSourcesCount: div.independent_sources_count ?? div.independentSourcesCount ?? 0,
      syndicatedSourcesCount: div.syndicated_sources_count ?? div.syndicatedSourcesCount ?? 0,
      primarySourcesCount: div.primary_sources_count ?? div.primarySourcesCount ?? 0,
      secondarySourcesCount: div.secondary_sources_count ?? div.secondarySourcesCount ?? 0,
      diversityScore: div.diversity_score ?? div.diversityScore ?? 0,
      diversityEvaluation: div.diversity_evaluation || div.diversityEvaluation || '',
      isSingleWireDependent: Boolean(div.is_single_wire_dependent ?? div.isSingleWireDependent ?? false),
      syndicationClusters: (div.syndication_clusters || div.syndicationClusters || []).map((c: any) => ({
        canonicalSource: c.canonical_source || c.canonicalSource || '',
        originalHeadline: c.original_headline || c.originalHeadline || '',
        syndicatedCopiesCount: c.syndicated_copies_count ?? c.syndicatedCopiesCount ?? 0,
        outlets: c.outlets || [],
      })),
    };
  };

  const mapTimeline = (tl: any) => {
    if (!tl) return undefined;
    return {
      recencySignal: tl.recency_signal || tl.recencySignal || 'current',
      recencyWarning: tl.recency_warning || tl.recencyWarning,
      claimedDate: tl.claimed_date || tl.claimedDate,
      earliestReportDate: tl.earliest_report_date || tl.earliestReportDate,
      latestReportDate: tl.latest_report_date || tl.latestReportDate,
      chronologicalTimeline: (tl.chronological_timeline || tl.chronologicalTimeline || []).map((item: any) => ({
        date: item.date || '',
        headline: item.headline || '',
        sourceName: item.source_name || item.sourceName || '',
        eventType: item.event_type || item.eventType || 'News Reporting',
        significance: item.significance || '',
      })),
    };
  };

  const mapContradictions = (list: any[]) => {
    if (!list) return [];
    return list.map((c: any) => ({
      topic: c.topic || '',
      detailType: c.detail_type || c.detailType || 'factual',
      sourceA: c.source_a || c.sourceA || '',
      claimA: c.claim_a || c.claimA || '',
      sourceB: c.source_b || c.sourceB || '',
      claimB: c.claim_b || c.claimB || '',
      explanation: c.explanation || '',
    }));
  };

  const resolveQueryType = (type: string) => {
    if (type === 'url') return 'url';
    if (type === 'image') return 'image';
    if (type === 'video') return 'video';
    if (type === 'audio') return 'audio';
    return 'claim';
  };

  const mapMediaMeta = (m: any) => {
    if (!m) return undefined;
    return {
      filename: m.filename || 'uploaded_media',
      fileSizeBytes: m.file_size_bytes ?? m.fileSizeBytes ?? 0,
      fileType: m.file_type || m.fileType || '',
      durationSeconds: m.duration_seconds ?? m.durationSeconds,
      dimensions: m.dimensions,
      ocrEngine: m.ocr_engine || m.ocrEngine,
      sttEngine: m.stt_engine || m.sttEngine,
      sampledFramesCount: m.sampled_frames_count ?? m.sampledFramesCount,
    };
  };

  const mapFindings = (findings: any[]) => {
    if (!findings) return [];
    return findings.map((f: any) => ({
      timestampSeconds: f.timestamp_seconds ?? f.timestampSeconds ?? 0,
      timestampFormatted: f.timestamp_formatted || f.timestampFormatted || '00:00',
      findingType: f.finding_type || f.findingType || 'on_screen_text',
      text: f.text || '',
      confidence: f.confidence,
    }));
  };

  const mapForensics = (forensics: any[]) => {
    if (!forensics) return [];
    return forensics.map((sig: any) => ({
      signalType: sig.signal_type || sig.signalType || 'exif_metadata',
      label: sig.label || '',
      description: sig.description || '',
      isSuspicious: Boolean(sig.is_suspicious ?? sig.isSuspicious ?? false),
    }));
  };

  const mapClaimVerifications = (cvs: any[]): ClaimVerification[] => {
    if (!cvs) return [];
    return cvs.map((cv: any) => ({
      claim: cv.claim,
      verdict: cv.verdict,
      verdict_label: cv.verdict_label || cv.verdictLabel || 'Unverified',
      evidence_strength: cv.evidence_strength || cv.evidenceStrength || 'Moderate',
      confidence_score: cv.confidence_score !== undefined ? cv.confidence_score : cv.confidenceScore,
      supporting_evidence: (cv.supporting_evidence || cv.supportingEvidence || []).map(mapEvidence),
      contradicting_evidence: (cv.contradicting_evidence || cv.contradictingEvidence || []).map(mapEvidence),
      contextual_evidence: (cv.contextual_evidence || cv.contextualEvidence || []).map(mapEvidence),
      evidence_quality: cv.evidence_quality || cv.evidenceQuality || {
        authority_tier: 'Secondary Aggregator',
        directness: 'Contextual Mention',
        recency_tier: 'Current & Timely',
        independence: 'Multi-Source',
        consensus: 'Aligned',
        overall_quality: 'Moderate Evidence',
        quality_notes: [],
      },
      verdict_explanation: cv.verdict_explanation || cv.verdictExplanation || '',
      unresolved_questions: cv.unresolved_questions || cv.unresolvedQuestions || [],
      key_quote: cv.key_quote || cv.keyQuote,
      quote_source_url: cv.quote_source_url || cv.quoteSourceUrl,
    }));
  };

  return {
    id: data.request_id || data.id || `tl-${Date.now()}`,
    query: data.original_query || data.query || '',
    queryType: resolveQueryType(data.input_type),
    submittedAt: data.metadata?.retrieved_at || new Date().toISOString(),
    verdict: data.verdict || 'unverified',
    verdictLabel: data.verdict_label || data.verdictLabel || 'Unverified',
    confidenceScore: data.confidence_score !== undefined ? data.confidence_score : data.confidenceScore,
    confidenceExplanation: data.confidence_explanation || data.confidenceExplanation || '',
    summary: data.summary || '',
    keyFindings: data.key_findings || data.keyFindings || [],
    supportingEvidence: (data.supporting_evidence || data.supportingEvidence || []).map(mapEvidence),
    contradictingEvidence: (data.contradicting_evidence || data.contradictingEvidence || []).map(mapEvidence),
    contextualEvidence: (data.contextual_evidence || data.contextualEvidence || []).map(mapEvidence),
    missingContext: data.missing_context || data.missingContext || [],
    verdictExplanation: data.verdict_explanation || data.verdictExplanation || '',
    recommendedActions: data.recommended_actions || data.recommendedActions || [],
    metadata: {
      analysisDurationMs: data.metadata?.analysis_duration_ms || data.metadata?.analysisDurationMs,
      sourcesCount: data.metadata?.sources_count || data.metadata?.sourcesCount,
      retrievedAt: data.metadata?.retrieved_at || data.metadata?.retrievedAt,
      engine: data.metadata?.engine,
    },
    isDemo: Boolean(data.is_demo ?? false),
    sourceDiversity: mapDiversity(data.source_diversity || data.sourceDiversity),
    timelineAnalysis: mapTimeline(data.timeline_analysis || data.timelineAnalysis),
    crossSourceContradictions: mapContradictions(data.cross_source_contradictions || data.crossSourceContradictions),
    omittedContext: data.omitted_context || data.omittedContext || [],
    liveSearchPerformed: Boolean(data.live_search_performed ?? data.liveSearchPerformed ?? true),
    status: data.status || 'completed',
    extractedText: data.extracted_text || data.extractedText,
    transcript: data.transcript,
    timestampedFindings: mapFindings(data.timestamped_findings || data.timestampedFindings),
    visualForensics: mapForensics(data.visual_forensics || data.visualForensics),
    processingWarnings: data.processing_warnings || data.processingWarnings || [],
    mediaMetadata: mapMediaMeta(data.media_metadata || data.mediaMetadata),
    claimVerifications: mapClaimVerifications(data.claim_verifications || data.claimVerifications),
    evidenceAssessmentScore: data.evidence_assessment_score !== undefined ? data.evidence_assessment_score : data.evidenceAssessmentScore,
    evidenceStrengthLabel: data.evidence_strength_label || data.evidenceStrengthLabel,
    claimsSummary: data.claims_summary || data.claimsSummary,
    extractedClaims: data.extracted_claims || data.extractedClaims || [],
  };
}

/**
 * Submits an image file to POST /api/analyze/image
 */
export async function submitImageAnalysis(
  file: File,
  userText?: string,
  useDemoFallback: boolean = false
): Promise<ServiceResponse<VerificationResult>> {
  try {
    const formData = new FormData();
    formData.append('file', file);
    if (userText) formData.append('user_text', userText);

    const response = await fetch(`${API_BASE_URL}/api/analyze/image`, {
      method: 'POST',
      body: formData,
    });

    const data = await response.json();

    if (response.ok) {
      return { success: true, data: mapBackendResponseToResult(data) };
    }

    const errorMsg = data?.error?.message || data?.detail || `Server error (HTTP ${response.status})`;
    return { success: false, data: null, error: errorMsg };
  } catch {
    if (useDemoFallback) {
      const sample: VerificationResult = {
        ...SAMPLE_REPORTS['demo-solar-storm'],
        id: `demo-img-${Date.now()}`,
        query: `Image Analysis: ${file.name}`,
        queryType: 'image',
        extractedText: 'Breaking: Solar Storm Predicted to Destroy Internet This Month.',
        isDemo: true,
      };
      return { success: true, data: sample, isDemoFallback: true };
    }
    return {
      success: false,
      data: null,
      error: 'Backend server connection could not be established. Make sure FastAPI server is running.',
    };
  }
}

/**
 * Submits a video file to POST /api/analyze/video
 */
export async function submitVideoAnalysis(
  file: File,
  userText?: string,
  useDemoFallback: boolean = false
): Promise<ServiceResponse<VerificationResult>> {
  try {
    const formData = new FormData();
    formData.append('file', file);
    if (userText) formData.append('user_text', userText);

    const response = await fetch(`${API_BASE_URL}/api/analyze/video`, {
      method: 'POST',
      body: formData,
    });

    const data = await response.json();

    if (response.ok) {
      return { success: true, data: mapBackendResponseToResult(data) };
    }

    const errorMsg = data?.error?.message || data?.detail || `Server error (HTTP ${response.status})`;
    return { success: false, data: null, error: errorMsg };
  } catch {
    if (useDemoFallback) {
      const sample: VerificationResult = {
        ...SAMPLE_REPORTS['demo-solar-storm'],
        id: `demo-vid-${Date.now()}`,
        query: `Video Analysis: ${file.name}`,
        queryType: 'video',
        extractedText: 'On-Screen Headline: Solar storm apocalypse warning.',
        isDemo: true,
      };
      return { success: true, data: sample, isDemoFallback: true };
    }
    return {
      success: false,
      data: null,
      error: 'Backend server connection could not be established. Make sure FastAPI server is running.',
    };
  }
}

/**
 * Submits an audio file to POST /api/analyze/audio
 */
export async function submitAudioAnalysis(
  file: File,
  userTranscript?: string,
  useDemoFallback: boolean = false
): Promise<ServiceResponse<VerificationResult>> {
  try {
    const formData = new FormData();
    formData.append('file', file);
    if (userTranscript) formData.append('user_transcript', userTranscript);

    const response = await fetch(`${API_BASE_URL}/api/analyze/audio`, {
      method: 'POST',
      body: formData,
    });

    const data = await response.json();

    if (response.ok) {
      return { success: true, data: mapBackendResponseToResult(data) };
    }

    const errorMsg = data?.error?.message || data?.detail || `Server error (HTTP ${response.status})`;
    return { success: false, data: null, error: errorMsg };
  } catch {
    if (useDemoFallback) {
      const sample: VerificationResult = {
        ...SAMPLE_REPORTS['demo-solar-storm'],
        id: `demo-aud-${Date.now()}`,
        query: `Audio Analysis: ${file.name}`,
        queryType: 'audio',
        transcript: 'Speaker claims a massive solar storm will shut down the internet worldwide.',
        isDemo: true,
      };
      return { success: true, data: sample, isDemoFallback: true };
    }
    return {
      success: false,
      data: null,
      error: 'Backend server connection could not be established. Make sure FastAPI server is running.',
    };
  }
}

/**
 * Retrieves existing media analysis report by ID
 */
export async function fetchMediaAnalysis(analysisId: string): Promise<ServiceResponse<VerificationResult>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/analyze/media/${encodeURIComponent(analysisId)}`);
    if (response.ok) {
      const data = await response.json();
      return { success: true, data: mapBackendResponseToResult(data) };
    }
    return { success: false, data: null, error: `Report ${analysisId} not found.` };
  } catch {
    return { success: false, data: null, error: 'Could not connect to server.' };
  }
}

/**
 * Submits a text claim or pasted article to POST /api/analyze/text
 */
export async function submitClaimVerification(
  claimText: string,
  useDemoFallback: boolean = false
): Promise<ServiceResponse<VerificationResult>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/analyze/text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: claimText }),
    });

    const data = await response.json();

    if (response.ok) {
      return { success: true, data: mapBackendResponseToResult(data) };
    }

    const errorMsg = data?.error?.message || data?.detail || `Server error (HTTP ${response.status})`;
    return { success: false, data: null, error: errorMsg };
  } catch {
    if (useDemoFallback) {
      const sample = {
        ...SAMPLE_REPORTS['demo-solar-storm'],
        id: `demo-${Date.now()}`,
        query: claimText,
        submittedAt: new Date().toISOString(),
        isDemo: true,
      };
      return { success: true, data: sample, isDemoFallback: true };
    }
    return {
      success: false,
      data: null,
      error: 'Backend server connection could not be established. Make sure FastAPI server is running.',
    };
  }
}

/**
 * Submits a URL to POST /api/analyze/url
 */
export async function submitUrlAnalysis(
  url: string,
  useDemoFallback: boolean = false
): Promise<ServiceResponse<VerificationResult>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/analyze/url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });

    const data = await response.json();

    if (response.ok) {
      return { success: true, data: mapBackendResponseToResult(data) };
    }

    const errorMsg = data?.error?.message || data?.detail || `Server error (HTTP ${response.status})`;
    return { success: false, data: null, error: errorMsg };
  } catch {
    if (useDemoFallback) {
      const sample = {
        ...SAMPLE_REPORTS['demo-url-investigation'],
        id: `demo-url-${Date.now()}`,
        query: url,
        submittedAt: new Date().toISOString(),
        isDemo: true,
      };
      return { success: true, data: sample, isDemoFallback: true };
    }
    return {
      success: false,
      data: null,
      error: 'Backend server connection could not be established. Make sure FastAPI server is running.',
    };
  }
}

/**
 * Staged progress steps.
 */
export const ANALYSIS_PROGRESS_STAGES = [
  'Connecting to source & validating security boundaries...',
  'Extracting core claims and entity relationships using spaCy...',
  'Querying accredited fact-checking databases & news registries...',
  'Evaluating semantic embeddings & evidence stance...',
  'Synthesizing final explainable verification report...',
];

/**
 * Retrieves verification history for sidebar and initial memory state.
 */
export async function fetchVerificationHistory(): Promise<ServiceResponse<HistorySession[]>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/history?page_size=25`);
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data.items)) {
        const sessions: HistorySession[] = data.items.map((it: any) => ({
          id: it.id,
          title:
            it.original_query?.length > 42
              ? `${it.original_query.substring(0, 42)}...`
              : it.original_query || 'Investigation Dossier',
          timestamp: it.created_at
            ? new Date(it.created_at).toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'Recent',
          verdict: it.verdict,
          queryType:
            it.input_type === 'image' || it.input_type === 'video' || it.input_type === 'audio'
              ? 'media'
              : (it.input_type as 'claim' | 'url' | 'media'),
          snippet: it.summary || '',
          result: {
            id: it.id,
            query: it.original_query || '',
            queryType:
              it.input_type === 'image' || it.input_type === 'video' || it.input_type === 'audio'
                ? 'media'
                : (it.input_type as 'claim' | 'url' | 'media'),
            submittedAt: it.created_at || new Date().toISOString(),
            verdict: it.verdict || 'unverified',
            verdictLabel: it.verdict_label || 'Unverified',
            confidenceScore: it.confidence_score,
            confidenceExplanation: it.confidence_explanation || '',
            summary: it.summary || '',
            keyFindings: [],
            supportingEvidence: [],
            contradictingEvidence: [],
            contextualEvidence: [],
            missingContext: [],
            verdictExplanation: '',
            recommendedActions: [],
            metadata: {
              sourcesCount: it.sources_count || 0,
            },
          },
        }));
        return { success: true, data: sessions };
      }
      return { success: true, data: [] };
    }
    return { success: false, data: [] };
  } catch {
    return { success: false, data: [] };
  }
}

/**
 * Step 6: Fetches aggregated dashboard telemetry metrics directly from SQLite database.
 */
export async function fetchDashboardStats(): Promise<ServiceResponse<DashboardMetrics>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/history/stats`);
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const errorMsg = `Server error (HTTP ${response.status})`;
    return { success: false, data: null, error: errorMsg };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Failed to fetch dashboard metrics from backend.',
    };
  }
}

/**
 * Step 6: Queries paginated, filterable, and searchable analysis history from SQLite database.
 */
export async function fetchAnalysisHistory(
  filters: HistoryFilterParams = {}
): Promise<ServiceResponse<HistoryListResponse>> {
  try {
    const params = new URLSearchParams();
    if (filters.page) params.append('page', String(filters.page));
    if (filters.page_size) params.append('page_size', String(filters.page_size));
    if (filters.verdict) params.append('verdict', filters.verdict);
    if (filters.input_type) params.append('input_type', filters.input_type);
    if (filters.q) params.append('q', filters.q);
    if (filters.from_date) params.append('from_date', filters.from_date);
    if (filters.to_date) params.append('to_date', filters.to_date);
    if (filters.sort_order) params.append('sort_order', filters.sort_order);

    const queryStr = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${API_BASE_URL}/api/history${queryStr}`);
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const errorMsg = `Server error (HTTP ${response.status})`;
    return { success: false, data: null, error: errorMsg };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Failed to fetch analysis history from backend.',
    };
  }
}

/**
 * Step 6: Retrieves full analysis dossier by ID from database and reconstructs VerificationResult.
 */
export async function fetchAnalysisById(id: string): Promise<ServiceResponse<VerificationResult>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/history/${encodeURIComponent(id)}`);
    if (response.ok) {
      const data = await response.json();
      return { success: true, data: mapBackendResponseToResult(data) };
    }
    const errorMsg = `Server error (HTTP ${response.status})`;
    return { success: false, data: null, error: errorMsg };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Failed to fetch analysis report by ID.',
    };
  }
}

/**
 * Step 6: Permanently deletes an analysis record by ID from the database.
 */
export async function deleteAnalysisById(
  id: string
): Promise<ServiceResponse<{ success: boolean; id: string }>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const errorMsg = `Server error (HTTP ${response.status})`;
    return { success: false, data: null, error: errorMsg };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Failed to delete analysis record from database.',
    };
  }
}

/**
 * Step 6: Downloads generated ReportLab PDF dossier from GET /api/history/{id}/report.
 */
export async function downloadPdfReport(
  id: string,
  preferredFilename?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/history/${encodeURIComponent(id)}/report`);
    if (!response.ok) {
      return {
        success: false,
        error: `Failed to download PDF report (HTTP ${response.status})`,
      };
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = preferredFilename || `TruthLens_Dossier_${id}.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error downloading PDF report.',
    };
  }
}

/**
 * Step 7: Extracts and segments verifiable factual claims from raw text or URL.
 */
export async function extractClaims(
  text: string,
  sourceType = 'text',
  url?: string
): Promise<ServiceResponse<{ claims: ExtractedClaim[]; total_claims: number; verifiable_count: number; unverifiable_count: number }>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/claims/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, source_type: sourceType, url }),
    });

    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }

    const err = await response.json().catch(() => ({}));
    return {
      success: false,
      data: null,
      error: err.detail || `Extraction failed (HTTP ${response.status})`,
    };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Network error during claim extraction.',
    };
  }
}

/**
 * Step 7: Submits user-reviewed list of extracted claims for full multi-source verification.
 */
export async function verifyCustomClaims(
  claims: ExtractedClaim[],
  query?: string
): Promise<ServiceResponse<VerificationResult>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/claims/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ claims, query }),
    });

    if (response.ok) {
      const data = await response.json();
      return { success: true, data: mapBackendResponseToResult(data) };
    }

    const err = await response.json().catch(() => ({}));
    return {
      success: false,
      data: null,
      error: err.detail || `Claim verification failed (HTTP ${response.status})`,
    };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Network error during claim verification.',
    };
  }
}

/**
 * Step 7: Fetches claim-level breakdown and evidence for a past analysis ID.
 */
export async function fetchAnalysisClaims(
  analysisId: string
): Promise<ServiceResponse<{
  analysis_id: string;
  original_query: string;
  verdict: string;
  verdict_label: string;
  evidence_assessment_score?: number | null;
  evidence_strength_label?: string;
  claims_summary?: any;
  extracted_claims: ExtractedClaim[];
  claim_verifications: ClaimVerification[];
}>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/history/${encodeURIComponent(analysisId)}/claims`);
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const err = await response.json().catch(() => ({}));
    return {
      success: false,
      data: null,
      error: err.detail || `Failed to fetch claims (HTTP ${response.status})`,
    };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Network error fetching claims breakdown.',
    };
  }
}

/**
 * Step 9: Runs evaluation benchmark on the labeled dataset.
 */
export async function runEvaluationBenchmark(
  mode: 'offline' | 'live' = 'offline',
  limit?: number
): Promise<ServiceResponse<EvaluationRunDetail>> {
  try {
    const params = new URLSearchParams({ mode });
    if (limit) params.set('limit', String(limit));
    const response = await fetch(`${API_BASE_URL}/api/evaluation/run?${params.toString()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const err = await response.json().catch(() => ({}));
    return {
      success: false,
      data: null,
      error: err.detail || err.error?.message || `Benchmark run failed (HTTP ${response.status})`,
    };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Network error triggering benchmark run.',
    };
  }
}

/**
 * Step 9: Fetches list of past evaluation runs.
 */
export async function fetchEvaluationRuns(
  limit: number = 20
): Promise<ServiceResponse<EvaluationRunSummary[]>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/evaluation/runs?limit=${limit}`);
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const err = await response.json().catch(() => ({}));
    return {
      success: false,
      data: null,
      error: err.detail || `Failed to fetch evaluation runs (HTTP ${response.status})`,
    };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Network error fetching evaluation runs.',
    };
  }
}

/**
 * Step 9: Fetches full details for a specific evaluation run.
 */
export async function fetchEvaluationRunDetail(
  runId: string
): Promise<ServiceResponse<EvaluationRunDetail>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/evaluation/runs/${encodeURIComponent(runId)}`);
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const err = await response.json().catch(() => ({}));
    return {
      success: false,
      data: null,
      error: err.detail || `Failed to fetch run detail (HTTP ${response.status})`,
    };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Network error fetching run detail.',
    };
  }
}

/**
 * Step 9: Compares two evaluation runs side by side.
 */
export async function compareEvaluationRuns(
  runAId: string,
  runBId: string
): Promise<ServiceResponse<RunComparisonReport>> {
  try {
    const params = new URLSearchParams({ run_a_id: runAId, run_b_id: runBId });
    const response = await fetch(`${API_BASE_URL}/api/evaluation/compare?${params.toString()}`);
    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }
    const err = await response.json().catch(() => ({}));
    return {
      success: false,
      data: null,
      error: err.detail || `Failed to compare runs (HTTP ${response.status})`,
    };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Network error comparing runs.',
    };
  }
}

/**
 * Step 9: Returns the download URL for exporting evaluation run report.
 */
export function getEvaluationExportUrl(runId: string, format: 'json' | 'csv' = 'json'): string {
  return `${API_BASE_URL}/api/evaluation/runs/${encodeURIComponent(runId)}/export?format=${format}`;
}




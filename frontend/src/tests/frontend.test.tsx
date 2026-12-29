import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { VerdictBadge } from '../components/VerdictBadge';
import { ConfidenceScore } from '../components/ConfidenceScore';
import { UrlPreviewCard } from '../components/UrlPreviewCard';
import { FilePreview } from '../components/FilePreview';
import { EvidenceCard } from '../components/EvidenceCard';
import { Sidebar } from '../components/Sidebar';
import { VerificationResultView } from '../components/VerificationResultView';
import { DashboardView } from '../components/DashboardView';
import { HistoryView } from '../components/HistoryView';
import { EvaluationView } from '../components/EvaluationView';
import { OnboardingModal } from '../components/OnboardingModal';
import { Composer } from '../components/Composer';
import { ChatMessageBubble } from '../components/ChatMessageBubble';
import { AnalysisProgress } from '../components/AnalysisProgress';
import { SettingsModal } from '../components/SettingsModal';
import * as apiService from '../api/service';
import { SAMPLE_REPORTS, SAMPLE_HISTORY } from '../data/demoData';
import type { VerificationResult, ChatMessage, HistorySession } from '../types';

describe('TruthLens AI - Frontend Unit & Interaction Tests', () => {
  // Test 1: Verdict Badge accessibility and neutral indicators
  it('renders all verdict badge types with accessible labels', () => {
    const { rerender } = render(<VerdictBadge verdict="supported" size="md" />);
    expect(screen.getByText('Supported')).toBeDefined();

    rerender(<VerdictBadge verdict="misleading" size="md" />);
    expect(screen.getByText('Misleading / Missing Context')).toBeDefined();

    rerender(<VerdictBadge verdict="contradicted" size="md" />);
    expect(screen.getByText('Contradicted / Fabricated')).toBeDefined();

    rerender(<VerdictBadge verdict="unverified" size="md" />);
    expect(screen.getByText('Unverified / Insufficient Evidence')).toBeDefined();
  });

  // Test 2: Confidence score with score and with null (insufficient evidence)
  it('displays confidence score properly and shows "Not enough evidence to score" when null', () => {
    const { rerender } = render(
      <ConfidenceScore score={88} explanation="Test explanation" isDemo={true} />
    );
    expect(screen.getByText('88')).toBeDefined();
    expect(screen.getByText('Demo')).toBeDefined();

    rerender(<ConfidenceScore score={null} />);
    expect(screen.getByText('Not enough evidence to score')).toBeDefined();
  });

  // Test 3: URL format validation and preview card
  it('handles valid and invalid URL formats in UrlPreviewCard', () => {
    const onRemoveMock = vi.fn();
    const { rerender } = render(
      <UrlPreviewCard
        url="https://reuters.com/fact-check/article-123"
        isValid={true}
        onRemove={onRemoveMock}
      />
    );
    expect(screen.getByText('reuters.com')).toBeDefined();

    const removeBtn = screen.getByLabelText('Remove URL');
    fireEvent.click(removeBtn);
    expect(onRemoveMock).toHaveBeenCalledTimes(1);

    // Invalid URL
    rerender(
      <UrlPreviewCard
        url="htt://invalid-domain"
        isValid={false}
        errorMessage="Invalid URL syntax"
      />
    );
    expect(screen.getByText('Invalid URL syntax')).toBeDefined();
  });

  // Test 4: File upload preview and removal
  it('renders file upload preview and triggers removal callback', () => {
    const onRemoveFileMock = vi.fn();
    const dummyMedia = {
      id: 'test-media-1',
      file: new File(['fake-content'], 'evidence_screenshot.png', { type: 'image/png' }),
      mediaType: 'image' as const,
      name: 'evidence_screenshot.png',
      sizeFormatted: '1.2 MB',
    };

    render(<FilePreview media={dummyMedia} onRemove={onRemoveFileMock} />);
    expect(screen.getByText('evidence_screenshot.png')).toBeDefined();
    expect(screen.getByText('1.2 MB')).toBeDefined();

    const removeBtn = screen.getByLabelText('Remove file evidence_screenshot.png');
    fireEvent.click(removeBtn);
    expect(onRemoveFileMock).toHaveBeenCalledWith('test-media-1');
  });

  // Test 5: Evidence card, external link, and URL copying
  it('renders evidence details and copies evidence URL', async () => {
    const sampleEvidence = SAMPLE_REPORTS['demo-solar-storm'].contradictingEvidence[0];

    // Mock clipboard API
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    render(<EvidenceCard evidence={sampleEvidence} />);
    expect(screen.getByText(sampleEvidence.sourceName)).toBeDefined();
    expect(screen.getByText(sampleEvidence.headline)).toBeDefined();

    const copyBtn = screen.getByLabelText('Copy source URL');
    fireEvent.click(copyBtn);
    expect(writeTextMock).toHaveBeenCalledWith(sampleEvidence.url);
  });

  // Test 6: Sidebar navigation, new chat, and mobile state
  it('toggles sidebar navigation and selects history item', () => {
    const onSelectTabMock = vi.fn();
    const onNewChatMock = vi.fn();
    const onSelectHistoryMock = vi.fn();
    const onCloseMobileMock = vi.fn();
    const onOpenSettingsMock = vi.fn();

    render(
      <Sidebar
        currentTab="home"
        onSelectTab={onSelectTabMock}
        onNewChat={onNewChatMock}
        historySessions={SAMPLE_HISTORY}
        onSelectHistoryItem={onSelectHistoryMock}
        isOpenMobile={false}
        onCloseMobile={onCloseMobileMock}
        onOpenSettings={onOpenSettingsMock}
        backendConnected={true}
      />
    );

    // New investigation button
    const newChatBtn = screen.getByText('New Investigation');
    fireEvent.click(newChatBtn);
    expect(onNewChatMock).toHaveBeenCalled();

    // Navigation tab
    const historyTab = screen.getByText('Investigation History');
    fireEvent.click(historyTab);
    expect(onSelectTabMock).toHaveBeenCalledWith('history');

    // Click history session item
    const firstHistoryItem = screen.getByText(SAMPLE_HISTORY[0].title);
    fireEvent.click(firstHistoryItem);
    expect(onSelectHistoryMock).toHaveBeenCalledWith(SAMPLE_HISTORY[0].result);
  });

  // Test 7: VerificationResultView renders Recency Warning and Chronological Timeline
  it('renders recency warning and chronological timeline for resurfaced stories', () => {
    const report = SAMPLE_REPORTS['demo-solar-storm'];
    render(<VerificationResultView result={report} onBackToChat={() => {}} />);

    expect(screen.getByText('Temporal Warning: Resurfaced Old Story')).toBeDefined();
    expect(screen.getByText('Chronological Reporting Timeline')).toBeDefined();
    expect(screen.getByText('Original Event / Study')).toBeDefined();
    expect(screen.getAllByText('Solar Superstorms: Planning for an Internet Apocalypse').length).toBeGreaterThanOrEqual(1);
  });

  // Test 8: VerificationResultView renders Source Diversity & Independence Panel
  it('renders source diversity metrics and independent counts', () => {
    const report = SAMPLE_REPORTS['demo-solar-storm'];
    render(<VerificationResultView result={report} onBackToChat={() => {}} />);

    expect(screen.getByText('Source Diversity & Independence Analysis')).toBeDefined();
    expect(screen.getByText('Distinct Domains')).toBeDefined();
    expect(screen.getByText('Independent Outlets')).toBeDefined();
    expect(screen.getByText('Primary Authorities')).toBeDefined();
  });

  // Test 9: EvidenceCard renders Phase 4 syndication and stance explanation
  it('renders evidence item with primary authority badge, stance explanation, and syndication copy indicator', () => {
    const dummyEvidence = {
      id: 'test-ev-synd',
      sourceName: 'CureDaily Aggregator',
      headline: 'Miracle Botanical Cure',
      url: 'https://curedaily.org/article',
      evidenceType: 'contextual' as const,
      excerpt: 'Marketing blog text excerpt',
      reliabilityNote: 'Syndicated affiliate aggregator',
      sourceDomain: 'curedaily.org',
      isSyndicated: true,
      syndicatedFrom: 'HealthBuzz Daily',
      sourceType: 'primary' as const,
      stanceExplanation: 'Duplicate syndicated marketing copy from HealthBuzz.',
    };

    render(<EvidenceCard evidence={dummyEvidence} />);
    expect(screen.getByText('Primary Authority')).toBeDefined();
    expect(screen.getByText('Syndicated Wire Pickup (HealthBuzz Daily)')).toBeDefined();
    expect(screen.getByText('Duplicate syndicated marketing copy from HealthBuzz.')).toBeDefined();
  });

  // Test 10: VerificationResultView renders media metadata, extracted text (OCR), and audio transcript
  it('renders multimodal media metadata, extracted OCR text, and speech transcription', () => {
    const multimodalReport: VerificationResult = {
      ...SAMPLE_REPORTS['demo-solar-storm'],
      id: 'test-media-report-1',
      query: 'Viral video clip claim',
      queryType: 'video',
      mediaMetadata: {
        filename: 'breaking_news_broadcast.mp4',
        fileSizeBytes: 2_450_000,
        fileType: 'video/mp4',
        durationSeconds: 14.5,
        dimensions: '1920x1080',
        ocrEngine: 'EasyOCR (CPU)',
        sttEngine: 'Whisper-Tiny (CPU)',
        sampledFramesCount: 5,
      },
      extractedText: 'BREAKING: National power grid experiencing severe technical anomaly.',
      transcript: 'The governor stated that power restoration is underway across eastern districts.',
    };

    render(<VerificationResultView result={multimodalReport} onBackToChat={() => {}} />);

    expect(screen.getByText('Media Forensic Provenance & Technical Metadata')).toBeDefined();
    expect(screen.getByText('breaking_news_broadcast.mp4')).toBeDefined();
    expect(screen.getByText('Extracted On-Screen Text (OCR)')).toBeDefined();
    expect(
      screen.getByText('BREAKING: National power grid experiencing severe technical anomaly.')
    ).toBeDefined();
    expect(screen.getByText('Spoken Audio Transcript (Speech-to-Text)')).toBeDefined();
    expect(
      screen.getByText('The governor stated that power restoration is underway across eastern districts.')
    ).toBeDefined();
  });

  // Test 11: VerificationResultView renders timestamped findings, visual forensics, and processing warnings
  it('renders timestamped keyframe findings, visual forensics signals, and processing warnings', () => {
    const findingsReport: VerificationResult = {
      ...SAMPLE_REPORTS['demo-solar-storm'],
      id: 'test-media-report-2',
      query: 'Edited image infographic',
      queryType: 'image',
      timestampedFindings: [
        {
          timestampSeconds: 0,
          timestampFormatted: '00:00',
          findingType: 'on_screen_text',
          text: 'Emergency announcement header',
          confidence: 0.94,
        },
      ],
      visualForensics: [
        {
          signalType: 'software_attribution',
          label: 'Adobe Photoshop Metadata Detected',
          description: 'Image was edited with image processing software.',
          isSuspicious: true,
        },
      ],
      processingWarnings: [
        'Frames were sampled at 3-second intervals to optimize processing time.',
      ],
    };

    render(<VerificationResultView result={findingsReport} onBackToChat={() => {}} />);

    expect(screen.getByText('Temporal Media Keyframe Observations')).toBeDefined();
    expect(screen.getByText('Emergency announcement header')).toBeDefined();
    expect(screen.getByText('Visual Forensic Signals & Digital Metadata')).toBeDefined();
    expect(screen.getByText('Adobe Photoshop Metadata Detected')).toBeDefined();
    expect(screen.getByText('Media Processing Advisories & Limitations')).toBeDefined();
    expect(
      screen.getByText('Frames were sampled at 3-second intervals to optimize processing time.')
    ).toBeDefined();
  });

  // Test 12: Sidebar navigates to dashboard tab
  it('navigates to dashboard tab when Dashboard button is clicked in Sidebar', () => {
    const onSelectTabMock = vi.fn();
    render(
      <Sidebar
        currentTab="home"
        onSelectTab={onSelectTabMock}
        onNewChat={() => {}}
        historySessions={SAMPLE_HISTORY}
        onSelectHistoryItem={() => {}}
        isOpenMobile={false}
        onCloseMobile={() => {}}
        onOpenSettings={() => {}}
        backendConnected={true}
      />
    );

    const dashboardBtn = screen.getByText('Dashboard');
    fireEvent.click(dashboardBtn);
    expect(onSelectTabMock).toHaveBeenCalledWith('dashboard');
  });

  // Test 13: VerificationResultView renders Download PDF button
  it('renders Download PDF Dossier button and triggers download', async () => {
    const downloadSpy = vi.spyOn(apiService, 'downloadPdfReport').mockResolvedValue({ success: true });
    render(
      <VerificationResultView
        result={SAMPLE_REPORTS['demo-solar-storm']}
        onBackToChat={() => {}}
      />
    );

    const downloadBtn = screen.getByText('Download PDF Dossier');
    expect(downloadBtn).toBeDefined();
    fireEvent.click(downloadBtn);

    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith(
        SAMPLE_REPORTS['demo-solar-storm'].id,
        `TruthLens_Dossier_${SAMPLE_REPORTS['demo-solar-storm'].id}.pdf`
      );
    });
    downloadSpy.mockRestore();
  });

  // Test 14: HistoryView renders records, search input, and opens delete modal
  it('renders history records and opens delete confirmation modal', async () => {
    vi.spyOn(apiService, 'fetchAnalysisHistory').mockResolvedValue({
      success: true,
      data: {
        items: [
          {
            id: 'test-hist-1',
            input_type: 'claim',
            original_query: 'NASA announces hidden planetary anomaly',
            verdict: 'misleading',
            verdict_label: 'Misleading',
            confidence_score: 82,
            summary: 'Fact-checking reveals the claim misinterprets solar storm data.',
            status: 'completed',
            created_at: '2026-10-12T10:00:00Z',
            completed_at: '2026-10-12T10:00:05Z',
            sources_count: 4,
          },
        ],
        total: 1,
        page: 1,
        page_size: 8,
        total_pages: 1,
      },
    });

    render(
      <HistoryView
        onSelectReport={() => {}}
        onNewInvestigation={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('NASA announces hidden planetary anomaly')).toBeDefined();
    });

    expect(screen.getByText('Investigation Dossier Archive')).toBeDefined();
    expect(screen.getByPlaceholderText('Search claims, keywords, URLs, OCR text...')).toBeDefined();

    // Trigger delete modal
    const deleteBtn = screen.getByTitle('Delete Record');
    fireEvent.click(deleteBtn);

    expect(screen.getByText('Permanently Delete Dossier?')).toBeDefined();
    expect(screen.getByText('Delete Permanently')).toBeDefined();
  });

  // Test 15: DashboardView renders live telemetry metrics and channel breakdown
  it('renders intelligence dashboard with metrics and charts', async () => {
    vi.spyOn(apiService, 'fetchDashboardStats').mockResolvedValue({
      success: true,
      data: {
        total_analyses: 12,
        supported_count: 4,
        misleading_or_contradicted_count: 6,
        unverified_count: 2,
        average_confidence: 84.5,
        verdict_distribution: {
          supported: 3,
          mostly_supported: 1,
          misleading: 4,
          contradicted: 2,
          unverified: 2,
        },
        input_type_distribution: {
          claim: 5,
          article: 1,
          url: 3,
          image: 2,
          video: 1,
          audio: 0,
        },
        analyses_over_time: [
          { date: '2026-10-11', count: 5 },
          { date: '2026-10-12', count: 7 },
        ],
        recent_activity: [
          {
            id: 'recent-1',
            input_type: 'image',
            original_query: 'Satellite photo showing manufactured flood',
            verdict: 'contradicted',
            verdict_label: 'Contradicted',
            confidence_score: 91,
            summary: 'Image is a manipulated composite from 2018.',
            status: 'completed',
            created_at: '2026-10-12T12:00:00Z',
            completed_at: '2026-10-12T12:00:03Z',
            sources_count: 5,
          },
        ],
      },
    });

    render(
      <DashboardView
        onSelectReport={() => {}}
        onNewInvestigation={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Investigative Intelligence Dashboard')).toBeDefined();
    });

    expect(screen.getByText('12')).toBeDefined();
    expect(screen.getByText('84.5%')).toBeDefined();
    expect(screen.getByText('Multimodal Channel Breakdown')).toBeDefined();
    expect(screen.getByText('Satellite photo showing manufactured flood')).toBeDefined();
  });

  // Test 16: Step 9 AI Evaluation & Benchmark View
  it('renders evaluation benchmark dashboard with metrics, confusion matrix, and test cases', async () => {
    vi.spyOn(apiService, 'fetchEvaluationRuns').mockResolvedValue({
      success: true,
      data: [
        {
          id: 'eval-run-mock-1',
          mode: 'offline',
          dataset_name: 'TruthLens Gold Fact-Checking Benchmark',
          dataset_version: 'v1.0.0',
          total_examples: 28,
          evaluated_count: 28,
          skipped_count: 0,
          failed_count: 0,
          accuracy: 0.857,
          macro_f1: 0.842,
          macro_precision: 0.865,
          macro_recall: 0.825,
          coverage: 1.0,
          abstention_rate: 0.107,
          insufficient_evidence_rate: 0.107,
          high_confidence_error_rate: 0.0,
          brier_score: 0.124,
          duration_seconds: 1.82,
          created_at: '2026-10-13T12:00:00Z',
        },
      ],
    });

    vi.spyOn(apiService, 'fetchEvaluationRunDetail').mockResolvedValue({
      success: true,
      data: {
        id: 'eval-run-mock-1',
        mode: 'offline',
        dataset_name: 'TruthLens Gold Fact-Checking Benchmark',
        dataset_version: 'v1.0.0',
        total_examples: 28,
        evaluated_count: 28,
        skipped_count: 0,
        failed_count: 0,
        accuracy: 0.857,
        macro_f1: 0.842,
        macro_precision: 0.865,
        macro_recall: 0.825,
        coverage: 1.0,
        abstention_rate: 0.107,
        insufficient_evidence_rate: 0.107,
        high_confidence_error_rate: 0.0,
        brier_score: 0.124,
        duration_seconds: 1.82,
        created_at: '2026-10-13T12:00:00Z',
        per_class_metrics: {
          supported: {
            label: 'supported',
            precision: 0.857,
            recall: 1.0,
            f1_score: 0.923,
            support: 6,
            true_positives: 6,
            false_positives: 1,
            false_negatives: 0,
          },
          contradicted: {
            label: 'contradicted',
            precision: 1.0,
            recall: 0.909,
            f1_score: 0.952,
            support: 11,
            true_positives: 10,
            false_positives: 0,
            false_negatives: 1,
          },
        },
        confusion_matrix: {
          labels: ['supported', 'misleading', 'contradicted', 'unverified'],
          matrix: [
            [6, 0, 0, 0],
            [1, 3, 1, 0],
            [0, 1, 10, 0],
            [0, 0, 0, 6],
          ],
        },
        evidence_quality_metrics: {
          total_citations_evaluated: 75,
          valid_citation_url_rate: 1.0,
          citation_hallucination_rate: 0.0,
          multi_source_corroboration_rate: 0.88,
          syndication_detection_rate: 0.72,
          average_sources_per_claim: 2.8,
          evidence_assessment_average: 0.85,
        },
        modality_metrics: {
          claim: {
            modality: 'claim',
            sample_count: 18,
            accuracy: 0.888,
            macro_f1: 0.875,
            coverage: 1.0,
            failure_rate: 0.0,
            status: 'EVALUATED',
          },
        },
        results: [
          {
            item_id: 'BENCH-001',
            claim: 'James Webb Space Telescope detects carbon dioxide on exoplanet WASP-39 b',
            reference_label: 'supported',
            predicted_verdict: 'supported',
            verdict_label: 'Supported',
            confidence_score: 95,
            is_correct: true,
            is_abstention: false,
            is_unverifiable_handled: false,
            input_type: 'claim',
            topic: 'Space & Astronomy',
            evidence_count: 3,
            citations: ['https://www.nasa.gov/webb'],
            duration_ms: 12.5,
            status: 'success',
          },
        ],
        config_metadata: { engine: 'truthlens_v1' },
      },
    });

    render(<EvaluationView />);

    await waitFor(() => {
      expect(screen.getByText('AI Evaluation & Accuracy Benchmarks')).toBeDefined();
    });

    expect(screen.getAllByText('85.7%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('0.842')).toBeDefined();
    expect(screen.getByText('Confusion Matrix')).toBeDefined();
    expect(screen.getByText('Per-Class Performance Breakdown')).toBeDefined();
    expect(screen.getByText('James Webb Space Telescope detects carbon dioxide on exoplanet WASP-39 b')).toBeDefined();
  });

  // Test 17: AI Benchmark removed from normal user navigation and history delete action supported
  it('does not display AI Benchmark in normal sidebar and renders delete action for history sessions', () => {
    const onSelectTabMock = vi.fn();
    const onDeleteMock = vi.fn();
    const mockSessions: HistorySession[] = [
      {
        id: 'hist-test-1',
        title: 'Solar Flare Claims',
        timestamp: 'Just now',
        verdict: 'misleading',
        queryType: 'claim',
        snippet: 'Viral solar flare claims',
        result: {
          id: 'hist-test-1',
          query: 'Solar Flare Claims',
          queryType: 'claim',
          submittedAt: new Date().toISOString(),
          verdict: 'misleading',
          verdictLabel: 'Misleading',
          confidenceScore: 82,
          confidenceExplanation: '',
          summary: 'Misleading context',
          keyFindings: [],
          supportingEvidence: [],
          contradictingEvidence: [],
          contextualEvidence: [],
          missingContext: [],
          verdictExplanation: '',
          recommendedActions: [],
          metadata: {},
        },
      },
    ];

    render(
      <Sidebar
        currentTab="home"
        onSelectTab={onSelectTabMock}
        onNewChat={() => {}}
        historySessions={mockSessions}
        onSelectHistoryItem={() => {}}
        onDeleteHistoryItem={onDeleteMock}
        isOpenMobile={false}
        onCloseMobile={() => {}}
        onOpenSettings={() => {}}
        backendConnected={true}
      />
    );

    // AI Benchmark is removed from normal navigation
    expect(screen.queryByText('AI Benchmark')).toBeNull();
    // History session is rendered with badge
    expect(screen.getByText('Solar Flare Claims')).toBeDefined();
    expect(screen.getByText('Claim')).toBeDefined();
    // Delete action exists
    const deleteBtn = screen.getByTitle('Delete this verification record');
    expect(deleteBtn).toBeDefined();
  });

  // Test 18: Step 10 OnboardingModal tour navigation and verdict guidance
  it('renders OnboardingModal, navigates steps, and explains Insufficient Evidence distinction', () => {
    const onCloseMock = vi.fn();
    render(<OnboardingModal isOpen={true} onClose={onCloseMock} />);

    expect(screen.getByText('Welcome to TruthLens AI')).toBeDefined();
    expect(screen.getByText('Multi-Source Grounding')).toBeDefined();

    // Click Next to step 2: Supported Inputs
    const nextBtn = screen.getByText('Next');
    fireEvent.click(nextBtn);
    expect(screen.getByText('Investigation Formats')).toBeDefined();
    expect(screen.getByText('Text Claims & Statements')).toBeDefined();

    // Click Next to step 3: Interpreting Verdicts
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText('Interpreting Verdicts')).toBeDefined();
    expect(screen.getByText(/Insufficient Evidence.*does NOT mean a claim is false/i)).toBeDefined();

    // Close button triggers callback
    const closeBtn = screen.getByLabelText('Close onboarding guide');
    fireEvent.click(closeBtn);
    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });

  // Test 19: Step 10 Error recovery with Retry and Edit in Composer
  it('renders error state with Retry and Edit in Composer actions', () => {
    const onRetryMock = vi.fn();
    const onRestoreMock = vi.fn();
    const errorMsg: ChatMessage = {
      id: 'error-msg-1',
      sender: 'assistant',
      timestamp: '12:00 PM',
      text: 'Unable to complete investigation for: "Sample Query"',
      error: 'Backend search engine timeout',
    };

    render(
      <ChatMessageBubble
        message={errorMsg}
        onRetry={onRetryMock}
        onRestoreToComposer={onRestoreMock}
      />
    );

    expect(screen.getByText('Backend search engine timeout')).toBeDefined();

    // Click Retry
    const retryBtn = screen.getByText('Retry Investigation');
    fireEvent.click(retryBtn);
    expect(onRetryMock).toHaveBeenCalledTimes(1);

    // Click Edit in Composer
    const editBtn = screen.getByText('Edit in Composer');
    fireEvent.click(editBtn);
    expect(onRestoreMock).toHaveBeenCalledWith('Unable to complete investigation for: "Sample Query"');
  });

  // Test 20: Step 10 Composer duplicate submit prevention & empty input validation
  it('prevents duplicate submissions when loading and validates empty inputs', () => {
    const onSendMock = vi.fn();

    // Loading = true prevents submit
    const { rerender } = render(
      <Composer onSendMessage={onSendMock} isLoading={true} initialPrompt="Some test claim" />
    );

    const submitBtn = screen.getByLabelText('Analyze claim with TruthLens AI');
    expect(submitBtn.hasAttribute('disabled')).toBe(true);
    fireEvent.click(submitBtn);
    expect(onSendMock).not.toHaveBeenCalled();

    // Loading = false with empty text triggers validation warning
    rerender(
      <Composer onSendMessage={onSendMock} isLoading={false} initialPrompt="" />
    );

    const activeSubmitBtn = screen.getByLabelText('Analyze claim with TruthLens AI');
    fireEvent.click(activeSubmitBtn);
    expect(onSendMock).not.toHaveBeenCalled();
  });

  // Test 21: Step 10 AnalysisProgress honest indeterminate pipeline indicator
  it('renders honest pipeline indicator with accessible status and no fake percentages', () => {
    render(<AnalysisProgress targetQuery="Breaking event in space" autoAdvance={false} />);

    expect(screen.getByRole('status')).toBeDefined();
    expect(screen.getByText('TruthLens Investigation Pipeline')).toBeDefined();
    expect(screen.getByText('Target:')).toBeDefined();
    expect(screen.getByText('Breaking event in space')).toBeDefined();
    expect(screen.getByText('Multi-Source Registry Grounding')).toBeDefined();

    // Verify no fake percentage exists
    expect(screen.queryByText(/% complete/i)).toBeNull();
  });

  // Test 22: Step 10 SettingsModal confirmation before clearing active chat
  it('requires user confirmation before clearing active chat in SettingsModal', () => {
    const onClearChatMock = vi.fn();
    const onCloseMock = vi.fn();

    render(
      <SettingsModal
        isOpen={true}
        onClose={onCloseMock}
        isDark={true}
        onToggleTheme={() => {}}
        healthData={null}
        onClearChat={onClearChatMock}
      />
    );

    const resetBtn = screen.getByText('Reset Chat');
    fireEvent.click(resetBtn);

    // Confirmation message appears
    expect(screen.getByText('Are you sure? Current investigation history will reset.')).toBeDefined();
    expect(onClearChatMock).not.toHaveBeenCalled();

    // Confirm button triggers reset
    const confirmBtn = screen.getByText('Confirm Reset');
    fireEvent.click(confirmBtn);
    expect(onClearChatMock).toHaveBeenCalledTimes(1);
    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });
});


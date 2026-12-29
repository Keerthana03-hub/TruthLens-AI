import { useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  Clock,
  Database,
  AlertTriangle,
  Lightbulb,
  FileText,
  ShieldAlert,
  Calendar,
  Repeat,
  Scale,
  History,
  Network,
  Image as ImageIcon,
  Video as VideoIcon,
  Mic,
  Camera,
  Film,
  AlertCircle,
  Download,
  ListChecks,
  ShieldCheck,
} from 'lucide-react';
import type { VerificationResult } from '../types';
import { downloadPdfReport } from '../api/service';
import { VerdictBadge } from './VerdictBadge';
import { ConfidenceScore } from './ConfidenceScore';
import { EvidencePanel } from './EvidencePanel';
import { ClaimBreakdownCard } from './ClaimBreakdownCard';

interface VerificationResultViewProps {
  result: VerificationResult;
  onBackToChat: () => void;
}

export function VerificationResultView({ result, onBackToChat }: VerificationResultViewProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedExtractedText, setCopiedExtractedText] = useState(false);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const handleDownloadPdf = async () => {
    setIsDownloadingPdf(true);
    const res = await downloadPdfReport(result.id, `TruthLens_Dossier_${result.id}.pdf`);
    setIsDownloadingPdf(false);
    if (!res.success) {
      alert(res.error || 'Failed to download PDF dossier.');
    }
  };

  const handleCopySummary = async () => {
    try {
      const summaryText = `[TruthLens AI Verification Report]\nVerdict: ${result.verdictLabel}\nQuery: ${result.query}\nSummary: ${result.summary}\nConfidence: ${result.confidenceScore ?? 'N/A'}/100`;
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleCopyText = async (text: string, type: 'ocr' | 'transcript') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'ocr') {
        setCopiedExtractedText(true);
        setTimeout(() => setCopiedExtractedText(false), 2000);
      } else {
        setCopiedTranscript(true);
        setTimeout(() => setCopiedTranscript(false), 2000);
      }
    } catch {
      // Fallback
    }
  };

  const timeline = result.timelineAnalysis;
  const diversity = result.sourceDiversity;
  const contradictions = result.crossSourceContradictions || [];

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Top Navigation & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          onClick={onBackToChat}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Chat</span>
        </button>

        <div className="flex items-center gap-2">
          {result.isDemo && (
            <span className="text-xs px-2.5 py-1 rounded-md bg-amber-950/60 text-amber-300 border border-amber-800/60 font-medium">
              Sample report — not a live verification
            </span>
          )}

          <button
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-cyan-300 hover:text-white bg-cyan-950/60 hover:bg-cyan-900/80 border border-cyan-800/80 transition-colors cursor-pointer disabled:opacity-50"
            title="Download Full PDF Dossier"
          >
            <Download className={`w-3.5 h-3.5 ${isDownloadingPdf ? 'animate-bounce' : ''}`} />
            <span>{isDownloadingPdf ? 'Generating PDF...' : 'Download PDF Dossier'}</span>
          </button>

          <button
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 transition-colors cursor-pointer"
          >
            {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSummary ? 'Copied' : 'Copy Summary'}</span>
          </button>
        </div>
      </div>

      {/* Recency Warning Banner (Phase 4) */}
      {timeline?.recencyWarning && (
        <div className="rounded-2xl bg-amber-950/40 border border-amber-700/60 p-5 shadow-lg relative overflow-hidden flex items-start gap-4">
          <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-300 shrink-0 mt-0.5">
            <History className="w-6 h-6 animate-pulse" />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase font-mono tracking-wider text-amber-400 font-bold">
                Temporal Warning: Resurfaced Old Story
              </span>
              {timeline.earliestReportDate && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-800/60">
                  Origin: {timeline.earliestReportDate}
                </span>
              )}
            </div>
            <p className="text-sm text-amber-200/90 leading-relaxed">
              {timeline.recencyWarning}
            </p>
          </div>
        </div>
      )}

      {/* Multimodal Advisories Banner (Phase 5) */}
      {result.processingWarnings && result.processingWarnings.length > 0 && (
        <div className="rounded-2xl bg-amber-950/40 border border-amber-700/60 p-4 shadow-lg flex items-start gap-3">
          <div className="p-2 rounded-lg bg-amber-500/20 text-amber-300 shrink-0 mt-0.5">
            <AlertCircle className="w-5 h-5 text-amber-400" />
          </div>
          <div className="space-y-1">
            <span className="text-xs uppercase font-mono tracking-wider text-amber-400 font-bold block">
              Media Processing Advisories & Limitations
            </span>
            <ul className="text-xs text-amber-200/90 space-y-1 list-disc list-inside">
              {result.processingWarnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Hero Verdict Banner */}
      <div className="rounded-2xl bg-slate-900/90 dark:bg-navy-900/95 border border-slate-800 dark:border-navy-750 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs uppercase font-mono tracking-wider text-cyan-400 font-semibold">
              Official Fact-Checking Assessment
            </span>
            <span className="text-xs text-slate-400 font-mono">
              ID: {result.id.slice(0, 16)}
            </span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pt-1">
            <div className="space-y-3 max-w-2xl">
              <div className="p-3 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800/80">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block mb-1">
                  Evaluated Subject / Claim:
                </span>
                <p className="text-sm sm:text-base font-medium text-slate-200">
                  &ldquo;{result.query}&rdquo;
                </p>
              </div>

              <div className="flex items-center gap-3">
                <VerdictBadge verdict={result.verdict} size="lg" />
              </div>
            </div>

            {/* Confidence Score Widget */}
            <div className="w-full md:w-72 shrink-0">
              <ConfidenceScore
                score={result.confidenceScore}
                explanation={result.confidenceExplanation}
                isDemo={result.isDemo}
              />
            </div>
          </div>

          {/* Executive Summary */}
          <div className="pt-4 border-t border-slate-800/80 dark:border-navy-800">
            <h3 className="text-xs uppercase tracking-wider font-semibold text-slate-400 mb-2 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-cyan-400" />
              Executive Summary
            </h3>
            <p className="text-sm text-slate-200 dark:text-slate-300 leading-relaxed">
              {result.summary}
            </p>
          </div>
        </div>
      </div>

      {/* Claim-by-Claim Evidence Verification Audit (Step 7) */}
      {result.claimVerifications && result.claimVerifications.length > 0 && (
        <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800 dark:border-navy-800">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-md bg-cyan-500/10 text-cyan-400">
                <ListChecks className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Claim-by-Claim Evidence Verification Audit</h3>
                <p className="text-xs text-slate-400">Individual statement extraction, relationship classification, and grounded explanations</p>
              </div>
            </div>

            {/* Claims Summary Metrics */}
            {result.claimsSummary && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 font-mono">
                  {result.claimsSummary.total_claims} Statements
                </span>
                {result.claimsSummary.supported_count > 0 && (
                  <span className="px-2.5 py-1 rounded-md bg-emerald-950/60 text-emerald-300 border border-emerald-800/60 font-mono">
                    {result.claimsSummary.supported_count} Supported
                  </span>
                )}
                {result.claimsSummary.misleading_count > 0 && (
                  <span className="px-2.5 py-1 rounded-md bg-amber-950/60 text-amber-300 border border-amber-800/60 font-mono">
                    {result.claimsSummary.misleading_count} Misleading
                  </span>
                )}
                {result.claimsSummary.contradicted_count > 0 && (
                  <span className="px-2.5 py-1 rounded-md bg-rose-950/60 text-rose-300 border border-rose-800/60 font-mono">
                    {result.claimsSummary.contradicted_count} Contradicted
                  </span>
                )}
                {result.claimsSummary.unverified_count > 0 && (
                  <span className="px-2.5 py-1 rounded-md bg-slate-800/80 text-slate-400 border border-slate-700/60 font-mono">
                    {result.claimsSummary.unverified_count} Unverified
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Evidence Assessment Score Meter */}
          {result.evidenceAssessmentScore !== undefined && result.evidenceAssessmentScore !== null && (
            <div className="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                  Deterministic Evidence Assessment Score: {result.evidenceAssessmentScore}/100
                </span>
                <span className="text-slate-400 block text-[11px]">
                  Methodology: Calibrated on independent corroboration count, institutional authority, and consensus. Absence of evidence is not treated as evidence of falsity.
                </span>
              </div>
              {result.evidenceStrengthLabel && (
                <span className="px-3 py-1 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-700/60 font-semibold text-xs shrink-0">
                  {result.evidenceStrengthLabel}
                </span>
              )}
            </div>
          )}

          {/* List of ClaimBreakdownCards */}
          <div className="space-y-3">
            {result.claimVerifications.map((claimVerif, cIdx) => (
              <ClaimBreakdownCard key={claimVerif.claim.claim_id || cIdx} claimVerification={claimVerif} index={cIdx} />
            ))}
          </div>
        </div>
      )}

      {/* Multimodal Media Metadata Card (Phase 5) */}
      {result.mediaMetadata && (
        <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800 dark:border-navy-800">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-md bg-cyan-500/10 text-cyan-400">
                {result.queryType === 'image' ? (
                  <ImageIcon className="w-4 h-4" />
                ) : result.queryType === 'video' ? (
                  <VideoIcon className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </div>
              <h3 className="text-sm font-semibold text-white">Media Forensic Provenance & Technical Metadata</h3>
            </div>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 font-mono">
              {result.mediaMetadata.fileType}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 block mb-0.5">File Name</span>
              <span className="text-xs font-mono text-slate-200 truncate block" title={result.mediaMetadata.filename}>
                {result.mediaMetadata.filename}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 block mb-0.5">Payload Size</span>
              <span className="text-xs font-mono text-cyan-400 font-bold">
                {result.mediaMetadata.fileSizeBytes < 1024 * 1024
                  ? `${(result.mediaMetadata.fileSizeBytes / 1024).toFixed(1)} KB`
                  : `${(result.mediaMetadata.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB`}
              </span>
            </div>
            {result.mediaMetadata.durationSeconds !== undefined && (
              <div className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80">
                <span className="text-[11px] text-slate-400 block mb-0.5">Duration</span>
                <span className="text-xs font-mono text-emerald-400 font-bold">
                  {result.mediaMetadata.durationSeconds.toFixed(1)}s
                </span>
              </div>
            )}
            {result.mediaMetadata.dimensions && (
              <div className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80">
                <span className="text-[11px] text-slate-400 block mb-0.5">Dimensions</span>
                <span className="text-xs font-mono text-teal-400 font-bold">
                  {result.mediaMetadata.dimensions}
                </span>
              </div>
            )}
            {result.mediaMetadata.sampledFramesCount !== undefined && (
              <div className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80">
                <span className="text-[11px] text-slate-400 block mb-0.5">Keyframes Sampled</span>
                <span className="text-xs font-mono text-indigo-400 font-bold">
                  {result.mediaMetadata.sampledFramesCount} frames
                </span>
              </div>
            )}
            {(result.mediaMetadata.ocrEngine || result.mediaMetadata.sttEngine) && (
              <div className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80">
                <span className="text-[11px] text-slate-400 block mb-0.5">Engine Pipeline</span>
                <span className="text-xs font-mono text-purple-400 font-bold">
                  {result.mediaMetadata.ocrEngine || result.mediaMetadata.sttEngine}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Extracted OCR Text Section (Phase 5) */}
      {result.extractedText && (
        <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-800 dark:border-navy-800">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-md bg-teal-500/10 text-teal-400">
                <Camera className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">Extracted On-Screen Text (OCR)</h3>
            </div>
            <button
              onClick={() => handleCopyText(result.extractedText!, 'ocr')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800 border border-slate-700 transition-colors cursor-pointer"
            >
              {copiedExtractedText ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedExtractedText ? 'Copied' : 'Copy Text'}</span>
            </button>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 font-mono text-xs text-slate-200 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
            {result.extractedText}
          </div>
          <p className="text-[11px] text-slate-400 italic">
            Text was extracted using optical character recognition. The extracted claim text was cross-referenced against authoritative news and fact-checking registries.
          </p>
        </div>
      )}

      {/* Speech Transcript Section (Phase 5) */}
      {result.transcript && (
        <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-800 dark:border-navy-800">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-md bg-indigo-500/10 text-indigo-400">
                <Mic className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">Spoken Audio Transcript (Speech-to-Text)</h3>
            </div>
            <button
              onClick={() => handleCopyText(result.transcript!, 'transcript')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800 border border-slate-700 transition-colors cursor-pointer"
            >
              {copiedTranscript ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedTranscript ? 'Copied' : 'Copy Transcript'}</span>
            </button>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 font-mono text-xs text-slate-200 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
            {result.transcript}
          </div>
          <p className="text-[11px] text-slate-400 italic">
            Audio dialogue was transcribed from the recording. Note that transcription indicates what was stated in the audio, but does not guarantee the truthfulness of the statement.
          </p>
        </div>
      )}

      {/* Timestamped Keyframe Findings (Phase 5) */}
      {result.timestampedFindings && result.timestampedFindings.length > 0 && (
        <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-800 dark:border-navy-800">
            <div className="p-1 rounded-md bg-cyan-500/10 text-cyan-400">
              <Film className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-white">Temporal Media Keyframe Observations</h3>
          </div>
          <div className="space-y-2">
            {result.timestampedFindings.map((finding, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 flex items-start gap-3 text-xs"
              >
                <span className="font-mono px-2 py-0.5 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 text-[11px] font-bold shrink-0">
                  {finding.timestampFormatted}
                </span>
                <div className="flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">
                      {finding.findingType.replace('_', ' ')}
                    </span>
                    {finding.confidence !== undefined && (
                      <span className="text-[10px] text-slate-500 font-mono">
                        {(finding.confidence * 100).toFixed(0)}% OCR conf
                      </span>
                    )}
                  </div>
                  <p className="text-slate-200 font-medium">{finding.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Visual Forensics & EXIF Signals (Phase 5) */}
      {result.visualForensics && result.visualForensics.length > 0 && (
        <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-800 dark:border-navy-800">
            <div className="p-1 rounded-md bg-purple-500/10 text-purple-400">
              <Camera className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-white">Visual Forensic Signals & Digital Metadata</h3>
          </div>
          <div className="space-y-2">
            {result.visualForensics.map((signal, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border text-xs space-y-1 ${
                  signal.isSuspicious
                    ? 'bg-amber-950/20 border-amber-800/50'
                    : 'bg-slate-950/40 border-slate-800/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-200">{signal.label}</span>
                  <span
                    className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded border ${
                      signal.isSuspicious
                        ? 'bg-amber-950/60 text-amber-300 border-amber-700/60'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {signal.signalType}
                  </span>
                </div>
                <p className="text-slate-400 leading-relaxed">{signal.description}</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-400 italic">
            Forensic metadata flags software tags and digital markers. Note: Visual editing signals do not automatically indicate factual misinformation.
          </p>
        </div>
      )}

      {/* Source Diversity and Independence Assessment (Phase 4) */}
      {diversity && (
        <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800 dark:border-navy-800">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-md bg-cyan-500/10 text-cyan-400">
                <Network className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">Source Diversity & Independence Analysis</h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-mono">Diversity Score:</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 font-mono font-bold">
                {Math.round(diversity.diversityScore * 100)}%
              </span>
            </div>
          </div>

          {/* Metric Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 block mb-0.5">Distinct Domains</span>
              <span className="text-xl font-bold font-mono text-cyan-400">{diversity.distinctPublishers}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 block mb-0.5">Independent Outlets</span>
              <span className="text-xl font-bold font-mono text-emerald-400">{diversity.independentSourcesCount}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 block mb-0.5">Primary Authorities</span>
              <span className="text-xl font-bold font-mono text-teal-400">{diversity.primarySourcesCount}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 block mb-0.5">Syndicated Copies</span>
              <span className="text-xl font-bold font-mono text-purple-400">{diversity.syndicatedSourcesCount}</span>
            </div>
          </div>

          {/* Diversity Evaluation Narrative */}
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-slate-950/30 p-3 rounded-xl border border-slate-800/60">
            {diversity.diversityEvaluation}
          </p>

          {/* Single Wire Warning */}
          {diversity.isSingleWireDependent && (
            <div className="p-3.5 rounded-xl bg-purple-950/30 border border-purple-800/50 flex items-start gap-2.5 text-xs text-purple-200">
              <Repeat className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold block text-purple-300 mb-0.5">Single-Wire Dependency Detected</span>
                Multiple reporting outlets republished identical wire copy from a single distribution source. Repeated reproduction has been discounted and not counted as independent corroboration.
              </div>
            </div>
          )}

          {/* Syndication Clusters List */}
          {diversity.syndicationClusters.length > 0 && (
            <div className="pt-2">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block mb-2">
                Identified Syndication Distribution Networks:
              </span>
              <div className="space-y-2">
                {diversity.syndicationClusters.map((cluster, cIdx) => (
                  <div key={cIdx} className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <span className="font-semibold text-slate-200">
                        Canonical Origin: <span className="text-cyan-400">{cluster.canonicalSource}</span>
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-purple-950/60 text-purple-300 border border-purple-800/60 font-mono">
                        {cluster.syndicatedCopiesCount} Republished Copies
                      </span>
                    </div>
                    <p className="text-slate-400 italic mb-2">&ldquo;{cluster.originalHeadline}&rdquo;</p>
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] text-slate-500 font-mono">Outlets:</span>
                      {cluster.outlets.map((outlet, oIdx) => (
                        <span key={oIdx} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                          {outlet}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Chronological Reporting Timeline (Phase 4) */}
      {timeline && timeline.chronologicalTimeline.length > 0 && (
        <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800 dark:border-navy-800">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-md bg-cyan-500/10 text-cyan-400">
                <Calendar className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">Chronological Reporting Timeline</h3>
            </div>
            {timeline.earliestReportDate && timeline.latestReportDate && (
              <span className="text-xs text-slate-400 font-mono">
                Span: {timeline.earliestReportDate} → {timeline.latestReportDate}
              </span>
            )}
          </div>

          <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800 dark:before:bg-navy-800">
            {timeline.chronologicalTimeline.map((item, idx) => {
              const isFactCheck = item.eventType.includes('Fact Check');
              const isOriginal = item.eventType.includes('Original');
              const isOfficial = item.eventType.includes('Official');

              return (
                <div key={idx} className="relative group">
                  {/* Timeline bullet dot */}
                  <div
                    className={`absolute -left-6 top-1.5 w-4 h-4 rounded-full border-2 border-slate-950 flex items-center justify-center ${
                      isFactCheck
                        ? 'bg-rose-500 ring-2 ring-rose-500/20'
                        : isOriginal
                        ? 'bg-amber-500 ring-2 ring-amber-500/20'
                        : isOfficial
                        ? 'bg-teal-500 ring-2 ring-teal-500/20'
                        : 'bg-cyan-500 ring-2 ring-cyan-500/20'
                    }`}
                  />

                  <div className="p-3.5 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80 space-y-1.5 transition-all hover:border-slate-700">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-300">{item.date}</span>
                        <span className="text-[11px] text-cyan-400 font-medium">({item.sourceName})</span>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-md font-mono uppercase tracking-wider border ${
                          isFactCheck
                            ? 'bg-rose-950/40 text-rose-300 border-rose-800/60'
                            : isOriginal
                            ? 'bg-amber-950/40 text-amber-300 border-amber-800/60'
                            : isOfficial
                            ? 'bg-teal-950/40 text-teal-300 border-teal-800/60'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {item.eventType}
                      </span>
                    </div>

                    <h4 className="text-xs sm:text-sm font-semibold text-slate-200">{item.headline}</h4>
                    <p className="text-[11px] text-slate-400">{item.significance}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cross-Source Contradictions Panel (Phase 4) */}
      {contradictions.length > 0 && (
        <div className="rounded-2xl bg-rose-950/20 border border-rose-800/50 p-6 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-rose-900/40">
            <div className="p-1 rounded-md bg-rose-500/20 text-rose-400">
              <Scale className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-rose-200">Cross-Source Reporting Contradictions</h3>
          </div>

          <div className="space-y-3">
            {contradictions.map((con, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-slate-950/60 border border-rose-900/40 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-rose-400 font-bold uppercase font-mono tracking-wider text-[11px]">
                    Conflict Type: {con.detailType}
                  </span>
                  <span className="text-slate-400 font-mono text-[11px]">Topic: {con.topic}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                    <span className="text-slate-400 font-bold block mb-1">Source A: {con.sourceA}</span>
                    <p className="text-slate-200 italic">&ldquo;{con.claimA}&rdquo;</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                    <span className="text-slate-400 font-bold block mb-1">Source B: {con.sourceB}</span>
                    <p className="text-slate-200 italic">&ldquo;{con.claimB}&rdquo;</p>
                  </div>
                </div>

                <p className="text-slate-300 pt-1 border-t border-slate-800/80 leading-relaxed">
                  <span className="text-rose-400 font-semibold">Analytical Assessment: </span>
                  {con.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Key Findings & Analytical Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Key Findings Card */}
        <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <div className="p-1 rounded-md bg-cyan-500/10 text-cyan-400">
              <Lightbulb className="w-4 h-4" />
            </div>
            Key Analytical Findings
          </h3>
          <ul className="space-y-2.5 pt-1">
            {result.keyFindings.map((finding, idx) => (
              <li key={idx} className="text-xs sm:text-sm text-slate-300 flex items-start gap-2.5 leading-relaxed">
                <span className="text-cyan-400 font-bold mt-0.5">•</span>
                <span>{finding}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Missing Context & Caveats */}
        <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <div className="p-1 rounded-md bg-amber-500/10 text-amber-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
            Missing Context & Limitations
          </h3>
          <ul className="space-y-2.5 pt-1">
            {result.missingContext.map((item, idx) => (
              <li key={idx} className="text-xs sm:text-sm text-slate-300 flex items-start gap-2.5 leading-relaxed">
                <span className="text-amber-400 font-bold mt-0.5">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Retrieved Evidence Panel */}
      <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6">
        <EvidencePanel
          supporting={result.supportingEvidence}
          contradicting={result.contradictingEvidence}
          contextual={result.contextualEvidence}
        />
      </div>

      {/* Recommended Next Steps */}
      <div className="rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 p-6 space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <div className="p-1 rounded-md bg-teal-500/10 text-teal-400">
            <ShieldAlert className="w-4 h-4" />
          </div>
          Recommended Actions for Readers
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {result.recommendedActions.map((action, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80 text-xs text-slate-300 flex items-start gap-2"
            >
              <span className="text-teal-400 font-mono font-bold">{idx + 1}.</span>
              <span>{action}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Analysis Metadata Footer */}
      <div className="rounded-xl bg-slate-950/60 dark:bg-navy-950/80 border border-slate-800/80 p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Retrieved: {new Date(result.submittedAt).toLocaleTimeString()} UTC</span>
          </div>
          {result.metadata.analysisDurationMs && (
            <div className="flex items-center gap-1.5">
              <span>Duration:</span>
              <span className="font-mono text-cyan-400">{result.metadata.analysisDurationMs}ms</span>
            </div>
          )}
          {result.metadata.sourcesCount && (
            <div className="flex items-center gap-1.5">
              <span>Sources audited:</span>
              <span className="font-mono text-cyan-400">{result.metadata.sourcesCount}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Database className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-mono text-[11px] text-slate-400">
            {result.metadata.engine || 'TruthLens Investigative Engine'}
          </span>
        </div>
      </div>
    </div>
  );
}

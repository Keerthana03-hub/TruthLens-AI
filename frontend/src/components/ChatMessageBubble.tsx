import { useState } from 'react';
import {
  User,
  Shield,
  FileText,
  Copy,
  Check,
  ChevronRight,
  AlertTriangle,
  RefreshCw,
  Edit3,
  ExternalLink,
} from 'lucide-react';
import type { ChatMessage, VerificationResult } from '../types';
import { VerdictBadge } from './VerdictBadge';
import { FilePreview } from './FilePreview';
import { UrlPreviewCard } from './UrlPreviewCard';

interface ChatMessageBubbleProps {
  message: ChatMessage;
  onViewReport?: (result: VerificationResult) => void;
  onRetry?: () => void;
  onRestoreToComposer?: (text: string) => void;
}

export function ChatMessageBubble({
  message,
  onViewReport,
  onRetry,
  onRestoreToComposer,
}: ChatMessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.sender === 'user';
  const res = message.verificationResult;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  // Collect top 2 evidence sources to display directly
  const allEvidence = res
    ? [
        ...(res.supportingEvidence || []),
        ...(res.contradictingEvidence || []),
        ...(res.contextualEvidence || []),
      ]
    : [];

  const seenSources = new Set<string>();
  const displayEvidence = allEvidence
    .filter((item) => {
      const key = `${item.sourceName}-${item.headline}`;
      if (seenSources.has(key)) return false;
      seenSources.add(key);
      return true;
    })
    .slice(0, 2);

  const simpleSummary = res?.summary || res?.verdictExplanation || '';

  const whyPoints =
    res?.keyFindings && res.keyFindings.length > 0
      ? res.keyFindings.slice(0, 2)
      : res?.verdictExplanation
      ? [res.verdictExplanation]
      : [];

  const whatToKnow =
    (res?.missingContext && res.missingContext.length > 0 && res.missingContext[0]) ||
    res?.timelineAnalysis?.recencyWarning ||
    (res?.omittedContext && res.omittedContext.length > 0 && res.omittedContext[0]) ||
    (res?.confidenceExplanation ? res.confidenceExplanation.split('. ')[0] + '.' : '') ||
    'Verify critical claims across institutional repositories and accredited reporting.';

  return (
    <div
      className={`flex gap-3 sm:gap-4 py-3 sm:py-4 ${
        isUser ? 'justify-end' : 'justify-start'
      } animate-in fade-in duration-200`}
    >
      {/* Bot Avatar */}
      {!isUser && (
        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-600 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-cyan-500/10">
          <Shield className="w-4 h-4" />
        </div>
      )}

      {/* Message Content Container */}
      <div
        className={`flex flex-col space-y-1.5 max-w-[92%] sm:max-w-2xl ${
          isUser ? 'items-end' : 'items-start'
        }`}
      >
        {/* Author & Timestamp */}
        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 px-1">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            {isUser ? 'You' : 'TruthLens Fact-Check Engine'}
          </span>
          <span>•</span>
          <span className="font-mono">{message.timestamp}</span>
        </div>

        {/* Message Bubble Body */}
        <div
          className={`rounded-2xl p-4 sm:p-5 text-sm leading-relaxed transition-colors ${
            isUser
              ? 'bg-cyan-600 text-white dark:bg-cyan-600/25 dark:text-slate-100 border border-cyan-500/30 rounded-tr-sm shadow-sm'
              : 'bg-white dark:bg-navy-900/90 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-navy-750 rounded-tl-sm shadow-sm dark:shadow-lg'
          }`}
        >
          {/* Main Message Text */}
          <p className="whitespace-pre-wrap selection:bg-cyan-500/30 font-normal">
            {message.text}
          </p>

          {/* Attached Media Previews */}
          {message.attachedMedia && message.attachedMedia.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800/60">
              {message.attachedMedia.map((media) => (
                <FilePreview
                  key={media.id}
                  media={{
                    id: media.id,
                    name: media.name,
                    mediaType: media.mediaType,
                    sizeFormatted: media.sizeFormatted,
                    file: new File([], media.name),
                    previewUrl: media.previewUrl,
                  }}
                  onRemove={() => {}}
                />
              ))}
            </div>
          )}

          {/* Attached URL Preview */}
          {message.attachedUrl && (
            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800/60">
              <UrlPreviewCard url={message.attachedUrl} isValid={true} />
            </div>
          )}

          {/* Crisp, Structured Fact-Checking Response Card */}
          {res && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-navy-750 space-y-3.5">
              {/* 1. Verdict & Confidence Pill */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <VerdictBadge verdict={res.verdict} size="md" />
                <div className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-navy-700">
                  {res.confidenceScore !== null && res.confidenceScore !== undefined
                    ? `Confidence: ${res.confidenceScore}%`
                    : 'Confidence unavailable'}
                </div>
              </div>

              {/* 2. In simple words (1 sentence summary) */}
              {simpleSummary && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950/70 border border-slate-200 dark:border-navy-800 text-xs space-y-1">
                  <span className="font-bold text-slate-900 dark:text-slate-200 block text-[10px] uppercase tracking-wider">
                    In simple words:
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                    {simpleSummary}
                  </p>
                </div>
              )}

              {/* 3. Why? (1-2 concise bullet points) */}
              {whyPoints.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-navy-950/70 border border-slate-200 dark:border-navy-800 text-xs space-y-1.5">
                  <span className="font-bold text-slate-900 dark:text-slate-200 block text-[10px] uppercase tracking-wider">
                    Why?
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                    {whyPoints.map((point, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 4. Evidence (2 source cards directly visible) */}
              {displayEvidence.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-slate-900 dark:text-slate-200 block text-[10px] uppercase tracking-wider">
                    Evidence Sources:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {displayEvidence.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-navy-950/80 border border-slate-200 dark:border-navy-800 text-xs space-y-1.5 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span className="font-bold text-cyan-700 dark:text-cyan-400 truncate">
                            {item.sourceName}
                          </span>
                          {item.publishedDate && (
                            <span className="text-[10px] text-slate-400 font-mono shrink-0">
                              {item.publishedDate}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 text-[11px] line-clamp-2 leading-relaxed">
                          {item.excerpt || item.headline}
                        </p>
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] text-cyan-600 dark:text-cyan-400 hover:underline pt-0.5"
                          >
                            <span>View Source</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. What to know (1 sentence context or caveat) */}
              {whatToKnow && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-300 space-y-0.5">
                  <span className="font-bold block text-[10px] uppercase tracking-wider">
                    What to know:
                  </span>
                  <p className="leading-relaxed">{whatToKnow}</p>
                </div>
              )}

              {/* 6. Action Button: View Full Evidence Dossier */}
              {onViewReport && (
                <button
                  type="button"
                  onClick={() => onViewReport(res)}
                  className="w-full py-2 px-4 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-800 dark:text-cyan-300 border border-cyan-500/30 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer group"
                >
                  <FileText className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  <span>Inspect Complete Dossier & Breakdown</span>
                  <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              )}
            </div>
          )}

          {/* Friendly Error Display & Recovery Actions */}
          {message.error && (
            <div className="mt-3 p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs text-rose-300 space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{message.error}</span>
              </div>
              <div className="flex items-center gap-2 pt-1 border-t border-rose-900/40 justify-end">
                {onRestoreToComposer && (
                  <button
                    type="button"
                    onClick={() => onRestoreToComposer(message.text)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-medium cursor-pointer text-xs flex items-center gap-1.5 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit in Composer</span>
                  </button>
                )}
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="px-3 py-1 rounded-lg bg-rose-800 hover:bg-rose-700 text-white font-medium cursor-pointer text-xs flex items-center gap-1.5 transition-colors shadow-sm shadow-rose-900/50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry Investigation</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Copy / Message actions */}
        <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 px-1">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 transition-colors p-1 rounded cursor-pointer"
            title="Copy text"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* User Avatar */}
      {isUser && (
        <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 shrink-0 shadow-xs">
          <User className="w-4 h-4" />
        </div>
      )}
    </div>
  );
}

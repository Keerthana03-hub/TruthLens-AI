import { useState } from 'react';
import { ExternalLink, Copy, Check, ShieldCheck, Calendar, Globe, Repeat, Compass } from 'lucide-react';
import type { EvidenceItem } from '../types';

interface EvidenceCardProps {
  evidence: EvidenceItem;
}

export function EvidenceCard({ evidence }: EvidenceCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(evidence.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const typeConfig = {
    supporting: {
      label: 'Supporting Evidence',
      badge: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60',
    },
    contradicting: {
      label: 'Contradicting Evidence',
      badge: 'bg-rose-950/60 text-rose-300 border-rose-800/60',
    },
    contextual: {
      label: 'Contextual Baseline',
      badge: 'bg-sky-950/60 text-sky-300 border-sky-800/60',
    },
  }[evidence.evidenceType];

  return (
    <div className="rounded-xl bg-slate-900/80 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 p-4 transition-all duration-200 hover:border-slate-700 dark:hover:border-navy-600 shadow-sm">
      {/* Header with Source & Type */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="p-1 rounded-md bg-slate-800 dark:bg-navy-800 text-cyan-400">
            <Globe className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-200 dark:text-slate-100 tracking-tight">
            {evidence.sourceName}
          </span>
          <span className="text-[11px] font-mono text-slate-400">({evidence.sourceDomain})</span>

          {/* Source Type Badge */}
          {evidence.sourceType && (
            <span
              className={`text-[10px] px-2 py-0.5 rounded-md font-mono uppercase tracking-wider border ${
                evidence.sourceType === 'primary'
                  ? 'bg-emerald-950/40 text-emerald-300 border-emerald-800/60'
                  : evidence.sourceType === 'secondary'
                  ? 'bg-cyan-950/40 text-cyan-300 border-cyan-800/60'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700'
              }`}
            >
              {evidence.sourceType === 'primary' ? 'Primary Authority' : evidence.sourceType === 'secondary' ? 'Accredited News' : 'Aggregator'}
            </span>
          )}

          {/* Syndication Tag */}
          {evidence.isSyndicated && (
            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-purple-950/50 text-purple-300 border border-purple-800/60 font-mono">
              <Repeat className="w-2.5 h-2.5" />
              Syndicated Wire Pickup ({evidence.syndicatedFrom || 'wire'})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${typeConfig.badge}`}>
            {typeConfig.label}
          </span>
          <button
            onClick={handleCopyUrl}
            className="p-1 rounded hover:bg-slate-800 dark:hover:bg-navy-800 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            title="Copy source URL"
            aria-label="Copy source URL"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Article Headline */}
      <h4 className="text-sm font-semibold text-slate-100 dark:text-white leading-snug mb-2">
        <a
          href={evidence.url}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-cyan-400 transition-colors inline-flex items-center gap-1 group"
        >
          <span>{evidence.headline}</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 shrink-0 text-cyan-400" />
        </a>
      </h4>

      {/* Publication Date and Event Date */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mb-2.5">
        {evidence.publishedDate && (
          <div className="flex items-center gap-1">
            <Calendar className="w-3 h-3 text-slate-400" />
            <span>Published: {evidence.publishedDate}</span>
          </div>
        )}
        {evidence.recencyStatus === 'resurfaced_old_story' && (
          <span className="px-1.5 py-0.5 rounded bg-amber-950/50 text-amber-300 border border-amber-800/50 text-[10px] font-mono">
            Archival Record
          </span>
        )}
      </div>

      {/* Stance Explanation */}
      {evidence.stanceExplanation && (
        <div className="mb-2 p-2 rounded bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800 text-xs text-slate-300 flex items-start gap-1.5">
          <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
          <span>{evidence.stanceExplanation}</span>
        </div>
      )}

      {/* Excerpt Box - clearly identified as direct retrieved excerpt */}
      <div className="p-3 rounded-lg bg-slate-950/60 dark:bg-navy-950/70 border-l-2 border-cyan-500 text-xs text-slate-300 dark:text-slate-300 italic mb-3 leading-relaxed">
        &ldquo;{evidence.excerpt}&rdquo;
      </div>

      {/* Reliability Note */}
      {evidence.reliabilityNote && (
        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-400 pt-2 border-t border-slate-800/80 dark:border-navy-800">
          <ShieldCheck className="w-3.5 h-3.5 text-teal-400 shrink-0" />
          <span>{evidence.reliabilityNote}</span>
        </div>
      )}
    </div>
  );
}

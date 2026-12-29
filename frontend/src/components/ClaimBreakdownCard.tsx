import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  HelpCircle,
  Quote,
  MapPin,
  CheckCircle2,
  XCircle,
  Award,
  Layers,
} from 'lucide-react';
import type { ClaimVerification } from '../types';

interface ClaimBreakdownCardProps {
  claimVerification: ClaimVerification;
  index: number;
}

export function ClaimBreakdownCard({ claimVerification, index }: ClaimBreakdownCardProps) {
  const [isExpanded, setIsExpanded] = useState(index < 2);

  const {
    claim,
    verdict,
    verdict_label,
    evidence_strength,
    verdict_explanation,
    unresolved_questions,
    key_quote,
    quote_source_url,
    evidence_quality,
    supporting_evidence,
    contradicting_evidence,
  } = claimVerification;

  const getVerdictStyle = () => {
    switch (verdict) {
      case 'supported':
      case 'mostly_supported':
        return {
          bg: 'bg-emerald-950/30 border-emerald-800/40 text-emerald-300',
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          icon: CheckCircle2,
        };
      case 'misleading':
        return {
          bg: 'bg-amber-950/30 border-amber-800/40 text-amber-300',
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
          icon: AlertTriangle,
        };
      case 'contradicted':
        return {
          bg: 'bg-rose-950/30 border-rose-800/40 text-rose-300',
          badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
          icon: XCircle,
        };
      default:
        return {
          bg: 'bg-slate-900/40 border-slate-700/50 text-slate-300',
          badge: 'bg-slate-700/40 text-slate-300 border-slate-600/50',
          icon: HelpCircle,
        };
    }
  };

  const style = getVerdictStyle();
  const Icon = style.icon;

  const getStrengthBadge = (strength: string) => {
    if (strength === 'Strong') return 'bg-emerald-950/60 text-emerald-300 border-emerald-700/50';
    if (strength === 'Moderate') return 'bg-sky-950/60 text-sky-300 border-sky-700/50';
    if (strength === 'Weak') return 'bg-amber-950/60 text-amber-300 border-amber-700/50';
    return 'bg-slate-800 text-slate-400 border-slate-700';
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 backdrop-blur-sm overflow-hidden transition-all duration-200 hover:border-slate-700">
      {/* Header Bar */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="p-4 flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none hover:bg-slate-800/30 transition-colors"
      >
        <div className="flex items-start gap-3 flex-1 min-w-[280px]">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 shrink-0 mt-0.5">
            #{index + 1}
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style.badge}`}>
                <Icon className="w-3.5 h-3.5" />
                {verdict_label}
              </span>

              {claim.source_location && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 bg-slate-800/70 px-2 py-0.5 rounded-md border border-slate-700/60">
                  <MapPin className="w-3 h-3 text-cyan-400" />
                  {claim.source_location}
                </span>
              )}

              {claim.claim_type && claim.claim_type !== 'factual' && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-purple-950/50 text-purple-300 border border-purple-800/50 capitalize">
                  {claim.claim_type}
                </span>
              )}

              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${getStrengthBadge(evidence_strength)}`}>
                Evidence: {evidence_strength}
              </span>
            </div>

            <p className="text-sm font-medium text-slate-200 line-clamp-2 leading-relaxed">
              &ldquo;{claim.claim_text}&rdquo;
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label={isExpanded ? 'Collapse claim' : 'Expand claim'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expanded Verification Details */}
      {isExpanded && (
        <div className="px-5 pb-5 pt-1 space-y-4 border-t border-slate-800/80 bg-slate-950/40">
          {/* Grounded AI Explanation */}
          <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Grounded Evidence Synthesis</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {verdict_explanation}
            </p>
          </div>

          {/* Key Quote Callout (if available) */}
          {key_quote && (
            <div className="p-3 rounded-lg bg-slate-900/60 border-l-2 border-l-cyan-500 border-y border-r border-slate-800 text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 text-slate-400 font-medium">
                <Quote className="w-3.5 h-3.5 text-cyan-400" />
                <span>Primary Documented Excerpt:</span>
              </div>
              <blockquote className="italic text-slate-200 pl-2">
                &ldquo;{key_quote}&rdquo;
              </blockquote>
              {quote_source_url && (
                <div className="pt-1">
                  <a
                    href={quote_source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 hover:underline"
                  >
                    <span>Inspect verified primary source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Evidence Quality Assessment Matrix */}
          {evidence_quality && (
            <div className="p-3.5 rounded-lg bg-slate-900/50 border border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  <span>Evidence Quality Assessment</span>
                </span>
                <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  {evidence_quality.overall_quality}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                  <span className="block text-[10px] uppercase font-semibold text-slate-400">Authority</span>
                  <span className="font-medium text-slate-200 truncate block" title={evidence_quality.authority_tier}>
                    {evidence_quality.authority_tier}
                  </span>
                </div>

                <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                  <span className="block text-[10px] uppercase font-semibold text-slate-400">Directness</span>
                  <span className="font-medium text-slate-200 truncate block" title={evidence_quality.directness}>
                    {evidence_quality.directness}
                  </span>
                </div>

                <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                  <span className="block text-[10px] uppercase font-semibold text-slate-400">Independence</span>
                  <span className="font-medium text-slate-200 truncate block" title={evidence_quality.independence}>
                    {evidence_quality.independence}
                  </span>
                </div>

                <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                  <span className="block text-[10px] uppercase font-semibold text-slate-400">Consensus</span>
                  <span className="font-medium text-slate-200 truncate block" title={evidence_quality.consensus}>
                    {evidence_quality.consensus}
                  </span>
                </div>
              </div>

              {evidence_quality.quality_notes && evidence_quality.quality_notes.length > 0 && (
                <ul className="text-xs text-slate-400 space-y-1 list-disc list-inside pt-1">
                  {evidence_quality.quality_notes.map((note, nIdx) => (
                    <li key={nIdx}>{note}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Unresolved Questions */}
          {unresolved_questions && unresolved_questions.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-950/20 border border-amber-900/30 text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Unresolved Questions & Investigative Gaps</span>
              </div>
              <ul className="list-disc list-inside text-amber-200/90 space-y-1">
                {unresolved_questions.map((q, qIdx) => (
                  <li key={qIdx}>{q}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Associated Supporting / Contradicting Excerpt Pills */}
          {(supporting_evidence.length > 0 || contradicting_evidence.length > 0) && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>Corroborating Sources ({supporting_evidence.length + contradicting_evidence.length})</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {contradicting_evidence.map((ev, eIdx) => (
                  <div key={eIdx} className="p-2.5 rounded-lg bg-rose-950/20 border border-rose-900/40 text-xs space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-rose-300">{ev.sourceName}</span>
                      <span className="text-[10px] text-rose-400 font-bold uppercase">Refutes</span>
                    </div>
                    <p className="text-slate-300 text-[11px] line-clamp-2">&ldquo;{ev.excerpt}&rdquo;</p>
                    {ev.url && (
                      <a href={ev.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[10px] text-rose-400 hover:underline">
                        <span>Original link</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                ))}

                {supporting_evidence.map((ev, eIdx) => (
                  <div key={eIdx} className="p-2.5 rounded-lg bg-emerald-950/20 border border-emerald-900/40 text-xs space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-emerald-300">{ev.sourceName}</span>
                      <span className="text-[10px] text-emerald-400 font-bold uppercase">Corroborates</span>
                    </div>
                    <p className="text-slate-300 text-[11px] line-clamp-2">&ldquo;{ev.excerpt}&rdquo;</p>
                    {ev.url && (
                      <a href={ev.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[10px] text-emerald-400 hover:underline">
                        <span>Original link</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

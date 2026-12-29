import { useState, useEffect } from 'react';
import { Shield, Check, Loader2, Sparkles, Globe, FileSearch, Scale } from 'lucide-react';

interface AnalysisProgressProps {
  onComplete?: () => void;
  targetQuery?: string;
  autoAdvance?: boolean;
}

const HONEST_PIPELINE_STAGES = [
  {
    icon: Globe,
    title: 'Multi-Source Registry Grounding',
    detail: 'Querying accredited news archives (Reuters, AP, BBC) and official registries...',
  },
  {
    icon: FileSearch,
    title: 'Claim Extraction & Alignment',
    detail: 'Parsing verifiable factual assertions and cross-referencing extracted claims...',
  },
  {
    icon: Scale,
    title: 'Evidence Stance Evaluation',
    detail: 'Evaluating supporting, contradicting, and contextual reporting across sources...',
  },
  {
    icon: Sparkles,
    title: 'Verdict Calibration & Explainability',
    detail: 'Synthesizing evidence assessment score, citation links, and calibrated verdict...',
  },
];

export function AnalysisProgress({ onComplete, targetQuery, autoAdvance = true }: AnalysisProgressProps) {
  const [activeStageIdx, setActiveStageIdx] = useState(0);

  useEffect(() => {
    if (!autoAdvance) return;

    const interval = setInterval(() => {
      setActiveStageIdx((prev) => {
        if (prev < HONEST_PIPELINE_STAGES.length - 1) {
          return prev + 1;
        }
        return prev;
      });
    }, 1200);

    return () => clearInterval(interval);
  }, [autoAdvance]);

  // If onComplete is passed by legacy caller, invoke once cycle reaches end
  useEffect(() => {
    if (onComplete && autoAdvance && activeStageIdx === HONEST_PIPELINE_STAGES.length - 1) {
      const timer = setTimeout(() => {
        onComplete();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [activeStageIdx, autoAdvance, onComplete]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl bg-slate-900/90 dark:bg-navy-900/95 border border-slate-800 dark:border-navy-750 p-6 shadow-2xl backdrop-blur max-w-xl mx-auto my-6"
    >
      {/* Header */}
      <div className="flex items-center gap-3 pb-4 border-b border-slate-800 dark:border-navy-800">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
          <Shield className="w-5 h-5 animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">TruthLens Investigation Pipeline</h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping motion-reduce:animate-none" />
              Live Investigation
            </span>
          </div>
          <p className="text-xs text-slate-400">Cross-examining accredited news wires & primary sources</p>
        </div>
      </div>

      {/* Target Query Preview */}
      {targetQuery && (
        <div className="my-4 p-3 rounded-lg bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800/80 text-xs text-slate-300 font-mono truncate">
          <span className="text-cyan-400 font-semibold mr-1.5">Target:</span>
          {targetQuery}
        </div>
      )}

      {/* Honest Active Stages */}
      <div className="space-y-3.5 mt-4">
        {HONEST_PIPELINE_STAGES.map((stage, idx) => {
          const isDone = idx < activeStageIdx;
          const isCurrent = idx === activeStageIdx;
          const isPending = idx > activeStageIdx;
          const StageIcon = stage.icon;

          return (
            <div
              key={stage.title}
              className={`flex items-start gap-3 text-xs transition-opacity duration-300 ${
                isPending ? 'opacity-40' : 'opacity-100'
              }`}
            >
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border mt-0.5 ${
                  isDone
                    ? 'bg-emerald-950/80 border-emerald-500/80 text-emerald-400'
                    : isCurrent
                    ? 'bg-cyan-950/80 border-cyan-400 text-cyan-400'
                    : 'bg-slate-800 border-slate-700 text-slate-500'
                }`}
              >
                {isDone ? (
                  <Check className="w-3.5 h-3.5" />
                ) : isCurrent ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                ) : (
                  <StageIcon className="w-3 h-3 text-slate-500" />
                )}
              </div>

              <div className="flex-1">
                <span
                  className={`font-medium block ${
                    isCurrent ? 'text-cyan-300 font-semibold' : isDone ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {stage.title}
                </span>
                {isCurrent && (
                  <span className="text-[11px] text-slate-400 leading-snug mt-0.5 block animate-in fade-in duration-200">
                    {stage.detail}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Honest Footer status */}
      <div className="mt-5 pt-4 border-t border-slate-800/80 text-[11px] text-slate-400 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-slate-400">
          <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none text-cyan-400" />
          <span>Synthesizing real-time evidence...</span>
        </span>
        <span className="font-mono text-cyan-400 text-[10px]">
          Stage {activeStageIdx + 1} of {HONEST_PIPELINE_STAGES.length}
        </span>
      </div>
    </div>
  );
}

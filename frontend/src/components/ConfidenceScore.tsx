import { Info } from 'lucide-react';

interface ConfidenceScoreProps {
  score: number | null;
  explanation?: string;
  isDemo?: boolean;
}

export function ConfidenceScore({ score, explanation, isDemo = false }: ConfidenceScoreProps) {
  const hasScore = score !== null && typeof score === 'number';

  // Determine color accents based on score ranges
  const getScoreColor = (val: number) => {
    if (val >= 80) return 'text-cyan-400 stroke-cyan-400';
    if (val >= 60) return 'text-teal-400 stroke-teal-400';
    if (val >= 40) return 'text-amber-400 stroke-amber-400';
    return 'text-rose-400 stroke-rose-400';
  };

  const getProgressBg = (val: number) => {
    if (val >= 80) return 'bg-cyan-500';
    if (val >= 60) return 'bg-teal-500';
    if (val >= 40) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  return (
    <div className="rounded-xl p-4 bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            System Confidence Score
          </span>
          {isDemo && (
            <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-sky-950/60 text-sky-300 border border-sky-800/60">
              Demo
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 text-[11px] text-slate-400">
          <Info className="w-3.5 h-3.5 text-cyan-400" />
          <span>Certainty Index</span>
        </div>
      </div>

      {hasScore ? (
        <div className="space-y-3">
          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-1.5">
              <span className={`text-3xl font-extrabold tracking-tight font-mono ${getScoreColor(score)}`}>
                {score}
              </span>
              <span className="text-xs text-slate-400">/ 100</span>
            </div>
            <span className="text-xs font-medium text-slate-300">
              {score >= 85
                ? 'High Corroboration'
                : score >= 65
                ? 'Moderate Corroboration'
                : 'Limited Evidence Base'}
            </span>
          </div>

          {/* Progress Bar with accessible ARIA */}
          <div
            className="w-full bg-slate-800 dark:bg-navy-800 rounded-full h-2 overflow-hidden"
            role="progressbar"
            aria-valuenow={score}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Confidence score: ${score} out of 100`}
          >
            <div
              className={`h-full rounded-full transition-all duration-700 ease-out ${getProgressBg(score)}`}
              style={{ width: `${Math.min(Math.max(score, 0), 100)}%` }}
            />
          </div>

          <div className="p-2.5 rounded-lg bg-slate-950/40 dark:bg-navy-950/60 border border-slate-800/80 text-xs text-slate-300 leading-relaxed">
            <p className="text-slate-400 text-[11px] mb-1 font-medium text-cyan-400">
              Methodology note:
            </p>
            {explanation ||
              'Confidence score reflects the system’s certainty in the completeness of retrieved evidence, distinguishing analytical rigor from the truth-value of the claim itself.'}
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-lg bg-slate-800/40 dark:bg-navy-800/40 border border-dashed border-slate-700 text-center space-y-1.5">
          <div className="text-sm font-semibold text-slate-300">Not enough evidence to score</div>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Available data pool lacks verifiable references to compute a mathematically sound confidence index.
          </p>
        </div>
      )}
    </div>
  );
}

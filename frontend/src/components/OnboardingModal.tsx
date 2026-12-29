import { useState, useEffect, useRef } from 'react';
import {
  Shield,
  X,
  ChevronRight,
  ChevronLeft,
  FileText,
  Link as LinkIcon,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  BookOpen,
} from 'lucide-react';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function OnboardingModal({ isOpen, onClose }: OnboardingModalProps) {
  const [activeStep, setActiveStep] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(true);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, dontShowAgain]);

  if (!isOpen) return null;

  const handleDismiss = () => {
    if (dontShowAgain) {
      localStorage.setItem('truthlens-onboarding-dismissed', 'true');
    }
    onClose();
  };

  const steps = [
    {
      id: 'welcome',
      title: 'Welcome to TruthLens AI',
      subtitle: 'AI-Powered Misinformation Verification Platform',
      badge: 'Platform Overview',
      content: (
        <div className="space-y-4 text-xs sm:text-sm text-slate-300">
          <p className="leading-relaxed">
            <strong className="text-white font-semibold">TruthLens AI</strong> is an explainable forensic verification tool designed to evaluate claims, news reports, and multimedia content against accredited, verifiable news archives.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold text-xs">
                1
              </div>
              <h4 className="font-semibold text-white text-xs">Multi-Source Grounding</h4>
              <p className="text-[11px] text-slate-400">Claims cross-examined with accredited news wires (AP, Reuters, BBC).</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-bold text-xs">
                2
              </div>
              <h4 className="font-semibold text-white text-xs">Claim Explainability</h4>
              <p className="text-[11px] text-slate-400">Individual claim segmentation showing supporting and refuting evidence.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center font-bold text-xs">
                3
              </div>
              <h4 className="font-semibold text-white text-xs">Calibrated Verdicts</h4>
              <p className="text-[11px] text-slate-400">Strict evidence calibration with transparent confidence metrics.</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'inputs',
      title: 'Investigation Formats',
      subtitle: 'What you can investigate with TruthLens',
      badge: 'Supported Inputs',
      content: (
        <div className="space-y-3 text-xs sm:text-sm text-slate-300">
          <p className="leading-relaxed">
            TruthLens AI accepts multiple query modalities across text, web links, and multimedia files:
          </p>
          <div className="space-y-2.5">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800">
              <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 shrink-0 mt-0.5">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-white font-medium block text-xs">Text Claims & Statements</strong>
                <span className="text-[11px] text-slate-400">
                  Paste suspicious viral text, headlines, or quotes. Use <span className="text-cyan-400 font-mono">Review Claims</span> to segment multiple assertions.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800">
              <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 shrink-0 mt-0.5">
                <LinkIcon className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-white font-medium block text-xs">Article & News URLs</strong>
                <span className="text-[11px] text-slate-400">
                  Input web article URLs to extract primary claims and cross-reference assertions against external registries.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800">
              <div className="p-2 rounded-lg bg-purple-500/10 text-purple-400 shrink-0 mt-0.5">
                <ImageIcon className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-white font-medium block text-xs">Multimodal Media (Images, Video, Audio)</strong>
                <span className="text-[11px] text-slate-400">
                  Upload images (OCR text & reverse search), audio recordings (speech-to-text transcript), or video files (keyframe extraction).
                </span>
              </div>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'verdicts',
      title: 'Interpreting Verdicts',
      subtitle: 'Understand system conclusions and evidence ratings',
      badge: 'Verdicts & Calibration',
      content: (
        <div className="space-y-3 text-xs sm:text-sm text-slate-300">
          <p className="leading-relaxed">
            Every analysis produces a calibrated verdict badge and confidence score based on retrieved evidence:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-lg bg-emerald-950/50 border border-emerald-700/60 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-emerald-300 block">Supported</span>
                <span className="text-[11px] text-slate-300">Corroborated by accredited news wires and verified sources.</span>
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-950/50 border border-amber-700/60 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-amber-300 block">Misleading / Context Missing</span>
                <span className="text-[11px] text-slate-300">True facts mixed with omissions or out-of-context framing.</span>
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-700/60 flex items-start gap-2">
              <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-rose-300 block">Contradicted / Fabricated</span>
                <span className="text-[11px] text-slate-300">Directly refuted by accredited registries or official data.</span>
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-700 flex items-start gap-2">
              <HelpCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-300 block">Insufficient Evidence</span>
                <span className="text-[11px] text-slate-400">No conclusive reporting found in indexed registries.</span>
              </div>
            </div>
          </div>

          {/* Critical Caution Box */}
          <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-800/60 text-amber-200/90 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <strong className="text-amber-300 font-semibold block">Important Epistemic Distinction:</strong>
              <span>
                <strong>&ldquo;Insufficient Evidence&rdquo; does NOT mean a claim is false.</strong> It means available news databases do not currently contain reliable documentation to confirm or refute it. Exercise personal discretion before sharing.
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'bestpractices',
      title: 'Responsible Verification',
      subtitle: 'How to use TruthLens findings responsibly',
      badge: 'Best Practices',
      content: (
        <div className="space-y-3.5 text-xs sm:text-sm text-slate-300">
          <p className="leading-relaxed">
            TruthLens AI is an investigative research assistant, not an absolute arbiter of truth. Follow these guidelines:
          </p>
          <ul className="space-y-2 text-xs">
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0 mt-1.5" />
              <span><strong className="text-white">Inspect Source Citations:</strong> Click on cited URLs in the evidence cards to inspect the original reporting and publish dates.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0 mt-1.5" />
              <span><strong className="text-white">Check Recency & Timeline:</strong> Distinguish newly developing breaking stories from recycled or out-of-date media.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0 mt-1.5" />
              <span><strong className="text-white">Export & Share Reports:</strong> Generate verified PDF dossiers or export structured JSON for documentation and archival use.</span>
            </li>
          </ul>

          <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-800/50 text-cyan-200 text-xs flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>You can reopen this guide anytime from the top navigation bar or Platform Settings.</span>
          </div>
        </div>
      ),
    },
  ];

  const currentStep = steps[activeStep];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-modal-title"
    >
      <div
        ref={modalRef}
        className="w-full max-w-xl rounded-2xl bg-slate-900 dark:bg-navy-900 border border-slate-800 dark:border-navy-750 p-6 shadow-2xl relative space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-800 dark:border-navy-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 text-white shadow-md shadow-cyan-500/20">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/60">
                  {currentStep.badge}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {activeStep + 1} of {steps.length}
                </span>
              </div>
              <h2 id="onboarding-modal-title" className="text-base sm:text-lg font-bold text-white mt-0.5">
                {currentStep.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 dark:hover:bg-navy-800 transition-colors cursor-pointer"
            aria-label="Close onboarding guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator Progress Bar */}
        <div className="flex items-center gap-1.5">
          {steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveStep(idx)}
              className={`h-1.5 flex-1 rounded-full transition-all cursor-pointer ${
                idx === activeStep
                  ? 'bg-cyan-400'
                  : idx < activeStep
                  ? 'bg-cyan-700/60'
                  : 'bg-slate-800 dark:bg-navy-800'
              }`}
              aria-label={`Jump to step ${idx + 1}: ${s.title}`}
            />
          ))}
        </div>

        {/* Dynamic Body Content */}
        <div className="min-h-[220px]">{currentStep.content}</div>

        {/* Footer Controls */}
        <div className="pt-3 border-t border-slate-800 dark:border-navy-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="rounded bg-slate-950 border-slate-700 text-cyan-500 focus:ring-cyan-500/20"
            />
            <span>Don&apos;t show on future visits</span>
          </label>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {activeStep > 0 && (
              <button
                type="button"
                onClick={() => setActiveStep((prev) => prev - 1)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 dark:hover:bg-navy-800 border border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
            )}

            {activeStep < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setActiveStep((prev) => prev + 1)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 transition-all shadow-md shadow-cyan-600/20 flex items-center gap-1 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDismiss}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 transition-all shadow-md shadow-emerald-600/20 flex items-center gap-1 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Start Investigating</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

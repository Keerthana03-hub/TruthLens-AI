import { Shield, Sparkles, AlertCircle, FileSearch, Globe } from 'lucide-react';
import type { VerificationResult } from '../types';
import { SAMPLE_REPORTS } from '../data/demoData';

interface WelcomeScreenProps {
  onSelectPrompt: (promptText: string) => void;
  onInspectSampleReport: (report: VerificationResult) => void;
}

export function WelcomeScreen({ onSelectPrompt, onInspectSampleReport }: WelcomeScreenProps) {
  const examplePrompts = [
    {
      title: 'Breaking news verification',
      prompt: 'Is this breaking news story regarding power outages accurate?',
      icon: Globe,
      desc: 'Corroborate wire reports with official electrical grid advisories.',
    },
    {
      title: 'Viral social media claim',
      prompt: 'Verify this viral claim that a solar storm will disable the internet for months.',
      icon: AlertCircle,
      desc: 'Cross-reference viral clips with accredited space science agencies.',
    },
    {
      title: 'Suspicious article URL',
      prompt: 'Check whether this medical breakthrough article URL is misleading: https://example.com/breakthrough',
      icon: FileSearch,
      desc: 'Inspect domain reputation, WHOIS age, and clinical registries.',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto py-8 sm:py-12 space-y-8 text-center animate-in fade-in duration-300">
      {/* Investigative Badge */}
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-50 dark:bg-navy-800 text-cyan-700 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-800/60 text-xs font-semibold shadow-xs">
        <Shield className="w-3.5 h-3.5" />
        <span>TruthLens AI Forensic Misinformation Lab</span>
      </div>

      {/* Main Hero Typography */}
      <div className="space-y-3">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
          Question what you see.{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-600 to-indigo-600 dark:from-cyan-400 dark:to-indigo-400">
            Verify what you share.
          </span>
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
          TruthLens AI empowers researchers, journalists, and everyday citizens to cross-examine viral claims, detect manipulated media, and inspect dubious news sources in real time.
        </p>
      </div>

      {/* Example Prompts Grid */}
      <div className="space-y-3 pt-2 text-left">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block px-1">
          Select an investigation template to begin
        </span>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {examplePrompts.map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectPrompt(item.prompt)}
                className="p-4 rounded-xl bg-white dark:bg-navy-900/80 hover:bg-slate-50 dark:hover:bg-navy-850 border border-slate-200 dark:border-navy-750 hover:border-cyan-500/40 transition-all text-left group cursor-pointer shadow-xs hover:shadow-cyan-500/5 flex flex-col justify-between"
              >
                <div>
                  <div className="p-2 w-fit rounded-lg bg-cyan-50 dark:bg-navy-800 text-cyan-600 dark:text-cyan-400 mb-2.5 group-hover:scale-105 transition-transform">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-200 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors mb-1">
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <div className="mt-3 text-[10px] text-cyan-600 dark:text-cyan-400/80 group-hover:text-cyan-500 dark:group-hover:text-cyan-400 font-mono">
                  › Load query
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sample Dossiers Preview Strip */}
      <div className="p-4 rounded-2xl bg-slate-100/70 dark:bg-navy-900/50 border border-slate-200 dark:border-navy-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
        <div>
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            Explore Pre-loaded Forensic Reports
          </span>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Review completed investigative dossiers to evaluate evidence scoring methodology.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onInspectSampleReport(SAMPLE_REPORTS['demo-solar-storm'])}
            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shadow-2xs"
          >
            Solar Storm (Misleading)
          </button>
          <button
            type="button"
            onClick={() => onInspectSampleReport(SAMPLE_REPORTS['demo-url-investigation'])}
            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shadow-2xs"
          >
            Fake URL (Contradicted)
          </button>
          <button
            type="button"
            onClick={() => onInspectSampleReport(SAMPLE_REPORTS['demo-insufficient-evidence'])}
            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shadow-2xs"
          >
            Rumor (Unverified)
          </button>
        </div>
      </div>
    </div>
  );
}

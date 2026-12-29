import { Shield, Scale, Eye, Search, Lock } from 'lucide-react';

export function AboutView() {
  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12 animate-in fade-in duration-300">
      {/* Header */}
      <div className="text-center space-y-3 pb-6 border-b border-slate-800 dark:border-navy-750">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/60 text-cyan-400 border border-cyan-800/60 text-xs font-semibold">
          <Shield className="w-3.5 h-3.5" />
          <span>Investigative Methodology & Standards</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          About TruthLens AI
        </h1>
        <p className="text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
          An open, rigorous forensic intelligence platform created to combat algorithmic misinformation and protect public discourse.
        </p>
      </div>

      {/* Problem Statement Box */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 to-navy-900 border border-cyan-500/30 shadow-xl space-y-2">
        <span className="text-xs font-mono uppercase tracking-wider text-cyan-400 font-semibold block">
          Core Problem Statement
        </span>
        <blockquote className="text-base sm:text-lg text-slate-100 font-medium italic">
          &ldquo;How might we help users quickly identify fake news and misinformation shared through social media platforms?&rdquo;
        </blockquote>
        <p className="text-xs text-slate-400 leading-relaxed pt-2">
          Social media algorithms accelerate outrage-inducing falsehoods up to six times faster than factual corrections. TruthLens AI provides verifiable, multi-source evidence synthesis directly to users before viral misinformation spreads unchecked.
        </p>
      </div>

      {/* Core Verification Pillars */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-white">Our 4-Pillar Verification Architecture</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
              <Search className="w-4 h-4" />
              <span>Multi-Source Registry Grounding</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              We never rely on single LLM hallucinations. Claims are cross-referenced with accredited news wires (Reuters, AP, AFP) and verified fact-checking registries (Snopes, PolitiFact, FullFact).
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-teal-400 font-semibold text-sm">
              <Scale className="w-4 h-4" />
              <span>Neutral Confidence Calibration</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Confidence scores express the completeness and consistency of available evidence, clearly separated from political stance or speculative probability.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-purple-400 font-semibold text-sm">
              <Eye className="w-4 h-4" />
              <span>Multimodal Media Forensics</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Equipped with interfaces for reverse image lookup, audio speech-to-text extraction, and keyframe inspection to expose decontextualized videos and synthetic media.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
              <Lock className="w-4 h-4" />
              <span>Transparent Audit Trails</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every verdict cites specific external URLs, publishing dates, and direct quotations so users can independently verify the underlying data sources.
            </p>
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="p-5 rounded-2xl bg-slate-950/60 dark:bg-navy-950/80 border border-slate-800/80 text-xs text-slate-400 space-y-1.5">
        <span className="font-semibold text-slate-300 block">Investigative Disclaimer:</span>
        <p className="leading-relaxed">
          TruthLens AI serves as an analytical research aid and is designed to supplement, rather than replace, human critical judgment. Analyses are powered by live accredited news retrieval, multimodal OCR and audio transcription, claim-level stance evaluation, and rigorous empirical benchmarks.
        </p>
      </div>
    </div>
  );
}

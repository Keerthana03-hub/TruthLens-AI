import type { PlannedModule } from '../types';

const PLANNED_MODULES: PlannedModule[] = [
  {
    id: 'text-analysis',
    title: 'Text Fact-Checking',
    phase: 'Phase 2',
    category: 'Core Analysis',
    status: 'Planned',
    description: 'Deconstruct claims from social media text, perform stance classification, and detect misinformation patterns.',
    capabilities: ['Claim Extraction', 'Stance Classification', 'Factoid Matching', 'Backend: services/text_analysis.py'],
  },
  {
    id: 'news-search',
    title: 'Real-Time News Search',
    phase: 'Phase 2',
    category: 'Knowledge & Storage',
    status: 'Planned',
    description: 'Ground claims against live, credible news APIs and authoritative fact-checker databases to gather corroborating evidence.',
    capabilities: ['Live News APIs', 'Credibility Scoring', 'Debunk Registry Search', 'Backend: services/news_search.py'],
  },
  {
    id: 'report-history',
    title: 'Report History & Audit',
    phase: 'Phase 2',
    category: 'Knowledge & Storage',
    status: 'Planned',
    description: 'Store investigation logs, track query history, and generate structured verification reports.',
    capabilities: ['Session History', 'Audit Trails', 'Exportable Summaries', 'Backend: services/report_history.py'],
  },
  {
    id: 'image-analysis',
    title: 'Image Forensics',
    phase: 'Phase 3',
    category: 'Multimodal AI',
    status: 'Planned',
    description: 'Detect doctored images, perform reverse image searches to identify original context, and extract text from memes/screenshots.',
    capabilities: ['Reverse Image Lookup', 'EXIF Metadata Analysis', 'OCR Extraction', 'Backend: services/image_analysis.py'],
  },
  {
    id: 'audio-analysis',
    title: 'Audio Transcription',
    phase: 'Phase 3',
    category: 'Multimodal AI',
    status: 'Planned',
    description: 'Convert voice notes, podcasts, and audio clips into structured text to extract claims for verification.',
    capabilities: ['Speech-to-Text', 'Speaker Separation', 'Audio Hash Matching', 'Backend: services/audio_analysis.py'],
  },
  {
    id: 'video-analysis',
    title: 'Video Misinformation Analysis',
    phase: 'Phase 3',
    category: 'Multimodal AI',
    status: 'Planned',
    description: 'Process video frames and soundtrack to detect deepfakes, spliced content, and out-of-context clips.',
    capabilities: ['Keyframe Extraction', 'Audio-Video Alignment', 'Deepfake Detection', 'Backend: services/video_analysis.py'],
  },
];

export function ModuleRoadmap() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-white">Modular Architecture Plan</h2>
          <p className="text-xs text-slate-400">
            Planned domain services and pipeline interfaces reserved for upcoming phases (no mock/fake executions)
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-950/40 text-sky-300 border border-sky-800/40">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400"></span>
            Phase 2: Core NLP & Search
          </span>
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-950/40 text-purple-300 border border-purple-800/40">
            <span className="h-1.5 w-1.5 rounded-full bg-purple-400"></span>
            Phase 3: Multimodal Media
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {PLANNED_MODULES.map((module) => (
          <div
            key={module.id}
            className="rounded-xl bg-slate-900/60 border border-slate-800 p-5 flex flex-col justify-between hover:border-slate-700/80 transition-colors"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span
                  className={`text-[11px] font-mono px-2 py-0.5 rounded-full border ${
                    module.phase === 'Phase 2'
                      ? 'bg-sky-950/50 text-sky-300 border-sky-800/50'
                      : 'bg-purple-950/50 text-purple-300 border-purple-800/50'
                  }`}
                >
                  {module.phase}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700/60">
                  {module.status}
                </span>
              </div>

              <h3 className="text-base font-medium text-white mb-1.5">{module.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">{module.description}</p>
            </div>

            <div className="pt-3 border-t border-slate-800/60">
              <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-500 block mb-2">
                Planned Capabilities
              </span>
              <ul className="space-y-1">
                {module.capabilities.map((cap, idx) => (
                  <li key={idx} className="text-xs text-slate-300 flex items-center gap-1.5">
                    <span className="text-sky-500 text-xs">›</span>
                    <span className={cap.startsWith('Backend:') ? 'font-mono text-[11px] text-slate-400' : ''}>
                      {cap}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

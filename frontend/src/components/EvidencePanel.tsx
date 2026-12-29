import { useState } from 'react';
import { Layers, CheckCircle2, XCircle, Info } from 'lucide-react';
import type { EvidenceItem } from '../types';
import { EvidenceCard } from './EvidenceCard';

interface EvidencePanelProps {
  supporting: EvidenceItem[];
  contradicting: EvidenceItem[];
  contextual: EvidenceItem[];
}

export function EvidencePanel({ supporting, contradicting, contextual }: EvidencePanelProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'contradicting' | 'supporting' | 'contextual'>('all');

  const totalCount = supporting.length + contradicting.length + contextual.length;

  const filteredItems = () => {
    switch (activeTab) {
      case 'contradicting':
        return contradicting;
      case 'supporting':
        return supporting;
      case 'contextual':
        return contextual;
      case 'all':
      default:
        return [...contradicting, ...supporting, ...contextual];
    }
  };

  const items = filteredItems();

  return (
    <div className="space-y-4">
      {/* Panel Header & Filter Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800 dark:border-navy-750">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-white">Retrieved Evidence Dossier</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 dark:bg-navy-800 text-slate-300 font-mono">
              {totalCount} Sources
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Primary registry records and corroborating news investigations examined.
          </p>
        </div>

        {/* Tab Filters */}
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-slate-900 dark:bg-navy-900 border border-slate-800 dark:border-navy-750 text-xs">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-2.5 py-1 rounded-md transition-colors font-medium cursor-pointer ${
              activeTab === 'all'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({totalCount})
          </button>
          {contradicting.length > 0 && (
            <button
              onClick={() => setActiveTab('contradicting')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors font-medium cursor-pointer ${
                activeTab === 'contradicting'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <XCircle className="w-3 h-3 text-rose-400" />
              Contradicting ({contradicting.length})
            </button>
          )}
          {supporting.length > 0 && (
            <button
              onClick={() => setActiveTab('supporting')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors font-medium cursor-pointer ${
                activeTab === 'supporting'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              Supporting ({supporting.length})
            </button>
          )}
          {contextual.length > 0 && (
            <button
              onClick={() => setActiveTab('contextual')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors font-medium cursor-pointer ${
                activeTab === 'contextual'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Info className="w-3 h-3 text-sky-400" />
              Contextual ({contextual.length})
            </button>
          )}
        </div>
      </div>

      {/* Evidence Cards List */}
      {items.length > 0 ? (
        <div className="space-y-3">
          {items.map((evidence) => (
            <EvidenceCard key={evidence.id} evidence={evidence} />
          ))}
        </div>
      ) : (
        <div className="p-8 text-center rounded-xl bg-slate-900/40 dark:bg-navy-900/40 border border-dashed border-slate-800 text-slate-400 text-xs">
          <Layers className="w-6 h-6 mx-auto mb-2 text-slate-500" />
          No evidence items found for this specific filter.
        </div>
      )}
    </div>
  );
}

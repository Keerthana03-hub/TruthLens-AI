import { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  RefreshCw,
  Plus,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  FileText,
  Download,
  ChevronRight,
  TrendingUp,
  PieChart as PieIcon,
  Layers,
  Shield,
  FileCheck,
} from 'lucide-react';
import type { DashboardMetrics, VerificationResult } from '../types';
import { fetchDashboardStats, fetchAnalysisById, downloadPdfReport } from '../api/service';
import { VerdictBadge } from './VerdictBadge';

interface DashboardViewProps {
  onSelectReport: (report: VerificationResult) => void;
  onNewInvestigation: () => void;
}

export function DashboardView({ onSelectReport, onNewInvestigation }: DashboardViewProps) {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [inspectingId, setInspectingId] = useState<string | null>(null);

  const loadData = useCallback(async (showRefreshingSpinner = false) => {
    if (showRefreshingSpinner) {
      setIsRefreshing(true);
    }
    const res = await fetchDashboardStats();
    if (res.success && res.data) {
      setMetrics(res.data);
      setError(null);
    } else {
      setError(res.error || 'Failed to load telemetry statistics from database.');
    }

    setIsLoading(false);
    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleInspect = async (id: string) => {
    setInspectingId(id);
    const res = await fetchAnalysisById(id);
    setInspectingId(null);
    if (res.success && res.data) {
      onSelectReport(res.data);
    } else {
      alert(res.error || 'Could not load the full report.');
    }
  };

  const handleDownloadPdf = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDownloadingId(id);
    const res = await downloadPdfReport(id);
    setDownloadingId(null);
    if (!res.success) {
      alert(res.error || 'Failed to download PDF report.');
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in duration-300">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 dark:border-navy-750">
          <div className="space-y-2">
            <div className="h-6 w-48 bg-slate-800 rounded animate-pulse" />
            <div className="h-4 w-72 bg-slate-800/60 rounded animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-900/60 border border-slate-800 animate-pulse p-4" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-slate-900/60 border border-slate-800 animate-pulse" />
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div className="max-w-5xl mx-auto py-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto border border-rose-500/20">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-200">Failed to Load Dashboard Analytics</h2>
        <p className="text-xs text-slate-400 max-w-md mx-auto">{error || 'Unknown error occurred while querying database telemetry.'}</p>
        <button
          onClick={() => loadData()}
          className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-2"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Connection</span>
        </button>
      </div>
    );
  }

  const total = metrics.total_analyses;
  const supportedPct = total > 0 ? Math.round((metrics.supported_count / total) * 100) : 0;
  const misleadingPct = total > 0 ? Math.round((metrics.misleading_or_contradicted_count / total) * 100) : 0;
  const unverifiedPct = total > 0 ? Math.round((metrics.unverified_count / total) * 100) : 0;

  // Maximum count for daily activity chart scale
  const maxDailyCount = Math.max(1, ...metrics.analyses_over_time.map((d) => d.count));

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Dashboard Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800 dark:border-navy-750">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white flex items-center gap-2">
                <span>Investigative Intelligence Dashboard</span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  Live SQLite Telemetry
                </span>
              </h1>
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time verification metrics, evidence patterns, and multimodal forensic breakdown.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={isRefreshing}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
            title="Refresh database metrics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={onNewInvestigation}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-lg shadow-cyan-600/20 transition-all cursor-pointer inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>New Investigation</span>
          </button>
        </div>
      </div>

      {/* Empty State when no investigations exist yet */}
      {total === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-dashed border-slate-800 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center mx-auto border border-cyan-500/20">
            <Shield className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">No Investigation Records Yet</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Your local database currently has 0 recorded verifications. Analyze claims, news links, images, or audio clips in the chat to populate live metrics.
            </p>
          </div>
          <button
            type="button"
            onClick={onNewInvestigation}
            className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-2 shadow-lg shadow-cyan-600/20"
          >
            <Plus className="w-4 h-4" />
            <span>Launch First Fact-Check</span>
          </button>
        </div>
      ) : (
        <>
          {/* Key Metric Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Investigations */}
            <div className="p-4 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 shadow-sm relative overflow-hidden group hover:border-slate-700 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">Total Investigations</span>
                <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  <FileText className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white tracking-tight">{total}</span>
                <span className="text-[11px] text-slate-400">dossiers saved</span>
              </div>
              <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-1">
                <span>Avg Confidence:</span>
                <span className="font-semibold text-cyan-300">
                  {metrics.average_confidence !== null ? `${metrics.average_confidence}%` : 'N/A'}
                </span>
              </div>
            </div>

            {/* Supported Claims */}
            <div className="p-4 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 shadow-sm relative overflow-hidden group hover:border-emerald-500/30 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">Supported / Verified</span>
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-emerald-400 tracking-tight">
                  {metrics.supported_count}
                </span>
                <span className="text-[11px] text-slate-400">{supportedPct}% of total</span>
              </div>
              <div className="mt-2 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${supportedPct}%` }}
                />
              </div>
            </div>

            {/* Misleading / Contradicted */}
            <div className="p-4 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 shadow-sm relative overflow-hidden group hover:border-amber-500/30 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">Misleading / Fabricated</span>
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-amber-400 tracking-tight">
                  {metrics.misleading_or_contradicted_count}
                </span>
                <span className="text-[11px] text-slate-400">{misleadingPct}% of total</span>
              </div>
              <div className="mt-2 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-amber-500 to-rose-500 h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${misleadingPct}%` }}
                />
              </div>
            </div>

            {/* Unverified / Inconclusive */}
            <div className="p-4 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 shadow-sm relative overflow-hidden group hover:border-blue-500/30 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">Unverified / Inconclusive</span>
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  <HelpCircle className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-blue-400 tracking-tight">
                  {metrics.unverified_count}
                </span>
                <span className="text-[11px] text-slate-400">{unverifiedPct}% of total</span>
              </div>
              <div className="mt-2 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-blue-500 h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${unverifiedPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Visual Analytics Grid: Daily Activity & Verdict Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Daily Activity Chart (Past 14 Days) */}
            <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Investigations Over Time (Past 14 Days)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">Activity Trend</span>
              </div>

              {/* Bar Graph visualization using SVG / HTML flex */}
              <div className="h-44 flex items-end gap-1.5 sm:gap-2 pt-6 px-2 border-b border-slate-800/80">
                {metrics.analyses_over_time.map((day) => {
                  const heightPct = Math.max(8, Math.round((day.count / maxDailyCount) * 100));
                  const shortDate = day.date.slice(5); // MM-DD
                  return (
                    <div
                      key={day.date}
                      className="flex-1 flex flex-col items-center h-full justify-end group relative"
                    >
                      {/* Tooltip on hover */}
                      <div className="absolute -top-8 hidden group-hover:flex flex-col items-center z-20 pointer-events-none">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-cyan-300 border border-slate-700 shadow-md whitespace-nowrap">
                          {day.date}: {day.count} {day.count === 1 ? 'case' : 'cases'}
                        </span>
                      </div>

                      {/* Bar */}
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[28px] rounded-t-md transition-all duration-300 ${
                          day.count > 0
                            ? 'bg-gradient-to-t from-cyan-700 to-cyan-400 group-hover:from-cyan-600 group-hover:to-cyan-300 shadow-sm shadow-cyan-500/20'
                            : 'bg-slate-800/50 group-hover:bg-slate-700/50'
                        }`}
                      />
                      <span className="text-[9px] font-mono text-slate-400 mt-2 truncate max-w-full group-hover:text-cyan-300 transition-colors">
                        {shortDate}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Verdict Distribution Meter */}
            <div className="p-5 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PieIcon className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Verdict Distribution
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">Outcomes</span>
              </div>

              <div className="space-y-3 pt-2">
                {[
                  {
                    key: 'supported',
                    label: 'Supported',
                    count: metrics.verdict_distribution.supported || 0,
                    color: 'bg-emerald-500',
                    textColor: 'text-emerald-400',
                  },
                  {
                    key: 'mostly_supported',
                    label: 'Mostly Supported',
                    count: metrics.verdict_distribution.mostly_supported || 0,
                    color: 'bg-teal-500',
                    textColor: 'text-teal-400',
                  },
                  {
                    key: 'misleading',
                    label: 'Misleading',
                    count: metrics.verdict_distribution.misleading || 0,
                    color: 'bg-amber-500',
                    textColor: 'text-amber-400',
                  },
                  {
                    key: 'contradicted',
                    label: 'Contradicted',
                    count: metrics.verdict_distribution.contradicted || 0,
                    color: 'bg-rose-500',
                    textColor: 'text-rose-400',
                  },
                  {
                    key: 'unverified',
                    label: 'Unverified',
                    count: metrics.verdict_distribution.unverified || 0,
                    color: 'bg-slate-500',
                    textColor: 'text-slate-400',
                  },
                ].map((item) => {
                  const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
                  return (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">{item.label}</span>
                        <span className={`font-mono font-medium ${item.textColor}`}>
                          {item.count} <span className="text-slate-400 text-[10px]">({pct}%)</span>
                        </span>
                      </div>
                      <div className="w-full bg-slate-800/80 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`${item.color} h-1.5 rounded-full transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Multimodal Input Breakdown Section */}
          <div className="p-5 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Multimodal Channel Breakdown
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">Input Modalities</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
              {[
                { type: 'claim', label: 'Text Claim', count: metrics.input_type_distribution.claim || 0 },
                { type: 'article', label: 'Article Text', count: metrics.input_type_distribution.article || 0 },
                { type: 'url', label: 'News URL', count: metrics.input_type_distribution.url || 0 },
                { type: 'image', label: 'Image (OCR)', count: metrics.input_type_distribution.image || 0 },
                { type: 'video', label: 'Video (Frames)', count: metrics.input_type_distribution.video || 0 },
                { type: 'audio', label: 'Audio (STT)', count: metrics.input_type_distribution.audio || 0 },
              ].map((m) => (
                <div
                  key={m.type}
                  className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-center space-y-1"
                >
                  <span className="text-[11px] font-medium text-slate-400 block">{m.label}</span>
                  <span className="text-lg font-bold text-slate-100 font-mono">{m.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Investigations Table */}
          <div className="p-5 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-cyan-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Recent Investigations
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">Latest 5 Database Records</span>
            </div>

            <div className="divide-y divide-slate-800/80">
              {metrics.recent_activity.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleInspect(item.id)}
                  className="py-3.5 px-3 -mx-3 rounded-xl hover:bg-slate-850/60 dark:hover:bg-navy-850/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {item.input_type}
                      </span>
                      <h4 className="text-xs font-semibold text-slate-200 group-hover:text-cyan-300 transition-colors truncate">
                        {item.original_query}
                      </h4>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-1">{item.summary}</p>
                    <div className="flex items-center gap-3 text-[10px] text-slate-400 pt-0.5">
                      <span>{item.created_at ? new Date(item.created_at).toLocaleString() : 'Recent'}</span>
                      <span>•</span>
                      <span>{item.sources_count} sources</span>
                      {item.confidence_score !== null && (
                        <>
                          <span>•</span>
                          <span className="text-cyan-400 font-mono font-medium">
                            {item.confidence_score}% confidence
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <VerdictBadge verdict={item.verdict} size="sm" />

                    {/* PDF Export Button */}
                    <button
                      type="button"
                      onClick={(e) => handleDownloadPdf(item.id, e)}
                      disabled={downloadingId === item.id}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 transition-colors cursor-pointer"
                      title="Download Dossier PDF"
                    >
                      <Download className={`w-3.5 h-3.5 ${downloadingId === item.id ? 'animate-bounce text-cyan-400' : ''}`} />
                    </button>

                    <div className="flex items-center gap-1 text-cyan-400 font-medium text-xs pl-1">
                      <span>{inspectingId === item.id ? 'Loading...' : 'Inspect'}</span>
                      <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

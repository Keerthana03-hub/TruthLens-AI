import React, { useState, useEffect, useCallback } from 'react';
import {
  Play,
  RotateCw,
  Download,
  GitCompare,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HelpCircle,
  Database,
  Layers,
  Activity,
  FileCheck,
  TrendingUp,
  TrendingDown,
  Filter,
  Search,
  ExternalLink,
  Cpu,
  Gauge,
  Sparkles,
} from 'lucide-react';
import type {
  EvaluationRunDetail,
  EvaluationRunSummary,
  RunComparisonReport,
} from '../types';
import {
  runEvaluationBenchmark,
  fetchEvaluationRuns,
  fetchEvaluationRunDetail,
  compareEvaluationRuns,
  getEvaluationExportUrl,
} from '../api/service';

interface EvaluationViewProps {
  onInspectClaim?: (query: string) => void;
}

export function EvaluationView({ onInspectClaim }: EvaluationViewProps) {
  // State: Runs and active selection
  const [runs, setRuns] = useState<EvaluationRunSummary[]>([]);
  const [activeRun, setActiveRun] = useState<EvaluationRunDetail | null>(null);
  const [isLoadingList, setIsLoadingList] = useState<boolean>(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);
  const [isRunningBenchmark, setIsRunningBenchmark] = useState<boolean>(false);
  const [benchmarkMode, setBenchmarkMode] = useState<'offline' | 'live'>('offline');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Comparison State
  const [isCompareOpen, setIsCompareOpen] = useState<boolean>(false);
  const [compareTargetId, setCompareTargetId] = useState<string>('');
  const [comparisonReport, setComparisonReport] = useState<RunComparisonReport | null>(null);
  const [isComparing, setIsComparing] = useState<boolean>(false);

  // Test Case Filters
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'correct' | 'error' | 'abstention'>('all');
  const [modalityFilter, setModalityFilter] = useState<string>('all');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  // Load list of past runs
  const loadRuns = useCallback(async (selectFirst = true) => {
    setIsLoadingList(true);
    const res = await fetchEvaluationRuns(30);
    if (res.success && res.data) {
      setRuns(res.data);
      if (selectFirst && res.data.length > 0) {
        loadRunDetail(res.data[0].id);
      }
    } else {
      setErrorMessage(res.error || 'Failed to fetch historical evaluation runs.');
    }
    setIsLoadingList(false);
  }, []);

  // Load full detail of a specific run
  const loadRunDetail = async (runId: string) => {
    setIsLoadingDetail(true);
    setErrorMessage(null);
    const res = await fetchEvaluationRunDetail(runId);
    if (res.success && res.data) {
      setActiveRun(res.data);
    } else {
      setErrorMessage(res.error || `Failed to fetch details for run ${runId}`);
    }
    setIsLoadingDetail(false);
  };

  useEffect(() => {
    loadRuns(true);
  }, [loadRuns]);

  // Trigger new benchmark run
  const handleTriggerRun = async () => {
    setIsRunningBenchmark(true);
    setErrorMessage(null);
    setStatusMessage(`Executing evaluation benchmark in ${benchmarkMode.toUpperCase()} mode... please wait.`);

    const res = await runEvaluationBenchmark(benchmarkMode);
    setIsRunningBenchmark(false);

    if (res.success && res.data) {
      setActiveRun(res.data);
      setStatusMessage(`Benchmark run completed in ${res.data.duration_seconds.toFixed(1)}s across ${res.data.evaluated_count} test cases.`);
      loadRuns(false);
    } else {
      setErrorMessage(res.error || 'Evaluation benchmark execution encountered an error.');
      setStatusMessage(null);
    }
  };

  // Compare two runs
  const handleRunComparison = async () => {
    if (!activeRun || !compareTargetId) return;
    setIsComparing(true);
    const res = await compareEvaluationRuns(compareTargetId, activeRun.id);
    if (res.success && res.data) {
      setComparisonReport(res.data);
    } else {
      setErrorMessage(res.error || 'Comparison calculation failed.');
    }
    setIsComparing(false);
  };

  // Export handlers
  const handleExport = (format: 'json' | 'csv') => {
    if (!activeRun) return;
    const url = getEvaluationExportUrl(activeRun.id, format);
    window.open(url, '_blank');
  };

  // Filter test case results
  const filteredResults = (activeRun?.results || []).filter((item) => {
    if (outcomeFilter === 'correct' && !item.is_correct) return false;
    if (outcomeFilter === 'error' && item.is_correct) return false;
    if (outcomeFilter === 'abstention' && !item.is_abstention) return false;
    if (modalityFilter !== 'all' && item.input_type !== modalityFilter) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      return (
        item.claim.toLowerCase().includes(q) ||
        item.item_id.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        item.reference_label.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Controls Card */}
      <div className="bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 rounded-2xl p-6 shadow-xl backdrop-blur-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                Phase 9 Verification Benchmarking
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono text-slate-400 bg-slate-800 dark:bg-navy-800">
                scikit-learn Metrics Engine
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
              <Gauge className="w-6 h-6 text-cyan-400" />
              AI Evaluation & Accuracy Benchmarks
            </h1>
            <p className="text-xs text-slate-400 max-w-2xl">
              Empirical, non-synthetic verification evaluation on labeled ground-truth claims. Measures classification precision, recall, F1, uncertainty calibration (Brier score), and evidence grounding.
            </p>
          </div>

          {/* Benchmark Execution Bar */}
          <div className="flex flex-wrap items-center gap-3 bg-slate-950/70 dark:bg-navy-950/70 p-3 rounded-xl border border-slate-800 dark:border-navy-800">
            {/* Mode Selector */}
            <div className="flex items-center gap-1 bg-slate-900 dark:bg-navy-900 p-1 rounded-lg border border-slate-750 dark:border-navy-750">
              <button
                type="button"
                onClick={() => setBenchmarkMode('offline')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  benchmarkMode === 'offline'
                    ? 'bg-cyan-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Deterministic offline evaluation using curated evidence fixtures (100% reproducible, zero external rate limits)"
              >
                Offline (Deterministic)
              </button>
              <button
                type="button"
                onClick={() => setBenchmarkMode('live')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  benchmarkMode === 'live'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Live evaluation executing real-time search queries against live news endpoints"
              >
                Live (Real-Time Search)
              </button>
            </div>

            {/* Run Button */}
            <button
              type="button"
              onClick={handleTriggerRun}
              disabled={isRunningBenchmark}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-lg transition-all cursor-pointer ${
                isRunningBenchmark
                  ? 'bg-cyan-700/60 cursor-not-allowed opacity-80'
                  : 'bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 shadow-cyan-600/20 active:scale-95'
              }`}
            >
              {isRunningBenchmark ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin text-white" />
                  <span>Evaluating Dataset...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white text-white" />
                  <span>Run Benchmark</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Status / Error banners */}
        {statusMessage && (
          <div className="mt-4 p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0 text-cyan-400" />
            <span>{statusMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Run Selector Bar & Exports */}
        {runs.length > 0 && activeRun && (
          <div className="mt-5 pt-4 border-t border-slate-800/80 dark:border-navy-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-cyan-400" />
                Selected Run:
              </span>
              <select
                aria-label="Select evaluation benchmark run"
                value={activeRun.id}
                onChange={(e) => loadRunDetail(e.target.value)}
                disabled={isLoadingDetail || isLoadingList}
                className="bg-slate-950 dark:bg-navy-950 border border-slate-750 dark:border-navy-750 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {new Date(r.created_at || '').toLocaleString()} • {r.mode.toUpperCase()} ({r.total_examples} items, Acc: {r.accuracy !== null ? `${(r.accuracy * 100).toFixed(1)}%` : 'N/A'}, F1: {r.macro_f1?.toFixed(2) || 'N/A'})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCompareOpen(!isCompareOpen)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  isCompareOpen
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                    : 'bg-slate-800 hover:bg-slate-750 dark:bg-navy-800 text-slate-300 border-slate-700'
                }`}
              >
                <GitCompare className="w-3.5 h-3.5 text-cyan-400" />
                <span>Compare Runs</span>
              </button>

              <button
                type="button"
                onClick={() => handleExport('json')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-750 dark:bg-navy-800 text-slate-300 border border-slate-750 dark:border-navy-750 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>

              <button
                type="button"
                onClick={() => handleExport('csv')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-750 dark:bg-navy-800 text-slate-300 border border-slate-750 dark:border-navy-750 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Run Comparison Drawer */}
      {isCompareOpen && (
        <div className="bg-slate-900/95 dark:bg-navy-900/95 border border-cyan-500/40 rounded-2xl p-6 shadow-2xl animate-fade-in space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitCompare className="w-5 h-5 text-cyan-400" />
              <h2 className="text-base font-bold text-white">Compare Evaluation Runs Side-by-Side</h2>
            </div>
            <button
              onClick={() => setIsCompareOpen(false)}
              className="text-slate-400 hover:text-white text-xs cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-slate-400">Compare Baseline Run:</span>
            <select
              aria-label="Select baseline run for comparison"
              value={compareTargetId}
              onChange={(e) => setCompareTargetId(e.target.value)}
              className="bg-slate-950 dark:bg-navy-950 border border-slate-750 dark:border-navy-750 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="">-- Choose baseline run --</option>
              {runs
                .filter((r) => r.id !== activeRun?.id)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {new Date(r.created_at || '').toLocaleTimeString()} • {r.mode} ({r.id.slice(0, 8)})
                  </option>
                ))}
            </select>
            <span className="text-xs text-slate-400">with Active Run ({activeRun?.id.slice(0, 8)})</span>

            <button
              type="button"
              onClick={handleRunComparison}
              disabled={!compareTargetId || isComparing}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-50 cursor-pointer"
            >
              {isComparing ? 'Computing Deltas...' : 'Calculate Deltas'}
            </button>
          </div>

          {comparisonReport && (
            <div className="space-y-4 pt-3 border-t border-slate-800">
              <div className="p-3 rounded-xl bg-slate-950 dark:bg-navy-950 border border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-300 font-medium">Comparative Verdict:</span>
                <span className="text-xs font-bold text-cyan-400 font-mono">{comparisonReport.summary_verdict}</span>
              </div>

              {/* Deltas Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {comparisonReport.metrics_deltas.map((d) => (
                  <div key={d.metric_name} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
                    <span className="text-[11px] text-slate-400 capitalize">{d.metric_name.replace(/_/g, ' ')}</span>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white font-mono">
                        {d.run_b_value !== null ? (d.metric_name.includes('rate') || d.metric_name.includes('accuracy') ? `${(d.run_b_value * 100).toFixed(1)}%` : d.run_b_value.toFixed(3)) : 'N/A'}
                      </span>
                      {d.delta !== null && (
                        <span
                          className={`text-xs font-bold flex items-center ${
                            d.improved === true
                              ? 'text-emerald-400'
                              : d.improved === false
                              ? 'text-rose-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {d.delta > 0 ? `+${(d.delta * 100).toFixed(1)}%` : `${(d.delta * 100).toFixed(1)}%`}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Item-level transitions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4" />
                    Improved Test Cases ({comparisonReport.improvements_count})
                  </span>
                  {comparisonReport.improved_items.length === 0 ? (
                    <p className="text-[11px] text-slate-400 mt-2">No improved cases in this comparison.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      {comparisonReport.improved_items.map((it) => (
                        <li key={it.item_id} className="p-1.5 rounded bg-slate-900/60 border border-slate-800 text-[11px]">
                          <span className="font-mono text-cyan-400">{it.item_id}:</span> {it.claim.slice(0, 60)}...
                          <span className="block text-[10px] text-slate-400 mt-0.5">{it.note}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
                  <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                    <TrendingDown className="w-4 h-4" />
                    Regressed Test Cases ({comparisonReport.regressions_count})
                  </span>
                  {comparisonReport.regression_items.length === 0 ? (
                    <p className="text-[11px] text-slate-400 mt-2">No regressions detected! Clean run.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      {comparisonReport.regression_items.map((it) => (
                        <li key={it.item_id} className="p-1.5 rounded bg-slate-900/60 border border-slate-800 text-[11px]">
                          <span className="font-mono text-rose-400">{it.item_id}:</span> {it.claim.slice(0, 60)}...
                          <span className="block text-[10px] text-rose-300 mt-0.5">{it.note}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      {isLoadingDetail ? (
        <div className="p-12 text-center bg-slate-900/60 rounded-2xl border border-slate-800 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-cyan-400 animate-spin" />
          <p className="text-sm text-slate-400">Loading benchmark metrics and confusion matrix...</p>
        </div>
      ) : !activeRun ? (
        <div className="p-12 text-center bg-slate-900/60 rounded-2xl border border-slate-800 flex flex-col items-center justify-center space-y-4">
          <Gauge className="w-12 h-12 text-cyan-400/60" />
          <h2 className="text-lg font-bold text-white">No Evaluation Runs Found</h2>
          <p className="text-xs text-slate-400 max-w-md">
            Execute TruthLens AI's standardized evaluation suite against the 28-item labeled ground-truth benchmark to generate precision, recall, and calibration metrics.
          </p>
          <button
            type="button"
            onClick={handleTriggerRun}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer shadow-lg shadow-cyan-600/20"
          >
            Run Initial Offline Benchmark (28 Claims)
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top-Level KPI Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Accuracy */}
            <div className="p-5 rounded-2xl bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 shadow-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-400">Overall Accuracy</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black text-white font-mono">
                {activeRun.accuracy !== null ? `${(activeRun.accuracy * 100).toFixed(1)}%` : 'N/A'}
              </div>
              <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-1.5">
                <span className="text-emerald-400 font-semibold font-mono">
                  {activeRun.results.filter((r) => r.is_correct).length}
                </span>
                <span>/ {activeRun.evaluated_count} test items correct</span>
              </div>
            </div>

            {/* Macro F1 */}
            <div className="p-5 rounded-2xl bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 shadow-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-400">Macro F1 Score</span>
                <Activity className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-2xl font-black text-cyan-300 font-mono">
                {activeRun.macro_f1 !== null ? activeRun.macro_f1.toFixed(3) : 'N/A'}
              </div>
              <div className="mt-2 text-[11px] text-slate-400">
                P: {activeRun.macro_precision?.toFixed(2) || 'N/A'} • R: {activeRun.macro_recall?.toFixed(2) || 'N/A'}
              </div>
            </div>

            {/* Brier Score Calibration */}
            <div className="p-5 rounded-2xl bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 shadow-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-400">Brier Calibration Score</span>
                <Cpu className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="text-2xl font-black text-white font-mono">
                {activeRun.brier_score !== null ? activeRun.brier_score.toFixed(3) : 'N/A'}
              </div>
              <div className="mt-2 text-[11px] text-slate-400">
                Lower = better calibrated (0.00 is optimal)
              </div>
            </div>

            {/* Abstention Rate */}
            <div className="p-5 rounded-2xl bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 shadow-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-400">Abstention / Unverified</span>
                <HelpCircle className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-black text-amber-300 font-mono">
                {(activeRun.abstention_rate * 100).toFixed(1)}%
              </div>
              <div className="mt-2 text-[11px] text-slate-400">
                High-Conf Error: <span className="font-semibold text-rose-400 font-mono">{(activeRun.high_confidence_error_rate * 100).toFixed(1)}%</span>
              </div>
            </div>
          </div>

          {/* Evidence Grounding & Quality Meters */}
          <div className="bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 rounded-2xl p-6 shadow-xl">
            <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-emerald-400" />
              Evidence Grounding & Citation Quality (Step 9 Rigor)
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800">
                <span className="text-[11px] text-slate-400 block mb-1">Valid Citation URL Rate</span>
                <span className="text-xl font-bold text-emerald-400 font-mono">
                  {(activeRun.evidence_quality_metrics.valid_citation_url_rate * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">RFC-valid HTTP/S domains</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800">
                <span className="text-[11px] text-slate-400 block mb-1">Citation Hallucination Rate</span>
                <span className="text-xl font-bold text-emerald-400 font-mono">
                  {(activeRun.evidence_quality_metrics.citation_hallucination_rate * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">Strict 0.0% ungrounded citations</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800">
                <span className="text-[11px] text-slate-400 block mb-1">Multi-Source Corroboration</span>
                <span className="text-xl font-bold text-cyan-400 font-mono">
                  {(activeRun.evidence_quality_metrics.multi_source_corroboration_rate * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">Claims with ≥ 2 independent sources</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800">
                <span className="text-[11px] text-slate-400 block mb-1">Syndication Detection</span>
                <span className="text-xl font-bold text-indigo-400 font-mono">
                  {(activeRun.evidence_quality_metrics.syndication_detection_rate * 100).toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">Wire-service echo deduplication</span>
              </div>
            </div>
          </div>

          {/* Confusion Matrix and Per-Class Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Confusion Matrix (5 cols) */}
            <div className="lg:col-span-5 bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-cyan-400" />
                  Confusion Matrix
                </h2>
                <span className="text-[10px] text-slate-400 font-mono">Rows: True / Cols: Pred</span>
              </div>

              {/* 4x4 Grid */}
              <div className="overflow-x-auto">
                <table className="w-full text-center border-collapse">
                  <thead>
                    <tr>
                      <th className="p-1.5 text-[10px] text-slate-400 font-normal">True \ Pred</th>
                      {activeRun.confusion_matrix.labels.map((lbl) => (
                        <th key={lbl} className="p-1.5 text-[10px] font-bold text-slate-300 capitalize">
                          {lbl.slice(0, 4)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activeRun.confusion_matrix.matrix.map((row, rIdx) => {
                      const rowLabel = activeRun.confusion_matrix.labels[rIdx];
                      return (
                        <tr key={rowLabel}>
                          <td className="p-1.5 text-[10px] font-bold text-slate-300 text-left capitalize">
                            {rowLabel.slice(0, 4)}
                          </td>
                          {row.map((cellCount, cIdx) => {
                            const isDiagonal = rIdx === cIdx;
                            return (
                              <td
                                key={`${rIdx}-${cIdx}`}
                                className={`p-2.5 text-xs font-mono font-bold rounded border border-slate-850 dark:border-navy-850 ${
                                  isDiagonal && cellCount > 0
                                    ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                                    : cellCount > 0
                                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                    : 'bg-slate-950/40 text-slate-600'
                                }`}
                              >
                                {cellCount}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-emerald-500/30 border border-emerald-500/50" />
                  <span>Correct Agreement (TP)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-rose-500/25 border border-rose-500/50" />
                  <span>Misclassification</span>
                </div>
              </div>
            </div>

            {/* Per-Class Table (7 cols) */}
            <div className="lg:col-span-7 bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 rounded-2xl p-6 shadow-xl space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                Per-Class Performance Breakdown
              </h2>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-left">
                      <th className="pb-2 font-medium">Verdict Class</th>
                      <th className="pb-2 font-medium text-center">Support</th>
                      <th className="pb-2 font-medium text-center">Precision</th>
                      <th className="pb-2 font-medium text-center">Recall</th>
                      <th className="pb-2 font-medium text-center">F1 Score</th>
                      <th className="pb-2 font-medium text-right">TP / FP / FN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {Object.entries(activeRun.per_class_metrics).map(([cls, m]) => (
                      <tr key={cls} className="hover:bg-slate-800/30">
                        <td className="py-2.5 font-bold text-white capitalize flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              cls === 'supported'
                                ? 'bg-emerald-400'
                                : cls === 'contradicted'
                                ? 'bg-rose-400'
                                : cls === 'misleading'
                                ? 'bg-amber-400'
                                : 'bg-slate-400'
                            }`}
                          />
                          {cls}
                        </td>
                        <td className="py-2.5 text-center font-mono text-slate-300">{m.support}</td>
                        <td className="py-2.5 text-center font-mono font-semibold text-cyan-300">
                          {(m.precision * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 text-center font-mono font-semibold text-cyan-300">
                          {(m.recall * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 text-center font-mono font-bold text-emerald-300">
                          {m.f1_score.toFixed(3)}
                        </td>
                        <td className="py-2.5 text-right font-mono text-[11px] text-slate-400">
                          {m.true_positives} / {m.false_positives} / {m.false_negatives}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Per-Modality Evaluation Cards */}
          <div className="bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 rounded-2xl p-6 shadow-xl space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              Modalities Evaluated (Text Claims, URLs, Images, Audio)
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {Object.entries(activeRun.modality_metrics).map(([modality, m]) => (
                <div key={modality} className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white capitalize">{modality}</span>
                    <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      {m.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Evaluated Items:</span>
                      <span className="font-mono text-slate-200 font-bold">{m.sample_count}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Accuracy:</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {m.accuracy !== null ? `${(m.accuracy * 100).toFixed(1)}%` : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Coverage:</span>
                      <span className="font-mono text-cyan-400">{(m.coverage * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Test Case Drill-Down Explorer */}
          <div className="bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Filter className="w-4 h-4 text-cyan-400" />
                  Benchmark Test Cases Drill-Down ({filteredResults.length} of {activeRun.results.length})
                </h2>
                <p className="text-[11px] text-slate-400">
                  Inspect individual test claims, reference truth vs predicted verdict, confidence, and retrieved citations.
                </p>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search claim, ID, or topic..."
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    className="bg-slate-950 dark:bg-navy-950 border border-slate-750 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-48"
                  />
                </div>

                {/* Outcome filter */}
                <select
                  aria-label="Filter benchmark cases by outcome"
                  value={outcomeFilter}
                  onChange={(e) => setOutcomeFilter(e.target.value as any)}
                  className="bg-slate-950 dark:bg-navy-950 border border-slate-750 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  <option value="all">All Outcomes</option>
                  <option value="correct">Correct Only</option>
                  <option value="error">Errors Only</option>
                  <option value="abstention">Abstentions</option>
                </select>

                {/* Modality filter */}
                <select
                  aria-label="Filter benchmark cases by modality"
                  value={modalityFilter}
                  onChange={(e) => setModalityFilter(e.target.value)}
                  className="bg-slate-950 dark:bg-navy-950 border border-slate-750 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  <option value="all">All Modalities</option>
                  <option value="claim">Claim (Text)</option>
                  <option value="url">URL</option>
                  <option value="image">Image</option>
                  <option value="audio">Audio</option>
                </select>
              </div>
            </div>

            {/* Test Cases Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950/70 border-b border-slate-800 text-slate-400 font-medium">
                  <tr>
                    <th className="p-3">ID / Topic</th>
                    <th className="p-3">Claim Statement</th>
                    <th className="p-3 text-center">Ref Truth</th>
                    <th className="p-3 text-center">Predicted</th>
                    <th className="p-3 text-center">Result</th>
                    <th className="p-3 text-center">Confidence</th>
                    <th className="p-3 text-center">Sources</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredResults.map((item) => {
                    const isExpanded = expandedItemId === item.item_id;
                    return (
                      <React.Fragment key={item.item_id}>
                        <tr className="hover:bg-slate-850/40 transition-colors">
                          <td className="p-3 font-mono font-bold text-slate-300">
                            <div>{item.item_id}</div>
                            <span className="text-[10px] text-cyan-400 font-sans font-normal">{item.topic}</span>
                          </td>
                          <td className="p-3 max-w-xs text-slate-200">
                            <div className="line-clamp-2">{item.claim}</div>
                            <span className="text-[10px] text-slate-400 capitalize">Modality: {item.input_type}</span>
                          </td>
                          <td className="p-3 text-center">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700">
                              {item.reference_label}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                item.predicted_verdict === 'supported'
                                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                  : item.predicted_verdict === 'contradicted'
                                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                  : item.predicted_verdict === 'misleading'
                                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {item.predicted_verdict}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            {item.is_correct ? (
                              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-rose-400 font-semibold text-[11px]">
                                <XCircle className="w-3.5 h-3.5" /> Error
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-slate-300">
                            {item.confidence_score !== null ? `${item.confidence_score}%` : 'N/A'}
                          </td>
                          <td className="p-3 text-center font-mono text-cyan-400 font-semibold">
                            {item.evidence_count}
                          </td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => setExpandedItemId(isExpanded ? null : item.item_id)}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-750 text-slate-300 text-[11px] font-medium transition-colors cursor-pointer"
                            >
                              {isExpanded ? 'Hide' : 'Details'}
                            </button>
                          </td>
                        </tr>

                        {/* Expandable row */}
                        {isExpanded && (
                          <tr className="bg-slate-950/80">
                            <td colSpan={8} className="p-4 border-b border-slate-800 space-y-2">
                              <div className="text-[11px] text-slate-300">
                                <span className="font-semibold text-white">Full Claim Text: </span>
                                {item.claim}
                              </div>
                              {item.citations.length > 0 && (
                                <div className="text-[11px] text-slate-400">
                                  <span className="font-semibold text-slate-300">Retrieved Evidence Citations ({item.citations.length}):</span>
                                  <div className="mt-1 flex flex-wrap gap-2">
                                    {item.citations.map((cite, cIdx) => (
                                      <a
                                        key={cIdx}
                                        href={cite}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-cyan-400 hover:underline flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded border border-slate-800"
                                      >
                                        <ExternalLink className="w-3 h-3" />
                                        {cite.replace(/^https?:\/\//, '').slice(0, 40)}
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              )}
                              <div className="flex items-center gap-4 text-[10px] text-slate-500 pt-1 font-mono">
                                <span>Duration: {item.duration_ms.toFixed(0)} ms</span>
                                <span>Handled: {item.status}</span>
                                {onInspectClaim && (
                                  <button
                                    type="button"
                                    onClick={() => onInspectClaim(item.claim)}
                                    className="text-cyan-400 hover:underline cursor-pointer"
                                  >
                                    Verify in Chat →
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

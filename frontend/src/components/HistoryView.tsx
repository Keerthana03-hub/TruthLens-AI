import { useState, useEffect, useCallback } from 'react';
import {
  History,
  Search,
  ChevronRight,
  ChevronLeft,
  Calendar,
  Layers,
  Download,
  Trash2,
  AlertTriangle,
  ArrowUpDown,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import type { HistorySession, VerificationResult, VerdictType, HistorySummaryItem } from '../types';
import {
  fetchAnalysisHistory,
  fetchAnalysisById,
  deleteAnalysisById,
  downloadPdfReport,
} from '../api/service';
import { VerdictBadge } from './VerdictBadge';

interface HistoryViewProps {
  history?: HistorySession[];
  onSelectReport: (report: VerificationResult) => void;
  onNewInvestigation: () => void;
  onHistoryChanged?: () => void;
}

export function HistoryView({
  history: fallbackHistory = [],
  onSelectReport,
  onNewInvestigation,
  onHistoryChanged,
}: HistoryViewProps) {
  // Query & Filter states
  const [filterVerdict, setFilterVerdict] = useState<string>('all');
  const [filterInputType, setFilterInputType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 8;

  // Data & Loading states
  const [items, setItems] = useState<HistorySummaryItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Interaction states
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<HistorySummaryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadHistory = useCallback(async () => {
    const res = await fetchAnalysisHistory({
      page: currentPage,
      page_size: pageSize,
      verdict: filterVerdict === 'all' ? undefined : filterVerdict,
      input_type: filterInputType === 'all' ? undefined : filterInputType,
      q: searchQuery.trim() || undefined,
      sort_order: sortOrder,
    });

    if (res.success && res.data) {
      setItems(res.data.items);
      setTotalCount(res.data.total);
      setTotalPages(res.data.total_pages || 1);
      setError(null);
    } else {
      // If backend fails or not reachable, adapt fallbackHistory from props
      if (fallbackHistory.length > 0) {
        const mappedFallback: HistorySummaryItem[] = fallbackHistory.map((h) => ({
          id: h.id,
          input_type: h.queryType,
          original_query: h.title,
          verdict: (h.verdict || 'unverified') as VerdictType,
          verdict_label: (h.verdict || 'unverified').replace('_', ' '),
          confidence_score: h.result.confidenceScore,
          confidence_explanation: h.result.confidenceExplanation,
          summary: h.snippet,
          status: 'completed',
          created_at: h.result.submittedAt,
          completed_at: h.result.submittedAt,
          sources_count: h.result.metadata?.sourcesCount || 0,
        }));
        setItems(mappedFallback);
        setTotalCount(mappedFallback.length);
        setTotalPages(1);
      } else {
        setError(res.error || 'Failed to load analysis history.');
      }
    }
    setIsLoading(false);
  }, [currentPage, filterVerdict, filterInputType, searchQuery, sortOrder, fallbackHistory]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleOpenDossier = async (item: HistorySummaryItem) => {
    setOpeningId(item.id);
    const res = await fetchAnalysisById(item.id);
    setOpeningId(null);
    if (res.success && res.data) {
      onSelectReport(res.data);
    } else {
      // Check fallback
      const foundInFallback = fallbackHistory.find((f) => f.id === item.id);
      if (foundInFallback) {
        onSelectReport(foundInFallback.result);
      } else {
        showToast(res.error || 'Could not load full dossier.');
      }
    }
  };

  const handleDownloadPdf = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDownloadingId(id);
    const res = await downloadPdfReport(id);
    setDownloadingId(null);
    if (!res.success) {
      showToast(res.error || 'Failed to download PDF dossier.');
    } else {
      showToast('PDF dossier downloaded successfully.');
    }
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    const res = await deleteAnalysisById(itemToDelete.id);
    setIsDeleting(false);
    setItemToDelete(null);

    if (res.success) {
      showToast('Investigation report permanently removed.');
      if (onHistoryChanged) onHistoryChanged();
      loadHistory();
    } else {
      showToast(res.error || 'Failed to delete investigation record.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-cyan-300 border border-cyan-500/40 shadow-2xl text-xs font-medium animate-in fade-in slide-in-from-bottom-2">
          {toastMessage}
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800 dark:border-navy-750">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white flex items-center gap-2">
                <span>Investigation Dossier Archive</span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  {totalCount} {totalCount === 1 ? 'Record' : 'Records'}
                </span>
              </h1>
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Revisit historical fact-checks, inspect cross-source evidence trails, and export forensic PDF reports.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => loadHistory()}
            disabled={isLoading}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Refresh list"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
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

      {/* Search & Multi-Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 border border-slate-800 dark:border-navy-750 space-y-3">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search claims, keywords, URLs, OCR text..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-950/60 dark:bg-navy-950 border border-slate-800 text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sort Order Selector */}
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
                setCurrentPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-slate-950/60 border border-slate-800 text-slate-300 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400" />
              <span>{sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
            </button>
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-800/60 text-xs">
          {/* Verdict Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400 mr-1">Verdict:</span>
            {(['all', 'supported', 'mostly_supported', 'misleading', 'contradicted', 'unverified'] as const).map(
              (v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setFilterVerdict(v);
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg capitalize font-medium transition-colors cursor-pointer text-[11px] ${
                    filterVerdict === v
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {v === 'all' ? 'All' : v.replace('_', ' ')}
                </button>
              )
            )}
          </div>

          {/* Input Type Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-400">Type:</span>
            <select
              value={filterInputType}
              onChange={(e) => {
                setFilterInputType(e.target.value);
                setCurrentPage(1);
              }}
              className="py-1 px-2.5 rounded-lg bg-slate-950/60 border border-slate-800 text-slate-300 text-[11px] focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
            >
              <option value="all">All Modalities</option>
              <option value="claim">Claim</option>
              <option value="article">Article</option>
              <option value="url">URL</option>
              <option value="image">Image</option>
              <option value="video">Video</option>
              <option value="audio">Audio</option>
            </select>
          </div>
        </div>
      </div>

      {/* History Items List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-2xl bg-slate-900/60 border border-slate-800 animate-pulse p-5" />
            ))}
          </div>
        ) : items.length > 0 ? (
          items.map((item) => (
            <div
              key={item.id}
              onClick={() => handleOpenDossier(item)}
              className="p-5 rounded-2xl bg-slate-900/60 dark:bg-navy-900/80 hover:bg-slate-900 dark:hover:bg-navy-850 border border-slate-800 dark:border-navy-750 hover:border-cyan-500/40 transition-all cursor-pointer shadow-sm group relative"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0">
                    {item.input_type}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-100 group-hover:text-cyan-300 transition-colors truncate">
                    {item.original_query}
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <VerdictBadge verdict={item.verdict} size="sm" />
                </div>
              </div>

              <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-3">
                {item.summary}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/60 text-[11px] text-slate-400">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{item.created_at ? new Date(item.created_at).toLocaleString() : 'Recent'}</span>
                  </div>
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

                {/* Card Action Controls */}
                <div className="flex items-center gap-2">
                  {/* Download PDF Dossier */}
                  <button
                    type="button"
                    onClick={(e) => handleDownloadPdf(item.id, e)}
                    disabled={downloadingId === item.id}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 transition-colors cursor-pointer inline-flex items-center gap-1 text-[11px]"
                    title="Export PDF Report"
                  >
                    <Download className={`w-3.5 h-3.5 ${downloadingId === item.id ? 'animate-bounce text-cyan-400' : ''}`} />
                    <span className="hidden sm:inline">PDF</span>
                  </button>

                  {/* Delete Record */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setItemToDelete(item);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 bg-slate-800/80 hover:bg-rose-950/40 border border-slate-700/80 hover:border-rose-800/60 transition-colors cursor-pointer inline-flex items-center gap-1 text-[11px]"
                    title="Delete Record"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>

                  {/* Open Dossier */}
                  <div className="flex items-center gap-1 text-cyan-400 group-hover:translate-x-0.5 transition-transform font-medium pl-1">
                    <span>{openingId === item.id ? 'Opening...' : 'Open Dossier'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          error ? (
            <div className="p-12 text-center rounded-2xl bg-rose-950/20 border border-rose-800/40 text-slate-300 text-xs space-y-3">
              <AlertTriangle className="w-8 h-8 mx-auto text-rose-400" />
              <div className="space-y-1">
                <p className="font-semibold text-rose-300">Failed to load history</p>
                <p className="max-w-sm mx-auto text-slate-400">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => loadHistory()}
                className="px-3 py-1.5 rounded-lg bg-rose-900/60 hover:bg-rose-800 text-rose-200 text-xs font-medium cursor-pointer transition-colors"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="p-12 text-center rounded-2xl bg-slate-900/30 border border-dashed border-slate-800 text-slate-400 text-xs space-y-3">
              <Layers className="w-8 h-8 mx-auto text-slate-500" />
              <div className="space-y-1">
                <p className="font-semibold text-slate-300">No investigation sessions found</p>
                <p className="max-w-sm mx-auto">
                  {searchQuery || filterVerdict !== 'all' || filterInputType !== 'all'
                    ? 'No records matched your search query and filters. Try resetting the filters.'
                    : 'Your database has no recorded analyses yet. Start a new verification in the chat.'}
                </p>
              </div>
              {(searchQuery || filterVerdict !== 'all' || filterInputType !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterVerdict('all');
                    setFilterInputType('all');
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-cyan-300 hover:bg-slate-700 text-xs font-medium cursor-pointer transition-colors"
                >
                  Clear Filters
                </button>
              )}
            </div>
          )
        )}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 px-1 text-xs text-slate-400">
          <span>
            Page <span className="font-bold text-slate-200">{currentPage}</span> of{' '}
            <span className="font-bold text-slate-200">{totalPages}</span> ({totalCount} items)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1 || isLoading}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Previous</span>
            </button>

            <button
              type="button"
              disabled={currentPage >= totalPages || isLoading}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {itemToDelete && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setItemToDelete(null)}
        >
          <div
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Permanently Delete Dossier?</h3>
                <span className="text-xs text-slate-400 font-mono">ID: {itemToDelete.id}</span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to delete the investigation record for{' '}
              <span className="font-semibold text-slate-100">"{itemToDelete.original_query}"</span>?
              This will remove all findings, timeline data, and evidence references from your local database.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 shadow-lg shadow-rose-600/20"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Deleting...' : 'Delete Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import {
  Shield,
  Plus,
  History,
  Home,
  Info,
  Settings,
  X,
  Search,
  ChevronRight,
  LayoutDashboard,
  HelpCircle,
  Trash2,
} from 'lucide-react';
import type { HistorySession, NavigationTab, VerificationResult } from '../types';
import { VerdictIcon } from './VerdictBadge';

interface SidebarProps {
  currentTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  onNewChat: () => void;
  historySessions: HistorySession[];
  onSelectHistoryItem: (report: VerificationResult) => void;
  onDeleteHistoryItem?: (id: string) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onOpenSettings: () => void;
  onOpenOnboarding?: () => void;
  backendConnected: boolean | null;
}

export function Sidebar({
  currentTab,
  onSelectTab,
  onNewChat,
  historySessions,
  onSelectHistoryItem,
  onDeleteHistoryItem,
  isOpenMobile,
  onCloseMobile,
  onOpenSettings,
  onOpenOnboarding,
  backendConnected,
}: SidebarProps) {
  const [historySearch, setHistorySearch] = useState('');

  const filteredHistory = historySessions.filter(
    (item) =>
      item.title.toLowerCase().includes(historySearch.toLowerCase()) ||
      item.snippet.toLowerCase().includes(historySearch.toLowerCase())
  );

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-72 bg-white dark:bg-navy-950 border-r border-slate-200 dark:border-navy-800 text-slate-800 dark:text-slate-100 flex flex-col justify-between transition-transform duration-300 ease-in-out ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Top Header & Branding */}
        <div className="p-4 border-b border-slate-200 dark:border-navy-800 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-cyan-500/20 font-bold text-sm">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-base text-slate-900 dark:text-white tracking-tight">TruthLens</span>
                <span className="text-cyan-600 dark:text-cyan-400 font-bold text-base">AI</span>
              </div>
              <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono block">v2.0 • Fact-Check Engine</span>
            </div>
          </div>

          {/* Mobile Close Button */}
          <button
            onClick={onCloseMobile}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Button: New Investigation / Chat */}
        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onSelectTab('home');
              onCloseMobile();
            }}
            className="w-full py-2.5 px-3.5 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-cyan-600/15 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Investigation</span>
          </button>
        </div>

        {/* Primary Navigation Links */}
        <nav className="px-3 space-y-1">
          <button
            type="button"
            onClick={() => {
              onSelectTab('home');
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              currentTab === 'home'
                ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900/60'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Fact-Check Chat</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectTab('dashboard');
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              currentTab === 'dashboard'
                ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900/60'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectTab('history');
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              currentTab === 'history'
                ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900/60'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Investigation History</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectTab('about');
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              currentTab === 'about'
                ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900/60'
            }`}
          >
            <Info className="w-4 h-4" />
            <span>About & Methodology</span>
          </button>
        </nav>

        {/* Recent Verification History Scroll Area */}
        <div className="flex-1 px-3 py-3 overflow-hidden flex flex-col min-h-[160px]">
          <div className="flex items-center justify-between px-1 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recent Verifications
            </span>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">{historySessions.length}</span>
          </div>

          {/* Quick search input */}
          <div className="relative mb-2">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Filter history..."
              className="w-full pl-8 pr-2 py-1 text-[11px] rounded-lg bg-slate-100 dark:bg-navy-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {filteredHistory.length > 0 ? (
              filteredHistory.map((item) => (
                <div
                  key={item.id}
                  className="group relative flex items-center justify-between p-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-navy-900/90 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-800 cursor-pointer"
                  onClick={() => {
                    onSelectHistoryItem(item.result);
                    onCloseMobile();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onSelectHistoryItem(item.result);
                      onCloseMobile();
                    }
                  }}
                >
                  <div className="flex-1 min-w-0 pr-1">
                    <div className="flex items-center gap-1.5">
                      {item.verdict && <VerdictIcon verdict={item.verdict} className="w-3.5 h-3.5 shrink-0" />}
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 truncate block">
                        {item.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-1 pl-5">
                      <span
                        className={`px-1.5 py-0.5 rounded font-medium text-[9px] uppercase tracking-wider ${
                          item.result?.queryType === 'image' || item.queryType === 'image'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                            : item.result?.queryType === 'video' || item.queryType === 'video'
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                            : item.result?.queryType === 'audio' || item.queryType === 'audio'
                            ? 'bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-800'
                            : item.result?.queryType === 'url' || item.queryType === 'url'
                            ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {(() => {
                          const t = item.result?.queryType || item.queryType || 'claim';
                          return t.charAt(0).toUpperCase() + t.slice(1);
                        })()}
                      </span>
                      <span className="shrink-0">{item.timestamp}</span>
                    </div>
                  </div>

                  {/* Delete Button */}
                  {onDeleteHistoryItem && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Permanently delete this verification report: "${item.title}"?`)) {
                          onDeleteHistoryItem(item.id);
                        }
                      }}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all shrink-0 cursor-pointer"
                      title="Delete this verification record"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            ) : (
              <div className="p-3 text-center text-xs text-slate-400 dark:text-slate-500">
                No matching sessions found.
              </div>
            )}
          </div>
        </div>

        {/* Bottom Settings & Status Card */}
        <div className="p-3 border-t border-slate-200 dark:border-navy-800 space-y-2">
          {/* Backend Status indicator */}
          <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-navy-900/80 border border-slate-200 dark:border-slate-800/80 text-[11px]">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  backendConnected === true
                    ? 'bg-emerald-500 animate-pulse'
                    : backendConnected === false
                    ? 'bg-rose-500'
                    : 'bg-amber-500'
                }`}
              />
              <span className="text-slate-700 dark:text-slate-300 font-medium">FastAPI Engine</span>
            </div>
            <span className="text-slate-500 dark:text-slate-400 font-mono text-[10px]">
              {backendConnected === true ? 'Online' : 'Offline'}
            </span>
          </div>

          {/* Platform Guide Trigger */}
          {onOpenOnboarding && (
            <button
              type="button"
              onClick={() => {
                onOpenOnboarding();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-navy-900 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>Platform Guide & Tour</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
          )}

          {/* Settings Trigger */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-navy-900 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Platform Settings</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>
      </aside>
    </>
  );
}

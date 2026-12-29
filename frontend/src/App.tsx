import { useState, useEffect, useCallback, useRef } from 'react';
import { Menu, HelpCircle } from 'lucide-react';
import type {
  ChatMessage,
  HistorySession,
  NavigationTab,
  UploadedMediaItem,
  VerificationResult,
  HealthCheckResponse,
  ExtractedClaim,
} from './types';
import { fetchHealthStatus } from './api/client';
import {
  submitClaimVerification,
  submitUrlAnalysis,
  submitImageAnalysis,
  submitVideoAnalysis,
  submitAudioAnalysis,
  fetchVerificationHistory,
  verifyCustomClaims,
  deleteAnalysisById,
} from './api/service';
import { Sidebar } from './components/Sidebar';
import { ThemeToggle } from './components/ThemeToggle';
import { WelcomeScreen } from './components/WelcomeScreen';
import { Composer } from './components/Composer';
import { ChatMessageBubble } from './components/ChatMessageBubble';
import { AnalysisProgress } from './components/AnalysisProgress';
import { VerificationResultView } from './components/VerificationResultView';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { AboutView } from './components/AboutView';
import { SettingsModal } from './components/SettingsModal';
import { OnboardingModal } from './components/OnboardingModal';

export function App() {
  // Navigation & View States
  const [currentTab, setCurrentTab] = useState<NavigationTab>('home');
  const [activeReport, setActiveReport] = useState<VerificationResult | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const dismissed = localStorage.getItem('truthlens-onboarding-dismissed');
      return dismissed !== 'true';
    }
    return false;
  });

  // Screen Reader Live Announcements (WCAG 2.2 AA)
  const [announcement, setAnnouncement] = useState<string>('');

  // Theme State
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('truthlens-theme');
      if (stored) return stored === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return true;
  });

  // Chat & History State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [historySessions, setHistorySessions] = useState<HistorySession[]>([]);
  const [composerPrompt, setComposerPrompt] = useState<string>('');

  // Investigation Pipeline State & Error Recovery
  const [isInvestigating, setIsInvestigating] = useState(false);
  const [pendingQuery, setPendingQuery] = useState<string>('');
  const [lastFailedPayload, setLastFailedPayload] = useState<{
    text: string;
    media: UploadedMediaItem[];
    url?: string;
  } | null>(null);

  // Backend Health Telemetry
  const [healthData, setHealthData] = useState<HealthCheckResponse | null>(null);
  const [latencyMs, setLatencyMs] = useState<number>(0);

  // Scroll to bottom reference
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Synchronize Dark Theme with HTML Class
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('truthlens-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('truthlens-theme', 'light');
    }
  }, [isDark]);

  // Auto-scroll chat to bottom when messages or loading changes
  useEffect(() => {
    if (messagesEndRef.current && currentTab === 'home' && !activeReport) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isInvestigating, currentTab, activeReport]);

  // Check Backend Health
  const checkHealth = useCallback(() => {
    fetchHealthStatus().then((result) => {
      setLatencyMs(result.latencyMs);
      if (result.success && result.data) {
        setHealthData(result.data);
      } else {
        setHealthData(null);
      }
    });
  }, []);

  const refreshHistory = useCallback(() => {
    fetchVerificationHistory().then((res) => {
      if (res.success && res.data) {
        setHistorySessions(res.data);
      }
    });
  }, []);

  useEffect(() => {
    checkHealth();
    refreshHistory();
  }, [checkHealth, refreshHistory]);

  // Direct Execution of Verification with Error Recovery (Phase 5 & 6)
  const executeInvestigation = async (payload: {
    text: string;
    media: UploadedMediaItem[];
    url?: string;
  }) => {
    const userMedia = payload.media[0] || null;
    const userQuery = payload.text || payload.url || (userMedia ? `Uploaded ${userMedia.name}` : 'Investigation query');
    const newMsgId = `user-${Date.now()}`;

    // 1. Append User Message
    const userMessage: ChatMessage = {
      id: newMsgId,
      sender: 'user',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: payload.text || (payload.url ? `Analyze target link: ${payload.url}` : `Media verification request: ${userMedia?.name || ''}`),
      attachedMedia: payload.media.map((m) => ({
        id: m.id,
        name: m.name,
        mediaType: m.mediaType,
        sizeFormatted: m.sizeFormatted,
        previewUrl: m.previewUrl,
      })),
      attachedUrl: payload.url,
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsInvestigating(true);
    setPendingQuery(userQuery);
    setAnnouncement(`Starting investigation for: ${userQuery}`);

    let serviceResult: VerificationResult | null = null;
    let errorMessage: string | undefined = undefined;

    try {
      if (userMedia) {
        if (userMedia.mediaType === 'image') {
          const res = await submitImageAnalysis(userMedia.file, payload.text || undefined);
          if (res.success && res.data) serviceResult = res.data;
          else errorMessage = res.error || 'Failed to inspect submitted image';
        } else if (userMedia.mediaType === 'video') {
          const res = await submitVideoAnalysis(userMedia.file, payload.text || undefined);
          if (res.success && res.data) serviceResult = res.data;
          else errorMessage = res.error || 'Failed to inspect submitted video';
        } else if (userMedia.mediaType === 'audio') {
          const res = await submitAudioAnalysis(userMedia.file, payload.text || undefined);
          if (res.success && res.data) serviceResult = res.data;
          else errorMessage = res.error || 'Failed to inspect submitted audio';
        }
      } else if (userQuery.startsWith('http://') || userQuery.startsWith('https://')) {
        const res = await submitUrlAnalysis(userQuery);
        if (res.success && res.data) serviceResult = res.data;
        else errorMessage = res.error || 'Failed to inspect submitted URL';
      } else {
        const res = await submitClaimVerification(userQuery);
        if (res.success && res.data) serviceResult = res.data;
        else errorMessage = res.error || 'Failed to verify submitted claim';
      }
    } catch (err: any) {
      errorMessage = err?.message || 'Network error encountered while contacting analysis service.';
    }

    setIsInvestigating(false);
    setPendingQuery('');

    if (serviceResult) {
      setLastFailedPayload(null);
      const finalizedResult: VerificationResult = {
        ...serviceResult,
        query: userQuery,
      };

      const botMessage: ChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'assistant',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: `Investigation complete for: "${userQuery}". The verified findings, stance, and evidence sources are presented below.`,
        verificationResult: finalizedResult,
      };

      setMessages((prev) => [...prev, botMessage]);
      setAnnouncement(`Investigation completed. Calibrated verdict: ${finalizedResult.verdictLabel}`);

      // Refresh history from database so single record with correct ID is reflected in sidebar
      refreshHistory();
    } else {
      // Preserve failed payload for 1-click retry or editing in composer
      setLastFailedPayload(payload);
      const botMessage: ChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'assistant',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: `Unable to complete investigation for: "${userQuery}".`,
        error: errorMessage || 'An unexpected verification error occurred. Please verify backend status and try again.',
      };

      setMessages((prev) => [...prev, botMessage]);
      setAnnouncement(`Investigation failed: ${errorMessage}`);
    }
  };

  const handleSendMessage = (payload: {
    text: string;
    media: UploadedMediaItem[];
    url?: string;
  }) => {
    executeInvestigation(payload);
  };

  const handleRetryLastInvestigation = () => {
    if (lastFailedPayload) {
      executeInvestigation(lastFailedPayload);
    }
  };

  const handleRestoreFailedToComposer = (failedText?: string) => {
    if (failedText) {
      setComposerPrompt(failedText);
    } else if (lastFailedPayload?.text) {
      setComposerPrompt(lastFailedPayload.text);
    } else if (lastFailedPayload?.url) {
      setComposerPrompt(lastFailedPayload.url);
    }
  };

  // Step 7: Handle verification of user-reviewed claims
  const handleSendCustomClaims = async (claims: ExtractedClaim[], query: string) => {
    const newMsgId = `user-${Date.now()}`;
    const userMessage: ChatMessage = {
      id: newMsgId,
      sender: 'user',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: `Verify ${claims.length} reviewed claims: "${query}"`,
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsInvestigating(true);
    setPendingQuery(query);
    setAnnouncement(`Verifying ${claims.length} claims for: ${query}`);

    const res = await verifyCustomClaims(claims, query);
    setIsInvestigating(false);
    setPendingQuery('');

    if (res.success && res.data) {
      const finalizedResult = res.data;
      const botMessage: ChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'assistant',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: `Investigation complete for ${claims.length} verified claims. Review the claim-by-claim breakdown below.`,
        verificationResult: finalizedResult,
      };
      setMessages((prev) => [...prev, botMessage]);
      setAnnouncement(`Claim verification complete for ${claims.length} items.`);

      refreshHistory();
    } else {
      const botMessage: ChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'assistant',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: `Claim verification error: ${res.error || 'Failed to complete analysis'}.`,
        error: res.error,
      };
      setMessages((prev) => [...prev, botMessage]);
      setAnnouncement(`Claim verification error: ${res.error}`);
    }
  };

  // Reset Chat with user confirmation
  const handleNewChat = () => {
    if (messages.length > 0) {
      const confirmed = window.confirm(
        'Are you sure you want to reset the current conversation? This will clear all messages and active draft.'
      );
      if (!confirmed) return;
    }
    setMessages([]);
    setActiveReport(null);
    setComposerPrompt('');
    setLastFailedPayload(null);
    setPendingQuery('');
    setCurrentTab('home');
    setAnnouncement('New investigation chat started.');
  };

  // Delete individual historical verification
  const handleDeleteHistoryItem = async (id: string) => {
    const res = await deleteAnalysisById(id);
    if (res.success) {
      setHistorySessions((prev) => prev.filter((s) => s.id !== id));
      if (activeReport && activeReport.id === id) {
        setActiveReport(null);
        setCurrentTab('home');
      }
      setAnnouncement('Verification record permanently deleted.');
    } else {
      alert(res.error || 'Failed to delete record.');
    }
  };

  const handleSelectPrompt = (promptText: string) => {
    setComposerPrompt(promptText);
  };

  const handleInspectReport = (report: VerificationResult) => {
    setActiveReport(report);
    setCurrentTab('home');
    setAnnouncement(`Inspecting forensic dossier for ${report.query}`);
  };

  // Accessible Header Title Formatter
  const getTabTitle = () => {
    if (currentTab === 'home') {
      return activeReport ? 'Forensic Verification Dossier' : 'Fact-Check Chat';
    }
    if (currentTab === 'dashboard') {
      return 'Investigative Intelligence Dashboard';
    }
    if (currentTab === 'history') {
      return 'Verification Dossier Archive';
    }
    if (currentTab === 'about') {
      return 'Platform Methodology & Standards';
    }
    return 'TruthLens AI';
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-slate-100 flex overflow-hidden font-sans selection:bg-cyan-500/20 selection:text-cyan-700 dark:selection:text-cyan-300">
      {/* WCAG 2.2 AA Skip to Content Link */}
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-cyan-600 focus:text-white focus:rounded-xl focus:shadow-xl focus:font-semibold focus:outline-none focus:ring-2 focus:ring-white"
      >
        Skip to main content
      </a>

      {/* Screen Reader Live Announcements */}
      <div id="live-announcer" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setCurrentTab(tab);
          setActiveReport(null);
          setAnnouncement(`Navigated to ${tab} tab`);
        }}
        onNewChat={handleNewChat}
        historySessions={historySessions}
        onSelectHistoryItem={(report) => {
          setActiveReport(report);
          setCurrentTab('home');
        }}
        onDeleteHistoryItem={handleDeleteHistoryItem}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        backendConnected={healthData ? healthData.status === 'healthy' : false}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Application Header */}
        <header className="h-14 border-b border-slate-200 dark:border-navy-800 bg-white/90 dark:bg-navy-950/90 backdrop-blur px-4 sm:px-6 flex items-center justify-between shrink-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden cursor-pointer"
              aria-label="Open sidebar menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider hidden sm:inline">
                {getTabTitle()}
              </span>
              {activeReport && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-800/60">
                  Dossier View
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Backend Telemetry Pill */}
            <div
              onClick={checkHealth}
              className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-navy-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              title="Click to refresh backend health probe"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && checkHealth()}
              aria-label="Backend Health Status Probe"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  healthData?.status === 'healthy' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                }`}
              />
              <span className="text-[11px] font-mono hidden sm:inline">
                {healthData?.status === 'healthy'
                  ? `FastAPI: ${latencyMs}ms`
                  : 'Backend Disconnected'}
              </span>
            </div>

            {/* Interactive Onboarding Tour Trigger */}
            <button
              type="button"
              onClick={() => setIsOnboardingOpen(true)}
              className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-slate-100 dark:hover:bg-navy-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors cursor-pointer"
              title="Platform Onboarding & Guidance Tour"
              aria-label="Open Onboarding Guide"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {/* Theme Toggle Button */}
            <ThemeToggle isDark={isDark} onToggle={() => setIsDark((prev) => !prev)} />
          </div>
        </header>

        {/* Dynamic Main Workspace View */}
        {currentTab === 'home' && !activeReport ? (
          /* Home Fact-Checking Chat Interface: Fixed Docked Bottom Layout */
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 min-h-0">
              <div className="w-full max-w-4xl mx-auto space-y-4">
                {messages.length === 0 && !isInvestigating ? (
                  <WelcomeScreen
                    onSelectPrompt={handleSelectPrompt}
                    onInspectSampleReport={handleInspectReport}
                  />
                ) : (
                  <div className="space-y-4 pb-4">
                    {messages.map((msg) => (
                      <ChatMessageBubble
                        key={msg.id}
                        message={msg}
                        onViewReport={handleInspectReport}
                        onRetry={msg.error ? handleRetryLastInvestigation : undefined}
                        onRestoreToComposer={msg.error ? () => handleRestoreFailedToComposer(msg.text) : undefined}
                      />
                    ))}

                    {/* Staged Investigation Progress Indicator */}
                    {isInvestigating && (
                      <AnalysisProgress
                        targetQuery={pendingQuery}
                        autoAdvance={true}
                      />
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>
            </div>

            {/* Fixed Bottom Composer Dock (Always Fixed At Bottom) */}
            <div className="shrink-0 z-20 border-t border-slate-200 dark:border-navy-800 bg-white/95 dark:bg-navy-950/95 backdrop-blur px-3 sm:px-6 py-3 w-full shadow-md">
              <div className="w-full max-w-3xl mx-auto">
                <Composer
                  onSendMessage={handleSendMessage}
                  onSendCustomClaims={handleSendCustomClaims}
                  isLoading={isInvestigating}
                  initialPrompt={composerPrompt}
                />
                <div className="mt-1.5 text-center text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                  TruthLens AI cross-examines claims against accredited news sources. Verify before sharing.
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Other Views (Scrollable Page Content) */
          <main
            id="main-workspace"
            tabIndex={-1}
            className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 outline-none"
          >
            <div className="w-full max-w-5xl mx-auto">
              {activeReport ? (
                <VerificationResultView
                  result={activeReport}
                  onBackToChat={() => setActiveReport(null)}
                />
              ) : currentTab === 'dashboard' ? (
                <DashboardView
                  onSelectReport={handleInspectReport}
                  onNewInvestigation={handleNewChat}
                />
              ) : currentTab === 'history' ? (
                <HistoryView
                  history={historySessions}
                  onSelectReport={handleInspectReport}
                  onNewInvestigation={handleNewChat}
                  onHistoryChanged={refreshHistory}
                />
              ) : (
                <AboutView />
              )}
            </div>
          </main>
        )}
      </div>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        healthData={healthData}
        onClearChat={handleNewChat}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
      />

      {/* Onboarding Guide Modal */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
      />
    </div>
  );
}

export default App;

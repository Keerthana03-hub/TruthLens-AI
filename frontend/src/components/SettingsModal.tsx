import { useState } from 'react';
import { X, Moon, Sun, Shield, Trash2, CheckCircle2, HelpCircle, AlertTriangle } from 'lucide-react';
import type { HealthCheckResponse } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  healthData: HealthCheckResponse | null;
  onClearChat: () => void;
  onOpenOnboarding?: () => void;
}

export function SettingsModal({
  isOpen,
  onClose,
  isDark,
  onToggleTheme,
  healthData,
  onClearChat,
  onOpenOnboarding,
}: SettingsModalProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg rounded-2xl bg-slate-900 dark:bg-navy-900 border border-slate-800 dark:border-navy-750 p-6 shadow-2xl relative space-y-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-heading"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 dark:border-navy-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 id="settings-heading" className="text-base font-bold text-white">
                Platform Preferences & Engine Settings
              </h2>
              <p className="text-xs text-slate-400">Configure TruthLens AI environment options</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 dark:hover:bg-navy-800 cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section 1: Appearance */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Interface Theme
          </h3>
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800">
            <div className="flex items-center gap-3">
              {isDark ? (
                <Moon className="w-4 h-4 text-cyan-400" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
              <div>
                <span className="text-xs font-medium text-slate-200 block">
                  {isDark ? 'Dark Investigative Mode' : 'Clean Light Mode'}
                </span>
                <span className="text-[11px] text-slate-400">
                  {isDark ? 'Optimized for reduced eye strain' : 'High contrast daytime reading'}
                </span>
              </div>
            </div>
            <button
              onClick={onToggleTheme}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
            >
              Toggle to {isDark ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>

        {/* Section 2: Onboarding & Guidance */}
        {onOpenOnboarding && (
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Documentation & User Guidance
            </h3>
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800">
              <div className="flex items-center gap-3">
                <HelpCircle className="w-4 h-4 text-cyan-400" />
                <div>
                  <span className="text-xs font-medium text-slate-200 block">
                    Interactive Onboarding Tour
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Review multimodal inputs, verdict semantics, and methodology
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onOpenOnboarding();
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-cyan-300 bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-800/60 transition-colors cursor-pointer"
              >
                Launch Guide
              </button>
            </div>
          </div>
        )}

        {/* Section 3: Backend Telemetry */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Backend API Telemetry
          </h3>
          <div className="p-3.5 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Target Endpoint</span>
              <span className="font-mono text-cyan-400">
                {import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Connection Health</span>
              <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {healthData?.status === 'healthy' ? 'Operational' : 'Simulated / Standby'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Database Engine</span>
              <span className="font-mono text-slate-300">
                {healthData?.database || 'SQLite (Dev) / PostgreSQL Ready'}
              </span>
            </div>
          </div>
        </div>

        {/* Section 4: Session Management */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Session Management
          </h3>
          <div className="p-3.5 rounded-xl bg-slate-950/60 dark:bg-navy-950/70 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-slate-200 block">Clear Active Chat</span>
                <span className="text-[11px] text-slate-400">Resets message history to initial state</span>
              </div>
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-rose-300 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/60 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset Chat</span>
                </button>
              ) : null}
            </div>

            {confirmClear && (
              <div className="p-2.5 rounded-lg bg-rose-950/30 border border-rose-800/60 flex items-center justify-between gap-2 animate-in fade-in duration-150">
                <div className="flex items-center gap-2 text-rose-300 text-xs">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Are you sure? Current investigation history will reset.</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1 text-xs rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearChat();
                      setConfirmClear(false);
                      onClose();
                    }}
                    className="px-2.5 py-1 text-xs rounded font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer shadow-sm shadow-rose-600/30"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800 dark:border-navy-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

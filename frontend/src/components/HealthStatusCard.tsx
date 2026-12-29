import type { HealthCheckResponse } from '../types';

interface HealthStatusCardProps {
  healthData: HealthCheckResponse | null;
  isLoading: boolean;
  error?: string;
  latencyMs: number;
  onRefresh: () => void;
}

export function HealthStatusCard({
  healthData,
  isLoading,
  error,
  latencyMs,
  onRefresh,
}: HealthStatusCardProps) {
  const isHealthy = healthData?.status === 'healthy';

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl backdrop-blur">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-white">System Health & API Verification</h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                isHealthy
                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60'
                  : error
                  ? 'bg-rose-950/60 text-rose-300 border-rose-800/60'
                  : 'bg-amber-950/60 text-amber-300 border-amber-800/60'
              }`}
            >
              {isHealthy ? 'System Healthy' : error ? 'Connection Error' : 'Checking'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Validating live connection to FastAPI endpoint <code className="text-sky-300 font-mono">/api/health</code>
          </p>
        </div>

        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700/80 disabled:opacity-50 border border-slate-700 rounded-lg transition-colors cursor-pointer"
        >
          <svg
            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          {isLoading ? 'Checking...' : 'Refresh Status'}
        </button>
      </div>

      {error ? (
        <div className="mt-5 p-4 rounded-xl bg-rose-950/30 border border-rose-900/50">
          <div className="flex items-start gap-3">
            <div className="p-1 rounded-lg bg-rose-900/50 text-rose-300 mt-0.5">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-rose-200">Unable to reach Backend API</p>
              <p className="text-xs text-rose-300/80 mt-1 font-mono">{error}</p>
              <p className="text-xs text-slate-400 mt-2">
                Make sure the backend server is running on port 8000 using:{' '}
                <code className="text-sky-300 font-mono bg-slate-900 px-2 py-0.5 rounded">
                  .\venv\Scripts\uvicorn app.main:app --reload
                </code>
              </p>
            </div>
          </div>
        </div>
      ) : healthData ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
          <div className="p-3.5 rounded-xl bg-slate-800/40 border border-slate-800">
            <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">FastAPI Engine</span>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-sm font-medium text-white">{healthData.app_name}</span>
            </div>
            <span className="text-[11px] text-slate-500 font-mono">v{healthData.version}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-800/40 border border-slate-800">
            <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Database (Dev)</span>
            <div className="mt-1 flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  healthData.database === 'connected' ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              <span className="text-sm font-medium text-white capitalize">{healthData.database}</span>
            </div>
            <span className="text-[11px] text-slate-500">SQLite (PostgreSQL ready)</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-800/40 border border-slate-800">
            <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">API Latency</span>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              <span className="text-sm font-medium text-white font-mono">{latencyMs} ms</span>
            </div>
            <span className="text-[11px] text-slate-500 capitalize">{healthData.environment}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-800/40 border border-slate-800">
            <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Verified At (UTC)</span>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-indigo-400" />
              <span className="text-xs font-mono text-slate-200 truncate">
                {new Date(healthData.timestamp).toLocaleTimeString()}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 font-mono truncate block">
              {new Date(healthData.timestamp).toISOString().split('T')[0]}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface HeaderProps {
  isBackendHealthy: boolean | null;
}

export function Header({ isBackendHealthy }: HeaderProps) {
  return (
    <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20 font-bold text-white text-xl">
            TL
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              TruthLens <span className="text-sky-400">AI</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300 font-mono font-normal border border-cyan-800/60">
                v1.0.0 • Evaluation & XAI Ready
              </span>
            </h1>
            <p className="text-xs text-slate-400">Misinformation Detection & Verification Architecture</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/60 text-xs">
            <span
              className={`h-2.5 w-2.5 rounded-full animate-pulse ${
                isBackendHealthy === true
                  ? 'bg-emerald-400'
                  : isBackendHealthy === false
                  ? 'bg-rose-400'
                  : 'bg-amber-400'
              }`}
            />
            <span className="text-slate-300 font-medium">
              {isBackendHealthy === true
                ? 'Backend Online'
                : isBackendHealthy === false
                ? 'Backend Offline'
                : 'Connecting...'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

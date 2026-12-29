import { Globe, ExternalLink, X, AlertCircle } from 'lucide-react';

interface UrlPreviewCardProps {
  url: string;
  onRemove?: () => void;
  isValid: boolean;
  errorMessage?: string;
  isSimulated?: boolean;
}

export function UrlPreviewCard({
  url,
  onRemove,
  isValid,
  errorMessage,
  isSimulated = true,
}: UrlPreviewCardProps) {
  let domain = '';
  try {
    domain = new URL(url).hostname;
  } catch {
    domain = 'invalid-url-format';
  }

  return (
    <div
      className={`rounded-xl p-3.5 border transition-all ${
        isValid
          ? 'bg-slate-900/90 dark:bg-navy-900/90 border-cyan-500/40'
          : 'bg-rose-950/40 border-rose-800/60'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 overflow-hidden">
          <div
            className={`p-2 rounded-lg shrink-0 mt-0.5 ${
              isValid
                ? 'bg-cyan-500/10 text-cyan-400'
                : 'bg-rose-500/10 text-rose-400'
            }`}
          >
            {isValid ? <Globe className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          </div>

          <div className="overflow-hidden">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-semibold text-slate-200 dark:text-slate-100 truncate">
                {domain}
              </span>
              {isSimulated && isValid && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-mono">
                  Target Domain
                </span>
              )}
            </div>

            <a
              href={isValid ? url : undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-slate-400 hover:text-cyan-400 transition-colors truncate block max-w-md"
            >
              {url}
            </a>

            {!isValid && errorMessage && (
              <p className="text-xs text-rose-300 mt-1 font-medium">{errorMessage}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isValid && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1 rounded text-slate-400 hover:text-cyan-400 hover:bg-slate-800 transition-colors"
              title="Open link in new tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {onRemove && (
            <button
              onClick={onRemove}
              className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
              title="Remove URL"
              aria-label="Remove URL"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

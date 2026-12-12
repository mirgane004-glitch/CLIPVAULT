import { ChevronRight, ClipboardPaste, Loader2, Search, X } from 'lucide-react';
import { detectPlatform } from '../utils/formatters';

export function UrlForm({ url, onChange, onSubmit, loading }) {
  const platform = detectPlatform(url);

  async function handlePaste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onChange(text.trim());
      }
    } catch {
      // Clipboard API may require user permission; focus input as fallback
    }
  }

  return (
    <form onSubmit={onSubmit} className="w-full">
      <div className="glass-card card-crimson-top relative flex flex-col gap-2 rounded-2xl p-2 sm:flex-row sm:items-center">
        <div className="relative flex flex-1 items-center">
          <Search className="pointer-events-none ml-3 h-5 w-5 shrink-0 text-slate-400" />
          <input
            type="url"
            value={url}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Paste YouTube video, Shorts, or Instagram Reel/Post URL..."
            aria-label="YouTube or Instagram URL"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            required
            className="w-full bg-transparent px-3 py-3 text-base text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white dark:placeholder-slate-500"
          />

          {platform && (
            <span
              className={`font-mono-ui mr-2 shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold uppercase tracking-wider ${
                platform === 'youtube'
                  ? 'bg-[#c81e24]/15 text-[#c81e24] dark:text-rose-400'
                  : 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300'
              }`}
            >
              {platform === 'youtube' ? 'YouTube' : 'Instagram'}
            </span>
          )}

          {url ? (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear URL"
              className="pressable mr-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePaste}
              className="font-mono-ui pressable glass-pill mr-1 flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-700 hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/12"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>Paste</span>
            </button>
          )}
        </div>

        {/* Virello-inspired split dual-block CTA inside glass form */}
        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="split-cta flex shrink-0 items-stretch overflow-hidden rounded-xl shadow-md shadow-black/15 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="font-mono-ui flex items-center justify-center bg-slate-900 px-5 py-3 text-xs font-semibold uppercase tracking-widest text-white dark:bg-[#f2f2f2] dark:text-[#111111]">
            {loading ? 'Fetching...' : 'Get Video'}
          </span>
          <span className="split-cta-icon flex items-center justify-center px-3.5 text-white">
            {loading ? (
              <Loader2 className="spin-fast h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </span>
        </button>
      </div>

      <div className="font-mono-ui mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
        <span className="uppercase tracking-wider">Supported:</span>
        <code className="glass-pill rounded-md px-1.5 py-0.5">youtube.com/watch?v=</code>
        <code className="glass-pill rounded-md px-1.5 py-0.5">youtu.be/</code>
        <code className="glass-pill rounded-md px-1.5 py-0.5">youtube.com/shorts/</code>
        <code className="glass-pill rounded-md px-1.5 py-0.5">instagram.com/reel/</code>
        <code className="glass-pill rounded-md px-1.5 py-0.5">instagram.com/p/</code>
      </div>
    </form>
  );
}

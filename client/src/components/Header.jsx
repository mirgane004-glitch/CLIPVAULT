import { Download, Moon, Sun } from 'lucide-react';

export function Header({ darkMode, onToggleDarkMode, health }) {
  const ready = health?.ytdlpReady;

  return (
    <header className="glass-header sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
        <a href="/" className="group flex items-center gap-3">
          <div className="brand-mark flex h-9 w-9 items-center justify-center rounded-xl bg-[#c81e24] text-white shadow-md shadow-[#c81e24]/30">
            <Download className="h-4.5 w-4.5" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-3xl leading-none uppercase tracking-wider text-slate-900 dark:text-white">
              CLIPVAULT
            </span>
            <span className="font-mono-ui glass-pill hidden rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-slate-700 sm:inline-block dark:text-slate-200">
              YT // IG
            </span>
          </div>
        </a>

        <div className="flex items-center gap-3">
          {health && (
            <div
              className="font-mono-ui glass-pill hidden items-center gap-2 rounded-lg px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-slate-700 sm:flex dark:text-slate-200"
              title={
                ready
                  ? `Extractor ready${health.ffmpegReady ? ' • FFmpeg ready' : ' • FFmpeg not detected'}`
                  : 'Extractor binary initializing'
              }
            >
              <span
                className={`h-2 w-2 rounded-xs ${
                  ready ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                }`}
              />
              <span>{ready ? 'Engine Online' : 'Engine Setup'}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="pressable glass-pill flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/12"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}

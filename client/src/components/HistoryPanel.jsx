import { RotateCcw, Trash2 } from 'lucide-react';

export function HistoryPanel({ items, onSelectUrl, onClear }) {
  if (!items || items.length === 0) return null;

  return (
    <section className="enter-surface glass-card rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-mono-ui flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-800 dark:text-slate-200">
          <span className="inline-block h-1.5 w-1.5 bg-[#c81e24]" />
          <span>Recent Downloads</span>
        </h3>
        <button
          type="button"
          onClick={onClear}
          className="font-mono-ui pressable flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-slate-500 hover:text-[#c81e24] dark:text-slate-400 dark:hover:text-rose-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Clear</span>
        </button>
      </div>

      <div className="divide-y divide-slate-200/60 dark:divide-white/10">
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                {item.title}
              </p>
              <p className="font-mono-ui text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {item.platform} • {item.quality} •{' '}
                {new Date(item.downloadedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectUrl(item.url)}
              className="font-mono-ui pressable glass-pill flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-700 hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/12"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Load</span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

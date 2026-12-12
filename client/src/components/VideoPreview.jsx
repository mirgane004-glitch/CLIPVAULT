import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Film,
  Layers,
  Loader2,
  Music,
  Sparkles,
  User,
} from 'lucide-react';
import { formatDuration, getProxiedThumbnail } from '../utils/formatters';

function FormatRow({ format, activeJob, onDownload }) {
  const isThisFormatActive = activeJob && activeJob.formatKey === format.key;
  const isBusy =
    activeJob &&
    (activeJob.status === 'queued' ||
      activeJob.status === 'downloading' ||
      activeJob.status === 'processing');

  return (
    <div className="glass-inset flex flex-col gap-2.5 rounded-xl p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            format.kind === 'audio'
              ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
              : 'bg-[#c81e24]/15 text-[#c81e24] dark:text-rose-400'
          }`}
        >
          {format.kind === 'audio' ? <Music className="h-4 w-4" /> : <Film className="h-4 w-4" />}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {format.label}
            </span>
            <span className="font-mono-ui rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-700 dark:bg-white/10 dark:text-slate-200">
              {format.ext}
            </span>
          </div>
          <p className="font-mono-ui text-[11px] text-slate-500 dark:text-slate-400">
            {format.quality} • SIZE: {format.sizeLabel}
          </p>
        </div>
      </div>

      {/* Split dual-block CTA button */}
      <button
        type="button"
        disabled={Boolean(isBusy)}
        onClick={() => onDownload(format)}
        className="split-cta flex shrink-0 items-stretch overflow-hidden rounded-lg shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="font-mono-ui flex items-center justify-center bg-slate-900 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-white dark:bg-[#f2f2f2] dark:text-[#111111]">
          {isThisFormatActive && isBusy ? (
            <span className="tabular-nums">{activeJob.progress || 0}%</span>
          ) : (
            <span>Download</span>
          )}
        </span>
        <span className="split-cta-icon flex items-center justify-center px-2.5 text-white">
          {isThisFormatActive && isBusy ? (
            <Loader2 className="spin-fast h-3.5 w-3.5" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
        </span>
      </button>
    </div>
  );
}

export function VideoPreview({ info, activeJob, onDownload }) {
  if (!info) return null;

  const durationText = formatDuration(info.duration);
  const thumbUrl = getProxiedThumbnail(info.thumbnail);
  const topQuality = info.isCarousel
    ? `${info.items.length} ITEMS`
    : info.formats?.[0]?.quality || 'AUTO';

  return (
    <section className="enter-surface glass-card card-crimson-top rounded-2xl p-5">
      <div className="flex flex-col gap-5 md:flex-row">
        <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 md:w-72 dark:bg-slate-900">
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt={info.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              No preview image
            </div>
          )}
          <span
            className={`font-mono-ui absolute left-2.5 top-2.5 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-white shadow-sm ${
              info.platform === 'youtube' ? 'bg-[#c81e24]' : 'bg-fuchsia-600'
            }`}
          >
            {info.platform}
          </span>
          {durationText && (
            <span className="font-mono-ui absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-md bg-black/80 px-2 py-0.5 text-[11px] font-medium text-white">
              <Clock className="h-3 w-3 text-[#c81e24]" />
              {durationText}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between gap-4">
          <div>
            <h2 className="line-clamp-2 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {info.title}
            </h2>

            {/* Virello-inspired 2x2 bordered spec matrix */}
            <div className="mt-3 grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/10">
              <div className="flex items-center gap-2 border-b border-r border-slate-200/80 px-3 py-2 dark:border-white/10">
                <User className="h-3.5 w-3.5 shrink-0 text-[#c81e24]" />
                <span className="font-mono-ui truncate text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  {info.uploader}
                </span>
              </div>
              <div className="flex items-center gap-2 border-b border-slate-200/80 px-3 py-2 dark:border-white/10">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#c81e24]" />
                <span className="font-mono-ui truncate text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  {durationText || 'SHORT / CLIP'}
                </span>
              </div>
              <div className="flex items-center gap-2 border-r border-slate-200/80 px-3 py-2 dark:border-white/10">
                <Layers className="h-3.5 w-3.5 shrink-0 text-[#c81e24]" />
                <span className="font-mono-ui truncate text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  {info.platform} {info.kind}
                </span>
              </div>
              <div className="flex items-center gap-2 px-3 py-2">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#c81e24]" />
                <span className="font-mono-ui truncate text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  MAX: {topQuality}
                </span>
              </div>
            </div>

            {!info.ffmpegAvailable && (
              <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                FFmpeg is not installed on this server yet, so 1080p+ DASH merging and MP3 conversion
                are unavailable. Progressive formats work normally.
              </p>
            )}
            {info.hdRestrictedOnServer && (
              <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                YouTube restricted 720p/1080p+ adaptive streams on this cloud server IP, so only 360p
                MP4 and MP3 are available here. Configure a residential{' '}
                <code className="font-mono-ui">YTDLP_PROXY</code> or run locally for full 1080p/4K.
              </p>
            )}
          </div>

          {activeJob && (
            <div className="glass-inset rounded-xl p-3">
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
                <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  {activeJob.status === 'ready' && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  )}
                  {activeJob.status === 'error' && <AlertCircle className="h-4 w-4 text-rose-500" />}
                  {activeJob.status !== 'ready' && activeJob.status !== 'error' && (
                    <Loader2 className="spin-fast h-3.5 w-3.5 text-[#c81e24]" />
                  )}
                  <span>{activeJob.error || activeJob.detail}</span>
                </span>
                {activeJob.status !== 'error' && (
                  <span className="font-mono-ui tabular-nums text-slate-500 dark:text-slate-400">
                    {activeJob.progress || 0}%
                  </span>
                )}
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`progress-fill h-full w-full ${
                    activeJob.status === 'error'
                      ? 'bg-rose-500'
                      : activeJob.status === 'ready'
                        ? 'bg-emerald-500'
                        : 'bg-gradient-to-r from-[#c81e24] to-violet-600'
                  }`}
                  style={{
                    transform: `scaleX(${
                      activeJob.status === 'error'
                        ? 1
                        : Math.max(0.05, (activeJob.progress || 0) / 100)
                    })`,
                  }}
                />
              </div>
              {activeJob.status === 'ready' && activeJob.downloadUrl && (
                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <span className="truncate text-slate-500 dark:text-slate-400">
                    {activeJob.filename}
                  </span>
                  <a
                    href={activeJob.downloadUrl}
                    download={activeJob.filename}
                    className="font-mono-ui pressable ml-3 shrink-0 font-semibold uppercase tracking-wider text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    Save again
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {!info.isCarousel ? (
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          {info.formats.map((format) => (
            <FormatRow
              key={format.id}
              format={{ ...format, key: `single-${format.id}` }}
              activeJob={activeJob}
              onDownload={(fmt) => onDownload({ format: fmt, itemIndex: null })}
            />
          ))}
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <h3 className="font-mono-ui flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-700 dark:text-slate-200">
            <span className="inline-block h-1.5 w-1.5 bg-[#c81e24]" />
            <span>Carousel Items ({info.items.length})</span>
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {info.items.map((item) => {
              const itemThumb = getProxiedThumbnail(item.thumbnail);
              return (
                <div key={item.index} className="glass-inset overflow-hidden rounded-xl p-3">
                  <div className="mb-3 flex items-center gap-3">
                    {itemThumb && (
                      <img
                        src={itemThumb}
                        alt={item.title}
                        loading="lazy"
                        className="h-14 w-14 rounded-lg object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-mono-ui truncate text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
                        Item #{item.index}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.isVideo ? 'Video' : 'Media'}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {item.formats.slice(0, 2).map((fmt) => (
                      <FormatRow
                        key={`${item.index}-${fmt.id}`}
                        format={{ ...fmt, key: `item-${item.index}-${fmt.id}` }}
                        activeJob={activeJob}
                        onDownload={(selected) =>
                          onDownload({ format: selected, itemIndex: item.index })
                        }
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

import { ClipboardCopy, Download, Link2 } from 'lucide-react';

const STEPS = [
  {
    step: '01',
    filledDots: 1,
    offsetClass: 'sm:translate-y-0',
    title: 'Copy Video Link',
    description:
      'Open YouTube or Instagram, tap Share on any video, Short, Reel, or Post, and copy the URL.',
    icon: Link2,
  },
  {
    step: '02',
    filledDots: 2,
    offsetClass: 'sm:translate-y-3',
    title: 'Paste & Preview',
    description:
      'Paste the link into the input bar above (or tap Paste) and press Get Video to load formats.',
    icon: ClipboardCopy,
  },
  {
    step: '03',
    filledDots: 3,
    offsetClass: 'sm:translate-y-6',
    title: 'Pick Quality & Save',
    description:
      'Choose 1080p/720p MP4 or MP3 audio and press Download — your file saves straight to your device.',
    icon: Download,
  },
];

export function HowToDownload() {
  return (
    <section className="space-y-4 sm:pb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 bg-[#c81e24]" />
          <h3 className="font-mono-ui text-xs font-semibold uppercase tracking-widest text-slate-700 dark:text-slate-300">
            How To Download
          </h3>
        </div>
        <span className="font-mono-ui text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
          3 Simple Steps
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.step}
              className={`glass-card card-crimson-top rounded-2xl p-4 ${item.offsetClass}`}
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-ui text-xs font-bold tracking-wider text-[#c81e24] dark:text-rose-400">
                    {item.step}
                  </span>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {[1, 2, 3].map((dot) => (
                      <span
                        key={dot}
                        className={`h-1.5 w-1.5 ${
                          dot <= item.filledDots
                            ? 'bg-[#c81e24]'
                            : 'bg-slate-300 dark:bg-white/20'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <Icon className="h-4 w-4 text-slate-400 dark:text-slate-500" />
              </div>

              <h4 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                {item.title}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

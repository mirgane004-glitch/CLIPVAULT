import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { Header } from './components/Header';
import { UrlForm } from './components/UrlForm';
import { VideoPreview } from './components/VideoPreview';
import { HistoryPanel } from './components/HistoryPanel';
import { HowToDownload } from './components/HowToDownload';
import { LegalModal } from './components/LegalModals';
import { ClickRippleLayer } from './components/ClickRippleLayer';
import { AmbientBackground } from './components/AmbientBackground';

const HISTORY_KEY = 'clipvault_history_v1';
const THEME_KEY = 'clipvault_theme_v1';

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved ? saved === 'dark' : true;
  });
  const [health, setHealth] = useState(null);
  const [url, setUrl] = useState('');
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [error, setError] = useState('');
  const [videoInfo, setVideoInfo] = useState(null);
  const [activeJob, setActiveJob] = useState(null);
  const [legalModal, setLegalModal] = useState(null);
  const [history, setHistory] = useState(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const eventSourceRef = useRef(null);
  const pollTimerRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', darkMode ? '#0a0a0c' : '#f5f5f7');
    }
  }, [darkMode]);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setHealth(data))
      .catch(() => {});

    return () => {
      eventSourceRef.current?.close();
      clearInterval(pollTimerRef.current);
    };
  }, []);

  function saveHistoryItem(entry) {
    setHistory((prev) => {
      const next = [entry, ...prev.filter((item) => item.url !== entry.url)].slice(0, 8);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }

  function clearWatchers() {
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
    clearInterval(pollTimerRef.current);
    pollTimerRef.current = null;
  }

  async function fetchVideoInfo(targetUrl) {
    clearWatchers();
    setActiveJob(null);
    setError('');
    setLoadingInfo(true);

    try {
      const res = await fetch('/api/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not fetch video details.');
      }
      setVideoInfo(data);
    } catch (err) {
      setVideoInfo(null);
      setError(err.message || 'Something went wrong while fetching video metadata.');
    } finally {
      setLoadingInfo(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!url.trim()) return;
    fetchVideoInfo(url.trim());
  }

  function triggerBrowserDownload(downloadUrl, filename) {
    const link = document.createElement('a');
    link.href = downloadUrl;
    if (filename) link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function handleJobUpdate(jobData, formatKey, formatMeta) {
    setActiveJob({ ...jobData, formatKey });

    if (jobData.status === 'ready' && jobData.downloadUrl) {
      clearWatchers();
      triggerBrowserDownload(jobData.downloadUrl, jobData.filename);
      if (videoInfo) {
        saveHistoryItem({
          id: jobData.id,
          url: videoInfo.url,
          title: videoInfo.title,
          platform: videoInfo.platform,
          quality: formatMeta.label,
          downloadedAt: Date.now(),
        });
      }
    } else if (jobData.status === 'error') {
      clearWatchers();
    }
  }

  function startPollingFallback(jobId, formatKey, formatMeta) {
    clearInterval(pollTimerRef.current);
    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${jobId}`);
        if (!res.ok) return;
        const jobData = await res.json();
        handleJobUpdate(jobData, formatKey, formatMeta);
      } catch {
        // Retry next tick
      }
    }, 1200);
  }

  async function handleStartDownload({ format, itemIndex }) {
    if (!videoInfo) return;
    clearWatchers();

    const formatKey = format.key;
    setActiveJob({
      id: null,
      formatKey,
      status: 'queued',
      progress: 3,
      detail: 'Starting job...',
    });

    try {
      const res = await fetch('/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: videoInfo.url,
          formatId: format.id,
          itemIndex,
          title: videoInfo.title,
        }),
      });
      const job = await res.json();
      if (!res.ok) {
        throw new Error(job.error || 'Could not start download.');
      }

      handleJobUpdate(job, formatKey, format);

      if (typeof EventSource !== 'undefined') {
        const es = new EventSource(`/api/jobs/${job.id}/events`);
        eventSourceRef.current = es;
        es.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data);
            handleJobUpdate(payload, formatKey, format);
          } catch {
            // Ignore malformed SSE payload
          }
        };
        es.onerror = () => {
          es.close();
          startPollingFallback(job.id, formatKey, format);
        };
      } else {
        startPollingFallback(job.id, formatKey, format);
      }
    } catch (err) {
      setActiveJob({
        formatKey,
        status: 'error',
        progress: 0,
        error: err.message || 'Download failed.',
      });
    }
  }

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-[#f5f5f7] text-slate-900 dark:bg-[#0a0a0c] dark:text-slate-100">
      {/* Ambient gradient mesh behind frosted glass layers */}
      <AmbientBackground darkMode={darkMode} />

      <ClickRippleLayer />

      <div className="relative z-10 flex min-h-dvh flex-col">
        <Header
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          health={health}
        />

        <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 py-10 sm:px-6 sm:py-14">
          <section className="space-y-4 text-center">
            <div className="font-mono-ui glass-pill inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-slate-800 dark:text-slate-200">
              <span className="inline-block h-1.5 w-1.5 bg-[#c81e24]" />
              <span>YouTube HD • Shorts • Instagram Reels &amp; Carousels</span>
            </div>
            <h1 className="font-display text-6xl leading-[0.95] uppercase text-slate-900 sm:text-8xl dark:text-white">
              DOWNLOAD VIDEOS IN{' '}
              <span className="text-[#c81e24] dark:text-rose-400">SECONDS</span>
            </h1>
            <p className="mx-auto max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-300/90">
              Paste any YouTube or Instagram link to preview quality options, extract MP3 audio, or
              save crisp MP4 videos directly to your device.
            </p>
          </section>

          <UrlForm url={url} onChange={setUrl} onSubmit={handleSubmit} loading={loadingInfo} />

          {error && (
            <div
              role="alert"
              className="enter-surface glass-card flex items-start gap-3 rounded-xl border-rose-500/35 bg-rose-500/12 p-4 text-sm text-rose-700 dark:text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <VideoPreview info={videoInfo} activeJob={activeJob} onDownload={handleStartDownload} />

          {!videoInfo && !loadingInfo && (
            <section className="grid gap-4 sm:grid-cols-3">
              <div className="glass-card card-crimson-top rounded-2xl p-4">
                <Zap className="h-5 w-5 text-[#c81e24] dark:text-rose-400" />
                <h2 className="mt-2.5 text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  Up to 1080p &amp; MP3
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Automatically merges high-bitrate video and audio streams into clean MP4 or MP3.
                </p>
              </div>
              <div className="glass-card card-crimson-top rounded-2xl p-4">
                <Sparkles className="h-5 w-5 text-[#c81e24] dark:text-rose-400" />
                <h2 className="mt-2.5 text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  Instagram Carousels
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Supports Reels, single posts, and multi-slide carousel items with proxied previews.
                </p>
              </div>
              <div className="glass-card card-crimson-top rounded-2xl p-4">
                <ShieldCheck className="h-5 w-5 text-[#c81e24] dark:text-rose-400" />
                <h2 className="mt-2.5 text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  Auto-Cleanup &amp; Safe
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Temporary files are purged automatically after transfer with strict URL validation.
                </p>
              </div>
            </section>
          )}

          <HistoryPanel
            items={history}
            onSelectUrl={(savedUrl) => {
              setUrl(savedUrl);
              fetchVideoInfo(savedUrl);
            }}
            onClear={() => {
              setHistory([]);
              localStorage.removeItem(HISTORY_KEY);
            }}
          />

          <HowToDownload />
        </main>

        <footer className="glass-header border-b-0 border-t-2 border-t-[#c81e24] py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center text-xs text-slate-600 dark:text-slate-400">
          <div className="mx-auto max-w-4xl space-y-2.5 px-4">
            <p>
              All media is downloaded directly from its original public source. ClipVault does not
              host any content. Users are responsible for respecting copyright and platform Terms of
              Service.
            </p>
            <div className="font-mono-ui flex items-center justify-center gap-5 text-[11px] font-medium uppercase tracking-wider">
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="pressable hover:text-slate-900 hover:underline dark:hover:text-white"
              >
                Terms &amp; Copyright
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="pressable hover:text-slate-900 hover:underline dark:hover:text-white"
              >
                Privacy Policy
              </button>
            </div>
          </div>
        </footer>
      </div>

      <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />
    </div>
  );
}

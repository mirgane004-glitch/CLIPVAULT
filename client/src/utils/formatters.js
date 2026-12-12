export function detectPlatform(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'youtu.be' ||
      host.endsWith('youtube.com') ||
      host.endsWith('youtube-nocookie.com')
    ) {
      return 'youtube';
    }
    if (host.endsWith('instagram.com')) {
      return 'instagram';
    }
  } catch {
    if (/youtube\.com|youtu\.be/i.test(trimmed)) return 'youtube';
    if (/instagram\.com/i.test(trimmed)) return 'instagram';
  }
  return null;
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getProxiedThumbnail(rawUrl) {
  if (!rawUrl) return null;
  return `/api/thumbnail?url=${encodeURIComponent(rawUrl)}`;
}

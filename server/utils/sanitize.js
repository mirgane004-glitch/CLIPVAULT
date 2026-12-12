/**
 * Sanitizes a media title into a safe attachment filename.
 */
function sanitizeFilename(name, ext = 'mp4') {
  const cleanExt = String(ext || 'mp4')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8) || 'mp4';

  const base = String(name || 'video')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\.{2,}/g, '')
    .replace(/^\.+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90)
    .replace(/[. ]+$/, '');

  const safeBase = base || 'video';
  return `${safeBase}.${cleanExt}`;
}

/**
 * Formats byte counts into human-readable sizes.
 */
function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return null;
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

/**
 * Converts raw yt-dlp stderr output into safe, user-facing messages.
 */
function mapYtDlpError(stderr = '') {
  const text = String(stderr);
  const lower = text.toLowerCase();

  if (lower.includes('sign in to confirm') || lower.includes('not a bot')) {
    return {
      status: 503,
      message:
        'YouTube requested bot verification from this server IP. On Render/Railway, add YTDLP_COOKIES_BASE64 or YTDLP_PROXY in Environment Variables.',
    };
  }
  if (lower.includes('failed to extract any player response')) {
    return {
      status: 503,
      message:
        'YouTube blocked player extraction from this cloud server IP. Add YTDLP_COOKIES_BASE64 or YTDLP_PROXY in Render Environment Variables.',
    };
  }
  if (lower.includes('http error 429') || lower.includes('too many requests')) {
    return {
      status: 429,
      message:
        'Platform temporarily rate-limited this server IP (429). Try again shortly or configure YTDLP_PROXY / YTDLP_COOKIES_BASE64.',
    };
  }
  if (lower.includes('login required') || lower.includes('rate-limit reached') || lower.includes('requested content is not available')) {
    return {
      status: 403,
      message: 'This post is private, login-protected, or temporarily rate-limited by the platform.',
    };
  }
  if (lower.includes('age') && lower.includes('confirm')) {
    return {
      status: 403,
      message: 'This content is age-restricted and cannot be downloaded anonymously.',
    };
  }
  if (lower.includes('geo') || lower.includes('not available in your country') || lower.includes('region')) {
    return {
      status: 451,
      message: 'This video is unavailable in the hosting server region.',
    };
  }
  if (lower.includes('video unavailable') || lower.includes('404') || lower.includes('does not exist') || lower.includes('removed')) {
    return {
      status: 404,
      message: 'Video not found, deleted, or set to private.',
    };
  }
  if (lower.includes('file is larger than max-filesize') || lower.includes('max-filesize')) {
    return {
      status: 413,
      message: 'This video exceeds the server maximum file size limit.',
    };
  }
  if (lower.includes('ffmpeg') && (lower.includes('not found') || lower.includes('not installed'))) {
    return {
      status: 500,
      message: 'FFmpeg is not available on this server to merge high-resolution video or convert MP3 audio.',
    };
  }

  return {
    status: 502,
    message: 'Could not extract this video right now. Please verify the link is public and try again.',
  };
}

module.exports = {
  sanitizeFilename,
  formatBytes,
  mapYtDlpError,
};

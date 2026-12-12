const { URL } = require('url');

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const INSTAGRAM_HOSTS = new Set([
  'instagram.com',
  'www.instagram.com',
  'm.instagram.com',
]);

const ALLOWED_THUMBNAIL_SUFFIXES = [
  '.ytimg.com',
  '.ggpht.com',
  '.googleusercontent.com',
  '.cdninstagram.com',
  '.fbcdn.net',
  'cdninstagram.com',
  'ytimg.com',
];

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{6,20}$/;
const IG_SHORTCODE_REGEX = /^[A-Za-z0-9_-]{5,30}$/;

function isPrivateOrLocalHostname(hostname) {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === '0.0.0.0' ||
    lower === '[::1]' ||
    lower === '::1'
  ) {
    return true;
  }

  // Reject raw IPv4 addresses
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) {
    return true;
  }

  // Reject bracketed IPv6 addresses
  if (lower.startsWith('[') && lower.endsWith(']')) {
    return true;
  }

  return false;
}

/**
 * Validates and normalizes a public YouTube or Instagram video URL.
 * Rejects private hosts, non-HTTP(S) schemes, and unsupported paths.
 */
function validateMediaUrl(rawInput) {
  if (typeof rawInput !== 'string') {
    return { valid: false, error: 'Please enter a YouTube or Instagram URL.' };
  }

  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 2048) {
    return { valid: false, error: 'Please enter a valid URL (under 2048 characters).' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid URL format. Include https:// and try again.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http:// and https:// URLs are supported.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URLs with embedded credentials are not allowed.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (isPrivateOrLocalHostname(hostname)) {
    return { valid: false, error: 'Local or private network URLs are not allowed.' };
  }

  if (YOUTUBE_HOSTS.has(hostname)) {
    return validateYouTubeUrl(parsed, hostname);
  }

  if (INSTAGRAM_HOSTS.has(hostname)) {
    return validateInstagramUrl(parsed);
  }

  return {
    valid: false,
    error: 'Unsupported website. Only public YouTube and Instagram URLs are supported.',
  };
}

function validateYouTubeUrl(parsed, hostname) {
  let videoId = null;
  let kind = 'video';

  if (hostname === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    if (seg && VIDEO_ID_REGEX.test(seg)) {
      videoId = seg;
    }
  } else {
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (parsed.pathname === '/watch') {
      const v = parsed.searchParams.get('v');
      if (v && VIDEO_ID_REGEX.test(v)) {
        videoId = v;
      }
    } else if (
      segments.length >= 2 &&
      ['shorts', 'live', 'embed', 'v'].includes(segments[0]) &&
      VIDEO_ID_REGEX.test(segments[1])
    ) {
      videoId = segments[1];
      kind = segments[0] === 'shorts' ? 'short' : 'video';
    }
  }

  if (!videoId) {
    return {
      valid: false,
      error: 'Please enter a specific YouTube video or Shorts link (not a channel or playlist page).',
    };
  }

  // Normalize to clean watch/shorts URL so playlists or tracking params are never downloaded
  const normalizedUrl =
    kind === 'short'
      ? `https://www.youtube.com/shorts/${videoId}`
      : `https://www.youtube.com/watch?v=${videoId}`;

  return {
    valid: true,
    platform: 'youtube',
    kind,
    id: videoId,
    normalizedUrl,
  };
}

function validateInstagramUrl(parsed) {
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2) {
    return {
      valid: false,
      error: 'Please enter a direct Instagram Reel, Post (/p/), or TV (/tv/) URL.',
    };
  }

  const [type, shortcode] = segments;
  if (type === 'stories') {
    return {
      valid: false,
      error: 'Instagram Stories usually require account login and are not supported.',
    };
  }

  if (!['reel', 'reels', 'p', 'tv'].includes(type) || !IG_SHORTCODE_REGEX.test(shortcode)) {
    return {
      valid: false,
      error: 'Unsupported Instagram URL. Use a link like instagram.com/reel/... or instagram.com/p/....',
    };
  }

  const canonicalType = type === 'reels' ? 'reel' : type;
  return {
    valid: true,
    platform: 'instagram',
    kind: canonicalType === 'reel' ? 'reel' : 'post',
    id: shortcode,
    normalizedUrl: `https://www.instagram.com/${canonicalType}/${shortcode}/`,
  };
}

/**
 * Validates thumbnail URLs before proxying them to prevent SSRF.
 */
function isAllowedThumbnailUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrLocalHostname(host)) return false;

  return ALLOWED_THUMBNAIL_SUFFIXES.some(
    (suffix) => host === suffix.replace(/^\./, '') || host.endsWith(suffix)
  );
}

module.exports = {
  validateMediaUrl,
  isAllowedThumbnailUrl,
};

const os = require('os');
const path = require('path');
require('dotenv').config();

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const rootDir = path.resolve(__dirname, '..');

const config = {
  rootDir,
  port: parsePositiveInt(process.env.PORT, 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  trustProxy: process.env.TRUST_PROXY || '1',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60 * 60 * 1000),
  rateLimitMaxInfo: parsePositiveInt(process.env.RATE_LIMIT_MAX_INFO, 60),
  rateLimitMaxDownload: parsePositiveInt(process.env.RATE_LIMIT_MAX_DOWNLOAD, 20),
  maxConcurrentJobs: parsePositiveInt(process.env.MAX_CONCURRENT_JOBS, 2),
  maxDurationSeconds: parsePositiveInt(process.env.MAX_DURATION_SECONDS, 3600),
  maxFilesizeMb: parsePositiveInt(process.env.MAX_FILESIZE_MB, 500),
  fileTtlMs: parsePositiveInt(process.env.FILE_TTL_MS, 15 * 60 * 1000),
  infoTimeoutMs: parsePositiveInt(process.env.INFO_TIMEOUT_MS, 60 * 1000),
  downloadTimeoutMs: parsePositiveInt(process.env.DOWNLOAD_TIMEOUT_MS, 10 * 60 * 1000),
  tempDir: process.env.TEMP_DIR || path.join(os.tmpdir(), 'yt-ig-downloader'),
  binDir: path.join(rootDir, 'bin'),
  ytdlpPath: process.env.YTDLP_PATH || '',
  ffmpegPath: process.env.FFMPEG_PATH || '',
  ytdlpProxy: process.env.YTDLP_PROXY || '',
  ytdlpCookiesFile: process.env.YTDLP_COOKIES_FILE || '',
  ytdlpCookiesBase64: process.env.YTDLP_COOKIES_BASE64 || '',
  autoDownloadYtDlp: process.env.AUTO_DOWNLOAD_YTDLP !== 'false',
};

module.exports = config;

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const config = require('../config');

const isWindows = process.platform === 'win32';

function testExecutable(binPath, args = ['--version']) {
  if (!binPath) return null;
  try {
    const result = spawnSync(binPath, args, {
      shell: false,
      stdio: 'pipe',
      encoding: 'utf8',
      timeout: 15000,
    });
    if (result.error || result.status !== 0) {
      if (result.error && result.error.code !== 'ENOENT') {
        console.warn(`[binaries] Failed running ${binPath}: ${result.error.message}`);
      }
      return null;
    }
    const firstLine = (result.stdout || result.stderr || '').split(/\r?\n/)[0]?.trim() || 'available';
    return { path: binPath, version: firstLine };
  } catch {
    return null;
  }
}

function resolveYtDlp() {
  const candidates = [
    config.ytdlpPath,
    path.join(config.binDir, isWindows ? 'yt-dlp.exe' : 'yt-dlp'),
    'yt-dlp',
  ].filter(Boolean);

  for (const candidate of candidates) {
    const check = testExecutable(candidate, ['--version']);
    if (check) return check;
  }
  return null;
}

function resolveFfmpeg() {
  const candidates = [
    config.ffmpegPath,
    path.join(config.binDir, isWindows ? 'ffmpeg.exe' : 'ffmpeg'),
    'ffmpeg',
  ].filter(Boolean);

  for (const candidate of candidates) {
    const check = testExecutable(candidate, ['-version']);
    if (check) return check;
  }
  return null;
}

function resolveDeno() {
  return testExecutable('deno', ['--version']);
}

let pendingDownload = null;

async function ensureYtDlp() {
  const existing = resolveYtDlp();
  if (existing) return existing;

  if (!config.autoDownloadYtDlp) {
    throw new Error('yt-dlp binary not found and AUTO_DOWNLOAD_YTDLP is disabled.');
  }

  if (pendingDownload) return pendingDownload;

  pendingDownload = (async () => {
    await fs.promises.mkdir(config.binDir, { recursive: true });
    const filename = isWindows ? 'yt-dlp.exe' : 'yt-dlp';
    const dest = path.join(config.binDir, filename);
    const tmpDest = `${dest}.tmp`;

    const downloadUrl = isWindows
      ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
      : process.arch === 'arm64'
        ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux_aarch64'
        : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux';

    const res = await fetch(downloadUrl, { redirect: 'follow' });
    if (!res.ok || !res.body) {
      throw new Error(`Failed to download yt-dlp (${res.status} ${res.statusText})`);
    }

    await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(tmpDest));
    if (!isWindows) {
      await fs.promises.chmod(tmpDest, 0o755);
    }
    await fs.promises.rename(tmpDest, dest);

    const verified = testExecutable(dest, ['--version']);
    if (!verified) {
      throw new Error('Downloaded yt-dlp binary failed verification.');
    }
    return verified;
  })().finally(() => {
    pendingDownload = null;
  });

  return pendingDownload;
}

function getBinaryStatus() {
  return {
    ytdlp: resolveYtDlp(),
    ffmpeg: resolveFfmpeg(),
    deno: resolveDeno(),
  };
}

module.exports = {
  resolveYtDlp,
  resolveFfmpeg,
  resolveDeno,
  ensureYtDlp,
  getBinaryStatus,
};

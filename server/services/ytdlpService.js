const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const config = require('../config');
const { ensureYtDlp, resolveDeno, resolveFfmpeg } = require('../utils/binaries');
const { formatBytes, mapYtDlpError, sanitizeFilename } = require('../utils/sanitize');

const INFO_CACHE_TTL_MS = 5 * 60 * 1000;
const infoCache = new Map();

function getCachedInfo(url) {
  const entry = infoCache.get(url);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    infoCache.delete(url);
    return null;
  }
  return entry.data;
}

function setCachedInfo(url, data) {
  if (infoCache.size >= 100) {
    const oldestKey = infoCache.keys().next().value;
    if (oldestKey) infoCache.delete(oldestKey);
  }
  infoCache.set(url, { data, expiresAt: Date.now() + INFO_CACHE_TTL_MS });
}

function buildBaseArgs(ffmpegInfo) {
  const denoInfo = resolveDeno();
  const jsRuntime = denoInfo?.path ? `deno:${denoInfo.path}` : `node:${process.execPath}`;

  const args = [
    '--force-ipv4',
    '--socket-timeout',
    '15',
    '--js-runtimes',
    jsRuntime,
  ];

  // Only pass --ffmpeg-location when it's an explicit file path (bare 'ffmpeg' breaks yt-dlp os.path.exists)
  if (ffmpegInfo?.path && (path.isAbsolute(ffmpegInfo.path) || ffmpegInfo.path.includes(path.sep))) {
    args.push('--ffmpeg-location', ffmpegInfo.path);
  }
  if (config.ytdlpProxy) {
    args.push('--proxy', config.ytdlpProxy);
  }
  if (config.ytdlpCookiesFile && fs.existsSync(config.ytdlpCookiesFile)) {
    args.push('--cookies', config.ytdlpCookiesFile);
  }
  return args;
}

function runYtDlpJson(binPath, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(binPath, args, { shell: false, windowsHide: true });
    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGTERM');
        console.warn('[yt-dlp timeout]', stderr.slice(0, 600));
        reject(new Error('Metadata lookup timed out. Please try again.'));
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (code !== 0) {
        console.warn('[yt-dlp error]', stderr.slice(0, 800));
        const mapped = mapYtDlpError(stderr);
        const error = new Error(mapped.message);
        error.status = mapped.status;
        error.rawStderr = stderr;
        return reject(error);
      }

      if (stderr && stderr.trim()) {
        console.warn('[yt-dlp warn]', stderr.slice(0, 600));
      }

      try {
        const parsed = JSON.parse(stdout);
        return resolve(parsed);
      } catch {
        const error = new Error('Received unexpected metadata format from extractor.');
        error.status = 502;
        return reject(error);
      }
    });
  });
}

function pickBestAudioSize(formats = []) {
  const audioFormats = formats.filter(
    (f) => f && f.vcodec === 'none' && f.acodec && f.acodec !== 'none'
  );
  audioFormats.sort((a, b) => (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0));
  const best = audioFormats[0];
  return best ? best.filesize || best.filesize_approx || null : null;
}

function estimateVideoSize(formats = [], maxHeight, hasFfmpeg) {
  if (!Array.isArray(formats) || formats.length === 0) return null;

  const progressive = formats.filter(
    (f) =>
      f &&
      f.vcodec &&
      f.vcodec !== 'none' &&
      f.acodec &&
      f.acodec !== 'none' &&
      (!maxHeight || (f.height && f.height <= maxHeight))
  );

  if (!hasFfmpeg && progressive.length > 0) {
    progressive.sort((a, b) => (b.height || 0) - (a.height || 0));
    return progressive[0].filesize || progressive[0].filesize_approx || null;
  }

  const videoOnly = formats.filter(
    (f) =>
      f &&
      f.vcodec &&
      f.vcodec !== 'none' &&
      (!f.acodec || f.acodec === 'none') &&
      (!maxHeight || (f.height && f.height <= maxHeight))
  );

  if (videoOnly.length > 0) {
    videoOnly.sort((a, b) => {
      const hDiff = (b.height || 0) - (a.height || 0);
      if (hDiff !== 0) return hDiff;
      return (b.tbr || 0) - (a.tbr || 0);
    });
    const vSize = videoOnly[0].filesize || videoOnly[0].filesize_approx || null;
    const aSize = pickBestAudioSize(formats);
    if (vSize && aSize) return vSize + aSize;
    return vSize || null;
  }

  if (progressive.length > 0) {
    progressive.sort((a, b) => (b.height || 0) - (a.height || 0));
    return progressive[0].filesize || progressive[0].filesize_approx || null;
  }

  return null;
}

function buildFormatOptions(info, hasFfmpeg, platform) {
  const formats = Array.isArray(info.formats) ? info.formats : [];
  const heights = formats
    .map((f) => f?.height)
    .filter((h) => Number.isFinite(h) && h > 0);
  const maxAvailableHeight = heights.length ? Math.max(...heights) : info.height || 1080;

  const options = [];

  if (platform === 'instagram') {
    const estSize = estimateVideoSize(formats, null, hasFfmpeg);
    options.push({
      id: 'best',
      label: maxAvailableHeight >= 1080 ? 'Full HD (MP4)' : `Best Video (${maxAvailableHeight}p MP4)`,
      kind: 'video',
      ext: 'mp4',
      quality: `${maxAvailableHeight}p`,
      sizeLabel: formatBytes(estSize) || 'Auto',
      requiresFfmpeg: false,
    });
  } else {
    const presets = [1080, 720, 480, 360].filter((h) => h <= Math.max(maxAvailableHeight, 360));
    if (maxAvailableHeight >= 1440) {
      presets.unshift(1440);
    }

    for (const h of presets) {
      const needsMerge = h >= 1080;
      if (needsMerge && !hasFfmpeg) continue;

      const estSize = estimateVideoSize(formats, h, hasFfmpeg);
      options.push({
        id: `mp4-${h}`,
        label: h >= 1080 ? `${h}p HD (MP4)` : `${h}p (MP4)`,
        kind: 'video',
        ext: 'mp4',
        quality: `${h}p`,
        height: h,
        sizeLabel: formatBytes(estSize) || 'Auto',
        requiresFfmpeg: needsMerge,
      });
    }

    if (options.length === 0) {
      options.push({
        id: 'best',
        label: 'Best Compatible (MP4)',
        kind: 'video',
        ext: 'mp4',
        quality: 'best',
        sizeLabel: formatBytes(estimateVideoSize(formats, null, hasFfmpeg)) || 'Auto',
        requiresFfmpeg: false,
      });
    }
  }

  const audioSize = pickBestAudioSize(formats);
  options.push({
    id: hasFfmpeg ? 'audio-mp3' : 'audio-m4a',
    label: hasFfmpeg ? 'Audio Only (MP3)' : 'Audio Only (M4A)',
    kind: 'audio',
    ext: hasFfmpeg ? 'mp3' : 'm4a',
    quality: hasFfmpeg ? '192kbps' : 'Best Audio',
    sizeLabel: formatBytes(audioSize) || 'Auto',
    requiresFfmpeg: hasFfmpeg,
  });

  return options;
}

function buildInfoResponse(rawInfo, validated, hasFfmpeg) {
  const isCarousel = rawInfo._type === 'playlist' && Array.isArray(rawInfo.entries);

  if (isCarousel) {
    const entries = rawInfo.entries.filter(Boolean);
    const items = entries.map((entry, index) => ({
      index: index + 1,
      title: entry.title || `Slide ${index + 1}`,
      thumbnail: entry.thumbnail || rawInfo.thumbnail || null,
      duration: entry.duration || null,
      isVideo: Boolean(entry.vcodec && entry.vcodec !== 'none') || Boolean(entry.duration),
      formats: buildFormatOptions(entry, hasFfmpeg, validated.platform),
    }));

    return {
      platform: validated.platform,
      kind: 'carousel',
      id: validated.id,
      url: validated.normalizedUrl,
      title: rawInfo.title || `Instagram Carousel (${items.length} items)`,
      uploader: rawInfo.uploader || rawInfo.channel || '@instagram',
      duration: null,
      thumbnail: items[0]?.thumbnail || rawInfo.thumbnail || null,
      ffmpegAvailable: hasFfmpeg,
      isCarousel: true,
      items,
      formats: [],
    };
  }

  const duration = Number.isFinite(rawInfo.duration) ? Math.round(rawInfo.duration) : null;
  if (duration && duration > config.maxDurationSeconds) {
    const error = new Error(
      `Video exceeds the server maximum duration limit of ${Math.round(config.maxDurationSeconds / 60)} minutes.`
    );
    error.status = 413;
    throw error;
  }

  return {
    platform: validated.platform,
    kind: validated.kind,
    id: rawInfo.id || validated.id,
    url: validated.normalizedUrl,
    title: rawInfo.title || 'Untitled Video',
    uploader: rawInfo.uploader || rawInfo.channel || rawInfo.uploader_id || 'Unknown Creator',
    duration,
    thumbnail: rawInfo.thumbnail || null,
    ffmpegAvailable: hasFfmpeg,
    isCarousel: false,
    items: [],
    formats: buildFormatOptions(rawInfo, hasFfmpeg, validated.platform),
  };
}

function getMaxVideoHeight(rawInfo) {
  const formats = Array.isArray(rawInfo?.formats) ? rawInfo.formats : [];
  let maxH = 0;
  for (const f of formats) {
    if (f && f.vcodec && f.vcodec !== 'none' && Number.isFinite(f.height) && f.height > maxH) {
      maxH = f.height;
    }
  }
  return maxH;
}

async function getVideoInfo(validated) {
  const cached = getCachedInfo(validated.normalizedUrl);
  if (cached) return cached;

  const ytdlp = await ensureYtDlp();
  const ffmpegInfo = resolveFfmpeg();
  const hasFfmpeg = Boolean(ffmpegInfo);

  const baseArgs = [
    ...buildBaseArgs(ffmpegInfo),
    '--dump-single-json',
    '--skip-download',
    '--no-check-formats',
  ];

  // For YouTube, avoid playlists; for Instagram /p/, allow carousel entries
  if (validated.platform === 'youtube') {
    baseArgs.push('--no-playlist');
  } else {
    baseArgs.push('--playlist-items', '1-10');
  }

  const primaryArgs =
    validated.platform === 'youtube'
      ? [...baseArgs, '--extractor-args', 'youtube:player_client=web_embedded,default', validated.normalizedUrl]
      : [...baseArgs, validated.normalizedUrl];

  let rawInfo;
  try {
    rawInfo = await runYtDlpJson(ytdlp.path, primaryArgs, config.infoTimeoutMs);
  } catch (err) {
    const raw = (err.rawStderr || err.message || '').toLowerCase();
    if (
      validated.platform === 'youtube' &&
      (raw.includes('player response') ||
        raw.includes('not a bot') ||
        raw.includes('403') ||
        raw.includes('timed out'))
    ) {
      const hasCookies = Boolean(config.ytdlpCookiesFile && fs.existsSync(config.ytdlpCookiesFile));
      const fallbackClient = hasCookies ? 'tv,mweb,web' : 'android_sdkless,ios,android_vr';
      const fallbackArgs = [
        ...baseArgs,
        '--extractor-args',
        `youtube:player_client=${fallbackClient}`,
        validated.normalizedUrl,
      ];
      rawInfo = await runYtDlpJson(ytdlp.path, fallbackArgs, config.infoTimeoutMs);
    } else {
      throw err;
    }
  }

  // If primary YouTube client returned only 360p (<=360), try web_embedded+tv+web once for HD streams
  if (validated.platform === 'youtube' && getMaxVideoHeight(rawInfo) <= 360) {
    try {
      const hdRetryArgs = [
        ...baseArgs,
        '--extractor-args',
        'youtube:player_client=web,web_embedded,tv',
        validated.normalizedUrl,
      ];
      const retryInfo = await runYtDlpJson(ytdlp.path, hdRetryArgs, config.infoTimeoutMs);
      if (getMaxVideoHeight(retryInfo) > getMaxVideoHeight(rawInfo)) {
        rawInfo = retryInfo;
      }
    } catch {
      // Keep original 360p info if HD retry fails
    }
  }

  const result = buildInfoResponse(rawInfo, validated, hasFfmpeg);
  const maxHeight = Math.max(
    0,
    ...(result.formats || []).map((f) => f.height || 0)
  );
  if (validated.platform !== 'youtube' || maxHeight >= 720) {
    setCachedInfo(validated.normalizedUrl, result);
  }
  return result;
}

function buildDownloadArgs({ url, platform, formatId, itemIndex, jobDir, ffmpegInfo }) {
  const hasFfmpeg = Boolean(ffmpegInfo);
  const args = [
    ...buildBaseArgs(ffmpegInfo),
    '--newline',
    '--progress',
    '--no-overwrites',
    '--max-filesize',
    `${config.maxFilesizeMb}M`,
    '-o',
    path.join(jobDir, '%(title).80s.%(ext)s'),
  ];

  if (platform === 'youtube') {
    args.push('--extractor-args', 'youtube:player_client=web_embedded,default');
  }

  if (itemIndex && Number.isInteger(itemIndex) && itemIndex > 0) {
    args.push('--playlist-items', String(itemIndex));
  } else {
    args.push('--no-playlist');
  }

  if (formatId === 'audio-mp3') {
    if (!hasFfmpeg) {
      const error = new Error('FFmpeg is required on the server for MP3 conversion.');
      error.status = 400;
      throw error;
    }
    args.push('-f', 'bestaudio/best', '-x', '--audio-format', 'mp3', '--audio-quality', '192K');
  } else if (formatId === 'audio-m4a') {
    args.push('-f', 'bestaudio[ext=m4a]/bestaudio/best');
  } else if (formatId && formatId.startsWith('mp4-')) {
    const height = Number.parseInt(formatId.replace('mp4-', ''), 10) || 720;
    if (hasFfmpeg) {
      args.push(
        '-f',
        `bestvideo[height<=${height}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=${height}]+bestaudio/best[height<=${height}][ext=mp4]/best[height<=${height}]/best`,
        '--merge-output-format',
        'mp4'
      );
    } else {
      args.push('-f', `best[height<=${height}][ext=mp4]/best[height<=${height}]/best`);
    }
  } else {
    if (hasFfmpeg) {
      args.push('-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best', '--merge-output-format', 'mp4');
    } else {
      args.push('-f', 'best[ext=mp4]/best');
    }
  }

  args.push(url);
  return args;
}

function spawnDownloadProcess(ytdlpPath, args, onProgress) {
  return new Promise((resolve, reject) => {
    const child = spawn(ytdlpPath, args, { shell: false, windowsHide: true });
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGTERM');
        reject(new Error('Download timed out on server.'));
      }
    }, config.downloadTimeoutMs);

    const handleLine = (line) => {
      const pctMatch = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%/i);
      if (pctMatch) {
        const pct = Math.min(99, Math.max(0, Math.round(Number.parseFloat(pctMatch[1]))));
        onProgress?.({ status: 'downloading', progress: pct, detail: `Downloading (${pct}%)...` });
        return;
      }

      if (line.includes('[Merger]') || line.includes('[ExtractAudio]') || line.includes('[Fixup')) {
        onProgress?.({ status: 'processing', progress: 99, detail: 'Processing media with FFmpeg...' });
      }
    };

    let stdoutBuffer = '';
    child.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk.toString('utf8');
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() || '';
      lines.forEach(handleLine);
    });

    child.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      stderr += text;
      text.split(/\r?\n/).forEach(handleLine);
    });

    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) {
        console.warn('[yt-dlp error]', stderr.slice(0, 800));
        const mapped = mapYtDlpError(stderr);
        const error = new Error(mapped.message);
        error.status = mapped.status;
        error.rawStderr = stderr;
        return reject(error);
      }

      if (stderr && stderr.trim()) {
        console.warn('[yt-dlp warn]', stderr.slice(0, 600));
      }
      return resolve();
    });
  });
}

async function downloadMedia({ validated, formatId, itemIndex, jobDir, onProgress }) {
  const ytdlp = await ensureYtDlp();
  const ffmpegInfo = resolveFfmpeg();

  await fs.promises.mkdir(jobDir, { recursive: true });
  const args = buildDownloadArgs({
    url: validated.normalizedUrl,
    platform: validated.platform,
    formatId,
    itemIndex,
    jobDir,
    ffmpegInfo,
  });

  try {
    await spawnDownloadProcess(ytdlp.path, args, onProgress);
  } catch (err) {
    const raw = (err.rawStderr || err.message || '').toLowerCase();
    if (
      validated.platform === 'youtube' &&
      (raw.includes('player response') || raw.includes('not a bot'))
    ) {
      const hasCookies = Boolean(config.ytdlpCookiesFile && fs.existsSync(config.ytdlpCookiesFile));
      const fallbackClient = hasCookies
        ? 'android_sdkless,web_embedded,web'
        : 'android_sdkless,ios,android_vr';
      const fallbackArgs = [
        ...args.slice(0, -1),
        '--extractor-args',
        `youtube:player_client=${fallbackClient}`,
        validated.normalizedUrl,
      ];
      await spawnDownloadProcess(ytdlp.path, fallbackArgs, onProgress);
    } else {
      throw err;
    }
  }

  const entries = await fs.promises.readdir(jobDir);
  const completedFiles = entries.filter(
    (name) => !name.endsWith('.part') && !name.endsWith('.ytdl') && !name.endsWith('.temp')
  );

  if (completedFiles.length === 0) {
    throw new Error('Download finished, but no output file was generated.');
  }

  // Pick largest file in case thumbnail/metadata sidecars exist
  const stats = await Promise.all(
    completedFiles.map(async (name) => {
      const fullPath = path.join(jobDir, name);
      const stat = await fs.promises.stat(fullPath);
      return { name, fullPath, size: stat.size };
    })
  );
  stats.sort((a, b) => b.size - a.size);
  const output = stats[0];

  const ext = path.extname(output.name).replace('.', '') || 'mp4';
  const baseName = path.basename(output.name, path.extname(output.name));
  const safeName = sanitizeFilename(baseName, ext);

  const mimeMap = {
    mp4: 'video/mp4',
    webm: 'video/webm',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
  };

  return {
    filePath: output.fullPath,
    filename: safeName,
    mimeType: mimeMap[ext.toLowerCase()] || 'application/octet-stream',
    sizeBytes: output.size,
  };
}

module.exports = {
  getVideoInfo,
  downloadMedia,
  buildFormatOptions,
  mapYtDlpError,
};

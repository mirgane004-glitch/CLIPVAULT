const fs = require('fs');
const express = require('express');
const config = require('../config');
const { validateMediaUrl, isAllowedThumbnailUrl } = require('../utils/urlValidator');
const { getBinaryStatus } = require('../utils/binaries');
const defaultYtdlpService = require('../services/ytdlpService');
const defaultJobManager = require('../services/jobManager');
const { infoLimiter, downloadLimiter } = require('../middleware/rateLimit');

function createApiRouter({
  ytdlpService = defaultYtdlpService,
  jobManager = defaultJobManager,
  enableRateLimit = true,
} = {}) {
  const router = express.Router();
  const maybeInfoLimit = enableRateLimit ? infoLimiter : (req, res, next) => next();
  const maybeDownloadLimit = enableRateLimit ? downloadLimiter : (req, res, next) => next();

  router.get('/health', (req, res) => {
    const binaries = getBinaryStatus();
    res.json({
      status: 'ok',
      ytdlpReady: Boolean(binaries.ytdlp),
      ytdlpVersion: binaries.ytdlp?.version || null,
      ffmpegReady: Boolean(binaries.ffmpeg),
      ffmpegVersion: binaries.ffmpeg?.version || null,
      denoReady: Boolean(binaries.deno),
      cookiesLoaded: Boolean(config.ytdlpCookiesFile),
      limits: {
        maxConcurrentJobs: config.maxConcurrentJobs,
        maxDurationSeconds: config.maxDurationSeconds,
        maxFilesizeMb: config.maxFilesizeMb,
      },
    });
  });

  router.post('/info', maybeInfoLimit, async (req, res) => {
    const validation = validateMediaUrl(req.body?.url);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const info = await ytdlpService.getVideoInfo(validation);
      return res.json(info);
    } catch (err) {
      const status = err.status || 502;
      return res.status(status).json({
        error: err.message || 'Could not retrieve video information.',
      });
    }
  });

  router.get('/thumbnail', async (req, res) => {
    const targetUrl = req.query?.url;
    if (!isAllowedThumbnailUrl(targetUrl)) {
      return res.status(400).json({ error: 'Invalid or disallowed thumbnail URL.' });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const upstream = await fetch(targetUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; MediaPreview/1.0)',
        },
      });
      clearTimeout(timer);

      if (!upstream.ok) {
        return res.status(502).json({ error: 'Unable to fetch thumbnail.' });
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        return res.status(400).json({ error: 'Upstream resource is not an image.' });
      }

      const arrayBuffer = await upstream.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buffer);
    } catch {
      clearTimeout(timer);
      return res.status(502).json({ error: 'Thumbnail request timed out.' });
    }
  });

  router.post('/download', maybeDownloadLimit, (req, res) => {
    const validation = validateMediaUrl(req.body?.url);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const formatId = typeof req.body?.formatId === 'string' ? req.body.formatId.trim() : 'best';
    const allowedFormat =
      formatId === 'best' ||
      formatId === 'audio-mp3' ||
      formatId === 'audio-m4a' ||
      /^mp4-(360|480|720|1080|1440)$/.test(formatId);

    if (!allowedFormat) {
      return res.status(400).json({ error: 'Unsupported format selection.' });
    }

    let itemIndex = null;
    if (req.body?.itemIndex !== undefined && req.body?.itemIndex !== null) {
      const parsedIdx = Number.parseInt(req.body.itemIndex, 10);
      if (!Number.isInteger(parsedIdx) || parsedIdx < 1 || parsedIdx > 25) {
        return res.status(400).json({ error: 'Invalid carousel item index.' });
      }
      itemIndex = parsedIdx;
    }

    const job = jobManager.createJob({
      validated: validation,
      formatId,
      itemIndex,
      title: typeof req.body?.title === 'string' ? req.body.title.slice(0, 120) : 'video',
    });

    return res.status(202).json(job);
  });

  router.get('/jobs/:id', (req, res) => {
    const job = jobManager.getJob(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Download job not found or expired.' });
    }
    return res.json(job);
  });

  router.get('/jobs/:id/events', (req, res) => {
    const job = jobManager.getJob(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Download job not found or expired.' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify(job)}\n\n`);

    if (job.status === 'ready' || job.status === 'error') {
      return res.end();
    }

    jobManager.subscribe(req.params.id, res);

    req.on('close', () => {
      jobManager.unsubscribe(req.params.id, res);
    });
  });

  router.get('/file/:id', async (req, res) => {
    const job = jobManager.getJobRecord(req.params.id);
    if (!job || job.status !== 'ready' || !job.filePath) {
      return res.status(404).json({ error: 'File not ready or expired.' });
    }

    if (!fs.existsSync(job.filePath)) {
      return res.status(404).json({ error: 'Temporary file has expired. Please download again.' });
    }

    const asciiFallback = job.filename.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '');
    const encodedName = encodeURIComponent(job.filename);

    res.setHeader('Content-Type', job.mimeType || 'application/octet-stream');
    if (job.sizeBytes) {
      res.setHeader('Content-Length', String(job.sizeBytes));
    }
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`
    );
    res.setHeader('X-Accel-Buffering', 'no');

    const stream = fs.createReadStream(job.filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to stream file.' });
      }
    });

    res.on('finish', () => {
      const cleanupTimer = setTimeout(() => {
        jobManager.deleteJob(job.id).catch(() => {});
      }, 10 * 1000);
      cleanupTimer.unref();
    });

    return stream.pipe(res);
  });

  return router;
}

module.exports = { createApiRouter };

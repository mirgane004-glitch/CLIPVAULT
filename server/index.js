const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const config = require('./config');
const jobManager = require('./services/jobManager');
const { createApiRouter } = require('./routes/api');
const { ensureYtDlp, getBinaryStatus } = require('./utils/binaries');

function createApp({ apiOptions = {} } = {}) {
  const app = express();

  app.set('trust proxy', config.trustProxy === 'true' ? true : Number(config.trustProxy) || 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
        },
      },
    })
  );

  app.use(
    compression({
      filter: (req, res) => {
        if (req.path.endsWith('/events') || req.path.startsWith('/api/file/')) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );

  if (config.allowedOrigins.length > 0) {
    app.use(
      cors({
        origin(origin, callback) {
          if (!origin || config.allowedOrigins.includes(origin)) {
            return callback(null, true);
          }
          return callback(new Error('Origin not allowed by CORS'));
        },
      })
    );
  } else {
    app.use(cors());
  }

  app.use(express.json({ limit: '16kb' }));

  app.use('/api', createApiRouter(apiOptions));

  // Robots.txt for public hosting
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send('User-agent: *\nDisallow: /api/\n');
  });

  // Serve built React frontend in production / single-container mode
  const clientDistDir = path.join(config.rootDir, 'client', 'dist');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get(/^(?!\/api\/).*/, (req, res) => {
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use((err, req, res, next) => {
    if (err.message === 'Origin not allowed by CORS') {
      return res.status(403).json({ error: 'CORS origin not allowed.' });
    }
    return res.status(500).json({ error: 'Unexpected server error.' });
  });

  return app;
}

async function startServer() {
  await fs.promises.mkdir(config.tempDir, { recursive: true });
  jobManager.startCleanupLoop();

  if (config.ytdlpCookiesBase64 && !config.ytdlpCookiesFile) {
    try {
      const decoded = Buffer.from(config.ytdlpCookiesBase64.trim(), 'base64')
        .toString('utf8')
        .replace(/\r\n/g, '\n');
      if (decoded.trim()) {
        const cookiePath = path.join(config.tempDir, 'ytdlp-cookies.txt');
        await fs.promises.writeFile(cookiePath, decoded, { mode: 0o600 });
        config.ytdlpCookiesFile = cookiePath;
        console.log('[setup] Loaded yt-dlp cookies from YTDLP_COOKIES_BASE64');
      }
    } catch (err) {
      console.warn(`[setup] Warning: Failed to decode YTDLP_COOKIES_BASE64: ${err.message}`);
    }
  }

  // Warm up binary check (auto-downloads yt-dlp if missing and allowed)
  const initialBins = getBinaryStatus();
  if (!initialBins.ytdlp && config.autoDownloadYtDlp) {
    console.log('[setup] yt-dlp not found locally; downloading official release binary...');
    try {
      const downloaded = await ensureYtDlp();
      console.log(`[setup] yt-dlp ready (${downloaded.version}) at ${downloaded.path}`);
    } catch (err) {
      console.warn(`[setup] Warning: Could not auto-download yt-dlp: ${err.message}`);
    }
  } else if (initialBins.ytdlp) {
    console.log(`[setup] yt-dlp ready (${initialBins.ytdlp.version})`);
  }

  if (initialBins.ffmpeg) {
    console.log(`[setup] ffmpeg ready`);
  } else {
    console.warn('[setup] Warning: ffmpeg not found on PATH. 1080p+ merge and MP3 extraction require ffmpeg.');
  }

  const app = createApp();
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`[server] Running on http://localhost:${config.port} (${config.nodeEnv})`);
  });

  const shutdown = () => {
    jobManager.stopCleanupLoop();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { createApp, startServer };

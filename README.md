# ClipVault — Self-Hostable YouTube & Instagram Video Downloader

A full-stack, Docker-ready web application for downloading public YouTube videos, Shorts, and public Instagram Reels, posts, and carousels.

## Why This Architecture Works for Hosting
- **Single deployable web service**: Express serves both `/api/*` endpoints and the built React (`client/dist`) frontend on one port.
- **No serverless payload/timeout failures**: Uses a persistent container with `yt-dlp` and `ffmpeg` so 1080p DASH merging and MP3 extraction work reliably.
- **Production protections built in**:
  - Strict domain allowlisting & SSRF protection (`youtube.com`, `youtu.be`, `instagram.com`)
  - Safe process spawning (`shell: false`, never passes user strings to a shell)
  - Per-IP rate limiting + concurrency semaphore (`MAX_CONCURRENT_JOBS`)
  - Automatic temp-file deletion after download or TTL expiration (`FILE_TTL_MS`)
  - Proxied thumbnails (`/api/thumbnail`) to prevent Instagram hotlink/CORS errors

---

## Local Development

### 1. Install dependencies
```bash
npm install
cd client && npm install && cd ..
```

### 2. Run in development mode
```bash
npm run dev
```
- Frontend dev server: `http://localhost:5173`
- Backend API server: `http://localhost:3000`
- On first start, if `yt-dlp` is not found on your `PATH`, the server automatically downloads the official `yt-dlp` release into `./bin/`.
- Install **FFmpeg** on your machine (`winget install Gyan.FFmpeg` on Windows, `brew install ffmpeg` on macOS, or `sudo apt install ffmpeg` on Ubuntu) if you want 1080p+ MP4 merging and MP3 audio extraction locally.

### 3. Production build & run locally
```bash
npm run build
npm start
```
Then open `http://localhost:3000`.

### 4. Run tests
```bash
npm test
```

---

## Hosting Guide

### Option A: Deploy to Railway / Render / Fly.io (Easiest)
1. Push this repository to GitHub.
2. Connect the repo in **Railway** or **Render** (uses the included `Dockerfile` or `render.yaml` automatically).
3. `Dockerfile` automatically installs **Node 22 + FFmpeg + Python + latest `yt-dlp`** and builds the React frontend.
4. Set environment variables (optional — sensible defaults are built in; see `.env.example`).

### Option B: Host on a VPS (Ubuntu / DigitalOcean / Hetzner) with Docker Compose
1. Copy `.env.example` to `.env` and adjust limits if needed:
   ```bash
   cp .env.example .env
   ```
2. Build and start:
   ```bash
   docker compose up -d --build
   ```
3. To enable automatic HTTPS on your custom domain:
   - Point your domain DNS `A` record to your VPS IP.
   - Edit `Caddyfile` with your domain name.
   - Uncomment the `caddy` service and `volumes` in `docker-compose.yml`.
   - Run `docker compose up -d`.

### Keeping `yt-dlp` Up to Date
YouTube and Instagram update their video endpoints frequently. Rebuild your Docker image periodically so it pulls the latest `yt-dlp` release:
```bash
docker compose build --no-cache && docker compose up -d
```

### Handling Datacenter IP Bot Checks
If your cloud host IP gets rate-limited by YouTube or Instagram:
- Set `YTDLP_PROXY` in `.env` (e.g., an HTTP/SOCKS5 proxy URL), or
- Mount a Netscape-format `cookies.txt` file and set `YTDLP_COOKIES_FILE=/app/cookies.txt`.

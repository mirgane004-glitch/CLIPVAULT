# Stage 1: Build the React frontend
FROM node:22-bookworm-slim AS frontend-builder
WORKDIR /app
COPY client/package*.json ./client/
RUN cd client && npm ci
COPY client ./client
RUN cd client && npm run build

# Stage 2: Production runtime with Node.js + Deno + yt-dlp + FFmpeg
FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV AUTO_DOWNLOAD_YTDLP=false
ENV XDG_CACHE_HOME=/tmp/.cache

# Add Deno (yt-dlp's primary fast JS runtime for solving YouTube 720p/1080p challenges)
COPY --from=denoland/deno:bin /deno /usr/local/bin/deno

# Install ffmpeg, python3 + yt-dlp[default] (fast native runtime + yt-dlp-ejs + curl_cffi)
RUN apt-get update && \
    apt-get install -y --no-install-recommends ffmpeg python3 python3-pip ca-certificates && \
    pip3 install --no-cache-dir --break-system-packages "yt-dlp[default]" && \
    deno --version && \
    yt-dlp --version && \
    ffmpeg -version && \
    rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev

COPY server ./server
COPY --from=frontend-builder /app/client/dist ./client/dist

# Non-root user for security
RUN useradd -m appuser && mkdir -p /tmp/yt-ig-downloader /tmp/.cache && chown -R appuser:appuser /app /tmp/yt-ig-downloader /tmp/.cache
USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/index.js"]

# Stage 1: Build the React frontend
FROM node:22-bookworm-slim AS frontend-builder
WORKDIR /app
COPY client/package*.json ./client/
RUN cd client && npm ci
COPY client ./client
RUN cd client && npm run build

# Stage 2: Production runtime with Node.js + yt-dlp + FFmpeg
FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV AUTO_DOWNLOAD_YTDLP=false

# Install ffmpeg, ca-certificates, and full standalone yt-dlp_linux binary (includes EJS/curl_cffi)
RUN apt-get update && \
    apt-get install -y --no-install-recommends ffmpeg ca-certificates curl && \
    ARCH=$(uname -m) && \
    if [ "$ARCH" = "aarch64" ]; then YTDLP_BIN="yt-dlp_linux_aarch64"; else YTDLP_BIN="yt-dlp_linux"; fi && \
    curl -fL "https://github.com/yt-dlp/yt-dlp/releases/latest/download/${YTDLP_BIN}" -o /usr/local/bin/yt-dlp && \
    chmod a+rx /usr/local/bin/yt-dlp && \
    apt-get purge -y curl && \
    apt-get autoremove -y && \
    rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev

COPY server ./server
COPY --from=frontend-builder /app/client/dist ./client/dist

# Non-root user for security
RUN useradd -m appuser && mkdir -p /tmp/yt-ig-downloader && chown -R appuser:appuser /app /tmp/yt-ig-downloader
USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/index.js"]

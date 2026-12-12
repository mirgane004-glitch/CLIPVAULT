const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('../server/index');

function createMockDependencies() {
  const jobs = new Map();
  let tempFile = null;

  const mockYtdlpService = {
    async getVideoInfo(validated) {
      return {
        platform: validated.platform,
        kind: validated.kind,
        id: validated.id,
        url: validated.normalizedUrl,
        title: 'Sample Mock Video',
        uploader: 'ClipVault Test',
        duration: 42,
        thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        ffmpegAvailable: true,
        isCarousel: false,
        items: [],
        formats: [
          {
            id: 'mp4-720',
            label: '720p (MP4)',
            kind: 'video',
            ext: 'mp4',
            quality: '720p',
            sizeLabel: '4.2 MB',
            requiresFfmpeg: false,
          },
        ],
      };
    },
  };

  const mockJobManager = {
    createJob({ validated, formatId }) {
      const id = 'test-job-1';
      tempFile = path.join(os.tmpdir(), `clipvault-test-${Date.now()}.mp4`);
      fs.writeFileSync(tempFile, Buffer.from('mock-mp4-bytes'));
      const record = {
        id,
        status: 'ready',
        progress: 100,
        detail: 'Ready to save',
        error: null,
        filename: `sample-${formatId}.mp4`,
        mimeType: 'video/mp4',
        filePath: tempFile,
        sizeBytes: 14,
        downloadUrl: `/api/file/${id}`,
        expiresAt: Date.now() + 60000,
      };
      jobs.set(id, record);
      return this.serialize(record);
    },
    serialize(job) {
      return {
        id: job.id,
        status: job.status,
        progress: job.progress,
        detail: job.detail,
        error: job.error,
        filename: job.filename,
        sizeBytes: job.sizeBytes,
        downloadUrl: job.downloadUrl,
        expiresAt: job.expiresAt,
      };
    },
    getJob(id) {
      const job = jobs.get(id);
      return job ? this.serialize(job) : null;
    },
    getJobRecord(id) {
      return jobs.get(id) || null;
    },
    subscribe() {},
    unsubscribe() {},
    async deleteJob(id) {
      const job = jobs.get(id);
      if (job?.filePath && fs.existsSync(job.filePath)) {
        fs.rmSync(job.filePath, { force: true });
      }
      jobs.delete(id);
    },
  };

  return { mockYtdlpService, mockJobManager };
}

test('API endpoints validate inputs, return metadata, create jobs, and serve files', async (t) => {
  const { mockYtdlpService, mockJobManager } = createMockDependencies();
  const app = createApp({
    apiOptions: {
      ytdlpService: mockYtdlpService,
      jobManager: mockJobManager,
      enableRateLimit: false,
    },
  });

  const server = app.listen(0);
  t.after(() => server.close());

  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  // 1. Health endpoint
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');

  // 2. Reject invalid URL on /api/info
  const badInfoRes = await fetch(`${baseUrl}/api/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: 'http://localhost:3000/secret' }),
  });
  assert.equal(badInfoRes.status, 400);

  // 3. Reject SSRF on /api/thumbnail
  const badThumbRes = await fetch(`${baseUrl}/api/thumbnail?url=${encodeURIComponent('http://127.0.0.1/test.png')}`);
  assert.equal(badThumbRes.status, 400);

  // 4. Fetch info for valid URL
  const infoRes = await fetch(`${baseUrl}/api/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }),
  });
  assert.equal(infoRes.status, 200);
  const info = await infoRes.json();
  assert.equal(info.title, 'Sample Mock Video');
  assert.equal(info.platform, 'youtube');

  // 5. Reject unsupported formatId
  const badDlRes = await fetch(`${baseUrl}/api/download`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      formatId: 'mp4-9999; rm -rf /',
    }),
  });
  assert.equal(badDlRes.status, 400);

  // 6. Start valid download job and fetch file
  const dlRes = await fetch(`${baseUrl}/api/download`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      formatId: 'mp4-720',
    }),
  });
  assert.equal(dlRes.status, 202);
  const job = await dlRes.json();
  assert.equal(job.status, 'ready');

  const fileRes = await fetch(`${baseUrl}${job.downloadUrl}`);
  assert.equal(fileRes.status, 200);
  assert.match(fileRes.headers.get('content-disposition'), /attachment;/);
  const bodyText = await fileRes.text();
  assert.equal(bodyText, 'mock-mp4-bytes');
});

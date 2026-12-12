const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const ytdlpService = require('./ytdlpService');

class JobManager {
  constructor() {
    this.jobs = new Map();
    this.queue = [];
    this.activeCount = 0;
    this.cleanupTimer = null;
  }

  startCleanupLoop() {
    if (this.cleanupTimer) return;
    this.cleanupTimer = setInterval(() => {
      this.cleanupExpired().catch(() => {});
    }, 60 * 1000);
    this.cleanupTimer.unref();
  }

  stopCleanupLoop() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  createJob({ validated, formatId, itemIndex, title }) {
    const id = crypto.randomUUID();
    const jobDir = path.join(config.tempDir, id);

    const job = {
      id,
      validated,
      formatId: formatId || 'best',
      itemIndex: itemIndex || null,
      title: title || 'video',
      jobDir,
      status: 'queued',
      progress: 0,
      detail: 'Waiting in queue...',
      error: null,
      filePath: null,
      filename: null,
      mimeType: null,
      sizeBytes: null,
      createdAt: Date.now(),
      expiresAt: Date.now() + config.fileTtlMs,
      listeners: new Set(),
    };

    this.jobs.set(id, job);
    this.queue.push(job);
    this.drainQueue();
    return this.serialize(job);
  }

  serialize(job) {
    return {
      id: job.id,
      status: job.status,
      progress: job.progress,
      detail: job.detail,
      error: job.error,
      filename: job.filename,
      sizeBytes: job.sizeBytes,
      downloadUrl: job.status === 'ready' ? `/api/file/${job.id}` : null,
      expiresAt: job.expiresAt,
    };
  }

  getJob(id) {
    const job = this.jobs.get(id);
    return job ? this.serialize(job) : null;
  }

  getJobRecord(id) {
    return this.jobs.get(id) || null;
  }

  subscribe(id, res) {
    const job = this.jobs.get(id);
    if (!job) return false;
    job.listeners.add(res);
    return true;
  }

  unsubscribe(id, res) {
    const job = this.jobs.get(id);
    if (!job) return;
    job.listeners.delete(res);
  }

  notify(job) {
    const payload = `data: ${JSON.stringify(this.serialize(job))}\n\n`;
    for (const res of job.listeners) {
      try {
        res.write(payload);
      } catch {
        job.listeners.delete(res);
      }
    }
  }

  drainQueue() {
    while (this.activeCount < config.maxConcurrentJobs && this.queue.length > 0) {
      const job = this.queue.shift();
      if (!job) continue;
      this.activeCount += 1;
      this.runJob(job)
        .catch(() => {})
        .finally(() => {
          this.activeCount = Math.max(0, this.activeCount - 1);
          this.drainQueue();
        });
    }
  }

  async runJob(job) {
    job.status = 'downloading';
    job.progress = 2;
    job.detail = 'Starting download...';
    this.notify(job);

    try {
      const result = await ytdlpService.downloadMedia({
        validated: job.validated,
        formatId: job.formatId,
        itemIndex: job.itemIndex,
        jobDir: job.jobDir,
        onProgress: ({ status, progress, detail }) => {
          job.status = status;
          job.progress = progress;
          job.detail = detail;
          this.notify(job);
        },
      });

      job.status = 'ready';
      job.progress = 100;
      job.detail = 'Ready to save';
      job.filePath = result.filePath;
      job.filename = result.filename;
      job.mimeType = result.mimeType;
      job.sizeBytes = result.sizeBytes;
      job.expiresAt = Date.now() + config.fileTtlMs;
      this.notify(job);
    } catch (err) {
      job.status = 'error';
      job.detail = 'Failed';
      job.error = err.message || 'Download failed.';
      this.notify(job);
      await this.removeJobFiles(job.jobDir);
    }
  }

  async removeJobFiles(jobDir) {
    if (!jobDir) return;
    try {
      await fs.promises.rm(jobDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }

  async deleteJob(id) {
    const job = this.jobs.get(id);
    if (!job) return;
    this.jobs.delete(id);
    await this.removeJobFiles(job.jobDir);
  }

  async cleanupExpired() {
    const now = Date.now();
    for (const [id, job] of this.jobs.entries()) {
      if (job.status !== 'downloading' && job.status !== 'processing' && now > job.expiresAt) {
        await this.deleteJob(id);
      }
    }
  }
}

module.exports = new JobManager();

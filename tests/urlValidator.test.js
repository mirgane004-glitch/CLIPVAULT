const test = require('node:test');
const assert = require('node:assert/strict');
const { validateMediaUrl, isAllowedThumbnailUrl } = require('../server/utils/urlValidator');
const { sanitizeFilename, mapYtDlpError } = require('../server/utils/sanitize');

test('accepts valid YouTube watch, short, and youtu.be URLs and strips tracking/playlist params', () => {
  const watch = validateMediaUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123&si=abc');
  assert.equal(watch.valid, true);
  assert.equal(watch.platform, 'youtube');
  assert.equal(watch.normalizedUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');

  const short = validateMediaUrl('https://youtube.com/shorts/abc123XYZ_9?feature=share');
  assert.equal(short.valid, true);
  assert.equal(short.kind, 'short');
  assert.equal(short.normalizedUrl, 'https://www.youtube.com/shorts/abc123XYZ_9');

  const shortLink = validateMediaUrl('https://youtu.be/dQw4w9WgXcQ?t=12');
  assert.equal(shortLink.valid, true);
  assert.equal(shortLink.id, 'dQw4w9WgXcQ');
});

test('accepts valid Instagram reel, post, and tv URLs and rejects stories', () => {
  const reel = validateMediaUrl('https://www.instagram.com/reel/CxYz123AbC/?igsh=foo');
  assert.equal(reel.valid, true);
  assert.equal(reel.platform, 'instagram');
  assert.equal(reel.normalizedUrl, 'https://www.instagram.com/reel/CxYz123AbC/');

  const post = validateMediaUrl('https://instagram.com/p/AbCdEf12345/');
  assert.equal(post.valid, true);
  assert.equal(post.normalizedUrl, 'https://www.instagram.com/p/AbCdEf12345/');

  const story = validateMediaUrl('https://www.instagram.com/stories/user/1234567/');
  assert.equal(story.valid, false);
});

test('rejects SSRF, private IPs, file schemes, and unsupported domains', () => {
  assert.equal(validateMediaUrl('http://127.0.0.1:8080/watch?v=dQw4w9WgXcQ').valid, false);
  assert.equal(validateMediaUrl('http://localhost/watch?v=dQw4w9WgXcQ').valid, false);
  assert.equal(validateMediaUrl('http://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validateMediaUrl('file:///etc/passwd').valid, false);
  assert.equal(validateMediaUrl('https://user:pass@youtube.com/watch?v=dQw4w9WgXcQ').valid, false);
  assert.equal(validateMediaUrl('https://evil.example.com/watch?v=dQw4w9WgXcQ').valid, false);
});

test('validates thumbnail CDN allowlist', () => {
  assert.equal(isAllowedThumbnailUrl('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'), true);
  assert.equal(isAllowedThumbnailUrl('https://scontent.cdninstagram.com/v/t51.2885-15/img.jpg'), true);
  assert.equal(isAllowedThumbnailUrl('http://127.0.0.1/secret.png'), false);
  assert.equal(isAllowedThumbnailUrl('https://evil.example.com/pic.jpg'), false);
});

test('sanitizes unsafe filenames and maps yt-dlp errors cleanly', () => {
  assert.equal(sanitizeFilename('../../etc/passwd: <test>?', 'mp4'), 'etcpasswd test.mp4');
  assert.equal(sanitizeFilename('   ', 'mp3'), 'video.mp3');

  const botErr = mapYtDlpError('ERROR: Sign in to confirm you are not a bot');
  assert.equal(botErr.status, 503);

  const missingErr = mapYtDlpError('ERROR: Video unavailable');
  assert.equal(missingErr.status, 404);
});

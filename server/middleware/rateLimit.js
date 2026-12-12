const { rateLimit } = require('express-rate-limit');
const config = require('../config');

const infoLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMaxInfo,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many lookup requests from this IP. Please try again later.',
  },
});

const downloadLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMaxDownload,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Download rate limit reached for this IP. Please wait before starting more downloads.',
  },
});

module.exports = {
  infoLimiter,
  downloadLimiter,
};

const mongoose = require('mongoose');

const escapeRegex = (value = '') =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const sanitizePayload = (payload) => {
  if (Array.isArray(payload)) {
    return payload.map((entry) => sanitizePayload(entry));
  }
  if (!payload || typeof payload !== 'object') {
    return payload;
  }

  return Object.entries(payload).reduce((acc, [key, value]) => {
    if (key.startsWith('$') || key.includes('.')) {
      return acc;
    }
    acc[key] = sanitizePayload(value);
    return acc;
  }, {});
};

const sanitizeRequestPayload = (req, res, next) => {
  req.body = sanitizePayload(req.body);
  req.query = sanitizePayload(req.query);
  req.params = sanitizePayload(req.params);
  next();
};

const parsePositiveInt = (value, fallback, max) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) return fallback;
  if (typeof max === 'number') return Math.min(parsed, max);
  return parsed;
};

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const getApiPrefix = () => {
  const rawPrefix = (process.env.API_PREFIX || '/api').trim();
  if (!rawPrefix) return '/api';
  return rawPrefix.startsWith('/') ? rawPrefix : `/${rawPrefix}`;
};

const getAllowedOrigins = () => {
  const values = process.env.CORS_ORIGINS || process.env.CLIENT_URL || '';
  const parsed = values
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (parsed.length > 0) return parsed;
  if (process.env.NODE_ENV !== 'production') return ['http://localhost:3000'];
  return [];
};

const isOriginAllowed = (origin, allowedOrigins = getAllowedOrigins()) => {
  if (!origin || !Array.isArray(allowedOrigins) || allowedOrigins.length === 0) return false;
  if (allowedOrigins.includes('*')) return true;

  return allowedOrigins.some((allowed) => {
    if (!allowed) return false;
    if (allowed === origin) return true;

    if (!allowed.includes('*')) return false;

    try {
      const allowedUrl = new URL(allowed.replace('*.', 'placeholder.'));
      const originUrl = new URL(origin);
      if (allowed.startsWith('*.') && allowedUrl.protocol === originUrl.protocol) {
        const expectedSuffix = `.${allowedUrl.hostname.replace(/^placeholder\./, '')}`;
        return originUrl.hostname.endsWith(expectedSuffix);
      }
      return false;
    } catch {
      return false;
    }
  });
};

const ensureTrustedOrigin = (req, res, next) => {
  if (process.env.NODE_ENV !== 'production') return next();
  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.length === 0) {
    return res.status(500).json({ success: false, message: 'CORS is not configured.' });
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const originAllowed = origin && isOriginAllowed(origin, allowedOrigins);
  const refererAllowed = referer && allowedOrigins.some((allowed) => {
    if (allowed.includes('*')) {
      try {
        const refererOrigin = new URL(referer).origin;
        return isOriginAllowed(refererOrigin, allowedOrigins);
      } catch {
        return false;
      }
    }
    return referer.startsWith(allowed);
  });

  if (!originAllowed && !refererAllowed) {
    return res.status(403).json({ success: false, message: 'Untrusted request origin.' });
  }
  return next();
};

const parseDurationMs = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) return fallback;
  return parsed;
};

const getRefreshTokenCookieOptions = () => {
  const sameSite = process.env.COOKIE_SAME_SITE || 'lax';
  const cookiePath = process.env.REFRESH_COOKIE_PATH || '/';
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite,
    path: cookiePath,
    maxAge: parseDurationMs(process.env.REFRESH_COOKIE_MAX_AGE_MS, 7 * 24 * 60 * 60 * 1000),
  };
};

module.exports = {
  escapeRegex,
  sanitizeRequestPayload,
  parsePositiveInt,
  isValidObjectId,
  ensureTrustedOrigin,
  getApiPrefix,
  getAllowedOrigins,
  isOriginAllowed,
  getRefreshTokenCookieOptions,
};

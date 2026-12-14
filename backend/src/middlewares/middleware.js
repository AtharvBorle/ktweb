const cors = require('cors');
const helmet = require('helmet');
const session = require('express-session');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const config = require('../config/config');
const { ApiResponse, ApiError, UnauthorizedError, BadRequestError, logger } = require('../utils/helpers');

// Ensure upload directories exist
[config.upload.destDir, config.upload.frontendUploadDir].forEach(dir => {
  if (dir && !fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (e) {
      logger.warn(`Could not create directory ${dir}: ${e.message}`);
    }
  }
});

// 1. CORS Middleware
const corsMiddleware = cors(config.cors);

// 2. Helmet Security Headers with Safe Resource Policies & Hardened CSP
const isProd = config.env === 'production';

const securityHeaders = [
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdnjs.cloudflare.com", "https://cdn.jsdelivr.net"],
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:", "https:", "http:"],
        connectSrc: isProd
          ? [
              "'self'",
              "http://localhost:*",
              "http://127.0.0.1:*",
              "https://*.kunaltilak.com",
              "https://kunaltilak.com",
              "https://*.kunaltilak.in",
              "https://kunaltilak.in"
            ]
          : ["'self'", "http:", "https:", "ws:", "wss:"],
        frameSrc: ["'self'", "https://www.youtube.com", "https://youtube.com", "https://instagram.com", "https://www.facebook.com"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        upgradeInsecureRequests: isProd ? [] : null
      }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: isProd ? { policy: "same-origin" } : false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    originAgentCluster: isProd,
    dnsPrefetchControl: { allow: false },
    frameguard: { action: "sameorigin" },
    hidePoweredBy: true,
    hsts: isProd ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
    ieNoOpen: true,
    noSniff: true,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    xssFilter: true
  }),
  // Permissions-Policy & Anti-cache header for dynamic live CMS updates
  (req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  }
];

// 3. Express Session Middleware
const sessionMiddleware = session(config.session);

// 4. Rate Limiters
const apiLimiter = rateLimit({
  windowMs: config.rateLimits.general.windowMs,
  max: config.rateLimits.general.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: config.rateLimits.general.message }
});

const authLimiter = rateLimit({
  windowMs: config.rateLimits.auth.windowMs,
  max: config.rateLimits.auth.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: config.rateLimits.auth.message }
});

const contactLimiter = rateLimit({
  windowMs: config.rateLimits.contact.windowMs,
  max: config.rateLimits.contact.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: config.rateLimits.contact.message }
});

// 4.5. In-Memory Failed Login Lockout Tracker (3 attempts -> 60s lockout)
const MAX_FAILED_LOGIN_ATTEMPTS = 3;
const LOGIN_LOCKOUT_MS = 60 * 1000;
const failedLoginTracker = new Map();

const getLoginLockoutStatus = (ip) => {
  const now = Date.now();
  const record = failedLoginTracker.get(ip);
  if (!record) {
    return {
      locked: false,
      attemptsUsed: 0,
      maxAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
      remainingAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
      retryAfterSeconds: 0,
      lockoutDurationSeconds: Math.round(LOGIN_LOCKOUT_MS / 1000),
      lockedUntil: 0
    };
  }
  if (record.lockedUntil && record.lockedUntil <= now) {
    failedLoginTracker.delete(ip);
    return {
      locked: false,
      attemptsUsed: 0,
      maxAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
      remainingAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
      retryAfterSeconds: 0,
      lockoutDurationSeconds: Math.round(LOGIN_LOCKOUT_MS / 1000),
      lockedUntil: 0
    };
  }
  const locked = Boolean(record.lockedUntil && record.lockedUntil > now);
  const retryAfterSeconds = locked ? Math.max(1, Math.ceil((record.lockedUntil - now) / 1000)) : 0;
  return {
    locked,
    attemptsUsed: record.count,
    maxAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
    remainingAttempts: locked ? 0 : Math.max(0, MAX_FAILED_LOGIN_ATTEMPTS - record.count),
    retryAfterSeconds,
    lockoutDurationSeconds: Math.round(LOGIN_LOCKOUT_MS / 1000),
    lockedUntil: record.lockedUntil || 0
  };
};

const trackFailedLogin = (ip) => {
  const now = Date.now();
  let record = failedLoginTracker.get(ip) || { count: 0, lockedUntil: 0 };
  if (record.lockedUntil && record.lockedUntil <= now) {
    record = { count: 0, lockedUntil: 0 };
  }
  record.count += 1;
  if (record.count >= MAX_FAILED_LOGIN_ATTEMPTS) {
    record.lockedUntil = now + LOGIN_LOCKOUT_MS;
    logger.warn(`Security alert: IP ${ip} temporarily locked out for ${Math.round(LOGIN_LOCKOUT_MS / 1000)}s due to ${MAX_FAILED_LOGIN_ATTEMPTS} consecutive failed login attempts.`);
  }
  failedLoginTracker.set(ip, record);
  return getLoginLockoutStatus(ip);
};

const checkLoginLockout = (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const status = getLoginLockoutStatus(ip);
  if (status.locked) {
    return res.status(429).json({
      success: false,
      statusCode: 429,
      message: 'Maximum login attempts exceeded. Please try again after the timer.',
      data: status
    });
  }
  next();
};

const clearFailedLogin = (ip) => {
  failedLoginTracker.delete(ip);
};

// 4.6. Origin / CSRF Verification for State-Changing Requests
const verifyAdminOrigin = (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  // If programmatic Bearer token is provided, allow
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return next();
  }

  const origin = req.headers.origin || req.headers.referer;
  if (!origin) {
    if (config.env !== 'production') {
      return next();
    }
    return res.status(403).json(ApiResponse.error('Missing origin header.', 403));
  }

  try {
    const originUrl = new URL(origin);
    const originHost = originUrl.host.toLowerCase();
    const serverHost = (req.headers.host || '').toLowerCase();

    // 1. Same-host request
    if (originHost === serverHost) {
      return next();
    }

    // 2. Allowed domain names (including subdomains of kunaltilak.com and kunaltilak.in)
    if (
      originHost.endsWith('kunaltilak.com') ||
      originHost.endsWith('kunaltilak.in') ||
      originHost.includes('kunaltilak')
    ) {
      return next();
    }

    // 3. Localhost development environments
    const allowedLocal = [
      'localhost:5000',
      '127.0.0.1:5000',
      'localhost:5001',
      '127.0.0.1:5001',
      'localhost:3000',
      '127.0.0.1:3000',
      'localhost:5500',
      '127.0.0.1:5500'
    ];
    if (allowedLocal.includes(originHost)) {
      return next();
    }

    return res.status(403).json(ApiResponse.error('Cross-site request blocked by origin verification.', 403));
  } catch (e) {
    return res.status(403).json(ApiResponse.error('Invalid request origin.', 403));
  }
};

// 5. Admin Authentication Guard Middleware
const requireAdmin = (req, res, next) => {
  if (req.session && req.session.admin) {
    return next();
  }
  // Check Bearer JWT token
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    if (token && token !== 'undefined' && token !== 'null') {
      const jwt = require('jsonwebtoken');
      try {
        const decoded = jwt.verify(token, config.jwt.secret);
        req.admin = decoded;
        return next();
      } catch (e) {
        throw new UnauthorizedError('Invalid or expired token. Please login again.');
      }
    }
  }

  throw new UnauthorizedError('Unauthorized. Please login as admin.');
};

// 6. Multer Safe File Uploader
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, config.upload.destDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const basename = path.basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .substring(0, 50);
    const uniqueSuffix = `${Date.now()}_${Math.round(Math.random() * 1E6)}`;
    const filename = `${basename}_${uniqueSuffix}${ext}`;
    cb(null, filename);
  }
});

const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.ogg', '.mov'];

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const isVideoOnly = req.query && String(req.query.mediaType || '').toLowerCase() === 'video';

  if (isVideoOnly) {
    if (VIDEO_MIME_TYPES.includes(file.mimetype) && VIDEO_EXTENSIONS.includes(ext)) {
      return cb(null, true);
    }
    return cb(new BadRequestError('Invalid file format. Only video files (.mp4, .webm, .mov, .ogg) are allowed; photos and non-video files are not accepted.'));
  }

  if (
    config.upload.allowedMimeTypes.includes(file.mimetype) &&
    config.upload.allowedExtensions.includes(ext)
  ) {
    cb(null, true);
  } else {
    cb(new BadRequestError(`Invalid file format: ${ext}. Only images, PDFs, and videos are permitted.`));
  }
};

const upload = multer({
  storage,
  limits: { fileSize: config.upload.maxFileSize },
  fileFilter
});

// Helper: Magic Bytes Validation
function verifyMagicBytes(buffer, ext) {
  const e = ext.toLowerCase();
  if (e === '.jpg' || e === '.jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
  }
  if (e === '.png') {
    return buffer.length >= 8 &&
      buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47 &&
      buffer[4] === 0x0D && buffer[5] === 0x0A && buffer[6] === 0x1A && buffer[7] === 0x0A;
  }
  if (e === '.gif') {
    return buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'GIF8';
  }
  if (e === '.pdf') {
    return buffer.length >= 4 && buffer.toString('ascii', 0, 4) === '%PDF';
  }
  if (e === '.webp') {
    return buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';
  }
  if (e === '.svg') {
    const text = buffer.toString('utf8', 0, Math.min(buffer.length, 1000)).trim().toLowerCase();
    return text.includes('<svg') || text.includes('<?xml');
  }
  if (e === '.mp4' || e === '.mov') {
    return buffer.length >= 8 && (
      buffer.toString('ascii', 4, 8) === 'ftyp' ||
      buffer.toString('ascii', 4, 8) === 'moov' ||
      buffer.toString('ascii', 4, 8) === 'wide' ||
      buffer.toString('ascii', 4, 8) === 'mdat'
    );
  }
  if (e === '.webm') {
    return buffer.length >= 4 && buffer[0] === 0x1A && buffer[1] === 0x45 && buffer[2] === 0xDF && buffer[3] === 0xA3;
  }
  if (e === '.ogg') {
    return buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'OggS';
  }
  return false;
}

// Helper: Deep SVG Sanitization
function sanitizeSvgString(rawSvg) {
  if (/<!entity/i.test(rawSvg) || /<!doctype[^>]*system/i.test(rawSvg)) {
    throw new BadRequestError('SVG rejected: contains disallowed XML entity definitions.');
  }

  return rawSvg
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\s+on[a-zA-Z]+\s*=\s*(['"][^'"]*['"]|[^\s>]+)/gi, '')
    .replace(/href\s*=\s*['"]\s*javascript:[^'"]*['"]/gi, 'href="#"')
    .replace(/xlink:href\s*=\s*['"]\s*javascript:[^'"]*['"]/gi, 'xlink:href="#"');
}

// 6.5. Post-Upload Magic Byte & SVG Verification Middleware
const validateAndSanitizeUpload = (req, res, next) => {
  if (!req.file) return next();

  const filePath = req.file.path;
  const ext = path.extname(req.file.filename).toLowerCase();

  try {
    let headerBuffer;
    if (ext === '.svg') {
      headerBuffer = fs.readFileSync(filePath);
    } else {
      const fd = fs.openSync(filePath, 'r');
      try {
        const chunk = Buffer.alloc(64);
        const bytesRead = fs.readSync(fd, chunk, 0, 64, 0);
        headerBuffer = chunk.subarray(0, bytesRead);
      } finally {
        fs.closeSync(fd);
      }
    }

    // Verify magic bytes
    if (!verifyMagicBytes(headerBuffer, ext)) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      throw new BadRequestError(`File signature mismatch for ${ext}. Upload rejected for security.`);
    }

    // Sanitize SVG if applicable
    if (ext === '.svg') {
      const svgText = headerBuffer.toString('utf8');
      const cleanSvg = sanitizeSvgString(svgText);
      fs.writeFileSync(filePath, cleanSvg, 'utf8');
    }

    next();
  } catch (err) {
    if (fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch (e) {}
    }
    next(err);
  }
};

// Helper to mirror uploads to frontend if available
const mirrorUpload = (req, res, next) => {
  if (req.file && config.upload.frontendUploadDir && fs.existsSync(config.upload.frontendUploadDir)) {
    try {
      const srcPath = req.file.path;
      const destPath = path.join(config.upload.frontendUploadDir, req.file.filename);
      fs.copyFileSync(srcPath, destPath);
    } catch (e) {
      logger.warn(`Upload mirror copy error: ${e.message}`);
    }
  }
  next();
};

// 7. Centralized Error Handling Middleware
const errorHandler = (err, req, res, next) => {
  logger.error(`Error processing ${req.method} ${req.originalUrl}: ${err.message}`, err.stack);

  if (err instanceof ApiError) {
    return res.status(err.statusCode).json(
      ApiResponse.error(err.message, err.statusCode, err.errors.length ? err.errors : null)
    );
  }

  // Multer Errors
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxMb = Math.round(config.upload.maxFileSize / (1024 * 1024));
      return res.status(413).json(ApiResponse.error(
        `File size exceeds the maximum allowed limit of ${maxMb} MB. Please select a smaller file.`,
        413
      ));
    }
    return res.status(400).json(ApiResponse.error(`File upload error: ${err.message}`, 400));
  }

  // Generic 500 Unhandled Error
  const message = config.env === 'production' ? 'Internal server error' : err.message;
  return res.status(500).json(ApiResponse.error(message, 500));
};

module.exports = {
  corsMiddleware,
  securityHeaders,
  sessionMiddleware,
  apiLimiter,
  authLimiter,
  contactLimiter,
  checkLoginLockout,
  getLoginLockoutStatus,
  trackFailedLogin,
  clearFailedLogin,
  verifyAdminOrigin,
  requireAdmin,
  upload,
  validateAndSanitizeUpload,
  mirrorUpload,
  errorHandler
};

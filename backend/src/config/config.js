const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from .env in backend root or parent
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 5000,
  
  session: {
    secret: process.env.SESSION_SECRET || 'kunaltilak_session_secret_enterprise_2026',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: 'auto',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000
    }
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'kunaltilak_jwt_secret_key_2026',
    expiresIn: '24h'
  },

  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT, 10) || 465,
    secure: process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465' || process.env.SMTP_PORT === 465,
    user: process.env.SMTP_USER || 'johnwick380900@gmail.com',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || '"Kunal Tilak" <johnwick380900@gmail.com>'
  },

  adminNotificationEmail: process.env.ADMIN_NOTIFICATION_EMAIL || process.env.SMTP_USER || 'johnwick380900@gmail.com',

  database: {
    url: process.env.DATABASE_URL || '',
    provider: process.env.DB_PROVIDER || 'postgresql',
    localStorePath: path.join(__dirname, '..', '..', 'data', 'data_store.json')
  },

  cors: {
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, server-side requests)
      if (!origin) {
        return callback(null, true);
      }

      const allowedOrigins = [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:5000',
        'http://127.0.0.1:5000',
        'http://localhost:5001',
        'http://127.0.0.1:5001',
        'http://localhost:5500',
        'http://127.0.0.1:5500',
        'https://kunaltilak.com',
        'https://www.kunaltilak.com',
        'https://api.kunaltilak.com',
        'https://dev.kunaltilak.com',
        'https://dev.api.kunaltilak.com',
        'https://office.kunaltilak.com',
        'https://dev.office.kunaltilak.com',
        'https://api.office.kunaltilak.com',
        'https://dev.api.office.kunaltilak.com'
      ];

      // Check explicit allowed origins
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      // Allow any subdomain of kunaltilak.com / kunaltilak.in
      if (/^https?:\/\/([a-z0-9-]+\.)*kunaltilak\.(com|in)(:\d+)?$/i.test(origin)) {
        return callback(null, true);
      }

      // Check custom comma-separated origins from environment variables
      if (process.env.ALLOWED_ORIGINS) {
        const customList = process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
        if (customList.includes(origin)) {
          return callback(null, true);
        }
      }

      // In non-production environments, allow all localhost and testing origins
      if (process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin', 'Cookie', 'Cache-Control', 'Pragma'],
    exposedHeaders: ['Set-Cookie'],
    optionsSuccessStatus: 204
  },

  rateLimits: {
    general: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 500, // 500 requests per window
      message: 'Too many requests from this IP, please try again later.'
    },
    auth: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 60, // Hard ceiling above per-streak 3-attempt / 60s security lockout
      message: 'Maximum login attempts exceeded. Please wait 60 seconds before trying again.'
    },
    contact: {
      windowMs: 15 * 60 * 1000, // 15 minutes window
      max: process.env.NODE_ENV === 'production' ? 60 : 500, // generous allowance in dev to prevent rate lockout
      message: 'You have submitted too many contact messages. Please try again later.'
    }
  },

  upload: {
    destDir: path.join(__dirname, '..', '..', 'uploads'),
    frontendUploadDir: path.join(__dirname, '..', '..', '..', 'frontend', 'public', 'uploads'),
    maxFileSize: 50 * 1024 * 1024, // 50 MB limit
    allowedMimeTypes: [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/svg+xml',
      'application/pdf',
      'video/mp4',
      'video/webm',
      'video/ogg',
      'video/quicktime'
    ],
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.pdf', '.mp4', '.webm', '.ogg', '.mov']
  },

  paths: {
    frontendRoot: path.join(__dirname, '..', '..', '..', 'frontend'),
    frontendPublic: path.join(__dirname, '..', '..', '..', 'frontend', 'public'),
    referenceFolder: path.join(__dirname, '..', '..', '..', 'reference folder')
  }
};

module.exports = Object.freeze(config);

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const {
  getAllowedOrigins,
  getApiPrefix,
  isOriginAllowed,
  sanitizeRequestPayload,
} = require('./utils/security');

const connectDB = require('./config/db');

// Route imports
const authRoutes = require('./routes/auth.routes');
const mainAgentRoutes = require('./routes/mainAgent.routes');
const subAgentRoutes = require('./routes/subAgent.routes');
const applicationRoutes = require('./routes/application.routes');
const commissionRoutes = require('./routes/commission.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const superAdminRoutes = require('./routes/superAdmin.routes');

const app = express();
const PORT = process.env.PORT || 5001;
const allowedOrigins = getAllowedOrigins();
const configuredApiPrefix = getApiPrefix();
const apiPrefixes = [...new Set([configuredApiPrefix, '/api', '/v1'])];

// ─── Connect Database ────────────────────────────────────────
connectDB();

// ─── Security Middleware ─────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
  referrerPolicy: { policy: 'no-referrer' },
}));

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (isOriginAllowed(origin, allowedOrigins)) return callback(null, true);
    return callback(Object.assign(new Error(`CORS policy blocked this origin: ${origin}`), { status: 403 }));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
}));

// ─── Rate Limiting ───────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  message: { success: false, message: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many authentication attempts.' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
});

app.use(globalLimiter);

// ─── Core Middleware ─────────────────────────────────────────
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(sanitizeRequestPayload);

if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

apiPrefixes.forEach((prefix) => {
  app.get(`${prefix}/health`, (req, res) => {
    res.json({
      success: true,
      message: 'UAMS API is running',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      prefix,
    });
  });
});

apiPrefixes.forEach((prefix) => {
  app.use(`${prefix}/auth`, authLimiter, authRoutes);
  app.use(`${prefix}/agents/main`, mainAgentRoutes);
  app.use(`${prefix}/agents/sub`, subAgentRoutes);
  app.use(`${prefix}/applications`, applicationRoutes);
  app.use(`${prefix}/commissions`, commissionRoutes);
  app.use(`${prefix}/dashboard`, dashboardRoutes);
  app.use(`${prefix}/super-admin`, superAdminRoutes);
});

// ─── 404 Handler ─────────────────────────────────────────────
app.use('*', (req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ─── Global Error Handler ────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ success: false, message: 'Validation failed', errors });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid ID format' });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(409).json({ success: false, message: `${field} already exists` });
  }

  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ success: false, message: 'Token expired' });
  }

  const statusCode = err.status || 500;
  const errorMessage =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  res.status(statusCode).json({
    success: false,
    message: errorMessage,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ─── Start Server ────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🏛️  UAMS API running on http://localhost:${PORT}`);
  console.log(`📦  Environment: ${process.env.NODE_ENV}`);
  console.log(`🕐  Started at: ${new Date().toLocaleString()}\n`);
});

module.exports = app;

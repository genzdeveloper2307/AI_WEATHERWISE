// server.js
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const connectDB = require('./config/db');
const rateLimit = require('./utils/rateLimit');
const { isEmailConfigured } = require('./services/emailService');

const authRoutes = require('./routes/authRoutes');
const weatherRoutes = require('./routes/weatherRoutes');
const favoriteRoutes = require('./routes/favoriteRoutes');
const aiRoutes = require('./routes/aiRoutes');

const { notFound, errorHandler } = require('./middleware/errorMiddleware');

// Fail fast with a clear message instead of failing later on the first request.
const REQUIRED_ENV = ['MONGO_URI', 'JWT_SECRET', 'WEATHER_API_KEY', 'GEMINI_API_KEY'];
const missingEnv = REQUIRED_ENV.filter((name) => !process.env[name]);

if (missingEnv.length > 0) {
  console.error(`❌ Missing required environment variables: ${missingEnv.join(', ')}`);
  process.exit(1);
}

const isProduction = process.env.NODE_ENV === 'production';

// A short JWT secret makes login tokens guessable offline. Warn (don't stop) so an
// existing deployment keeps working; generate a new one as shown in .env.example.
if (process.env.JWT_SECRET.length < 32) {
  console.warn('⚠️  JWT_SECRET is shorter than 32 characters. Use a long random value.');
}

// Email is not used by any route yet (Phase 1), so don't block startup; just warn.
if (!isEmailConfigured()) {
  console.warn('⚠️  Brevo email is not configured (BREVO_API_KEY / BREVO_SENDER_EMAIL).');
}
const app = express();

// Render (and most hosts) sit behind a reverse proxy. Without this,
// req.ip is the proxy's address and rate limiting would hit everyone at once.
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration.
// Browsers send the Origin header WITHOUT a trailing slash, so we normalise
// the configured values (a trailing "/" in CORS_ORIGIN would block every request).
const configuredOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (isProduction && configuredOrigins.length === 0) {
  console.warn('⚠️  CORS_ORIGIN is not set — browsers will be blocked in production.');
}

app.use(
  cors({
    origin: configuredOrigins.length > 0 ? configuredOrigins : isProduction ? false : '*',
    // Only what the app actually uses.
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600
  })
);

app.use(express.json({ limit: '10kb' }));

// Root route
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'AI WeatherWise backend is running'
  });
});

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'AI WeatherWise API is running'
  });
});

// Rate limits: stricter on login/register (brute force) and on the AI route (costs money).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many attempts, please try again in a few minutes'
});

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: 'Too many AI requests, please try again in a few minutes'
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120
});

// Auth responses can contain tokens and account details: never let a browser or
// proxy cache them.
const noStore = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

// API routes
app.use('/api/auth', noStore, authLimiter, authRoutes);
app.use('/api/weather', apiLimiter, weatherRoutes);
app.use('/api/favorites', apiLimiter, favoriteRoutes);
app.use('/api/ai', aiLimiter, aiRoutes);

// Error handling
app.use(notFound);
app.use(errorHandler);

// Start the server only after the database is connected.
const PORT = process.env.PORT || 5000;

const start = async () => {
  await connectDB();

  const server = app.listen(PORT, () => {
    console.log(`AI WeatherWise backend running on port ${PORT}`);
  });

  // Graceful shutdown (Render sends SIGTERM on every deploy/restart).
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

start();

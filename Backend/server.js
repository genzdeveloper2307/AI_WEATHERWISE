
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

// Required environment variables
const REQUIRED_ENV = [
  'MONGO_URI',
  'JWT_SECRET',
  'WEATHER_API_KEY',
  'GEMINI_API_KEY'
];

const missingEnv = REQUIRED_ENV.filter((name) => !process.env[name]);

if (missingEnv.length > 0) {
  console.error(
    `Missing required environment variables: ${missingEnv.join(', ')}`
  );
  process.exit(1);
}

const isProduction = process.env.NODE_ENV === 'production';

if (process.env.JWT_SECRET.length < 32) {
  console.warn(
    'JWT_SECRET is shorter than 32 characters. Use a long random value.'
  );
}

if (!isEmailConfigured()) {
  console.warn(
    'Brevo email is not configured (BREVO_API_KEY / BREVO_SENDER_EMAIL).'
  );
}

const app = express();

// Render reverse proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration
const configuredOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// Explicitly allow the deployed AI WeatherWise frontend.
const allowedOrigins = [
  'https://ai-weatherwise-front.onrender.com',
  ...configuredOrigins
];

const uniqueAllowedOrigins = [...new Set(allowedOrigins)];

if (isProduction && configuredOrigins.length === 0) {
  console.warn(
    'CORS_ORIGIN is not configured. Using the default frontend origin only.'
  );
}

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests without an Origin header (health checks, server requests).
    if (!origin || uniqueAllowedOrigins.includes(origin.replace(/\/+$/, ''))) {
      return callback(null, true);
    }

    console.warn(`CORS blocked origin: ${origin}`);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
  maxAge: 600
};

// Apply CORS before routes.
// This middleware also handles browser OPTIONS preflight requests.
app.use(cors(corsOptions));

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

// Rate limits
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

// Prevent caching authentication responses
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

// Start server after database connection
const PORT = process.env.PORT || 5000;

const start = async () => {
  await connectDB();

  const server = app.listen(PORT, () => {
    console.log(`AI WeatherWise backend running on port ${PORT}`);
    console.log('Allowed CORS origins:', uniqueAllowedOrigins);
  });

  // Graceful shutdown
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

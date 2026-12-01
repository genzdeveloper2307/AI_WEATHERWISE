// utils/passwordReset.js
// Helpers for password-reset links. The raw token is only ever emailed to the
// user; the database stores a SHA-256 hash of it. A plain hash is enough here
// because the token is 256 bits of randomness (unlike a 6-digit OTP).

const crypto = require('crypto');

const RESET_TOKEN_TTL_MINUTES = 15;
const RESET_TOKEN_TTL_MS = RESET_TOKEN_TTL_MINUTES * 60 * 1000;
const RESET_REQUEST_COOLDOWN_SECONDS = 60;

// 32 random bytes -> 64 hex characters.
const generateResetToken = () => crypto.randomBytes(32).toString('hex');

const hashResetToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const RESET_TOKEN_REGEX = /^[a-f0-9]{64}$/;

// Frontend base URL used to build the emailed link (no trailing slash).
// FRONTEND_URL wins; otherwise the first CORS_ORIGIN; otherwise localhost in development.
const getFrontendUrl = () => {
  const explicit = (process.env.FRONTEND_URL || '').trim();
  const firstCors = (process.env.CORS_ORIGIN || '').split(',')[0].trim();
  const fallback = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173';
  return (explicit || firstCors || fallback).replace(/\/+$/, '');
};

module.exports = {
  RESET_TOKEN_TTL_MINUTES,
  RESET_TOKEN_TTL_MS,
  RESET_REQUEST_COOLDOWN_SECONDS,
  RESET_TOKEN_REGEX,
  generateResetToken,
  hashResetToken,
  getFrontendUrl
};

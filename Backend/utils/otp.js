// utils/otp.js
// Helpers for six-digit email OTPs. The plain OTP is only ever emailed to the
// user; the database stores a keyed hash (HMAC-SHA256) of it.
//
// HMAC (keyed with JWT_SECRET) is used instead of a plain hash because a
// six-digit code has only 1,000,000 possibilities: a leaked database alone
// can't be used to recover codes without the server secret.

const crypto = require('crypto');

const OTP_TTL_MINUTES = 10;
const OTP_TTL_MS = OTP_TTL_MINUTES * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_SECONDS = 60;

// Cryptographically secure, uniformly distributed, zero-padded (e.g. "004821").
const generateOtp = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

const hashOtp = (userId, otp) =>
  crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(`${userId}:${otp}`)
    .digest('hex');

// Constant-time comparison of a submitted OTP against the stored hash.
const isOtpMatch = (userId, otp, storedHash) => {
  if (!storedHash) return false;

  const a = Buffer.from(hashOtp(userId, otp), 'hex');
  const b = Buffer.from(storedHash, 'hex');

  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

module.exports = {
  OTP_TTL_MINUTES,
  OTP_TTL_MS,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  generateOtp,
  hashOtp,
  isOtpMatch
};

// routes/authRoutes.js

const express = require('express');
const router = express.Router();

const {
  registerUser,
  verifyEmail,
  resendOtp,
  forgotPassword,
  resetPassword,
  loginUser,
  getProfile
} = require('../controllers/authController');

const protect = require('../middleware/authMiddleware');
const rateLimit = require('../utils/rateLimit');

const { emailKey } = rateLimit;

// Rate limits, layered on top of the general /api/auth limiter in server.js.
// Per-IP limits slow one attacker down; per-email limits protect a single account
// even when the attack comes from many IPs. Failed attempts are what use up the
// login/verify budgets (successful requests are not counted).

// Registration: stops mass account creation and email-bombing via sign-ups.
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Too many sign-up attempts, please try again later'
});

// Login: per IP, and per IP + email so one shared IP can't lock everyone out.
const loginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  skipSuccessful: true,
  message: 'Too many login attempts, please try again in a few minutes'
});

const loginAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessful: true,
  keyGenerator: emailKey('login', { withIp: true }),
  message: 'Too many login attempts, please try again in a few minutes'
});

// OTP guessing: the controller already allows 5 guesses per code. This caps the
// total per account (all IPs combined), so requesting fresh codes can't be used
// to keep guessing.
const verifyAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessful: true,
  keyGenerator: emailKey('verify'),
  message: 'Too many verification attempts for this email, please try again in a few minutes'
});

const resendAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 6,
  keyGenerator: emailKey('resend'),
  message: 'Too many code requests for this email, please try again in a few minutes'
});

const forgotAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: emailKey('forgot'),
  message: 'Too many password reset requests, please try again in a few minutes'
});

const verifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: 'Too many verification attempts, please try again in a few minutes'
});

const resendLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 6,
  message: 'Too many code requests, please try again in a few minutes'
});

// Password recovery limits (per IP). Per-account cooldown lives in the controller.
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many password reset requests, please try again in a few minutes'
});

const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many attempts, please try again in a few minutes'
});

// POST /api/auth/register
router.post('/register', registerLimiter, registerUser);

// POST /api/auth/verify-email
router.post('/verify-email', verifyLimiter, verifyAccountLimiter, verifyEmail);

// POST /api/auth/resend-otp
router.post('/resend-otp', resendLimiter, resendAccountLimiter, resendOtp);

// POST /api/auth/forgot-password
router.post('/forgot-password', forgotPasswordLimiter, forgotAccountLimiter, forgotPassword);

// POST /api/auth/reset-password
router.post('/reset-password', resetPasswordLimiter, resetPassword);

// POST /api/auth/login
router.post('/login', loginIpLimiter, loginAccountLimiter, loginUser);

// GET /api/auth/profile
// Protected route
router.get('/profile', protect, getProfile);

module.exports = router;

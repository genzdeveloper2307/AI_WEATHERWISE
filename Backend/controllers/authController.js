// controllers/authController.js
// Contains the logic for authentication-related routes: registration with
// email OTP verification, login, password recovery, and the protected profile route.

const bcrypt = require('bcryptjs');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { getPasswordError } = require('../utils/passwordPolicy');
const { sendEmail } = require('../services/emailService');
const {
  OTP_TTL_MINUTES,
  OTP_TTL_MS,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  generateOtp,
  hashOtp,
  isOtpMatch
} = require('../utils/otp');
const {
  RESET_TOKEN_TTL_MINUTES,
  RESET_TOKEN_TTL_MS,
  RESET_REQUEST_COOLDOWN_SECONDS,
  RESET_TOKEN_REGEX,
  generateResetToken,
  hashResetToken,
  getFrontendUrl
} = require('../utils/passwordReset');

// A simple regex to catch obviously invalid emails, e.g. "notanemail".
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_REGEX = /^\d{6}$/;

const RESEND_RESPONSE_MESSAGE =
  'If your account is awaiting verification, a new code is on its way to your email.';

// Sends the verification OTP using the shared Brevo email service.
// Throws an ApiError (see services/emailService.js) if delivery fails.
const sendVerificationEmail = ({ to, name, otp }) =>
  sendEmail({
    to,
    toName: name,
    subject: `${otp} is your AI WeatherWise verification code`,
    template: {
      title: 'Verify your email',
      preheader: `Your verification code is ${otp}`,
      greeting: `Hi ${name},`,
      paragraphs: [
        'Welcome to AI WeatherWise! Use the code below to verify your email address and finish creating your account.'
      ],
      code: otp,
      note: `This code expires in ${OTP_TTL_MINUTES} minutes. If you didn't create an account, you can safely ignore this email.`
    }
  });

// Identical for every address, whether or not an account exists (no enumeration).
const FORGOT_PASSWORD_MESSAGE =
  'If an account exists for that email, we have sent a password reset link. It expires in 15 minutes.';

// Sends the password reset link using the shared Brevo email service.
const sendPasswordResetEmail = ({ to, name, resetUrl }) =>
  sendEmail({
    to,
    toName: name,
    subject: 'Reset your AI WeatherWise password',
    template: {
      title: 'Reset your password',
      preheader: 'Use this link to choose a new password',
      greeting: `Hi ${name},`,
      paragraphs: [
        'We received a request to reset the password for your AI WeatherWise account. Click the button below to choose a new password.'
      ],
      button: { label: 'Reset password', url: resetUrl },
      note: `This link expires in ${RESET_TOKEN_TTL_MINUTES} minutes and can only be used once. If you didn't request this, you can safely ignore this email - your password won't change.`
    }
  });

// Errors thrown on purpose (ApiError, e.g. email delivery failures) carry a
// safe message and status; anything else becomes a generic 500.
const respondWithError = (res, error, fallbackMessage, logLabel) => {
  if (error.isOperational) {
    return res.status(error.statusCode).json({
      success: false,
      code: error.type || 'REQUEST_FAILED',
      message: error.message
    });
  }

  console.error(`${logLabel}:`, error.message);
  return res.status(500).json({
    success: false,
    code: 'SERVER_ERROR',
    message: fallbackMessage
  });
};

const isString = (value) => typeof value === 'string';

// Compared against when a login email doesn't exist, so "unknown email" takes as
// long as "wrong password" and response time can't reveal which emails are registered.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('not-a-real-password', 10);

// Longest password any account can have (see utils/passwordPolicy.js).
const LOGIN_MAX_PASSWORD_BYTES = 72;

// @route   POST /api/auth/register
// @desc    Register a new user and email a verification OTP (no token yet)
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    // Reject non-string input (e.g. objects/arrays) before calling string methods on it.
    if (
      (name !== undefined && !isString(name)) ||
      (email !== undefined && !isString(email)) ||
      (password !== undefined && !isString(password))
    ) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Invalid input'
      });
    }

    // 1. Validate name.
    if (!name || name.trim().length === 0) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Name is required'
      });
    }

    // 2. Validate email.
    if (!email || email.trim().length === 0) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Email is required'
      });
    }

    if (!EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Please provide a valid email address'
      });
    }

    // 3. Validate password (shared policy: length, letter + number, not trivially common).
    const passwordError = getPasswordError(password, email);

    if (passwordError) {
      return res.status(400).json({
        success: false,
        code: 'PASSWORD_WEAK',
        message: passwordError
      });
    }

    if (name.trim().length > 60) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Name must be at most 60 characters long'
      });
    }

    // Normalize the email the same way the schema does (lowercase, trimmed),
    // so the duplicate check below is accurate.
    const normalizedEmail = email.trim().toLowerCase();

    // 4. Check if email already exists.
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      if (existingUser.isEmailVerified === true) {
        return res.status(409).json({
          success: false,
          code: 'EMAIL_EXISTS',
          message: 'An account with this email already exists'
        });
      }

      // Registered earlier but never verified: send them to the verification
      // step instead of creating a second account.
      return res.status(409).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'This email is already registered but not verified yet. Please verify it to continue.'
      });
    }

    // 5. Hash the password using bcrypt (10 salt rounds).
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 6. Create the (unverified) user together with a hashed OTP.
    const user = new User({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      isEmailVerified: false
    });

    const otp = generateOtp();
    const now = Date.now();

    user.emailOtpHash = hashOtp(user._id, otp);
    user.emailOtpExpires = new Date(now + OTP_TTL_MS);
    user.emailOtpAttempts = 0;
    user.emailOtpLastSentAt = new Date(now);

    await user.save();

    // 7. Email the OTP. If delivery fails, remove the account we just created
    // so the user can simply register again (nothing else is touched).
    try {
      await sendVerificationEmail({ to: user.email, name: user.name, otp });
    } catch (emailError) {
      await User.deleteOne({ _id: user._id });
      throw emailError;
    }

    return res.status(201).json({
      success: true,
      message: 'Registration successful. We sent a verification code to your email.',
      requiresVerification: true,
      resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    // Two simultaneous sign-ups with the same email can both pass the
    // findOne check above; the unique index then rejects the second one.
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        code: 'EMAIL_EXISTS',
        message: 'An account with this email already exists'
      });
    }

    return respondWithError(res, error, 'Something went wrong while registering the user', 'Register error');
  }
};

// @route   POST /api/auth/verify-email
// @desc    Verify the emailed six-digit OTP and mark the email as verified
const verifyEmail = async (req, res) => {
  try {
    const { email, otp } = req.body || {};

    if (!isString(email) || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'A valid email address is required'
      });
    }

    if (!isString(otp) || !OTP_REGEX.test(otp.trim())) {
      return res.status(400).json({
        success: false,
        code: 'OTP_INVALID',
        message: 'Please enter the 6-digit code'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const submittedOtp = otp.trim();

    // Count this attempt BEFORE comparing, in one atomic step. The filter only
    // matches a user whose OTP is still valid and under the attempt limit, so
    // parallel requests can never get more than OTP_MAX_ATTEMPTS guesses.
    const user = await User.findOneAndUpdate(
      {
        email: normalizedEmail,
        isEmailVerified: { $ne: true },
        emailOtpExpires: { $gt: new Date() },
        emailOtpAttempts: { $lt: OTP_MAX_ATTEMPTS }
      },
      { $inc: { emailOtpAttempts: 1 } },
      { new: true }
    ).select('+emailOtpHash');

    if (!user) {
      // Work out why, to give the user a useful (and still safe) message.
      const existing = await User.findOne({ email: normalizedEmail });

      if (existing && existing.isEmailVerified === true) {
        return res.status(200).json({
          success: true,
          message: 'Your email is already verified. You can log in.'
        });
      }

      if (existing && existing.emailOtpAttempts >= OTP_MAX_ATTEMPTS && existing.emailOtpExpires > new Date()) {
        return res.status(429).json({
          success: false,
          code: 'OTP_ATTEMPTS_EXCEEDED',
          message: 'Too many incorrect attempts. Please request a new code.'
        });
      }

      if (existing) {
        return res.status(400).json({
          success: false,
          code: 'OTP_EXPIRED',
          message: 'This code has expired or is no longer valid. Please request a new one.'
        });
      }

      // Unknown email: same answer as a wrong code (no account enumeration).
      return res.status(400).json({
        success: false,
        code: 'OTP_INVALID',
        message: 'Invalid code. Please check it and try again.'
      });
    }

    if (!isOtpMatch(user._id, submittedOtp, user.emailOtpHash)) {
      const attemptsLeft = Math.max(OTP_MAX_ATTEMPTS - user.emailOtpAttempts, 0);

      if (attemptsLeft === 0) {
        return res.status(429).json({
          success: false,
          code: 'OTP_ATTEMPTS_EXCEEDED',
          message: 'Too many incorrect attempts. Please request a new code.',
          attemptsLeft
        });
      }

      return res.status(400).json({
        success: false,
        code: 'OTP_INVALID',
        message: `Incorrect code. ${attemptsLeft} ${attemptsLeft === 1 ? 'attempt' : 'attempts'} left.`,
        attemptsLeft
      });
    }

    // Correct code: mark verified and wipe all OTP data. Matching on the hash
    // guarantees a code that was replaced by a resend a moment ago can't win.
    const verified = await User.findOneAndUpdate(
      { _id: user._id, emailOtpHash: user.emailOtpHash },
      {
        $set: { isEmailVerified: true },
        $unset: {
          emailOtpHash: 1,
          emailOtpExpires: 1,
          emailOtpAttempts: 1,
          emailOtpLastSentAt: 1
        }
      }
    );

    if (!verified) {
      return res.status(400).json({
        success: false,
        code: 'OTP_EXPIRED',
        message: 'This code is no longer valid. Please request a new one.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully. You can now log in.'
    });
  } catch (error) {
    return respondWithError(res, error, 'Something went wrong while verifying the email', 'Verify email error');
  }
};

// @route   POST /api/auth/resend-otp
// @desc    Issue a fresh OTP (invalidating the previous one), 60s cooldown
const resendOtp = async (req, res) => {
  try {
    const { email } = req.body || {};

    if (!isString(email) || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'A valid email address is required'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Unknown or already verified: answer exactly like a success so this
    // endpoint can't be used to discover which emails are registered.
    if (!user || user.isEmailVerified === true) {
      return res.status(200).json({
        success: true,
        message: RESEND_RESPONSE_MESSAGE,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS
      });
    }

    const now = Date.now();
    const otp = generateOtp();

    // Atomic: only succeeds if the cooldown has passed. Replacing the hash
    // invalidates every previous OTP, and attempts start again from zero.
    const updated = await User.findOneAndUpdate(
      {
        _id: user._id,
        isEmailVerified: { $ne: true },
        $or: [
          { emailOtpLastSentAt: { $exists: false } },
          { emailOtpLastSentAt: null },
          { emailOtpLastSentAt: { $lte: new Date(now - OTP_RESEND_COOLDOWN_SECONDS * 1000) } }
        ]
      },
      {
        $set: {
          emailOtpHash: hashOtp(user._id, otp),
          emailOtpExpires: new Date(now + OTP_TTL_MS),
          emailOtpAttempts: 0,
          emailOtpLastSentAt: new Date(now)
        }
      }
    );

    if (!updated) {
      const lastSent = user.emailOtpLastSentAt ? user.emailOtpLastSentAt.getTime() : now;
      const retryAfterSeconds = Math.min(
        Math.max(Math.ceil((lastSent + OTP_RESEND_COOLDOWN_SECONDS * 1000 - now) / 1000), 1),
        OTP_RESEND_COOLDOWN_SECONDS
      );

      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        code: 'OTP_RESEND_COOLDOWN',
        message: `Please wait ${retryAfterSeconds} seconds before requesting a new code.`,
        retryAfterSeconds
      });
    }

    try {
      await sendVerificationEmail({ to: user.email, name: user.name, otp });
    } catch (emailError) {
      // The new code never reached the user, so lift the cooldown and let them retry now.
      await User.updateOne({ _id: user._id }, { $unset: { emailOtpLastSentAt: 1 } });
      throw emailError;
    }

    return res.status(200).json({
      success: true,
      message: RESEND_RESPONSE_MESSAGE,
      resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS
    });
  } catch (error) {
    return respondWithError(res, error, 'Something went wrong while sending the code', 'Resend OTP error');
  }
};

// @route   POST /api/auth/forgot-password
// @desc    Email a single-use password reset link (always the same response)
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body || {};

    if (!isString(email) || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Please provide a valid email address'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Prepare the token only for verified accounts. Everyone else gets the same
    // response below, and nothing is sent.
    let resetUrl = null;

    if (user && user.isEmailVerified === true) {
      const frontendUrl = getFrontendUrl();

      if (!frontendUrl) {
        console.error('Forgot password: set FRONTEND_URL (or CORS_ORIGIN) to build the reset link');
      } else {
        const token = generateResetToken();
        const now = Date.now();

        // Atomic: only succeeds if the per-account cooldown has passed, so one
        // address can't be used to flood an inbox. Saving the new hash also
        // invalidates any earlier, unused link.
        const updated = await User.findOneAndUpdate(
          {
            _id: user._id,
            $or: [
              { passwordResetLastSentAt: { $exists: false } },
              { passwordResetLastSentAt: null },
              { passwordResetLastSentAt: { $lte: new Date(now - RESET_REQUEST_COOLDOWN_SECONDS * 1000) } }
            ]
          },
          {
            $set: {
              passwordResetTokenHash: hashResetToken(token),
              passwordResetExpires: new Date(now + RESET_TOKEN_TTL_MS),
              passwordResetLastSentAt: new Date(now)
            }
          }
        );

        if (updated) {
          resetUrl = `${frontendUrl}/reset-password?token=${token}`;
        }
      }
    }

    // Respond first, then send. The response time is then the same whether or
    // not an account exists (sending an email is the slow part).
    res.status(200).json({
      success: true,
      message: FORGOT_PASSWORD_MESSAGE
    });

    if (resetUrl) {
      try {
        await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl });
      } catch (emailError) {
        // The link never reached the user: drop it and lift the cooldown so they can retry.
        console.error('Forgot password email error:', emailError.message);
        await User.updateOne(
          { _id: user._id },
          {
            $unset: {
              passwordResetTokenHash: 1,
              passwordResetExpires: 1,
              passwordResetLastSentAt: 1
            }
          }
        );
      }
    }

    return undefined;
  } catch (error) {
    // Includes database errors. Nothing here depends on whether the account exists.
    if (res.headersSent) {
      console.error('Forgot password error:', error.message);
      return undefined;
    }
    return respondWithError(res, error, 'Something went wrong while processing your request', 'Forgot password error');
  }
};

// @route   POST /api/auth/reset-password
// @desc    Set a new password using a valid, unexpired, unused reset token
const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body || {};

    if (!isString(token) || !RESET_TOKEN_REGEX.test(token.trim())) {
      return res.status(400).json({
        success: false,
        code: 'RESET_TOKEN_INVALID',
        message: 'This reset link is invalid or has expired. Please request a new one.'
      });
    }

    const passwordError = getPasswordError(password);

    if (passwordError) {
      return res.status(400).json({
        success: false,
        code: 'PASSWORD_WEAK',
        message: passwordError
      });
    }

    const tokenHash = hashResetToken(token.trim());
    const invalidLink = () =>
      res.status(400).json({
        success: false,
        code: 'RESET_TOKEN_INVALID',
        message: 'This reset link is invalid or has expired. Please request a new one.'
      });

    // Cheap lookup first, so bcrypt only runs for a token that is really valid.
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() }
    }).select('_id');

    if (!user) return invalidLink();

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Atomic and single-use: matching on the token hash means only one request
    // can win. The token is wiped in the same step the password changes.
    const updated = await User.findOneAndUpdate(
      {
        _id: user._id,
        passwordResetTokenHash: tokenHash,
        passwordResetExpires: { $gt: new Date() }
      },
      {
        // passwordChangedAt ends every login session issued before this moment.
        $set: { password: hashedPassword, passwordChangedAt: new Date() },
        $unset: {
          passwordResetTokenHash: 1,
          passwordResetExpires: 1,
          passwordResetLastSentAt: 1
        }
      }
    );

    if (!updated) return invalidLink();

    return res.status(200).json({
      success: true,
      message: 'Your password has been reset. You can now log in with your new password.'
    });
  } catch (error) {
    return respondWithError(res, error, 'Something went wrong while resetting your password', 'Reset password error');
  }
};

// @route   POST /api/auth/login
// @desc    Authenticate a verified user and return a JWT
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      (email !== undefined && !isString(email)) ||
      (password !== undefined && !isString(password))
    ) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Invalid input'
      });
    }

    // 1. Validate email.
    if (!email || email.trim().length === 0) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Email is required'
      });
    }

    // 2. Validate password.
    if (!password) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Password is required'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 3. Find the user by email.
    // The schema sets `password: { select: false }`, so it's excluded
    // from queries by default — we have to explicitly ask for it here
    // in order to compare it below.
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    // Same response for "no such user" and "wrong password" so attackers
    // can't use the login form to discover which emails are registered.
    // Passwords longer than bcrypt's limit can never match; skip the expensive compare.
    const tooLong = Buffer.byteLength(password, 'utf8') > LOGIN_MAX_PASSWORD_BYTES;

    // 4. Compare the submitted password against the stored hash. When the user
    // doesn't exist we still run a compare against a dummy hash (see above).
    const isMatch = tooLong
      ? false
      : await bcrypt.compare(password, user ? user.password : DUMMY_PASSWORD_HASH);

    if (!user || !isMatch) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password'
      });
    }

    // 5. Only users who verified their email may log in. This is checked after
    // the password so the message is only shown to someone who knows it.
    // Older accounts without the field count as unverified.
    if (user.isEmailVerified !== true) {
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your email before logging in.',
        email: user.email
      });
    }

    // 6. Generate the JWT. Wrapped separately so a missing/misconfigured
    // JWT_SECRET produces a clear 500 instead of an unhandled throw.
    let token;
    try {
      token = generateToken(user._id);
    } catch (err) {
      console.error('JWT configuration error:', err.message);
      return res.status(500).json({
        success: false,
        code: 'SERVER_ERROR',
        message: 'Server authentication configuration error'
      });
    }

    // 7. Return the token and safe user info — never the password.
    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    // Catches unexpected problems, e.g. MongoDB being unreachable.
    console.error('Login error:', error.message);
    return res.status(500).json({
      success: false,
      code: 'SERVER_ERROR',
      message: 'Something went wrong while logging in'
    });
  }
};

// @route   GET /api/auth/profile
// @desc    Return the currently authenticated user's info
// @access  Private (requires authMiddleware)
const getProfile = async (req, res) => {
  try {
    // req.user was attached by authMiddleware after verifying the JWT.
    // This route exists mainly as a simple test that the middleware works.
    return res.status(200).json({
      success: true,
      user: {
        id: req.user.id
      }
    });
  } catch (error) {
    console.error('Profile error:', error.message);
    return res.status(500).json({
      success: false,
      code: 'SERVER_ERROR',
      message: 'Something went wrong while fetching the profile'
    });
  }
};

module.exports = {
  registerUser,
  verifyEmail,
  resendOtp,
  forgotPassword,
  resetPassword,
  loginUser,
  getProfile
};

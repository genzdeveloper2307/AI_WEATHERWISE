// middleware/authMiddleware.js
// Protects routes by requiring a valid JWT in the Authorization header.
// On success, attaches the user's id to req.user and calls next().
//
// Beyond checking the signature and expiry, it confirms against the database that:
//   - the account still exists and its email is verified, and
//   - the password has not been changed since the token was issued
//     (so a password reset ends every older session).

const jwt = require('jsonwebtoken');
const User = require('../models/User');

const deny = (res, code, message) =>
  res.status(401).json({ success: false, code, message });

const protect = async (req, res, next) => {
  // Expect exactly "Authorization: Bearer <token>" (scheme is case-insensitive).
  const parts = (req.headers.authorization || '').trim().split(/\s+/);

  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    return deny(res, 'AUTH_REQUIRED', 'Authentication required');
  }

  let decoded;
  try {
    // Pin the algorithm so a token can never pick its own ("alg" confusion / "none").
    decoded = jwt.verify(parts[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    // Bad signature, malformed or expired: one message, nothing about why, nothing logged
    // (anyone can send junk tokens, so logging them would only fill the logs).
    return deny(res, 'AUTH_INVALID_TOKEN', 'Invalid or expired token');
  }

  if (!decoded || typeof decoded.id !== 'string') {
    return deny(res, 'AUTH_INVALID_TOKEN', 'Invalid or expired token');
  }

  try {
    const user = await User.findById(decoded.id).select('isEmailVerified passwordChangedAt');

    if (!user || user.isEmailVerified !== true) {
      return deny(res, 'AUTH_INVALID_TOKEN', 'Invalid or expired token');
    }

    // `iat` is in whole seconds, so compare in seconds.
    if (user.passwordChangedAt && (decoded.iat || 0) < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
      return deny(res, 'AUTH_SESSION_ENDED', 'Your password was changed. Please log in again.');
    }

    req.user = { id: String(user._id) };
    return next();
  } catch (error) {
    // A malformed id (CastError) is just a bad token; anything else is a real failure.
    if (error.name === 'CastError') {
      return deny(res, 'AUTH_INVALID_TOKEN', 'Invalid or expired token');
    }
    return next(error);
  }
};

module.exports = protect;

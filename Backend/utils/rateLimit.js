// utils/rateLimit.js
// Tiny in-memory fixed-window rate limiter (no extra dependency).
// Good enough for a single-instance deployment such as one Render web service.
// If you ever scale to several instances, swap this for a shared store (Redis).
//
// Options:
//   windowMs, max, message
//   keyGenerator(req)   -> custom bucket key (default: the client IP)
//   skipSuccessful      -> responses with status < 400 are not counted, so only
//                          failures (wrong password, wrong code...) use up the budget

const rateLimit = ({ windowMs, max, message, keyGenerator, skipSuccessful = false }) => {
  const hits = new Map(); // key -> { count, resetAt }

  // Periodically drop expired entries so the map can't grow forever.
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, windowMs);
  cleanup.unref(); // never keep the process alive just for this timer

  return (req, res, next) => {
    const key = String((keyGenerator ? keyGenerator(req) : req.ip) || 'unknown').slice(0, 300);
    const now = Date.now();
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        message: message || 'Too many requests, please try again later'
      });
    }

    if (skipSuccessful) {
      const windowEntry = entry;
      res.on('finish', () => {
        if (res.statusCode < 400 && windowEntry.count > 0) windowEntry.count -= 1;
      });
    }

    next();
  };
};

// Key helper: bucket by the (normalized) email in the request body, regardless of
// IP, so one account can't be attacked from many addresses. Works the same whether
// or not the account exists, so it reveals nothing. Optionally also includes the IP.
const emailKey = (prefix, { withIp = false } = {}) => (req) => {
  const raw = req.body && typeof req.body.email === 'string' ? req.body.email : '';
  const email = raw.trim().toLowerCase();
  return `${prefix}:${withIp ? `${req.ip}:` : ''}${email || 'none'}`;
};

module.exports = rateLimit;
module.exports.emailKey = emailKey;

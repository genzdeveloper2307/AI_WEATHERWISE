// utils/passwordPolicy.js
// One password policy shared by registration and password reset.
// (The frontend mirrors these rules in src/utils/passwordRules.js for instant feedback;
// this file is the one that is actually enforced.)
//
// bcrypt only uses the first 72 BYTES, so the limit is measured in bytes:
// a password made of multi-byte characters would otherwise be silently truncated.

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;

// A short blocklist of the passwords attackers try first (all >= 8 chars, with a digit).
const COMMON_PASSWORDS = new Set([
  'password1', 'password12', 'password123', 'password1234', 'qwerty123', 'qwerty1234',
  'abc12345', 'abcd1234', 'iloveyou1', 'welcome1', 'welcome123', 'admin123', 'letmein123',
  '12345678', '123456789', '1234567890', 'passw0rd', 'p@ssw0rd', 'weather123'
]);

/**
 * @param {string} password
 * @param {string} [email]  Rejects a password equal to the account email
 * @returns {string} an error message, or '' when the password is acceptable
 */
const getPasswordError = (password, email = '') => {
  if (typeof password !== 'string' || password.length === 0) return 'Password is required';

  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long`;
  }

  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    return `Password is too long (maximum ${PASSWORD_MAX_BYTES} bytes)`;
  }

  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain at least one letter and one number';
  }

  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower) || (email && lower === String(email).trim().toLowerCase())) {
    return 'This password is too easy to guess. Please choose a different one';
  }

  return '';
};

module.exports = { PASSWORD_MIN_LENGTH, PASSWORD_MAX_BYTES, getPasswordError };

// Mirrors the backend password policy (Backend/utils/passwordPolicy.js) so users
// get instant feedback. The server still enforces the real rules.

const COMMON = new Set([
  'password1', 'password12', 'password123', 'password1234', 'qwerty123', 'qwerty1234',
  'abc12345', 'abcd1234', 'iloveyou1', 'welcome1', 'welcome123', 'admin123', 'letmein123',
  '12345678', '123456789', '1234567890', 'passw0rd', 'p@ssw0rd', 'weather123'
]);

// Returns an error message, or '' when the password is acceptable.
export const getPasswordError = (password, email = '') => {
  if (!password) return 'Password is required';
  if (password.length < 8) return 'Password must be at least 8 characters long';
  if (new TextEncoder().encode(password).length > 72) return 'Password is too long (maximum 72 bytes)';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain at least one letter and one number';
  }
  const lower = password.toLowerCase();
  if (COMMON.has(lower) || (email && lower === email.trim().toLowerCase())) {
    return 'This password is too easy to guess. Please choose a different one';
  }
  return '';
};

// Live checklist shown while the user types a new password.
export const getPasswordChecks = (password = '') => [
  { label: 'At least 8 characters', ok: password.length >= 8 },
  { label: 'A letter', ok: /[A-Za-z]/.test(password) },
  { label: 'A number', ok: /\d/.test(password) }
];

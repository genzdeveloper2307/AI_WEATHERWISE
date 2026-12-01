// Shared form checks for the authentication pages (mirrors the backend rules).

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Each function returns an error message, or '' when the value is acceptable.
export const getEmailError = (email) => {
  const value = (email || '').trim();
  if (!value) return 'Email is required';
  if (value.length > 254 || !EMAIL_REGEX.test(value)) return 'Please enter a valid email address';
  return '';
};

export const getNameError = (name) => {
  const value = (name || '').trim();
  if (!value) return 'Name is required';
  if (value.length > 60) return 'Name must be at most 60 characters long';
  return '';
};

export const hasErrors = (errors) => Object.values(errors).some(Boolean);

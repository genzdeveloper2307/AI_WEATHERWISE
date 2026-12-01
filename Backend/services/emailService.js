// services/emailService.js
// Sends transactional email through the Brevo API (https://api.brevo.com/v3/smtp/email)
// using the Axios dependency already in the project. The API key lives only in
// backend environment variables and is never logged or returned to a client.

const axios = require('axios');
const ApiError = require('../utils/ApiError');
const { buildEmailTemplate } = require('../templates/emailTemplate');

const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';
const REQUEST_TIMEOUT_MS = 10000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STATUS_BY_TYPE = {
  EMAIL_NOT_CONFIGURED: 500,
  EMAIL_INVALID_INPUT: 400,
  EMAIL_AUTH_ERROR: 500,
  EMAIL_RATE_LIMITED: 503,
  EMAIL_TIMEOUT: 504,
  EMAIL_PROVIDER_ERROR: 502
};

const emailError = (type, message) => {
  const err = new ApiError(STATUS_BY_TYPE[type] || 500, message);
  err.type = type;
  return err;
};

// Read config on each call so env changes/tests are respected.
const getConfig = () => ({
  apiKey: (process.env.BREVO_API_KEY || '').trim(),
  senderEmail: (process.env.BREVO_SENDER_EMAIL || '').trim(),
  senderName: (process.env.BREVO_SENDER_NAME || '').trim() || 'AI WeatherWise'
});

/** True when the three Brevo variables are set and the sender looks valid. */
const isEmailConfigured = () => {
  const { apiKey, senderEmail } = getConfig();
  return Boolean(apiKey) && EMAIL_REGEX.test(senderEmail);
};

const hasLineBreak = (value) => /[\r\n]/.test(value);

/**
 * Send one transactional email.
 * Provide either `htmlContent` or `template` ({ title, paragraphs, code, ... }).
 *
 * @param {object} opts
 * @param {string} opts.to            Recipient email
 * @param {string} [opts.toName]      Recipient display name
 * @param {string} opts.subject
 * @param {string} [opts.htmlContent]
 * @param {string} [opts.textContent]
 * @param {object} [opts.template]    Options for buildEmailTemplate()
 * @returns {Promise<{ messageId: string|null }>}
 */
const sendEmail = async ({ to, toName, subject, htmlContent, textContent, template }) => {
  if (!isEmailConfigured()) {
    console.error('Email is not configured: set BREVO_API_KEY and BREVO_SENDER_EMAIL');
    throw emailError('EMAIL_NOT_CONFIGURED', 'Email service is not configured correctly');
  }

  // --- Validate input ---
  if (typeof to !== 'string' || !EMAIL_REGEX.test(to.trim()) || to.length > 254 || hasLineBreak(to)) {
    throw emailError('EMAIL_INVALID_INPUT', 'A valid recipient email address is required');
  }

  if (typeof subject !== 'string' || !subject.trim() || subject.length > 200 || hasLineBreak(subject)) {
    throw emailError('EMAIL_INVALID_INPUT', 'A valid email subject is required');
  }

  let html = htmlContent;
  let text = textContent;

  if (!html && template) {
    const built = buildEmailTemplate(template);
    html = built.html;
    text = text || built.text;
  }

  if (typeof html !== 'string' || !html.trim()) {
    throw emailError('EMAIL_INVALID_INPUT', 'Email content is required');
  }

  const { apiKey, senderEmail, senderName } = getConfig();

  const payload = {
    sender: { name: senderName, email: senderEmail },
    to: [
      {
        email: to.trim(),
        ...(typeof toName === 'string' && toName.trim() && !hasLineBreak(toName)
          ? { name: toName.trim().slice(0, 100) }
          : {})
      }
    ],
    subject: subject.trim(),
    htmlContent: html,
    ...(text ? { textContent: text } : {})
  };

  // One retry for transient failures (network error, timeout, 5xx).
  const MAX_ATTEMPTS = 2;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await axios.post(BREVO_SEND_URL, payload, {
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        timeout: REQUEST_TIMEOUT_MS
      });

      return { messageId: response.data?.messageId || null };
    } catch (error) {
      const status = error.response?.status;
      const providerMessage = error.response?.data?.message || error.message;
      const transient =
        !error.response || error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' || status >= 500;

      if (transient && attempt < MAX_ATTEMPTS) continue;

      // Log the provider's reason server-side only (never the API key).
      console.error(`Brevo email error${status ? ` [${status}]` : ''}:`, providerMessage);

      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        throw emailError('EMAIL_TIMEOUT', 'Email provider took too long to respond');
      }
      if (status === 401 || status === 403) {
        throw emailError('EMAIL_AUTH_ERROR', 'Email service is not configured correctly');
      }
      if (status === 429) {
        throw emailError('EMAIL_RATE_LIMITED', 'Email service is busy, please try again shortly');
      }
      if (status === 400) {
        // Usually an unverified sender or a rejected address.
        throw emailError('EMAIL_INVALID_INPUT', 'The email could not be sent. Please check the address and try again');
      }
      throw emailError('EMAIL_PROVIDER_ERROR', 'Email provider is currently unavailable');
    }
  }
};

module.exports = { sendEmail, isEmailConfigured };

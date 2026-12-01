// templates/emailTemplate.js
// Reusable, email-client-safe HTML (table layout + inline styles) in the
// AI WeatherWise branding. Used by services/emailService.js; later phases
// (OTP, password reset) only need to supply the content.

const BRAND_NAME = 'AI WeatherWise';

// Escape any dynamic text before putting it into HTML.
const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * @param {object}   opts
 * @param {string}   opts.title       Heading shown in the card
 * @param {string}  [opts.preheader]  Short inbox preview text
 * @param {string}  [opts.greeting]   e.g. "Hi Priya,"
 * @param {string[]}[opts.paragraphs] Body paragraphs (plain text, escaped here)
 * @param {string}  [opts.code]       Highlighted code block (e.g. a 6-digit OTP)
 * @param {{label: string, url: string}} [opts.button]  Call-to-action link (http/https only)
 * @param {string}  [opts.note]       Small print under the content
 * @returns {{ html: string, text: string }}
 */
const buildEmailTemplate = ({
  title,
  preheader = '',
  greeting = '',
  paragraphs = [],
  code = '',
  button = null,
  note = ''
}) => {
  const year = new Date().getFullYear();

  const paragraphsHtml = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#334155;">${escapeHtml(p)}</p>`
    )
    .join('');

  const codeHtml = code
    ? `<div style="margin:24px 0;text-align:center;">
         <span style="display:inline-block;padding:14px 28px;border-radius:14px;background:#eff6ff;border:1px solid #bfdbfe;font-size:32px;font-weight:700;letter-spacing:8px;color:#1e5bb8;font-family:'Courier New',monospace;">${escapeHtml(code)}</span>
       </div>`
    : '';

  const safeButton = button && /^https?:\/\//i.test(button.url || '') ? button : null;

  const buttonHtml = safeButton
    ? `<div style="margin:24px 0;text-align:center;">
         <a href="${escapeHtml(safeButton.url)}" style="display:inline-block;padding:14px 28px;border-radius:12px;background:#1e5bb8;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none;">${escapeHtml(safeButton.label)}</a>
       </div>
       <p style="margin:0;font-size:13px;line-height:1.5;color:#64748b;">If the button doesn't work, copy and paste this link into your browser:<br /><a href="${escapeHtml(safeButton.url)}" style="color:#1e5bb8;word-break:break-all;">${escapeHtml(safeButton.url)}</a></p>`
    : '';

  const noteHtml = note
    ? `<p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#64748b;">${escapeHtml(note)}</p>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(15,23,42,0.08);">
          <tr>
            <td align="center" style="background:#1e5bb8;background-image:linear-gradient(135deg,#1e5bb8,#3b82f6);padding:28px 24px;">
              <div style="font-size:32px;line-height:1;">&#9925;</div>
              <div style="margin-top:8px;font-size:22px;font-weight:600;color:#ffffff;letter-spacing:-0.01em;">${BRAND_NAME}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 28px;">
              <h1 style="margin:0 0 20px;font-size:22px;line-height:1.3;color:#0f172a;">${escapeHtml(title)}</h1>
              ${greeting ? `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#334155;">${escapeHtml(greeting)}</p>` : ''}
              ${paragraphsHtml}
              ${codeHtml}
              ${buttonHtml}
              ${noteHtml}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:18px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#94a3b8;">
              &copy; ${year} ${BRAND_NAME}. This is an automated message, please do not reply.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  // Plain-text alternative (better deliverability, and for text-only clients).
  const text = [
    title,
    '',
    greeting,
    ...paragraphs,
    code ? `\n${code}\n` : '',
    safeButton ? `\n${safeButton.label}: ${safeButton.url}\n` : '',
    note,
    '',
    `— ${BRAND_NAME}`
  ]
    .filter((line, i, arr) => line !== '' || (arr[i - 1] !== '' && i !== 0))
    .join('\n')
    .trim();

  return { html, text };
};

module.exports = { buildEmailTemplate, escapeHtml, BRAND_NAME };

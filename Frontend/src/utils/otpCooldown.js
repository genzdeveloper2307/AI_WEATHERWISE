// Remembers when the next OTP may be requested, so the 60-second resend
// countdown survives a page refresh. (The backend enforces the real cooldown.)
const KEY = 'otpCooldownUntil';

export const startCooldown = (seconds = 60) => {
  try {
    sessionStorage.setItem(KEY, String(Date.now() + seconds * 1000));
  } catch {
    // Storage unavailable: the countdown simply won't survive a refresh.
  }
};

export const getCooldownRemaining = () => {
  try {
    const until = Number(sessionStorage.getItem(KEY));
    return Number.isFinite(until) && until > 0
      ? Math.max(Math.ceil((until - Date.now()) / 1000), 0)
      : 0;
  } catch {
    return 0;
  }
};

export const clearCooldown = () => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
};

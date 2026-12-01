import { useEffect, useRef, useState } from 'react';
import { verifyEmail, resendOtp } from '../services/api';
import { startCooldown, getCooldownRemaining } from '../utils/otpCooldown';
import Brand from '../components/Brand';
import OtpInput from '../components/OtpInput';
import { Icon } from '../components/Icons';

const EMPTY_OTP = ['', '', '', '', '', ''];

function VerifyEmail({ email, notice, codeSent = true, onVerified, onBack }) {
  const [digits, setDigits] = useState(EMPTY_OTP);
  const [otpKey, setOtpKey] = useState(0); // remounting re-focuses the first box
  const [error, setError] = useState('');
  const [info, setInfo] = useState(notice || '');
  const [success, setSuccess] = useState('');
  const [locked, setLocked] = useState(false); // too many wrong attempts: must request a new code
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [requested, setRequested] = useState(codeSent); // false when arriving without a fresh code
  const [cooldown, setCooldown] = useState(getCooldownRemaining);
  const redirectTimer = useRef(null);

  // Tick the resend countdown once per second.
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setTimeout(() => setCooldown(getCooldownRemaining()), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  useEffect(() => () => clearTimeout(redirectTimer.current), []);

  const code = digits.join('');
  const complete = code.length === 6;

  const resetBoxes = () => {
    setDigits(EMPTY_OTP);
    setOtpKey((k) => k + 1);
  };

  const submitCode = async (otp) => {
    if (otp.length !== 6 || loading || locked || success) return;

    setError('');
    setInfo('');

    try {
      setLoading(true);
      const response = await verifyEmail({ email, otp });
      setSuccess(response.message || 'Email verified successfully.');
      redirectTimer.current = setTimeout(() => onVerified(email), 1500);
    } catch (err) {
      setError(err.message);

      if (err.code === 'OTP_ATTEMPTS_EXCEEDED') {
        setLocked(true);
      }
      // Wrong, expired or exhausted code: clear the boxes and focus the first one.
      if (['OTP_INVALID', 'OTP_EXPIRED', 'OTP_ATTEMPTS_EXCEEDED'].includes(err.code)) {
        resetBoxes();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submitCode(code);
  };

  // Submit automatically as soon as the sixth digit is in (typed or pasted).
  const handleDigitsChange = (next) => {
    setDigits(next);
    if (error) setError('');
    if (next.every(Boolean)) submitCode(next.join(''));
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending || success) return;

    setError('');
    setInfo('');

    try {
      setResending(true);
      await resendOtp(email);
      startCooldown(60);
      setCooldown(60);
      setLocked(false);
      setRequested(true);
      resetBoxes();
      setInfo('A new code is on its way. Please check your inbox (and spam folder).');
    } catch (err) {
      if (err.code === 'OTP_RESEND_COOLDOWN' && err.data?.retryAfterSeconds) {
        startCooldown(err.data.retryAfterSeconds);
        setCooldown(err.data.retryAfterSeconds);
      } else {
        setError(err.message);
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="auth">
      <div className="glass auth-card">
        <Brand size="lg" />
        <h2 className="auth-title">Verify your email</h2>
        <p className="auth-sub">
          {requested ? (
            <>
              We sent a 6-digit code to <strong className="verify-email">{email}</strong>.
              Enter it below to activate your account.
            </>
          ) : (
            <>
              <strong className="verify-email">{email}</strong> isn&apos;t verified yet.
              Request a code, then enter it below.
            </>
          )}
        </p>

        {!requested && (
          <button
            type="button"
            className="btn btn-ghost btn-block verify-send"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
          >
            {resending ? <span className="spinner" /> : <Icon name="mail" size={18} />}
            {resending ? 'Sending...' : cooldown > 0 ? `Send code in ${cooldown}s` : 'Send verification code'}
          </button>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <OtpInput
            key={otpKey}
            value={digits}
            onChange={handleDigitsChange}
            disabled={loading || !!success}
            invalid={!!error && !locked && complete}
          />

          {info && !error && !success && (
            <p className="alert alert--ok" role="status"><Icon name="mail" size={18} />{info}</p>
          )}
          {error && (
            <p className="alert alert--error" role="alert"><Icon name="alert" size={18} />{error}</p>
          )}
          {success && (
            <p className="alert alert--ok" role="status">
              <Icon name="check" size={18} />{success} Redirecting to login...
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={!complete || loading || locked || !!success}
          >
            {loading && <span className="spinner" />}
            {loading ? 'Verifying...' : 'Verify Email'}
          </button>
        </form>

        {requested && (
          <p className="auth-switch resend-row">
            Didn&apos;t get the code?{' '}
            <button
              type="button"
              className="link-button"
              onClick={handleResend}
              disabled={cooldown > 0 || resending || !!success}
            >
              {resending ? 'Sending...' : cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
            </button>
          </p>
        )}

        <p className="auth-switch verify-back">
          <button type="button" className="link-button" onClick={onBack} disabled={loading}>
            Back to login
          </button>
        </p>
      </div>
    </main>
  );
}

export default VerifyEmail;

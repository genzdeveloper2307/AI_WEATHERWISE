import { useEffect, useRef, useState } from 'react';
import { resetPassword } from '../services/api';
import Brand from '../components/Brand';
import PasswordField from '../components/PasswordField';
import PasswordChecklist from '../components/PasswordChecklist';
import { Icon } from '../components/Icons';
import { getPasswordError } from '../utils/passwordRules';
import { hasErrors } from '../utils/validation';

function ResetPassword({ token, onDone, onRequestNewLink, onBack }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [linkInvalid, setLinkInvalid] = useState(!token);
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const redirectTimer = useRef(null);

  useEffect(() => () => clearTimeout(redirectTimer.current), []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading || success) return;
    setError('');

    const nextErrors = {
      password: getPasswordError(password),
      confirm: !confirmPassword
        ? 'Please confirm your new password'
        : password !== confirmPassword
          ? 'Passwords do not match'
          : ''
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;

    try {
      setLoading(true);
      const response = await resetPassword(token, password);
      setSuccess(response.message || 'Your password has been reset.');
      redirectTimer.current = setTimeout(onDone, 1800);
    } catch (err) {
      if (err.code === 'PASSWORD_WEAK') {
        setErrors((current) => ({ ...current, password: err.message }));
      } else {
        setError(err.message);
      }
      if (err.code === 'RESET_TOKEN_INVALID') {
        setLinkInvalid(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth">
      <div className="glass auth-card">
        <Brand size="lg" />
        <h2 className="auth-title">Reset your password</h2>

        {linkInvalid ? (
          <>
            <p className="alert alert--error" role="alert">
              <Icon name="alert" size={18} />
              {error || 'This reset link is invalid or has expired. Please request a new one.'}
            </p>
            <button type="button" className="btn btn-primary btn-block" onClick={onRequestNewLink}>
              <Icon name="mail" size={18} />
              Request a new link
            </button>
          </>
        ) : (
          <>
            <p className="auth-sub">Choose a new password for your account.</p>

            <form onSubmit={handleSubmit} noValidate>
              <PasswordField
                label="New password"
                value={password}
                error={errors.password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setErrors((current) => ({ ...current, password: '' }));
                }}
                autoComplete="new-password"
                disabled={loading || !!success}
              />
              {password && <PasswordChecklist password={password} />}
              <PasswordField
                label="Confirm password"
                value={confirmPassword}
                error={errors.confirm}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setErrors((current) => ({ ...current, confirm: '' }));
                }}
                autoComplete="new-password"
                disabled={loading || !!success}
              />

              {error && (
                <p className="alert alert--error" role="alert"><Icon name="alert" size={18} />{error}</p>
              )}
              {success && (
                <p className="alert alert--ok" role="status">
                  <Icon name="check" size={18} />{success} Redirecting to login...
                </p>
              )}

              <button type="submit" className="btn btn-primary btn-block" disabled={loading || !!success}>
                {loading && <span className="spinner" />}
                {loading ? 'Resetting...' : 'Reset password'}
              </button>
            </form>
          </>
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

export default ResetPassword;

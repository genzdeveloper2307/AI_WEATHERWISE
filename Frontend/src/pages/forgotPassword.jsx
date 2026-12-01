import { useState } from 'react';
import { forgotPassword } from '../services/api';
import Brand from '../components/Brand';
import TextField from '../components/TextField';
import { Icon } from '../components/Icons';
import { getEmailError } from '../utils/validation';

function ForgotPassword({ onBack }) {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setError('');

    const emailError = getEmailError(email);
    setFieldError(emailError);
    if (emailError) return;

    try {
      setLoading(true);
      const response = await forgotPassword(email.trim());
      setSentMessage(response.message || 'If an account exists for that email, we have sent a password reset link.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth">
      <div className="glass auth-card">
        <Brand size="lg" />
        <h2 className="auth-title">Forgot your password?</h2>
        <p className="auth-sub">
          Enter the email you registered with and we&apos;ll send you a link to reset your password.
        </p>

        {sentMessage ? (
          <>
            <p className="alert alert--ok" role="status">
              <Icon name="mail" size={18} />{sentMessage} Please check your inbox (and spam folder).
            </p>
            <p className="auth-switch resend-row">
              Wrong address?{' '}
              <button type="button" className="link-button" onClick={() => setSentMessage('')}>
                Try again
              </button>
            </p>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <TextField
              icon="mail"
              type="email"
              label="Email"
              value={email}
              error={fieldError}
              onChange={(event) => {
                setEmail(event.target.value);
                setFieldError('');
              }}
              autoComplete="email"
              disabled={loading}
            />

            {error && (
              <p className="alert alert--error" role="alert"><Icon name="alert" size={18} />{error}</p>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
              {loading && <span className="spinner" />}
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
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

export default ForgotPassword;

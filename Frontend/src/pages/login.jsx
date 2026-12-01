import { useState } from 'react';
import { loginUser } from '../services/api';
import Brand from '../components/Brand';
import TextField from '../components/TextField';
import PasswordField from '../components/PasswordField';
import { Icon } from '../components/Icons';
import { getEmailError, hasErrors } from '../utils/validation';

function Login({ onLoginSuccess, onRegisterClick, onVerifyRequired, onForgotClick, notice, initialEmail }) {
  const [email, setEmail] = useState(initialEmail || '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [loading, setLoading] = useState(false);

  const clearFieldError = (field) => setErrors((current) => ({ ...current, [field]: '' }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    setError('');
    setNeedsVerification(false);

    const nextErrors = {
      email: getEmailError(email),
      password: password ? '' : 'Password is required'
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;

    try {
      setLoading(true);
      const response = await loginUser({ email: email.trim(), password });
      sessionStorage.setItem('token', response.token);
      onLoginSuccess(response.user);
    } catch (err) {
      setError(err.message);
      setNeedsVerification(err.code === 'EMAIL_NOT_VERIFIED');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth">
      <div className="glass auth-card">
        <Brand size="lg" />
        <h2 className="auth-title">Welcome back</h2>
        <p className="auth-sub">Login to continue</p>

        <form onSubmit={handleSubmit} noValidate>
          <TextField
            icon="mail"
            type="email"
            label="Email"
            value={email}
            error={errors.email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearFieldError('email');
            }}
            onBlur={() => email && setErrors((current) => ({ ...current, email: getEmailError(email) }))}
            autoComplete="email"
            disabled={loading}
          />

          <PasswordField
            value={password}
            error={errors.password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearFieldError('password');
            }}
            autoComplete="current-password"
            disabled={loading}
          />

          <div className="forgot-row">
            <button type="button" className="link-button" onClick={onForgotClick} disabled={loading}>
              Forgot password?
            </button>
          </div>

          {notice && !error && (
            <p className="alert alert--ok" role="status"><Icon name="check" size={18} />{notice}</p>
          )}

          {error && (
            <p className="alert alert--error" role="alert"><Icon name="alert" size={18} />{error}</p>
          )}

          {needsVerification && (
            <button
              type="button"
              className="btn btn-ghost btn-block"
              onClick={() => onVerifyRequired(email.trim().toLowerCase())}
            >
              <Icon name="mail" size={18} />
              Verify my email
            </button>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading && <span className="spinner" />}
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <p className="auth-switch">
          Don&apos;t have an account?{' '}
          <button type="button" className="link-button" onClick={onRegisterClick} disabled={loading}>
            Register
          </button>
        </p>
      </div>
    </main>
  );
}

export default Login;

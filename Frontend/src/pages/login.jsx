import { useState } from 'react';
import { loginUser } from '../services/api';
import Brand from '../components/Brand';
import PasswordField from '../components/PasswordField';
import { Icon } from '../components/Icons';

function Login({ onLoginSuccess, onRegisterClick }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please enter email and password');
      return;
    }

    try {
      setLoading(true);
      const response = await loginUser({ email, password });
      sessionStorage.setItem('token', response.token);
      onLoginSuccess(response.user);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth">
      <div className="glass auth-card">
        <Brand size="lg" />
        <p className="auth-sub">Login to continue</p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <Icon name="mail" className="field-icon" />
            <input
              type="email"
              placeholder="Email"
              aria-label="Email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
          </div>

          <PasswordField
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />

          {error && (
            <p className="alert alert--error" role="alert"><Icon name="alert" size={18} />{error}</p>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading && <span className="spinner" />}
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <p className="auth-switch">
          Don't have an account?{' '}
          <button type="button" className="link-button" onClick={onRegisterClick}>
            Register
          </button>
        </p>
      </div>
    </main>
  );
}

export default Login;

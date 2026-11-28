import { useState } from 'react';
import { registerUser } from '../services/api';
import Brand from '../components/Brand';
import PasswordField from '../components/PasswordField';
import { Icon } from '../components/Icons';

function Register({ onLoginClick }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!name || !email || !password) {
      setError('Please fill in all fields');
      return;
    }

    try {
      setLoading(true);
      const response = await registerUser({ name, email, password });
      setMessage(response.message || 'Registration successful. Redirecting to login...');
      setName('');
      setEmail('');
      setPassword('');
      // Show the success message briefly, then return to the login screen.
      setTimeout(() => onLoginClick(), 1200);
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
        <p className="auth-sub">Create your account</p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <Icon name="user" className="field-icon" />
            <input
              type="text"
              placeholder="Name"
              aria-label="Name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
            />
          </div>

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
            autoComplete="new-password"
          />

          {error && (
            <p className="alert alert--error" role="alert"><Icon name="alert" size={18} />{error}</p>
          )}
          {message && (
            <p className="alert alert--ok" role="status">
              <Icon name="check" size={18} />
              {message}{/redirecting/i.test(message) ? '' : ' Redirecting to login...'}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading && <span className="spinner" />}
            {loading ? 'Creating account...' : 'Register'}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account?{' '}
          <button type="button" className="link-button" onClick={onLoginClick}>
            Login
          </button>
        </p>
      </div>
    </main>
  );
}

export default Register;

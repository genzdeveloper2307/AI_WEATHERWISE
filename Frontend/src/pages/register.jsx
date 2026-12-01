import { useState } from 'react';
import { registerUser } from '../services/api';
import { startCooldown } from '../utils/otpCooldown';
import Brand from '../components/Brand';
import TextField from '../components/TextField';
import PasswordField from '../components/PasswordField';
import PasswordChecklist from '../components/PasswordChecklist';
import { Icon } from '../components/Icons';
import { getEmailError, getNameError, hasErrors } from '../utils/validation';
import { getPasswordError } from '../utils/passwordRules';

function Register({ onLoginClick, onRegistered }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const clearFieldError = (field) => setErrors((current) => ({ ...current, [field]: '' }));
  const checkField = (field, message) => setErrors((current) => ({ ...current, [field]: message }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    setError('');

    const nextErrors = {
      name: getNameError(name),
      email: getEmailError(email),
      password: getPasswordError(password, email)
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;

    try {
      setLoading(true);
      const response = await registerUser({ name: name.trim(), email: email.trim(), password });
      const registeredEmail = response.user?.email || email.trim().toLowerCase();

      // A code was just emailed: start the 60s resend countdown and go verify.
      startCooldown(response.resendCooldownSeconds || 60);
      onRegistered(registeredEmail);
    } catch (err) {
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        // Already registered but never verified: continue to the verification step.
        onRegistered(email.trim().toLowerCase(), err.message);
      } else if (err.code === 'EMAIL_EXISTS') {
        checkField('email', err.message);
      } else if (err.code === 'PASSWORD_WEAK') {
        checkField('password', err.message);
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth">
      <div className="glass auth-card">
        <Brand size="lg" />
        <h2 className="auth-title">Create your account</h2>
        <p className="auth-sub">Get live weather and AI tips for any city</p>

        <form onSubmit={handleSubmit} noValidate>
          <TextField
            icon="user"
            type="text"
            label="Name"
            value={name}
            error={errors.name}
            onChange={(event) => {
              setName(event.target.value);
              clearFieldError('name');
            }}
            onBlur={() => name && checkField('name', getNameError(name))}
            autoComplete="name"
            disabled={loading}
          />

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
            onBlur={() => email && checkField('email', getEmailError(email))}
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
            autoComplete="new-password"
            disabled={loading}
          />
          {password && <PasswordChecklist password={password} />}

          {error && (
            <p className="alert alert--error" role="alert"><Icon name="alert" size={18} />{error}</p>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading && <span className="spinner" />}
            {loading ? 'Creating account...' : 'Register'}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account?{' '}
          <button type="button" className="link-button" onClick={onLoginClick} disabled={loading}>
            Login
          </button>
        </p>
      </div>
    </main>
  );
}

export default Register;

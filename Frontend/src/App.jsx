import { useCallback, useEffect, useState } from 'react';
import './App.css';

import Atmosphere from './components/Atmosphere';
import Login from './pages/login';
import Register from './pages/register';
import Dashboard from './pages/dashboard';
import VerifyEmail from './pages/verifyEmail';
import ForgotPassword from './pages/forgotPassword';
import ResetPassword from './pages/resetPassword';
import { themeFor } from './utils/theme';
import { AUTH_EXPIRED_EVENT } from './services/api';
import { clearCooldown } from './utils/otpCooldown';

// Keep the logged-in user for the browser tab so a page refresh doesn't
// silently log them out while the token is still valid.
const readStoredUser = () => {
  try {
    const token = sessionStorage.getItem('token');
    const raw = sessionStorage.getItem('user');
    return token && raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

// The email waiting for OTP verification is kept for the browser tab, so a
// refresh on the verification page doesn't lose it.
const readPendingEmail = () => {
  try {
    return sessionStorage.getItem('pendingEmail') || '';
  } catch {
    return '';
  }
};

// The emailed link opens /reset-password?token=... Read the token once at load
// and remove it from the address bar (history/referrer). null = not on that page.
const readResetToken = () => {
  try {
    if (window.location.pathname.replace(/\/+$/, '') !== '/reset-password') return null;
    const token = new URLSearchParams(window.location.search).get('token') || '';
    window.history.replaceState(null, '', '/reset-password');
    return token;
  } catch {
    return null;
  }
};

const initialResetToken = readResetToken();

function App() {
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [showForgot, setShowForgot] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [pendingEmail, setPendingEmail] = useState(readPendingEmail);
  const [verifyNotice, setVerifyNotice] = useState('');
  const [verifyCodeSent, setVerifyCodeSent] = useState(true);
  const [loginNotice, setLoginNotice] = useState({ message: '', email: '' });
  const [user, setUser] = useState(readStoredUser);
  const [theme, setTheme] = useState(() => themeFor(null));

  const handleLoginSuccess = (loggedInUser) => {
    try {
      sessionStorage.setItem('user', JSON.stringify(loggedInUser));
    } catch {
      // Storage can be unavailable (private mode); the app still works for this session.
    }
    setUser(loggedInUser);
  };

  // codeSent: false when the user arrives without a fresh code (login or sign-up
  // with an email that was never verified), so the page offers to send one.
  const startVerification = (email, notice = '', codeSent = true) => {
    try {
      sessionStorage.setItem('pendingEmail', email);
    } catch {
      // Storage unavailable: verification still works, it just won't survive a refresh.
    }
    setPendingEmail(email);
    setVerifyNotice(notice);
    setVerifyCodeSent(codeSent);
    setLoginNotice({ message: '', email: '' });
  };

  const endVerification = (loggedInMessage = '', email = '') => {
    try {
      sessionStorage.removeItem('pendingEmail');
    } catch {
      // ignore
    }
    clearCooldown();
    setPendingEmail('');
    setVerifyNotice('');
    setShowRegister(false);
    setLoginNotice({ message: loggedInMessage, email });
  };

  const handleLogout = useCallback(() => {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    setUser(null);
    setTheme(themeFor(null));
  }, []);

  const leaveReset = () => {
    try {
      window.history.replaceState(null, '', '/');
    } catch {
      // ignore
    }
    setResetToken(null);
  };

  // Password changed: end any old session and send the user to login.
  const handleResetDone = () => {
    handleLogout();
    leaveReset();
    setShowForgot(false);
    setShowRegister(false);
    setLoginNotice({ message: 'Password reset successful. Please log in with your new password.', email: '' });
  };

  // If the API says the token is expired/invalid, send the user back to login.
  useEffect(() => {
    window.addEventListener(AUTH_EXPIRED_EVENT, handleLogout);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleLogout);
  }, [handleLogout]);

  return (
    <div className="app" data-theme={theme}>
      <Atmosphere theme={theme} />
      {resetToken !== null ? (
        <ResetPassword
          token={resetToken}
          onDone={handleResetDone}
          onRequestNewLink={() => {
            leaveReset();
            setShowForgot(true);
          }}
          onBack={leaveReset}
        />
      ) : user ? (
        <Dashboard
          user={user}
          onLogout={handleLogout}
          onThemeChange={setTheme}
        />
      ) : pendingEmail ? (
        <VerifyEmail
          email={pendingEmail}
          notice={verifyNotice}
          codeSent={verifyCodeSent}
          onVerified={(email) => endVerification('Email verified! Please log in to continue.', email)}
          onBack={() => endVerification()}
        />
      ) : showForgot ? (
        <ForgotPassword onBack={() => setShowForgot(false)} />
      ) : showRegister ? (
        <Register
          onLoginClick={() => setShowRegister(false)}
          onRegistered={(email, notice) => startVerification(email, notice, !notice)}
        />
      ) : (
        <Login
          onLoginSuccess={handleLoginSuccess}
          onRegisterClick={() => {
            setLoginNotice({ message: '', email: '' });
            setShowRegister(true);
          }}
          onVerifyRequired={(email) => startVerification(email, '', false)}
          onForgotClick={() => {
            setLoginNotice({ message: '', email: '' });
            setShowForgot(true);
          }}
          notice={loginNotice.message}
          initialEmail={loginNotice.email}
        />
      )}
    </div>
  );
}

export default App;

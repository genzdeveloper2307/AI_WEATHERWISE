import { useState } from 'react';
import './App.css';

import Atmosphere from './components/Atmosphere';
import Login from './pages/login';
import Register from './pages/register';
import Dashboard from './pages/dashboard';
import { themeFor } from './utils/theme';

function App() {
  const [showRegister, setShowRegister] = useState(false);
  const [user, setUser] = useState(null);
  const [theme, setTheme] = useState(() => themeFor(null));

  const handleLoginSuccess = (loggedInUser) => {
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('token');
    setUser(null);
    setTheme(themeFor(null));
  };

  return (
    <div className="app" data-theme={theme}>
      <Atmosphere theme={theme} />
      {user ? (
        <Dashboard
          user={user}
          onLogout={handleLogout}
          onThemeChange={setTheme}
        />
      ) : showRegister ? (
        <Register
          onLoginClick={() => setShowRegister(false)}
        />
      ) : (
        <Login
          onLoginSuccess={handleLoginSuccess}
          onRegisterClick={() => setShowRegister(true)}
        />
      )}
    </div>
  );
}

export default App;

import { useEffect, useRef, useState } from 'react';
import {
  getCurrentWeather,
  getAIRecommendation
} from '../services/api';

import FavoriteList from '../components/favouriteList';
import Forecast from '../components/Forecast';
import Brand from '../components/Brand';
import CityAutocomplete from '../components/CityAutocomplete';
import Recommendation from '../components/Recommendation';
import { Icon, WeatherIcon } from '../components/Icons';
import { themeFor, isNight, iconKind, fmt } from '../utils/theme';

function Dashboard({ user, onLogout, onThemeChange }) {
  const [city, setCity] = useState('');
  const [weather, setWeather] = useState(null);
  const [aiRecommendation, setAiRecommendation] = useState('');

  const [error, setError] = useState('');
  const [aiError, setAiError] = useState('');

  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  // Let the page background follow the weather condition.
  useEffect(() => {
    onThemeChange?.(themeFor(weather));
  }, [weather, onThemeChange]);

  // Only the most recent search may update the screen. Without this, a slow
  // response for an earlier city could overwrite the city the user searched last.
  const searchId = useRef(0);

  const fetchWeather = async (cityName, coords) => {
    const requestId = ++searchId.current;

    try {
      setLoading(true);
      setError('');
      setAiError('');
      setWeather(null);
      setAiRecommendation('');

      const response = await getCurrentWeather(cityName, coords);

      if (requestId === searchId.current) {
        setWeather(response.data);
      }
    } catch (error) {
      if (requestId === searchId.current) {
        setError(error.message);
      }
    } finally {
      if (requestId === searchId.current) {
        setLoading(false);
      }
    }
  };

  // Called by the search box once a city has been chosen from the suggestions.
  const handleCitySelect = (place) => {
    fetchWeather(place.name, { lat: place.latitude, lon: place.longitude });
  };

  // Coordinates of the city currently shown, so the AI tip and the forecast
  // are for the same place as the weather card.
  const weatherCoords = weather
    ? { lat: weather.latitude, lon: weather.longitude }
    : null;

  const handleAIRecommendation = async () => {
    if (!weather) {
      setAiError('Search for a city first');
      return;
    }

    try {
      setAiLoading(true);
      setAiError('');
      setAiRecommendation('');

      const response = await getAIRecommendation(weather.city, weatherCoords);

      setAiRecommendation(response.recommendation);
    } catch (error) {
      setAiError(error.message);
    } finally {
      setAiLoading(false);
    }
  };

  const handleFavoriteCitySelect = (favoriteCity) => {
    setCity(favoriteCity);
    fetchWeather(favoriteCity);
  };

  const night = isNight(weather?.longitude);
  const stats = weather && [
    { icon: 'thermo', label: 'Feels like', value: `${fmt(weather.feelsLike)}°C` },
    { icon: 'drop', label: 'Humidity', value: `${weather.humidity}%` },
    { icon: 'wind', label: 'Wind speed', value: `${weather.windSpeed} m/s` },
    { icon: 'gauge', label: 'Pressure', value: `${weather.pressure} hPa` }
  ];

  return (
    <div className="dashboard">

      <header className="glass topbar">
        <Brand />

        <div className="topbar-right">
          <div className="user-chip">
            <span className="avatar" aria-hidden="true">
              {(user?.name || '?').trim().charAt(0).toUpperCase()}
            </span>
            <p>Welcome, <strong>{user?.name}</strong></p>
          </div>

          <button className="btn btn-ghost" onClick={onLogout}>
            <Icon name="logout" size={18} />
            <span className="btn-label">Logout</span>
          </button>
        </div>
      </header>

      <main className="dashboard-content">

        <CityAutocomplete
          value={city}
          onValueChange={setCity}
          onSelect={handleCitySelect}
          onInvalid={setError}
          busy={loading}
        />

        {error && (
          <p className="alert alert--error" role="alert">
            <Icon name="alert" size={18} />{error}
          </p>
        )}

        <div className="dash-grid">

          {loading && (
            <section className="glass hero-card" aria-busy="true" aria-label="Loading weather">
              <div className="skeleton sk-chip" />
              <div className="skeleton sk-icon" />
              <div className="skeleton sk-temp" />
              <div className="skeleton sk-line" />
              <div className="stat-grid">
                {[0, 1, 2, 3].map((n) => <div className="skeleton sk-stat" key={n} />)}
              </div>
            </section>
          )}

          {!loading && !weather && (
            <section className="glass hero-card empty-hero">
              <WeatherIcon kind={night ? 'moon' : 'partly'} size={130} className="float" />
              <h2>Check the weather anywhere</h2>
              <p>Search for a city to see live conditions, tips and a 5-day outlook.</p>
            </section>
          )}

          {weather && (
            <>
              <section className="glass hero-card reveal" key={`${weather.city}-${weather.country}`}>
                <div className="hero-top">
                  <span className="chip"><Icon name="pin" size={16} />{weather.city}, {weather.country}</span>
                  <span className="chip chip--soft">{weather.condition}</span>
                </div>

                <WeatherIcon kind={iconKind(weather.condition, weather.description, night)} size={150} className="float" />

                <p className="temperature" aria-label={`${weather.temperature} degrees Celsius`}>
                  {fmt(weather.temperature)}<span className="deg">°C</span>
                </p>
                <p className="hero-condition">{weather.condition}</p>
                <p className="hero-desc">{weather.description}</p>

                <div className="stat-grid">
                  {stats.map((s, i) => (
                    <div className="stat" style={{ '--i': i }} key={s.label}>
                      <span className="stat-icon"><Icon name={s.icon} size={18} /></span>
                      <div>
                        <small>{s.label}</small>
                        <strong>{s.value}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="glass ai-card reveal" aria-live="polite">
                <div className="card-head">
                  <span className="icon-bubble"><Icon name="sparkles" size={22} /></span>
                  <div>
                    <h2>AI Weather Recommendation</h2>
                    <p>Tips for {weather.city}</p>
                  </div>
                </div>

                <div className="ai-body">
                  {aiLoading ? (
                    <div className="ai-loading" aria-busy="true">
                      <span className="dots" aria-hidden="true"><i /><i /><i /></span>
                      <span>Getting AI Recommendation...</span>
                      <div className="skeleton sk-line" />
                      <div className="skeleton sk-line" />
                      <div className="skeleton sk-line short" />
                    </div>
                  ) : aiRecommendation ? (
                    <Recommendation text={aiRecommendation} />
                  ) : (
                    <p className="muted">Get practical suggestions for how to plan your day in this weather.</p>
                  )}
                </div>

                {aiError && (
                  <p className="alert alert--error" role="alert">
                    <Icon name="alert" size={18} />{aiError}
                  </p>
                )}

                <button
                  className="btn btn-primary ai-button"
                  onClick={handleAIRecommendation}
                  disabled={aiLoading}
                >
                  <Icon name="sparkles" size={18} />
                  {aiLoading
                    ? 'Getting AI Recommendation...'
                    : aiRecommendation ? 'Refresh Recommendation' : 'Get AI Recommendation'}
                </button>
              </section>
            </>
          )}
        </div>

        {/* 5-Day Forecast */}

        <Forecast city={weather?.city || ''} coords={weatherCoords} />

        <FavoriteList
          weather={weather}
          onCitySelect={handleFavoriteCitySelect}
        />

      </main>
    </div>
  );
}

export default Dashboard;

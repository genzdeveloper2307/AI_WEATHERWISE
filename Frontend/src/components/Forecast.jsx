import { useState } from 'react';
import { getForecast } from '../services/api';
import { Icon, WeatherIcon } from './Icons';
import { iconKind } from '../utils/theme';

function Forecast({ city, coords }) {
  const [forecast, setForecast] = useState([]);
  const [forecastCity, setForecastCity] = useState('');
  const [forecastCountry, setForecastCountry] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleForecast = async () => {
    if (!city) {
      setError('Search for a city first');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const response = await getForecast(city, coords);

      setForecast(response.data.forecast || []);
      setForecastCity(response.data.city);
      setForecastCountry(response.data.country);
    } catch (error) {
      setError(error.message);
      setForecast([]);
    } finally {
      setLoading(false);
    }
  };

  // Group 3-hour forecast data by date
  const groupedForecast = forecast.reduce((groups, item) => {
    const date = item.dateTime.split(' ')[0];

    if (!groups[date]) {
      groups[date] = [];
    }

    groups[date].push(item);

    return groups;
  }, {});

  // Create one summary card for each day
  const dailyForecast = Object.entries(groupedForecast)
    .slice(0, 5)
    .map(([date, items]) => {
      const temperatures = items.map((item) => item.temperature);

      const highestTemperature = Math.max(...temperatures);
      const lowestTemperature = Math.min(...temperatures);

      const highestRainProbability = Math.max(
        ...items.map((item) => item.rainProbability)
      );

      const averageHumidity = Math.round(
        items.reduce(
          (total, item) => total + item.humidity,
          0
        ) / items.length
      );

      // windSpeed can be null when the provider omits it; ignore those entries.
      const windReadings = items
        .map((item) => item.windSpeed)
        .filter((speed) => Number.isFinite(speed));

      const averageWindSpeed = windReadings.length
        ? (windReadings.reduce((total, speed) => total + speed, 0) / windReadings.length).toFixed(1)
        : '–';

      const mainCondition = items[Math.floor(items.length / 2)];

      return {
        date,
        highestTemperature,
        lowestTemperature,
        highestRainProbability,
        averageHumidity,
        averageWindSpeed,
        condition: mainCondition.condition,
        description: mainCondition.description
      };
    });

  const formatDate = (dateString) => {
    const date = new Date(`${dateString}T00:00:00`);

    return date.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    });
  };

  const allLows = dailyForecast.map((d) => d.lowestTemperature);
  const allHighs = dailyForecast.map((d) => d.highestTemperature);
  const minT = Math.min(...allLows);
  const span = Math.max(Math.max(...allHighs) - minT, 1);

  return (
    <section className="forecast-section">

      <div className="section-head">
        <div>
          <h2>5-Day Weather Forecast</h2>

          <p>
            Plan your next few days with detailed weather
            information.
          </p>
        </div>

        <button
          className="btn btn-primary forecast-button"
          onClick={handleForecast}
          disabled={!city || loading}
        >
          {loading ? <span className="spinner" /> : <Icon name="search" size={18} />}
          {loading ? 'Loading...' : 'View Forecast'}
        </button>
      </div>

      {error && (
        <p className="alert alert--error" role="alert">
          <Icon name="alert" size={18} />{error}
        </p>
      )}

      {dailyForecast.length > 0 && (
        <div className="forecast-container">

          <div className="forecast-location">
            <h3>
              <Icon name="pin" size={18} /> {forecastCity}, {forecastCountry}
            </h3>
          </div>

          <div className="forecast-grid">

            {dailyForecast.map((day, index) => (
              <article
                className="glass glass-hover forecast-card reveal"
                style={{ animationDelay: `${index * 70}ms` }}
                key={day.date}
              >
                <h3>{formatDate(day.date)}</h3>

                <WeatherIcon kind={iconKind(day.condition, day.description)} size={64} />

                <p className="forecast-condition">
                  {day.description}
                </p>

                <div className="forecast-temperature-range">
                  <span className="forecast-high">{day.highestTemperature}°C</span>
                  <span className="forecast-low">{day.lowestTemperature}°C</span>
                </div>

                <span className="range" aria-hidden="true">
                  <i style={{
                    left: `${((day.lowestTemperature - minT) / span) * 100}%`,
                    width: `${Math.max(((day.highestTemperature - day.lowestTemperature) / span) * 100, 8)}%`
                  }} />
                </span>

                <ul className="forecast-details">
                  <li><Icon name="umbrella" size={16} /><small>Rain</small><strong>{day.highestRainProbability}%</strong></li>
                  <li><Icon name="drop" size={16} /><small>Humidity</small><strong>{day.averageHumidity}%</strong></li>
                  <li><Icon name="wind" size={16} /><small>Wind</small><strong>{day.averageWindSpeed} m/s</strong></li>
                </ul>
              </article>
            ))}

          </div>

        </div>
      )}

    </section>
  );
}

export default Forecast;

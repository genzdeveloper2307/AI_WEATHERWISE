// Maps API weather data to a visual theme and an icon kind.
export const kindOf = (condition = '') => {
  const c = String(condition).toLowerCase();
  if (c.includes('thunder')) return 'storm';
  if (c.includes('rain') || c.includes('drizzle')) return 'rain';
  if (c.includes('snow') || c.includes('sleet')) return 'snow';
  if (c.includes('clear')) return 'clear';
  if (c.includes('cloud')) return 'clouds';
  return 'mist';
};

// Approximate local night using the city's longitude (solar time); falls back to the device clock.
export const isNight = (longitude) => {
  const now = new Date();
  const lon = Number(longitude);
  const hour = Number.isFinite(lon) && longitude !== null && longitude !== undefined && longitude !== ''
    ? (now.getUTCHours() + now.getUTCMinutes() / 60 + lon / 15 + 24) % 24
    : now.getHours();
  return hour < 6 || hour >= 19;
};

export const themeFor = (weather) => {
  const night = isNight(weather?.longitude);
  if (!weather) return night ? 'night' : 'cloudy';
  const kind = kindOf(weather.condition);
  if (kind === 'storm' || kind === 'rain' || kind === 'snow' || kind === 'mist') return kind;
  if (night) return 'night';
  return kind === 'clear' ? 'sunny' : 'cloudy';
};

export const iconKind = (condition, description = '', night = false) => {
  const kind = kindOf(condition);
  if (kind === 'clear') return night ? 'moon' : 'sun';
  if (kind === 'clouds') return /few|scattered/i.test(description) && !night ? 'partly' : 'cloud';
  return kind;
};

export const THEMES = ['sunny', 'cloudy', 'rain', 'storm', 'night', 'snow', 'mist'];
export const fmt = (v) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.round(Number(v)) : v);

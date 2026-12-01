// services/weatherService.js

const axios = require('axios');
const ApiError = require('../utils/ApiError');
const {
  normalise,
  similarityScore,
  matchKind,
  hintTargets,
  fallbackQueries,
  SIMILAR_MIN
} = require('../utils/citySpelling');

const CURRENT_WEATHER_URL =
  'https://api.openweathermap.org/data/2.5/weather';

const FORECAST_URL =
  'https://api.openweathermap.org/data/2.5/forecast';

const REQUEST_TIMEOUT_MS = 8000;

// Error type -> HTTP status. Every error thrown from this file is an ApiError
// (so the global error handler returns the right status instead of a 500) and
// also carries `.type` so aiController can keep switching on it.
const STATUS_BY_TYPE = {
  CITY_NOT_FOUND: 404,
  INVALID_API_KEY: 500,
  TIMEOUT: 504,
  EXTERNAL_API_ERROR: 502,
  UNEXPECTED_RESPONSE: 502
};

const SAFE_MESSAGE_BY_TYPE = {
  INVALID_API_KEY: 'Weather service is not configured correctly',
  TIMEOUT: 'Weather provider took too long to respond',
  EXTERNAL_API_ERROR: 'Weather provider is currently unavailable',
  UNEXPECTED_RESPONSE: 'Weather provider returned an unexpected response'
};

const weatherError = (type, message) => {
  const err = new ApiError(STATUS_BY_TYPE[type] || 500, message);
  err.type = type;
  return err;
};

// Shared request + error translation for both endpoints.
const requestWeather = async (url, city, coords) => {
  if (!process.env.WEATHER_API_KEY) {
    console.error('WEATHER_API_KEY is not configured');
    throw weatherError('INVALID_API_KEY', SAFE_MESSAGE_BY_TYPE.INVALID_API_KEY);
  }

  try {
    const response = await axios.get(url, {
      params: {
        // A city picked from the autocomplete is looked up by coordinates, so
        // "Springfield" always means the exact one the user chose.
        ...(coords ? { lat: coords.lat, lon: coords.lon } : { q: city }),
        appid: process.env.WEATHER_API_KEY,
        units: 'metric'
      },
      timeout: REQUEST_TIMEOUT_MS
    });
    return response.data;
  } catch (error) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      throw weatherError('TIMEOUT', SAFE_MESSAGE_BY_TYPE.TIMEOUT);
    }

    if (error.response) {
      const status = error.response.status;

      if (status === 404) {
        throw weatherError('CITY_NOT_FOUND', `City "${city}" not found`);
      }

      if (status === 401) {
        console.error('Weather provider rejected the API key');
        throw weatherError('INVALID_API_KEY', SAFE_MESSAGE_BY_TYPE.INVALID_API_KEY);
      }

      console.error(`Weather provider returned status ${status}`);
      throw weatherError('EXTERNAL_API_ERROR', SAFE_MESSAGE_BY_TYPE.EXTERNAL_API_ERROR);
    }

    console.error('Could not reach the weather provider:', error.message);
    throw weatherError('EXTERNAL_API_ERROR', SAFE_MESSAGE_BY_TYPE.EXTERNAL_API_ERROR);
  }
};

/**
 * Fetch current weather for a city.
 */
const getCurrentWeatherByCity = async (city, coords) => {
  const data = await requestWeather(CURRENT_WEATHER_URL, city, coords);
  return formatWeatherResponse(data, city, Boolean(coords));
};

/**
 * Fetch 5-day forecast for a city.
 *
 * OpenWeather returns forecast data in 3-hour intervals.
 */
const getForecastByCity = async (city, coords) => {
  const data = await requestWeather(FORECAST_URL, city, coords);
  return formatForecastResponse(data, city, Boolean(coords));
};

/**
 * Format current weather response.
 */
const formatWeatherResponse = (raw, requestedCity, byCoords = false) => {
  const weatherEntry = Array.isArray(raw?.weather)
    ? raw.weather[0]
    : null;

  if (!raw || !raw.main || !weatherEntry || !raw.coord) {
    throw weatherError('UNEXPECTED_RESPONSE', SAFE_MESSAGE_BY_TYPE.UNEXPECTED_RESPONSE);
  }

  return {
    // Searching by coordinates returns the nearest station's name, so keep the
    // name the user selected.
    city: (byCoords && requestedCity) || raw.name || requestedCity,
    country: raw.sys?.country || 'Unknown',
    temperature: Math.round(raw.main.temp),
    feelsLike: Math.round(raw.main.feels_like),
    humidity: raw.main.humidity,
    pressure: raw.main.pressure,
    windSpeed: raw.wind?.speed ?? null,
    condition: weatherEntry.main,
    description: weatherEntry.description,
    latitude: raw.coord.lat,
    longitude: raw.coord.lon
  };
};

/**
 * Format 5-day forecast response.
 */
const formatForecastResponse = (raw, requestedCity, byCoords = false) => {
  if (!raw || !Array.isArray(raw.list)) {
    throw weatherError('UNEXPECTED_RESPONSE', SAFE_MESSAGE_BY_TYPE.UNEXPECTED_RESPONSE);
  }

  const cityName =
    (byCoords && requestedCity) || raw.city?.name || requestedCity;

  const country =
    raw.city?.country || 'Unknown';

  const forecast = raw.list.filter((item) => item && item.main).map((item) => {
    const weatherEntry = Array.isArray(item.weather)
      ? item.weather[0]
      : null;

    return {
      dateTime: item.dt_txt,
      temperature: Math.round(item.main.temp),
      feelsLike: Math.round(item.main.feels_like),
      humidity: item.main.humidity,
      pressure: item.main.pressure,
      windSpeed: item.wind?.speed ?? null,
      condition: weatherEntry?.main || 'Unknown',
      description: weatherEntry?.description || '',
      rainProbability: Math.round((item.pop || 0) * 100)
    };
  });

  return {
    city: cityName,
    country,
    forecast
  };
};

// ---------------------------------------------------------------------------
// City autocomplete (geocoding)
// ---------------------------------------------------------------------------

const OWM_GEOCODE_URL = 'https://api.openweathermap.org/geo/1.0/direct';
const OPEN_METEO_GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';

const SUGGESTION_LIMIT = 6;
const SUGGESTION_CACHE_TTL_MS = 10 * 60 * 1000;
const SUGGESTION_CACHE_MAX = 500;
const DUPLICATE_DISTANCE_DEG = 0.3; // ~30 km: same name + country this close = same place

const suggestionCache = new Map(); // normalised query -> { items, expiresAt }

let regionNames = null;
try {
  regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {
  regionNames = null; // very old/small-icu Node: fall back to the 2-letter code
}

const countryName = (code) => {
  if (!code) return '';
  try {
    return regionNames?.of(code.toUpperCase()) || code;
  } catch {
    return code;
  }
};

const toSuggestion = ({ name, state, countryCode, lat, lon }) => {
  const latitude = Number(lat);
  const longitude = Number(lon);

  if (!name || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const country = countryName(countryCode);
  const label = [name, state, country].filter(Boolean).join(', ');

  return {
    id: `${latitude.toFixed(4)},${longitude.toFixed(4)}`,
    name,
    state: state || '',
    country,
    countryCode: (countryCode || '').toUpperCase(),
    latitude,
    longitude,
    label
  };
};

const searchOpenWeatherGeocoding = async (query) => {
  const response = await axios.get(OWM_GEOCODE_URL, {
    params: { q: query, limit: 5, appid: process.env.WEATHER_API_KEY },
    timeout: REQUEST_TIMEOUT_MS
  });

  if (!Array.isArray(response.data)) return [];

  return response.data.map((place) =>
    toSuggestion({
      name: place.name,
      state: place.state,
      countryCode: place.country,
      lat: place.lat,
      lon: place.lon
    })
  );
};

// OpenWeather's geocoder is built for whole names, so it can miss partial input
// such as "Chenn". Open-Meteo's free geocoder matches prefixes, so it is queried
// alongside it (no extra key needed) and the two lists are merged.
const searchOpenMeteoGeocoding = async (query, count = 8) => {
  const response = await axios.get(OPEN_METEO_GEOCODE_URL, {
    params: { name: query, count, language: 'en', format: 'json' },
    timeout: REQUEST_TIMEOUT_MS
  });

  const results = Array.isArray(response.data?.results) ? response.data.results : [];

  return results.map((place) =>
    toSuggestion({
      name: place.name,
      state: place.admin1,
      countryCode: place.country_code,
      lat: place.latitude,
      lon: place.longitude
    })
  );
};

// Remove repeats: same place reported twice by one provider, or by both.
const dedupeSuggestions = (items) => {
  const unique = [];

  for (const item of items) {
    if (!item) continue;

    const name = normalise(item.name);
    const state = normalise(item.state);

    const existing = unique.find((other) => {
      if (normalise(other.name) !== name || other.countryCode !== item.countryCode) return false;

      const otherState = normalise(other.state);
      if (state && otherState && state === otherState) return true;

      return (
        Math.abs(other.latitude - item.latitude) < DUPLICATE_DISTANCE_DEG &&
        Math.abs(other.longitude - item.longitude) < DUPLICATE_DISTANCE_DEG
      );
    });

    if (!existing) {
      unique.push(item);
    } else if (!existing.state && item.state) {
      // Keep the more descriptive entry.
      existing.state = item.state;
      existing.label = item.label;
    }
  }

  return unique;
};

// Score a provider result against what was typed.
//   rank 0: same name (or a known alternative name for it)
//   rank 1: starts with what was typed (incomplete search)
//   rank 2: spelled differently but close enough to be a likely correction
// Returns null when the result is not close enough to offer.
// `trusted` results come from OpenWeather, which only returns name matches, so
// they are always kept.
const evaluate = (item, { trusted, query, targets, latin }) => {
  if (!item) return null;

  // Non-Latin input (e.g. Chinese or Cyrillic) can't be compared with the
  // English names the providers return, so rely on the provider's own match.
  if (!latin) return { ...item, rank: 0, score: 0.9, matchType: 'exact' };

  const kind = matchKind(query, item.name);
  if (kind === 'exact') return { ...item, rank: 0, score: 1, matchType: 'exact' };

  const score = similarityScore(query, item.name);

  // Same letters, different spacing ("Newyork" -> "New York").
  if (score >= 0.99) return { ...item, rank: 0, score, matchType: 'similar' };

  // Still typing: "chenn" -> "Chennai".
  if (kind === 'prefix') return { ...item, rank: 1, score: 0.95, matchType: 'prefix' };

  // A known spelling of this city (e.g. "Banglore" -> "Bengaluru").
  const hintScore = Math.max(0, ...targets.map((target) => similarityScore(target, item.name)));
  if (hintScore >= 0.9) return { ...item, rank: 0, score: hintScore, matchType: 'similar' };

  if (score >= SIMILAR_MIN) return { ...item, rank: 2, score, matchType: 'similar' };

  if (trusted) return { ...item, rank: 0, score: 0.9, matchType: 'exact' };

  return null;
};

// Best matches first (original provider order breaks ties), repeats removed.
const rankSuggestions = (scored) =>
  scored
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.rank - b.item.rank || b.item.score - a.item.score || a.index - b.index)
    .map(({ item }) => item);

const publicSuggestion = ({ rank, score, ...item }) => item; // eslint-disable-line no-unused-vars

// Run provider lookups in parallel. Each job: { provider, query, count? }.
const runLookups = async (jobs) => {
  const settled = await Promise.allSettled(
    jobs.map((job) =>
      job.provider === 'owm'
        ? searchOpenWeatherGeocoding(job.query)
        : searchOpenMeteoGeocoding(job.query, job.count)
    )
  );

  const candidates = [];
  settled.forEach((result, index) => {
    if (result.status !== 'fulfilled') return;
    for (const item of result.value) {
      candidates.push({ item, trusted: jobs[index].provider === 'owm' });
    }
  });

  return { candidates, settled };
};

/**
 * Real city suggestions for a (possibly partial or misspelled) name.
 * Returns up to SUGGESTION_LIMIT unique { name, state, country, latitude,
 * longitude, matchType, ... }. `matchType` is 'exact', 'prefix' (the user is
 * still typing) or 'similar' (a spelling correction the user should confirm).
 * Every name comes from a geocoding provider; none is generated here.
 */
const searchCities = async (rawQuery) => {
  const query = String(rawQuery || '').trim().replace(/\s+/g, ' ');
  const cacheKey = normalise(query);

  const cached = suggestionCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.items;

  if (!process.env.WEATHER_API_KEY) {
    console.error('WEATHER_API_KEY is not configured');
    throw weatherError('INVALID_API_KEY', SAFE_MESSAGE_BY_TYPE.INVALID_API_KEY);
  }

  const context = {
    query,
    targets: hintTargets(query),
    latin: /[a-z]/.test(cacheKey)
  };

  // Pass 1: what was typed, plus known spellings of it (e.g. "Banglore" -> "Bengaluru").
  const jobs = [
    { provider: 'owm', query },
    { provider: 'meteo', query, count: 8 },
    ...context.targets.flatMap((target) => [
      { provider: 'owm', query: target },
      { provider: 'meteo', query: target, count: 5 }
    ])
  ];

  const first = await runLookups(jobs);

  // Only fail if every provider call failed; one working provider is enough.
  if (first.settled.every((result) => result.status === 'rejected')) {
    const err = first.settled[0].reason;

    if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') {
      throw weatherError('TIMEOUT', SAFE_MESSAGE_BY_TYPE.TIMEOUT);
    }
    if (err?.response?.status === 401) {
      console.error('Weather provider rejected the API key');
      throw weatherError('INVALID_API_KEY', SAFE_MESSAGE_BY_TYPE.INVALID_API_KEY);
    }

    console.error('City search failed:', err?.message, first.settled[1]?.reason?.message);
    throw weatherError('EXTERNAL_API_ERROR', SAFE_MESSAGE_BY_TYPE.EXTERNAL_API_ERROR);
  }

  let scored = first.candidates
    .map(({ item, trusted }) => evaluate(item, { ...context, trusted }))
    .filter(Boolean);

  // Pass 2: nothing matched by name or prefix, so the text is probably
  // misspelled. Try a re-spaced version and a shortened start, then score the
  // results against what the user actually typed.
  if (context.latin && !scored.some((item) => item.rank <= 1)) {
    const extra = fallbackQueries(query);

    if (extra.length > 0) {
      const second = await runLookups(
        extra.flatMap(({ query: variant, prefixOnly }) => [
          ...(prefixOnly ? [] : [{ provider: 'owm', query: variant }]),
          { provider: 'meteo', query: variant, count: prefixOnly ? 15 : 8 }
        ])
      );

      scored = scored.concat(
        second.candidates
          .map(({ item }) => evaluate(item, { ...context, trusted: false }))
          .filter(Boolean)
      );
    }
  }

  const items = dedupeSuggestions(rankSuggestions(scored))
    .slice(0, SUGGESTION_LIMIT)
    .map(publicSuggestion);

  if (suggestionCache.size >= SUGGESTION_CACHE_MAX) {
    // Maps iterate in insertion order, so this drops the oldest entry.
    suggestionCache.delete(suggestionCache.keys().next().value);
  }
  suggestionCache.set(cacheKey, { items, expiresAt: Date.now() + SUGGESTION_CACHE_TTL_MS });

  return items;
};

module.exports = {
  getCurrentWeatherByCity,
  getForecastByCity,
  searchCities
};
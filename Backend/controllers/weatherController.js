const asyncHandler = require('../utils/asyncHandler');
const {
  getCurrentWeatherByCity,
  getForecastByCity,
  searchCities
} = require('../services/weatherService');

const MIN_SEARCH_LENGTH = 2;
const MAX_SEARCH_LENGTH = 100;

// Reads the location from the query string.
// Accepts either ?city=Chennai (existing behaviour) or a city picked from the
// autocomplete: ?city=Chennai&lat=13.08&lon=80.27 (coordinates win).
// Returns { error } when the input is unusable.
const readLocation = (query) => {
  const { city, lat, lon } = query;
  const hasCoords = lat !== undefined || lon !== undefined;

  if (hasCoords) {
    const latitude = typeof lat === 'string' && lat.trim() !== '' ? Number(lat) : NaN;
    const longitude = typeof lon === 'string' && lon.trim() !== '' ? Number(lon) : NaN;

    const valid =
      Number.isFinite(latitude) && Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;

    if (!valid) {
      return { error: 'Valid latitude and longitude are required' };
    }

    return {
      city: typeof city === 'string' ? city.trim().slice(0, MAX_SEARCH_LENGTH) : '',
      coords: { lat: latitude, lon: longitude }
    };
  }

  if (typeof city !== 'string' || !city.trim()) {
    return { error: 'City name is required' };
  }

  return { city: city.trim(), coords: null };
};

/**
 * GET /api/weather/current?city=Chennai
 * GET /api/weather/current?city=Chennai&lat=13.0827&lon=80.2707
 */
const getCurrentWeather = asyncHandler(async (req, res) => {
  const { city, coords, error } = readLocation(req.query);

  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  const weather = await getCurrentWeatherByCity(city, coords);

  res.status(200).json({
    success: true,
    data: weather
  });
});

/**
 * GET /api/weather/forecast?city=Chennai
 * GET /api/weather/forecast?city=Chennai&lat=13.0827&lon=80.2707
 */
const getForecast = asyncHandler(async (req, res) => {
  const { city, coords, error } = readLocation(req.query);

  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  const forecast = await getForecastByCity(city, coords);

  res.status(200).json({
    success: true,
    data: forecast
  });
});

/**
 * GET /api/weather/search?q=chen
 * City suggestions for the search box. Never returns weather.
 */
const searchCitySuggestions = asyncHandler(async (req, res) => {
  const { q } = req.query;
  const query = typeof q === 'string' ? q.trim() : '';

  if (query.length < MIN_SEARCH_LENGTH || query.length > MAX_SEARCH_LENGTH) {
    return res.status(400).json({
      success: false,
      message: `Search text must be ${MIN_SEARCH_LENGTH}-${MAX_SEARCH_LENGTH} characters`
    });
  }

  const suggestions = await searchCities(query);

  res.status(200).json({
    success: true,
    data: suggestions
  });
});

module.exports = {
  getCurrentWeather,
  getForecast,
  searchCitySuggestions,
  readLocation
};

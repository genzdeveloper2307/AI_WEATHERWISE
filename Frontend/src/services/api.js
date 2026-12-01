// Endpoints below already start with "/api/...", so strip any trailing slash or
// trailing "/api" from the configured base URL to avoid "/api/api/..." requests.
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://ai-weatherwise-h13r.onrender.com'
).replace(/\/+$/, '').replace(/\/api$/i, '');

// Render's free tier can take ~30-60s to wake up after being idle,
// so allow a generous timeout before giving up.
const REQUEST_TIMEOUT_MS = 60000;

export const AUTH_EXPIRED_EVENT = 'auth:expired';

const apiRequest = async (endpoint, options = {}) => {
  const token = sessionStorage.getItem('token');

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
      signal: controller.signal
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('The server took too long to respond. Please try again.', { cause: error });
    }
    throw new Error('Cannot reach the server. Check your internet connection and try again.', { cause: error });
  } finally {
    clearTimeout(timeoutId);
  }

  // The body may not be JSON (e.g. an HTML error page from the host), so parse defensively.
  let data = null;
  try {
    data = await response.json();
  } catch {
    // Not JSON — leave data as null and fall back to a generic message below.
  }

  if (!response.ok) {
    // An expired/invalid token on a protected call means the session is over.
    // (Login/register also return 401 for bad credentials, so skip those.)
    if (response.status === 401 && token && !endpoint.startsWith('/api/auth/login')) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }

    // Keep the backend's machine-readable `code` (e.g. EMAIL_NOT_VERIFIED, OTP_EXPIRED)
    // and extra fields (attemptsLeft, retryAfterSeconds) so screens can react to them.
    const apiError = new Error(data?.message || `Request failed (${response.status}). Please try again.`);
    apiError.status = response.status;
    apiError.code = data?.code;
    apiError.data = data || {};
    throw apiError;
  }

  return data ?? {};
};

export const registerUser = async (userData) => {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(userData)
  });
};

export const loginUser = async (userData) => {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(userData)
  });
};

export const verifyEmail = async (verificationData) => {
  return apiRequest('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify(verificationData)
  });
};

export const resendOtp = async (email) => {
  return apiRequest('/api/auth/resend-otp', {
    method: 'POST',
    body: JSON.stringify({ email })
  });
};

export const forgotPassword = async (email) => {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email })
  });
};

export const resetPassword = async (token, password) => {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password })
  });
};

export const getProfile = async () => {
  return apiRequest('/api/auth/profile');
};

// When a city was picked from the autocomplete, its coordinates are sent too so
// the weather is for that exact place (not just whichever city shares the name).
const locationQuery = (city, coords) => {
  const params = new URLSearchParams();
  if (city) params.set('city', city);
  if (coords) {
    params.set('lat', String(coords.lat));
    params.set('lon', String(coords.lon));
  }
  return params.toString();
};

export const searchCities = async (query) => {
  return apiRequest(`/api/weather/search?q=${encodeURIComponent(query)}`);
};

export const getCurrentWeather = async (city, coords) => {
  return apiRequest(`/api/weather/current?${locationQuery(city, coords)}`);
};

export const getForecast = async (city, coords) => {
  return apiRequest(`/api/weather/forecast?${locationQuery(city, coords)}`);
};

export const getFavorites = async () => {
  return apiRequest('/api/favorites');
};

export const addFavorite = async (favoriteData) => {
  return apiRequest('/api/favorites', {
    method: 'POST',
    body: JSON.stringify(favoriteData)
  });
};

export const deleteFavorite = async (favoriteId) => {
  return apiRequest(`/api/favorites/${favoriteId}`, {
    method: 'DELETE'
  });
};

export const getAIRecommendation = async (city, coords) => {
  return apiRequest('/api/ai/recommendation', {
    method: 'POST',
    body: JSON.stringify({
      city,
      ...(coords ? { latitude: coords.lat, longitude: coords.lon } : {})
    })
  });
};

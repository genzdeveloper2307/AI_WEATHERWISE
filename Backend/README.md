# AI WeatherWise – Backend

Node.js + Express + MongoDB API.

## Run locally
```bash
npm install
cp .env.example .env     # fill in the values
npm run dev              # or: npm start
```

## Environment variables
See `.env.example`. `MONGO_URI`, `JWT_SECRET`, `WEATHER_API_KEY`, `GEMINI_API_KEY` are required
(the server refuses to start without them). `CORS_ORIGIN` must be your frontend URL.

## Deploy (Render Web Service)
- Build command: `npm install`
- Start command: `npm start`
- Add the environment variables from `.env.example` in the Render dashboard.
- Health check path: `/api/health`

## Authentication security
- Passwords: 8-72 bytes, at least one letter and one number, common passwords rejected; stored with bcrypt.
- Email OTPs (HMAC-SHA-256) and password reset tokens (SHA-256) are stored hashed, expire (10 / 15 minutes), and are single use.
- Rate limits (in memory, per server instance): per IP and per account on register, login, OTP verify/resend and password reset.
- Login tokens are HS256 JWTs (7 days). Every protected request also checks the account still exists, is verified, and has not changed its password since the token was issued, so a password reset ends all older sessions.
- Auth errors always look like `{ success: false, code, message }`.

## City search and spelling recognition
`GET /api/weather/search?q=` returns real cities only (OpenWeather + Open-Meteo geocoding). Each item has
`name`, `state`, `country`, `latitude`, `longitude` and `matchType`: `exact`, `prefix` (still typing) or
`similar` (a likely spelling correction, e.g. `Chenai` -> Chennai). Misspellings are scored against names the
providers return (`utils/citySpelling.js`); no city name is ever generated locally. An empty list means no match.

## Endpoints
| Method | Path | Auth |
|---|---|---|
| POST | /api/auth/register | – |
| POST | /api/auth/forgot-password | – |
| POST | /api/auth/reset-password | – |
| POST | /api/auth/login | – |
| GET | /api/auth/profile | JWT |
| GET | /api/weather/search?q= | – |
| GET | /api/weather/current?city=&lat=&lon= | – |
| GET | /api/weather/forecast?city=&lat=&lon= | – |
| GET / POST | /api/favorites | JWT |
| DELETE | /api/favorites/:id | JWT |
| POST | /api/ai/recommendation | JWT |

# AI WeatherWise – Frontend

React 19 + Vite app. Talks to the AI WeatherWise backend (auth, weather, forecast, favorites, AI tips).

## Run locally
```bash
npm install
cp .env.example .env     # set VITE_API_BASE_URL to your backend URL (e.g. http://localhost:5000)
npm run dev
```

## Production build
```bash
npm run build            # output in dist/
npm run preview
```

## Deploy (Render Static Site)
- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Environment variable: `VITE_API_BASE_URL` = your backend URL (no trailing slash needed)

`VITE_*` values are baked in at build time – redeploy after changing them.

# Development Plan — Weather Aware Truck Routing

The goal is a clean, minimal-code React + Django app that compares 3 truck routes using hourly weather forecasts, load weight, and travel time. Every feature stays lean: table-driven rules, clear service boundaries, and unit/functional tests written alongside each module.

---

## Architecture

```text
backend/
  config/                  # Env-driven Django settings, URLs, WSGI
  routing/
    schemas.py             # DRF serializers (strict input bounds)
    risk.py                # Pure functions: table-driven weather & load rules
    sampler.py             # Haversine polyline walking + ETA interpolation
    clients.py             # Nominatim, OSRM (3 routes), Open-Meteo batch + cache
    recommender.py         # Route scoring & 4-tier ranking
    views.py               # Thin API views (/api/health/, /api/routes/analyze/)
    tests/
      test_risk.py         # Unit tests (thresholds, load overrides, boundaries)
      test_sampler.py      # Unit tests (10/25/50 mi intervals, ETA math)
      test_recommender.py  # Unit tests (tie-breakers, No Travel handling)
      test_api.py          # Functional tests (mocked external APIs + error paths)

frontend/
  src/
    api/routes.ts          # Typed API client
    types/route.ts         # Shared TypeScript interfaces matching backend schema
    components/
      TripForm.tsx         # Inputs, custom validation, swap button, interval toggle
      LocationInput.tsx    # Photon city/state autocomplete
      RouteList.tsx        # 3 route cards + Recommended badge
      InspectorDrawer.tsx  # Risk mileage bar + clickable checkpoint list
      RouteMap.tsx         # MapLibre GL map (Dispatch Light/Dark, Wind/Rain/Snow heatmap, 2D/3D)
      ForecastSlider.tsx   # 0-48h client-side scrubber with Play/Pause
      RulesModal.tsx       # Weather & load-weight rules reference
    tests/
      App.test.tsx         # Functional UI tests (validation, submit, layers, slider)
```

---

## Build & Verification Status

### Step 1: Repo & Environment Setup (Done)
- Set up `/backend` with `uv` (`uv venv`, `uv pip install -r requirements.txt`) and `/frontend` with Vite + React + TypeScript + MapLibre GL JS.
- Configured env-driven Django settings (`DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`) and `.env.example` files.

### Step 2: Risk Engine + Unit Tests (`risk.py`) (Done)
- Implemented table-driven classification for Wind (`mph`), Rain (`in/hr`), and Snow (`in/hr`) plus load-weight overrides (`>=55 mph` → `No Travel`; `45–54 mph` + `>30,000 lb` → `No Travel`; `35–44 mph` + `>40,000 lb` → `Severe`).
- Verified every boundary and load-rule combination in `test_risk.py`.

### Step 3: Route Sampling, Recommender & Clients + Unit Tests (Done)
- **`sampler.py`:** Walks route polylines at `10 / 25 / 50` mile intervals and interpolates checkpoint ETAs from segment durations.
- **`recommender.py`:** Ranks the 3 routes by travelability (`0` No Travel miles), fewest Severe miles, fewest High miles, lowest average risk, and shortest travel time.
- **`clients.py`:** Uses Nominatim for geocoding, OSRM for 3 routes (with perpendicular detour fallback), Open-Meteo batch requests for checkpoints + a `12×5` corridor grid, short-TTL caching, and sanitized error messages.

### Step 4: API Endpoint + Functional Tests (`views.py`, `test_api.py`) (Done)
- Wired `POST /api/routes/analyze/` and `GET /api/health/` with DRF serializer validation and anonymous throttling (`60/minute`).
- Verified request/response flow, invalid input (`400`), and upstream failure (`502`) handling (`35` backend tests passing).

### Step 5: Frontend Map, Inspector & 0–48h Heatmap + UI Tests (Done)
- Built the 3-zone Light/Dark dispatch UI (`TripForm`, `LocationInput`, `RouteList`, `RouteMap`, `InspectorDrawer`, `ForecastSlider`, `RulesModal`).
- Pre-loads the 48-hour corridor grid from the backend so scrubbing the `0–48h` slider updates the MapLibre WebGL heatmap in memory with zero network calls (`2` frontend tests passing, `tsc -b && vite build` clean).


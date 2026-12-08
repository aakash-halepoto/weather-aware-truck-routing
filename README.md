# Weather Aware Truck Routing

A React and Django web app built for truck drivers and dispatchers to compare three route options using hourly weather forecasts, load weight, and travel time.

## What It Does

1. **Trip Inputs:** Takes origin and destination (with city/state autocomplete and one-click reverse), departure time, load weight in pounds, and a weather sampling interval (`10`, `25`, or `50` miles).
2. **Three Route Options:** Fetches up to 3 driving routes via OSRM (falling back to perpendicular detour waypoints if fewer than 3 alternatives come back).
3. **ETA-Based Weather Sampling:** Walks each route's polyline at the chosen mile interval, interpolates the truck's estimated arrival time (ETA) at each checkpoint, and batch-queries Open-Meteo for hourly wind, rain, and snowfall at those exact arrival hours.
4. **Risk & Load Classification:** Evaluates each checkpoint against the weather thresholds and load-weight overrides, taking the worst-case risk level.
5. **Route Recommendation:** Ranks the three routes in strict order:
   1. Travelable routes (0 No Travel miles) ahead of routes with No Travel segments
   2. Fewest Severe miles
   3. Fewest High miles
   4. Lowest average risk score
   5. Shortest travel time
6. **Map & 0–48h Corridor Heatmap:** Renders all routes, active checkpoints with ETA/weather popups, a right-hand checkpoint inspector, Light/Dark modes, and a `0–48h` forecast slider (Wind, Rain, and Snow layers). The backend pre-fetches a `12×5` corridor grid so scrubbing the slider runs purely in memory on the client.

---

## Risk & Load Rules

| Condition | Low | Moderate | High | Severe | No Travel |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Wind | `<25 mph` | `25–34 mph` | `35–44 mph` | `45–54 mph` | `≥55 mph` |
| Rain | `<0.10 in/hr` | `0.10–0.25 in/hr` | `0.25–0.50 in/hr` | `0.50–1.00 in/hr` | `>1.00 in/hr` |
| Snow | `<0.5 in/hr` | `0.5–1.0 in/hr` | `1.0–2.0 in/hr` | `2.0–3.0 in/hr` | `>3.0 in/hr` |

**Load overrides:**
- `≥55 mph` wind → **No Travel** (any load)
- `45–54 mph` wind + `>30,000 lb` → **No Travel**
- `35–44 mph` wind + `>40,000 lb` → **Severe**

---

## Project Structure

```text
backend/
  config/             # Env-driven Django settings, URLs, WSGI
  routing/
    risk.py           # Table-driven weather & load-weight rules
    sampler.py        # Haversine polyline sampling + ETA interpolation
    recommender.py    # Route mileage aggregation & 4-tier ranking
    clients.py        # Nominatim, OSRM (3 routes), Open-Meteo batch + caching
    schemas.py        # DRF request validation
    views.py          # /api/health/ and /api/routes/analyze/
    tests/            # 35 unit & functional tests

frontend/
  src/
    api/routes.ts     # Typed API client
    components/       # TripForm, LocationInput, RouteList, RouteMap, InspectorDrawer, ForecastSlider, RulesModal
    tests/            # Vitest + Testing Library tests
```

---

## Running Locally

### Prerequisites
- Python 3.12+ and [`uv`](https://docs.astral.sh/uv/)
- Node.js 18+

No paid API keys are required—geocoding uses Nominatim/Photon, routing uses OSRM, weather uses Open-Meteo, and map tiles use OpenFreeMap.

### 1. Backend (Django)

```powershell
cd backend
uv venv
uv pip install -r requirements.txt
copy .env.example .env
uv run python manage.py migrate
uv run python manage.py runserver 8001
```

*(Port `8001` is used here because Windows often reserves port `8000` for Hyper-V/WinNAT; any free port works.)*

Run backend tests:
```powershell
cd backend
uv run pytest -v
```

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm install
copy .env.example .env
# Update VITE_API_BASE_URL in frontend/.env to match your backend port (e.g. http://localhost:8001)
npm run dev
```

Run frontend tests and production build:
```powershell
cd frontend
npm test
npm run build
```

---

## Production Notes

- Set `DJANGO_DEBUG=False`, a strong `DJANGO_SECRET_KEY`, and explicit `DJANGO_ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` in the backend environment.
- Set `VITE_API_BASE_URL` to your deployed backend URL when building the frontend.
- Security checks are tracked in [SECURITY_TESTING_CHECKLIST.md](SECURITY_TESTING_CHECKLIST.md).

## Deliverables

- **GitHub Repository:** https://github.com/aakash-halepoto/weather-aware-truck-routing
- **Hosted Application:** `<link-to-live-app>`
- **Walkthrough Video (5–10 min Loom):** `<link-to-loom>`

# Architecture & System Design

## High-Level Overview

Azure Helm separates concerns across three distinct layers:

1. **Presentation Layer (`client/`)**: A React 19 + TypeScript single-page application styled with modular **SASS** and postprocessed via **PostCSS** (`autoprefixer` + `cssnano`).
2. **Application & API Layer (`backend/`)**: A **Django 5.1 + Django REST Framework** service exposing versioned `/api/v1/` endpoints, OpenAPI documentation (`/api/docs/`), request tracing middleware, and concurrent external API orchestration.
3. **Persistence & Cache Layer (`Redis 7 NoSQL`)**: Stores yacht documents, charter bookings, user shortlists, and TTL-cached Open-Meteo marine/weather responses.

Visitors receive a Django database-backed session cookie (HttpOnly, SameSite=Lax, 14-day lifetime). Registered accounts use Django password hashing and session authentication; user-scoped availability subscriptions and notifications are stored in SQLite while yacht and booking documents remain in Redis.

Availability subscribers receive an in-site notification and an email reminder three days before the expected release date, followed by another notification on the release date. Email sending is intentionally decoupled into the `send_due_notifications` management command so deployments can schedule it with cron or an equivalent scheduler.

```mermaid
flowchart LR
    UI["React + TypeScript SPA<br/>(SASS + PostCSS)"] -->|/api/v1/*| API["Django 5.1 + DRF<br/>(Middleware + OpenAPI)"]
    API -->|Documents & Indexes| REDIS[("Redis 7 NoSQL<br/>Port 16379")]
    API -->|Concurrent Fetch| MARINE["Open-Meteo Marine API<br/>(Waves, Swell, Sea Temp)"]
    API -->|Concurrent Fetch| WEATHER["Open-Meteo Forecast API<br/>(Wind, Air Temp, WMO Code)"]
```

---

## Redis NoSQL Data Model

`backend/core/repositories/redis_store.py` organizes domain records using structured key prefixes and Redis `SET` indexes:

| Key Pattern | Redis Type | Purpose |
| :--- | :--- | :--- |
| `yachts:index` | `SET` | Set of all active yacht slugs (`azimut-98-enigma`, etc.) |
| `yacht:<slug>` | `STRING` (JSON) | Full yacht document (specs, coordinates, pricing, description) |
| `bookings:index` | `SET` | Set of all booking IDs (`AH-XXXXXXXX`) |
| `bookings:yacht:<slug>` | `SET` | Secondary index of booking IDs per yacht for O(N) overlap checks |
| `booking:<id>` | `STRING` (JSON) | Confirmed charter reservation document with computed pricing |
| `favorites:<clientId>` | `SET` | Shortlisted yacht slugs for a client session |
| `meteo:telemetry:<slug>` | `STRING` (JSON + TTL) | Cached merged Open-Meteo telemetry (default TTL: 900 seconds) |

---

## Open-Meteo Aggregation & Suitability Scoring

When telemetry is requested for a yacht:

1. **Cache Lookup**: `fetch_open_meteo_conditions()` checks `meteo:telemetry:<slug>` in Redis (unless `?refresh=true` is passed).
2. **Parallel Upstream Requests**: On a cache miss, a `ThreadPoolExecutor(max_workers=2)` queries:
   - `https://marine-api.open-meteo.com/v1/marine` (`wave_height`, `wave_direction`, `wave_period`, `swell_wave_height`, `sea_surface_temperature`, `ocean_current_velocity`)
   - `https://api.open-meteo.com/v1/forecast` (`temperature_2m`, `apparent_temperature`, `relative_humidity_2m`, `wind_speed_10m`, `wind_direction_10m`, `wind_gusts_10m`, `weather_code`, `cloud_cover`, `precipitation`)
3. **Domain Scoring**: `compute_sailing_suitability()` scores sea conditions from `10` to `100` and assigns an operational status (`Ideal`, `Moderate`, `Rough`, or `Advisory`).
4. **Resilient Fallback**: If Open-Meteo is temporarily unreachable, the service degrades gracefully and returns an explicit `source: "unavailable"` status without crashing the catalog view.

---

## Stylesheet Pipeline (SASS + PostCSS)

1. **SASS Preprocessor (`client/src/styles/`)**:
   - `abstracts/_variables.scss`: Maritime color palette, typography, spacing scale, z-index tokens, and breakpoints.
   - `abstracts/_functions.scss`: `rem()` unit conversion helper.
   - `abstracts/_mixins.scss`: Responsive media queries (`respond-above`, `respond-below`), glassmorphism, focus rings, status pills, and card elevation.
   - `components/` & `layout/`: BEM-structured partials imported via `@use` in `main.scss`.
2. **PostCSS Postprocessor (`client/postcss.config.cjs`)**:
   - `autoprefixer`: Adds browser vendor prefixes based on browserslist targets.
   - `cssnano`: Minifies production stylesheets (`npm run build:css` writes both `main.css` and `main.min.css`).

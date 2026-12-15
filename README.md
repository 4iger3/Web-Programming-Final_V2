# Yacht Rental Demo Application

## Project Overview

This repository contains a **full‑stack web application** built to showcase the skills required for the **Backend Python + Web internship at Accenture Baltics**. The demo implements:

- **Django 5.1** backend with **Django REST Framework** exposing a RESTful API.
- **Redis** used as a NoSQL data store for yacht information, user favourites and booking state.
- Integration with the **Open‑Meteo Marine API** to fetch real‑time weather and marine conditions for each yacht’s location.
- **React** frontend (generated with Vite) styled using **SASS** and **PostCSS** (autoprefixer + cssnano) that displays eight sample yachts with real images.
- Interactive UI: the fleet supports search, filtering, sorting and a shortlist; yacht details include live telemetry and booking controls. Wind and cruising speeds can be shown in m/s or knots, while air and sea temperatures remain in °C. Reservation cancellation requires confirmation, and loading or action failures provide status messages and retry options.
- Django session authentication supports account registration, email/password sign-in, and sign-out. Registered users can subscribe to in-site and email yacht-availability alerts, including a reminder three days before the expected release.
- **Swagger / Redoc** documentation of the API via **drf‑spectacular**.
- Optional Dockerfiles for both backend and frontend enabling containerised deployment.

The application follows modern best practices covered in the Web Application Construction course: clear project structure, environment isolation, automated tests, CI‑style scripts, and comprehensive documentation – all ready to be demonstrated at an interview.

---

## Tech Stack

| Layer | Technology | Reason |
|---|---|---|
| **Backend** | Python 3.12, Django 5.1, Django REST Framework, drf‑spectacular, redis‑py | Demonstrates Python expertise, REST API design, and NoSQL usage (Redis). |
| **Data store** | Redis (running locally on port `16379`) | Provides fast key‑value storage; counts as a NoSQL advantage for the internship. |
| **External API** | Open‑Meteo Marine API | Shows ability to integrate third‑party services and work with JSON data. |
| **Frontend** | React (TypeScript) + Vite, Motion for React, SASS with CSS Container Queries, PostCSS (autoprefixer, cssnano) | Component‑based UI with accessible motion, container-aware layouts, and advanced stylesheet preprocessing. |
| **Testing** | Pytest + pytest‑django (backend), Vitest (frontend) | Unit‑ and integration‑testing skills. |
| **Documentation** | Swagger UI & Redoc via drf‑spectacular, README, inline code comments | Clear API contract and project description. |
| **Containerisation** | Docker (optional) | Shows DevOps awareness and ability to ship applications. |

---

## Local Setup

The project has separate backend and frontend dependencies. Install them once before starting the application.

### Requirements

- **Python 3.12** and `venv`.
- **Node.js 20 or later** and npm.
- **Redis Server** with `redis-server` and `redis-cli` available on `PATH`. The repository includes a script to start Redis, but does not bundle Redis itself.
- **Bash** to run the provided development scripts (available by default on Linux/macOS; on Windows, use WSL or Git Bash).
- **Git**, if cloning the repository.

### Install dependencies

From the project root:

```bash
# Create an isolated Python environment and install backend packages
python3.12 -m venv backend/.venv
backend/.venv/bin/python -m pip install --upgrade pip
backend/.venv/bin/python -m pip install -r backend/requirements.txt

# Install frontend packages from the lockfile
npm --prefix client ci
```

On Windows, create the Python environment with `py -3.12 -m venv backend\.venv` and use `backend\.venv\Scripts\python.exe` in place of `backend/.venv/bin/python`.

The project uses SQLite for Django's internal migrations and Redis for yacht data, bookings, favourites, and telemetry cache. Open-Meteo is accessed over the internet and does not require an API key.

### Public SEO and cookie configuration

The frontend includes semantic heading and navigation structure, Open Graph/Twitter metadata, dynamic canonical metadata, JSON-LD travel agency data, `robots.txt`, `sitemap.xml`, image alt text and a breadcrumb. Set `PUBLIC_SITE_URL` to the final public HTTPS origin before deployment and replace `https://azurehelm.example/` in `client/public/robots.txt` and `client/public/sitemap.xml`. Cookie preferences are stored locally and can be reopened from the footer; essential-only consent is the default for new visitors.
User accounts and scheduled notifications are stored in SQLite. Configure SMTP through the `EMAIL_*` settings in `.env` to deliver email; the default local backend prints outgoing messages to the backend console.
For HTTPS deployments, set both `SESSION_COOKIE_SECURE=True` and `CSRF_COOKIE_SECURE=True`; the Docker Compose defaults are disabled for its local HTTP endpoint.

### Configure environment (optional)

The backend has development defaults. To customize them, copy `.env.example` to `.env` in the project root and update the values. Common settings include `DJANGO_SECRET_KEY`, `REDIS_HOST`, `REDIS_PORT`, and `OPEN_METEO_TIMEOUT_SECONDS`.

## Run the application

From the project root, run:

```bash
npm run dev
```

This command starts local Redis on port `16379` if it is not already running, applies Django migrations, seeds the eight demo yachts into Redis, and starts the Django API and Vite frontend. Open the frontend URL printed by Vite (normally `http://localhost:5173/`; Vite selects another port if that one is busy). The backend runs at `http://localhost:8000/`.

Stop both development servers with `Ctrl+C`. The Redis process is managed separately and can be stopped with `npm run redis:stop`.

To run the services separately, use three terminals. In the first terminal, start Redis:

```bash
npm run redis:start
```

In the second terminal, apply migrations and seed the yacht data, then start Django:

```bash
backend/.venv/bin/python backend/manage.py migrate
backend/.venv/bin/python backend/manage.py seed_yachts
npm run dev:backend
```

In the third terminal, start Vite:

```bash
npm run dev:client
```

The frontend opens at the Vite URL printed in the terminal. Yacht details include a gallery, booking form, and marine and weather telemetry fetched for the yacht's home-port coordinates.

---

## API Overview

The API follows REST conventions and is documented automatically via **Swagger UI** and **Redoc**.

- **Schema**: `GET /api/schema/`
- **Swagger UI**: `GET /api/docs/`
- **Redoc**: `GET /api/redoc/`

### Main Endpoints (v1)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/v1/session/` | Create or resume an anonymous browser session. |
| `POST` | `/api/v1/auth/register/` | Create an account and sign in. |
| `POST` | `/api/v1/auth/login/` | Sign in with email and password. |
| `POST` | `/api/v1/auth/logout/` | Sign out of the current account. |
| `GET` | `/api/v1/auth/me/` | Get current authentication state. |
| `POST` | `/api/v1/notifications/subscriptions/` | Subscribe to availability alerts for a yacht that is currently booked (sign-in required). |
| `GET` | `/api/v1/notifications/` | List due in-app notifications for the signed-in user. |
| `GET` | `/api/v1/yachts/` | List all yachts (image URL, name, location). |
| `GET` | `/api/v1/yachts/<slug>/` | Retrieve detailed information, conditions, and bookings for a yacht. |
| `GET` | `/api/v1/favorites/` | List favourites associated with the current browser session. |
| `POST` | `/api/v1/favorites/toggle/` | Add or remove a yacht from the current browser session's favourites. |
| `POST` | `/api/v1/bookings/` | Create a mock booking (returns a booking reference). |
| `GET` | `/api/v1/yachts/<slug>/conditions/` | Return the latest Open‑Meteo marine and weather data for the yacht's home-port coordinates. |

All endpoints return JSON and use standard HTTP status codes.

The notification scheduler emails due notifications using `cd backend && .venv/bin/python manage.py send_due_notifications`. Run it periodically (for example, once every five minutes via cron) to deliver the three-day reminder and release-date alert on time. The same notifications appear in the account's in-site notification panel once due.

---

## Running Tests

### Backend (pytest)
```bash
backend/.venv/bin/python -m pytest backend
```

### Frontend (Vitest)
```bash
npm run test:client
```

Run both test suites with `npm test`.

---

## Dockerisation (Optional)

The repository includes a `docker-compose.yml` for starting Redis, the Django backend, and the production frontend together:

```bash
docker compose up --build
```

Open the frontend at `http://localhost/` and the API at `http://localhost:8000/`. Stop the containers with `Ctrl+C` (or `docker compose down`).

Alternatively, the backend and frontend Dockerfiles can be built separately:

### Build backend image
```bash
docker build -t yacht-backend ./backend
```
Run with:
```bash
docker run -p 8000:8000 --name yacht-backend yacht-backend
```

### Build frontend image
```bash
docker build -t yacht-frontend ./client
```
Run with:
```bash
docker run -p 3000:80 --name yacht-frontend yacht-frontend
```

---

## License & Credits

- The project is provided under the **MIT License**.
- Yacht images are sourced from public domain stock photo sites (see `client/public/images/credits.txt`).
- Open‑Meteo data is accessed freely under its terms of service.

---

*Prepared for the Accenture Baltics Backend Python + Web internship interview.*

# Yacht Rental Demo Application

## Project Overview

This repository contains a **full‑stack web application** built to showcase the skills required for the **Backend Python + Web internship at Accenture Baltics**. The demo implements:

- **Django 5.1** backend with **Django REST Framework** exposing a RESTful API.
- **Redis** used as a NoSQL data store for yacht information, user favourites and booking state.
- Integration with the **Open‑Meteo Marine API** to fetch real‑time weather and marine conditions for each yacht’s location.
- **React** frontend (generated with Vite) styled using **SASS** and **PostCSS** (autoprefixer + cssnano) that displays five sample yachts with real images.
- Interactive UI: clicking a yacht opens a modal with a description and live telemetry, favourite toggling persists via the backend, and a mock booking endpoint demonstrates CRUD operations.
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
| **Frontend** | React (TypeScript) + Vite, SASS, PostCSS (autoprefixer, cssnano) | Modern JavaScript ecosystem, component‑based UI, and advanced stylesheet preprocessing. |
| **Testing** | Pytest + pytest‑django (backend), Vitest (frontend) | Unit‑ and integration‑testing skills. |
| **Documentation** | Swagger UI & Redoc via drf‑spectacular, README, inline code comments | Clear API contract and project description. |
| **Containerisation** | Docker (optional) | Shows DevOps awareness and ability to ship applications. |

---

## Getting Started Locally

### Prerequisites

- **Python 3.12** (`python3.12` or via `pyenv`).
- **Node.js 20** (or later) and npm.
- **Redis** – the project ships a small script that starts a Redis server on port `16379`. No external Redis installation is required.
- **Git** (optional, for cloning). 

### 1. Clone the repository (if you haven't already)
```bash
git clone <repo‑url>
cd "Web Programming Final_V2"
```

### 2. Set up the Python environment
```bash
# Create a virtual environment
python3.12 -m venv backend/.venv
source backend/.venv/bin/activate

# Install backend dependencies
pip install -r backend/requirements.txt
```

### 3. Start Redis (provided script)
```bash
chmod +x scripts/start-redis.sh
./scripts/start-redis.sh   # runs redis‑server on 127.0.0.1:16379
```

### 4. Apply database migrations & seed data
```bash
python backend/manage.py migrate
python backend/manage.py loaddata backend/fixtures/yachts.json   # loads the 5 demo yachts
```

### 5. Run the backend server
```bash
python backend/manage.py runserver 0.0.0.0:8000
```
The API is now reachable at `http://localhost:8000/api/v1/`.

### 6. Set up the frontend
```bash
cd client
npm install
npm run dev   # Vite dev server on http://localhost:3000
```
Open `http://localhost:3000` in a browser – you should see the list of yachts. Clicking a yacht opens a modal with a description and live weather/sea‑state data fetched from Open‑Meteo.

---

## API Overview

The API follows REST conventions and is documented automatically via **Swagger UI** and **Redoc**.

- **Schema**: `GET /api/schema/`
- **Swagger UI**: `GET /api/docs/`
- **Redoc**: `GET /api/redoc/`

### Main Endpoints (v1)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/v1/yachts/` | List all yachts (image URL, name, location). |
| `GET` | `/api/v1/yachts/<id>/` | Retrieve detailed information for a single yacht. |
| `POST` | `/api/v1/favourites/` | Add a yacht to the user's favourites (stored in Redis). |
| `DELETE` | `/api/v1/favourites/<id>/` | Remove a favourite. |
| `POST` | `/api/v1/bookings/` | Create a mock booking (returns a booking reference). |
| `GET` | `/api/v1/telemetry/<yacht_id>/` | Return the latest Open‑Meteo marine data for the supplied yacht location. |

All endpoints return JSON and use standard HTTP status codes.

---

## Running Tests

### Backend (pytest)
```bash
cd backend
pytest
```
All tests should pass (≈ 6 tests).

### Frontend (Vitest)
```bash
cd client
npm run test   # runs Vitest suite
```
The test suite includes unit tests for the `YachtCard` component and utility functions.

---

## Dockerisation (Optional)

Two Dockerfiles are provided – one for the Django backend and one for the React frontend. They can be used to build container images for easy deployment.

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

## Interview Demo Guide

1. **Start Redis** (`./scripts/start-redis.sh`).
2. **Launch the backend** (`python backend/manage.py runserver`).
3. **Launch the frontend** (`npm run dev`).
4. Open `http://localhost:3000` – browse yachts, open a modal, toggle favourite, and check the network tab to see the API calls.
5. Visit `http://localhost:8000/api/docs/` to showcase the auto‑generated Swagger UI.
6. Optionally, demonstrate the Docker containers for deployment knowledge.

These steps illustrate:
- Python/Django competence.
- REST API design.
- NoSQL (Redis) usage.
- Third‑party API integration (Open‑Meteo).
- Modern JavaScript/React development with SASS.
- Testing and documentation practices.
- Basic DevOps (Docker).

---

## License & Credits

- The project is provided under the **MIT License**.
- Yacht images are sourced from public domain stock photo sites (see `client/public/images/credits.txt`).
- Open‑Meteo data is accessed freely under its terms of service.

---

*Prepared for the Accenture Baltics Backend Python + Web internship interview.*

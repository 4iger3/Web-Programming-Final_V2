# AGENTS.md — Project Requirements and Rules

## Project Purpose

This project is an educational full-stack web portal named Azure Helm for yacht chartering. Changes must preserve its educational demonstration, complete backend/frontend implementation, and readiness to run locally or through Docker.

## Functional Requirements

The project must preserve the following capabilities:

1. Keep the frontend and backend separated:
   - React 19, TypeScript, and Vite for the client;
   - Django 5.1 and Django REST Framework for the server.
2. Provide at least five dynamic elements:
   - yacht search and filtering;
   - sorting;
   - favorites/shortlist;
   - interactive yacht details;
   - booking creation and cancellation;
   - an interactive map;
   - metric/nautical unit switching;
   - a notifications list.
3. Provide user-session management:
   - an anonymous Django session for guests;
   - user registration with data validation;
   - sign-in with email and password;
   - sign-out;
   - CSRF protection for state-changing requests;
   - isolation of favorites and subscriptions by session or account.
4. Registered users must be able to subscribe to availability notifications for a yacht that is currently booked.
5. The system must create two notification types:
   - a reminder three days before the expected release date;
   - an availability notification on the expected release date.
6. Notifications must be available:
   - in the application through a notification center or drawer;
   - by email through a periodically executed Django management command.
7. Creating or cancelling a booking must recalculate subscriptions using the latest booking data from Redis.
8. Integrate with the external Open-Meteo API to retrieve weather and marine conditions.

## Databases and Storage

- Use Redis as the primary NoSQL store for yachts, bookings, favorites, and telemetry cache.
- Use SQLite for Django users, sessions, migrations, and notifications.
- Do not move yacht or booking domain documents back into SQLite unless an explicit requirement requires it.
- Preserve uniqueness of subscriptions and notifications at both the model and database levels.

## REST API

- Use Django REST Framework and REST conventions with JSON responses.
- Place new endpoints under the versioned `/api/v1/` prefix.
- Preserve standard HTTP status codes, including 400, 401/403, 404, 409, 201, and 503 for Redis outages.
- Document endpoints with drf-spectacular; Swagger UI and ReDoc must remain available.
- Use `IsAuthenticated` for endpoints that require a registered account.
- Do not accept a `clientId` from favorites clients; determine identity from the server session or authenticated account.

## Authentication and Security

- Store passwords only through Django's built-in password management; never store or log plaintext passwords.
- Apply Django password validators during registration.
- Do not reveal whether an email address is registered when sign-in fails.
- Use an HttpOnly session cookie, `SameSite=Lax`, and Secure cookies for HTTPS deployments.
- Require a CSRF token for POST, PUT, PATCH, and DELETE requests.
- Never expose Redis keys, secrets, or environment variables through API responses or frontend code.
- Never add real production secrets or test credentials to production configuration.
- Read SMTP settings only from `EMAIL_*` environment variables.

## Responsive Design, UI, and UX

- Preserve responsive layouts for mobile, tablet, and desktop screens.
- Use existing SCSS breakpoints and mixins rather than duplicating media queries.
- Use semantic HTML and ARIA attributes for interactive components.
- Provide visible focus states and keyboard support for dialogs and drawers.
- Add clear loading, empty, success, and error states.
- Lazy-load gallery images where appropriate.
- Do not use color alone to communicate status or outcomes.

## Frontend Styles and Build

- Use SCSS/SASS as the stylesheet preprocessor and PostCSS as the postprocessor.
- Preserve Autoprefixer and cssnano in PostCSS.
- Keep the modular `client/src/styles/` structure with `@use` imports.
- Do not edit generated CSS files manually when they are produced from SCSS.
- Prefer existing BEM-style classes and SCSS components over unrelated inline styles.

## SEO and Rendering

- Preserve a valid `<title>`, viewport metadata, and meta description in `client/index.html`.
- For new public pages, consider canonical URLs, Open Graph metadata, and structured data where appropriate.
- Preserve the SPA fallback in the Nginx configuration.
- Retain meaningful public content and accessible interfaces for search engines.
- Server-side rendering is not required unless a separate SSR or prerendering solution is explicitly adopted.

## Project Structure

- `backend/accounts/` — registration, login, logout, and current-user endpoints.
- `backend/notifications/` — subscriptions, notifications, and email delivery.
- `backend/bookings/` — booking creation and cancellation.
- `backend/yachts/` — yacht catalog and filtering.
- `backend/telemetry/` — Open-Meteo retrieval and caching.
- `backend/core/` — Redis storage, middleware, and shared exceptions.
- `client/src/components/` — React components.
- `client/src/api/` — HTTP client and typed API calls.
- `client/src/styles/` — modular SASS/PostCSS styles.
- `backend/tests/` — backend tests.
- `docs/` — architecture and API documentation.

## Running and Validation Commands

Run validation from the project root.

```bash
# Backend checks
cd backend
.venv/bin/python manage.py check
.venv/bin/python manage.py makemigrations --check --dry-run
.venv/bin/python -m pytest
.venv/bin/python manage.py migrate

# Frontend checks
npm --prefix client test
npm --prefix client run build
```

Send due email notifications with:

```bash
cd backend
.venv/bin/python manage.py send_due_notifications
```

The email command must run periodically through cron or another production scheduler.

## Docker and Environment

- Use `.env.example` as the source for environment variable names.
- Do not commit real tokens, SMTP passwords, or production secrets.
- Redis runs on local port `16379` in development.
- The frontend production build must be served through Nginx and proxy `/api/` to the Django backend.
- On HTTPS deployments, enable secure settings for session and CSRF cookies.

## Reporting and Testing

When making changes:

- add or update backend and frontend unit/integration tests;
- test anonymous and authenticated sessions separately;
- test notification access permissions;
- test booking creation and cancellation with subscription recalculation;
- test the three-day reminder and the expected release-date notification;
- update README, API documentation, and architecture documentation when public endpoints change;
- use the smallest relevant test suite before a full validation;
- do not commit generated build artifacts or local databases unless they are intentionally required by the task.

# Repository Guide

## Project

PrintDrop is a Django REST backend and React/Vite frontend for receiving shop print jobs. The browser talks to Vite on port 5173; Vite proxies `/api` requests to Django on port 8000. Uploaded files are encrypted and stored in the backend vault with a configurable expiry.

## Layout

- `backend/config/`: Django settings and URL/WSGI configuration.
- `backend/core/`: API views, serializers, models, encryption, and expiry cleanup command.
- `backend/core/migrations/`: database schema migrations; add a migration when changing models.
- `frontend/src/`: React entry point, shared API/styles, and page components.
- `frontend/vite.config.js`: local dev server and API proxy configuration.

## Development

- Start locally on Windows with `start-backend.bat` and `start-frontend.bat`; on macOS/Linux use `./start.sh`.
- Frontend production build: `cd frontend; npm run build`.
- Backend dependencies are listed in `backend/requirements.txt`; run Django management commands from `backend` (for example `python manage.py migrate`).
- Local development uses plain HTTP. Keep the Vite proxy target at `http://127.0.0.1:8000`.

## Change guidance

- Keep API request/response changes aligned between `backend/core/` and `frontend/src/api.js` and its callers.
- Treat uploads, tokens, and encryption keys as sensitive. Never commit secrets, local databases, or vault contents. Preserve encryption-at-rest and expiry cleanup behavior when changing file handling.
- For schema changes, update models and create a Django migration.
- Keep production security settings and development HTTP behavior distinct; do not weaken production settings to make local development work.
- Follow existing React and Django patterns and keep changes focused.

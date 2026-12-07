# PrintDrop

PrintDrop lets customers scan a shop QR code and send PDF, JPG, or PNG print jobs from a phone. Shop owners review and print files in a browser dashboard. Uploads are encrypted at rest and expire after 24 hours by default.

## Requirements

- Python 3.11 or 3.12
- Node.js 18 or newer with npm
- Windows, macOS, or Linux

## Run locally

The backend uses Django on port 8000. The React/Vite frontend runs on port 5173 and proxies `/api` requests to Django.

**Windows:** run `start-backend.bat` and `start-frontend.bat` in separate terminals (or double-click each file).

**macOS/Linux:** run `bash ./start.sh` from the project root. It starts both services; press Ctrl+C to stop them.

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The backend health endpoint is [http://127.0.0.1:8000/api/health/](http://127.0.0.1:8000/api/health/) and should return `{"ok":true}`.

The local launcher installs backend dependencies, applies database migrations, and starts Django in development mode. For frontend-only work, run `npm run dev` from `frontend`.

## Test with a phone

1. Connect the phone and computer to the same non-guest Wi-Fi network.
2. Find the computer's LAN IPv4 address (`ipconfig` on Windows, `ifconfig` or `ip addr` on macOS/Linux).
3. On the computer, open `http://<computer-ip>:5173/shop/login` and sign in.
4. Open **My QR** and scan it with the phone. The QR uses the host address currently open in the shop dashboard, so use the LAN IP rather than `localhost`.

If the phone cannot connect, allow Node.js through the computer's private-network firewall and check that the Wi-Fi does not isolate devices.

## Print settings

Customers can stage files, choose copies, colour, sides, PDF page ranges, and add a note before sending. Page ranges accept forms such as `1-3, 5`. The shop print file applies page selection and copies; black-and-white PDF jobs are converted to grayscale. The printer dialog still controls device-specific settings such as duplex and whether a printer supports colour.

## Production configuration

Build and serve the frontend as static assets:

1. From `frontend`, run `npm ci` and `npm run build`.
2. Configure the web server's static document root to `frontend/dist` (or publish that directory as the frontend artifact). Do not serve `frontend/index.html` or `frontend/src` directly in production: the source HTML references `/src/main.jsx`, which browsers cannot execute as a production module.
3. Configure the server to return the generated `.js` files under `dist/assets` as JavaScript, route `/api/*` to Django, and rewrite frontend routes such as `/shop/login` and `/s/<slug>` to `dist/index.html`.

To inspect the production build locally, run `npm run preview` from `frontend` after building. The generated `dist/index.html` should reference a hashed JavaScript file in `/assets/`, not `/src/main.jsx`.

### Deploy the frontend to Cloudflare Workers

The root `wrangler.jsonc` publishes `frontend/dist` as a single-page app. From the repository root, build first and then deploy:

```sh
cd frontend
npm ci
npm run build
cd ..
npx wrangler deploy
```

The Worker serves static files and forwards `/api/*` requests to Django. Deploy the Django backend to a public HTTPS host, then configure the Worker secret with the backend origin (scheme and host only, without `/api`):

```sh
npx wrangler secret put API_ORIGIN
```

When prompted, enter the backend's HTTPS origin, such as `https://api.example.com`, then run `npx wrangler deploy` again. Set Django's `ALLOWED_HOSTS` to the backend host. The frontend can load without `API_ORIGIN`, but API operations return 503 until the backend is configured.

Set environment variables in the hosting platform or process manager. `.env.example` lists the expected values; Django does not load that file automatically.

- `DJANGO_DEBUG=0`
- `DJANGO_SECRET_KEY`: generate a unique secret; never use the development fallback.
- `PRINTDROP_MASTER_KEY`: base64 encoding of exactly 32 random bytes. Generate with `python -c "import os,base64;print(base64.b64encode(os.urandom(32)).decode())"`.
- `ALLOWED_HOSTS`: comma-separated host names.
- `CORS_ORIGINS`: comma-separated origins if the browser calls Django directly.
- `PRINTDROP_HTTPS=1` when TLS terminates at a trusted HTTPS reverse proxy.
- `FILE_TTL_HOURS=24` (optional).

Production refuses to start without a Django secret key and a valid master key. Keep the master key backed up securely: files encrypted with a lost key cannot be recovered. Route `/api` to Django and serve the built frontend. Run `python manage.py cleanup_expired` on a schedule (for example, every 10 minutes).

## Repository layout

- `backend/config/`: Django settings and project routing.
- `backend/core/`: API, data models, encryption, PDF preparation, and cleanup command.
- `backend/core/migrations/`: committed database migrations.
- `frontend/src/`: React pages, API client, brand component, and styles.
- `frontend/public/`: logo and favicon SVG assets.

## Before publishing

- Configure production secrets outside the repository.
- Review the Terms in `frontend/src/pages/Terms.jsx` with a qualified lawyer before relying on them.
- Choose and add a `LICENSE` if you want to grant others permission to use or modify this code. No license is included yet.

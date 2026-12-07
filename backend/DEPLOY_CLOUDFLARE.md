# Deploy the Django API to Cloudflare Containers

This deployment is separate from the frontend Worker. It builds the Docker image in this folder, runs Django in a Cloudflare Container, and exposes the API through a Worker at `/api/*`.

## Prerequisites

- A Cloudflare Workers Paid plan with Containers enabled.
- Docker Desktop running on your computer for local deploys.
- Node.js and Wrangler 4.136.0 or newer.
- Cloudflare authentication: run `npx wrangler login` once.

## Deploy

Run these commands from the repository's `backend` directory:

```powershell
npx wrangler secret put DJANGO_SECRET_KEY
npx wrangler secret put PRINTDROP_MASTER_KEY
npx wrangler deploy
```

For `DJANGO_SECRET_KEY`, generate a long random value and paste it when prompted. For `PRINTDROP_MASTER_KEY`, generate a base64-encoded random 32-byte key:

```powershell
python -c "import os,base64;print(base64.b64encode(os.urandom(32)).decode())"
```

Save the master key in a secure password manager and keep a backup. Losing it makes encrypted uploads unrecoverable.

After deployment, Cloudflare prints the backend Worker URL, for example `https://printdrop-django-api.<your-subdomain>.workers.dev`. Check `<backend-worker-url>/api/health/`; it should return `{"ok":true}`.

## Connect the frontend

From the repository root, set the existing frontend Worker secret to the backend Worker origin (scheme and host only; do not append `/api`):

```powershell
npx wrangler secret put API_ORIGIN
npx wrangler deploy
```

When prompted for `API_ORIGIN`, enter the backend Worker URL. Then deploy the frontend from the repository root using its current build steps.

## Important storage limitation

This setup packages and runs the current Django code, but the current settings use SQLite and write encrypted uploads to `backend/vault`. Container-local files are not durable application storage across container restarts or replacements. Use a persistent PostgreSQL database and R2-backed encrypted file storage before relying on this deployment for real customer accounts or print jobs. The project code currently needs storage/database changes for that production setup.

The current Docker image runs `manage.py migrate` on container startup. Do not treat the SQLite database created this way as a production database or as a backup.

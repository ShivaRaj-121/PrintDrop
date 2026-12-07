#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

if [[ ! -x "$BACKEND_DIR/.venv/bin/python" ]]; then
  python3 -m venv "$BACKEND_DIR/.venv"
fi

"$BACKEND_DIR/.venv/bin/python" -c 'import sys; raise SystemExit(0 if (3, 11) <= sys.version_info[:2] <= (3, 12) else 1)' || {
  echo "PrintDrop requires Python 3.11 or 3.12. Recreate backend/.venv with a supported Python version." >&2
  exit 1
}

"$BACKEND_DIR/.venv/bin/python" -m pip install -r "$BACKEND_DIR/requirements.txt"
(
  cd "$BACKEND_DIR"
  export DJANGO_DEBUG=1 PRINTDROP_HTTPS=0
  .venv/bin/python manage.py migrate
)

(
  cd "$BACKEND_DIR"
  export DJANGO_DEBUG=1 PRINTDROP_HTTPS=0
  .venv/bin/python manage.py runserver 0.0.0.0:8000
) &
BACKEND_PID=$!

(
  cd "$FRONTEND_DIR"
  if [[ ! -d node_modules ]]; then npm ci; fi
  npm run dev
) &
FRONTEND_PID=$!

cleanup() {
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM
wait

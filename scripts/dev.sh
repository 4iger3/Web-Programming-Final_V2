#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
bash "$ROOT_DIR/scripts/start-redis.sh"

cleanup() {
  echo ""
  echo "[dev] Shutting down backend and frontend servers..."
  kill "${BACKEND_PID:-}" "${CLIENT_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

"$ROOT_DIR/backend/.venv/bin/python" "$ROOT_DIR/backend/manage.py" migrate --noinput >/dev/null
"$ROOT_DIR/backend/.venv/bin/python" "$ROOT_DIR/backend/manage.py" seed_yachts
"$ROOT_DIR/backend/.venv/bin/python" "$ROOT_DIR/backend/manage.py" runserver 127.0.0.1:8000 &
BACKEND_PID=$!

npm --prefix "$ROOT_DIR/client" run dev &
CLIENT_PID=$!

wait "$BACKEND_PID" "$CLIENT_PID"

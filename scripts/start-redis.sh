#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR="$ROOT_DIR/data/redis"
REDIS_PORT="${REDIS_PORT:-16379}"

mkdir -p "$DATA_DIR"

if redis-cli -p "$REDIS_PORT" ping >/dev/null 2>&1; then
  echo "[redis] Already running on port $REDIS_PORT"
  exit 0
fi

echo "[redis] Starting local persistent Redis server on port $REDIS_PORT..."
redis-server \
  --port "$REDIS_PORT" \
  --dir "$DATA_DIR" \
  --appendonly yes \
  --save "60 1" \
  --daemonize yes \
  --pidfile "$DATA_DIR/redis.pid" \
  --logfile "$DATA_DIR/redis.log"

for _ in {1..20}; do
  if redis-cli -p "$REDIS_PORT" ping >/dev/null 2>&1; then
    echo "[redis] Ready (PONG)"
    exit 0
  fi
  sleep 0.25
done

echo "[redis] Failed to start Redis on port $REDIS_PORT" >&2
exit 1

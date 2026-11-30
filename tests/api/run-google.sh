#!/usr/bin/env bash
# E2E Google integrace (OAuth připojení, šifrované tokeny, Kalendář + Meet, synchronizace Gmailu, odpojení) proti falešnému PostgREST a falešnému Googlu.
# Použití:  bash tests/api/run-google.sh   (nepotřebuje Google ani Supabase ani internet)
set -euo pipefail
cd "$(dirname "$0")/../.."
PORT="${TEST_PORT:-3130}"
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54380 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy SUPABASE_SERVICE_ROLE_KEY=dummy \
GOOGLE_CLIENT_ID=test-client GOOGLE_CLIENT_SECRET=test-secret GOOGLE_TOKEN_KEY=test-token-key CRON_SECRET=test-cron \
FAKE_GOOGLE_PORT=54381 NODE_OPTIONS="--require $(pwd)/tests/api/google-preload.cjs" \
  npx next dev -p "$PORT" >/tmp/nexdeals-google-test.log 2>&1 &
DEV=$!
trap 'kill $DEV 2>/dev/null || true; pkill -f fake-google.cjs 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do curl -fs "localhost:$PORT/login" >/dev/null 2>&1 && break; sleep 1; done
TEST_PORT="$PORT" node --experimental-strip-types --no-warnings tests/api/google.e2e.mjs "$(pwd)"

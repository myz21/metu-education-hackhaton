#!/usr/bin/env bash
# Köprü canlı demo: ML servisi + backend (gerçek ML) + frontend + Cloudflare geçici tüneli.
# Herkese açık bir HTTPS adresi verir: jüri telefonundan girip kamerayla gerçek işaret tanımayı dener.
#
# Gerekenler: Python ortamı (ml/.venv ya da sistemde torch, fastapi, uvicorn, zeyrek>=0.2), .NET 8 SDK, Node,
# cloudflared (PATH'te ya da ~/.local/bin içinde). Ctrl+C hepsini kapatır.
# Veri bellekte tutulur: her açılışta demo verisi baştan yüklenir.
#
# Portlar ortam değişkeniyle değiştirilebilir: ML_PORT, API_PORT, WEB_PORT
#
# --local: tünel açmaz, sadece bu bilgisayarda http://localhost:WEB_PORT (kamera localhost'ta da çalışır).
# Video çekimi gibi yerel kullanım için cloudflared gerekmez.
set -euo pipefail

LOCAL=false
[ "${1:-}" = "--local" ] && LOCAL=true

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ML_PORT="${ML_PORT:-8001}"
API_PORT="${API_PORT:-5002}"
WEB_PORT="${WEB_PORT:-4173}"
LOGS="${TMPDIR:-/tmp}/kopru-live-demo"
mkdir -p "$LOGS"

PYTHON="$ROOT/ml/.venv/bin/python"
[ -x "$PYTHON" ] || PYTHON="$(command -v python3)"
CLOUDFLARED="$(command -v cloudflared || echo "$HOME/.local/bin/cloudflared")"
if ! $LOCAL && [ ! -x "$CLOUDFLARED" ]; then
  echo "cloudflared bulunamadı. Kurulum: https://github.com/cloudflare/cloudflared/releases (ya da --local ile tünelsiz aç)"
  exit 1
fi

pids=()
cleanup() {
  echo
  echo "Kapatılıyor..."
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT INT TERM

wait_for() { # url, ad
  for _ in $(seq 1 60); do
    curl -s -o /dev/null -m 2 "$1" && return 0
    sleep 2
  done
  echo "$2 açılmadı. Günlük: $LOGS"
  exit 1
}

echo "1/4 ML servisi (port $ML_PORT)"
(cd "$ROOT" && exec "$PYTHON" -m uvicorn ml.servis:app --host 127.0.0.1 --port "$ML_PORT") >"$LOGS/ml.log" 2>&1 &
pids+=($!)
wait_for "http://127.0.0.1:$ML_PORT/ml/health" "ML servisi"

echo "2/4 Backend (port $API_PORT, gerçek ML)"
dotnet build "$ROOT/backend" -v q >"$LOGS/build.log" 2>&1
(cd "$ROOT/backend/src/Kopru.Api" && ASPNETCORE_ENVIRONMENT=Development Ml__UseMock=false \
  Ml__BaseUrl="http://127.0.0.1:$ML_PORT/ml/" exec dotnet run --no-build --urls "http://localhost:$API_PORT") \
  >"$LOGS/api.log" 2>&1 &
pids+=($!)
wait_for "http://localhost:$API_PORT/api/suffixes" "Backend"

echo "3/4 Frontend (port $WEB_PORT)"
(cd "$ROOT/frontend" && VITE_MOCK=false npm run build) >"$LOGS/web-build.log" 2>&1
(cd "$ROOT/frontend" && KOPRU_API="http://localhost:$API_PORT" exec npx vite preview --port "$WEB_PORT" --strictPort) \
  >"$LOGS/web.log" 2>&1 &
pids+=($!)
wait_for "http://localhost:$WEB_PORT/" "Frontend"

if $LOCAL; then
  echo
  echo "Köprü bu bilgisayarda açık: http://localhost:$WEB_PORT"
  echo "Öğretmen: ogretmen / kopru123   Öğrenci: ali / ali123, ece / ece123, mert / mert123"
  echo "Günlükler: $LOGS   Kapatmak için Ctrl+C"
  wait
  exit 0
fi

echo "4/4 Cloudflare tüneli"
"$CLOUDFLARED" tunnel --no-autoupdate --url "http://localhost:$WEB_PORT" >"$LOGS/tunnel.log" 2>&1 &
pids+=($!)
url=""
for _ in $(seq 1 30); do
  url="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOGS/tunnel.log" | head -1 || true)"
  [ -n "$url" ] && break
  sleep 2
done
[ -n "$url" ] || { echo "Tünel adresi alınamadı. Günlük: $LOGS/tunnel.log"; exit 1; }

echo
echo "Köprü yayında: $url"
echo "Öğretmen: ogretmen / kopru123   Öğrenci: ali / ali123, ece / ece123, mert / mert123"
echo "Günlükler: $LOGS   Kapatmak için Ctrl+C"
wait

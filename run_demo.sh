#!/usr/bin/env bash
set -euo pipefail

PORT="${PORT:-8080}"
ROOT="${ROOT:-.}"

echo "👉 Starting TCF demo on http://localhost:${PORT}"

if [[ -f package.json ]]; then
  echo "📦 Installing dependencies (npm ci || npm install)…"
  if command -v npm >/dev/null 2>&1; then
    (npm ci || npm install)
  else
    echo "⚠️ npm not found; skipping install."
  fi
fi

open_browser () {
  URL="http://localhost:${PORT}/"
  case "$OSTYPE" in
    darwin*) open "$URL" ;;
    linux*)  xdg-open "$URL" >/dev/null 2>&1 || true ;;
  esac
}

if command -v npx >/dev/null 2>&1; then
  if npx --yes serve -v >/dev/null 2>&1; then
    echo "🚀 Using: npx serve -l ${PORT} ${ROOT}"
    open_browser
    exec npx serve -l "${PORT}" "${ROOT}"
  elif npx --yes http-server -v >/dev/null 2>&1; then
    echo "🚀 Using: npx http-server -p ${PORT} ${ROOT}"
    open_browser
    exec npx http-server -p "${PORT}" "${ROOT}"
  fi
fi

if command -v python3 >/dev/null 2>&1; then
  echo "🐍 Fallback: python3 -m http.server ${PORT} (root: ${ROOT})"
  cd "${ROOT}"
  open_browser
  exec python3 -m http.server "${PORT}"
fi

echo "❌ No local server available. Install one of:"
echo "   - npx serve or npx http-server"
echo "   - Python 3 (python3 -m http.server)"
exit 1
SH
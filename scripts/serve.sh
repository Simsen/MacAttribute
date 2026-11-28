#!/bin/zsh
# Serve the app on http://localhost:5180/ (Microsoft sign-in needs http(s), not file://).
# Register http://localhost:5180/ as an SPA redirect URI in your Entra app registration.
cd "${0:A:h}/.." || exit 1
port="${1:-5180}"
echo "MacAttribute → http://localhost:$port/   (Ctrl+C to stop)"
exec /usr/bin/python3 -m http.server "$port" --bind 127.0.0.1

#!/bin/zsh
# Serve the app on http://localhost:5180/ (Microsoft sign-in needs http(s), not file://).
# Register http://localhost:5180/ as an SPA redirect URI in your Entra app registration.
# Sends Cache-Control: no-store so edits show up on a normal reload.
cd "${0:A:h}/.." || exit 1
port="${1:-5180}"
echo "MacAttribute → http://localhost:$port/   (Ctrl+C to stop)"
exec /usr/bin/python3 -c '
import http.server, sys
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
' "$port"

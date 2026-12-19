"""Local-only demo server. Run with python app.py."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


WEB = Path(__file__).resolve().parent / "web"
PORT = 8711
TYPES = {"html": "text/html", "css": "text/css", "js": "text/javascript", "csv": "text/csv"}


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, content, mime="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        name = urlsplit(self.path).path.removeprefix("/") or "index.html"
        if name not in ['index.html', 'style.css', 'ui.js', 'tracker.js']:
            return self.send_error(404)
        self.reply(200, (WEB / name).read_bytes(), TYPES[name.split(".")[-1]])

if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", PORT), Handler) as server:
        print(f"Open http://127.0.0.1:{PORT}  |  Press Ctrl+C to stop", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

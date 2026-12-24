#!/usr/bin/env python3
"""Preview the site on your Mac the way GitHub Pages serves it.

    python3 tools/serve.py          then open http://localhost:8000
    python3 tools/serve.py 8080     to use another port

Like GitHub Pages, it opens the home page from pages/index.html and /resume from
pages/resume.html (the "permalink" at the top of each file there sets its
address), opens /projects/saurs as projects/saurs.html, and shows the 404 page
for addresses that don't exist.
Press Ctrl+C to stop it.
"""
import http.server
import io
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = os.path.join(ROOT, "pages")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_page(self, name, status=200):
        """Send pages/<name>.html without the settings block at its top."""
        with open(os.path.join(PAGES, name + ".html"), "rb") as f:
            body = f.read().split(b"---\n", 2)[2]
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        return io.BytesIO(body)

    def send_head(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        name = path.strip("/").removesuffix(".html") or "index"
        if "/" not in name and os.path.isfile(os.path.join(PAGES, name + ".html")):
            return self.send_page(name)
        local = self.translate_path(path)
        if local.startswith(PAGES):
            return self.send_page("404", 404)
        if not os.path.exists(local):
            if not os.path.isfile(local + ".html"):
                return self.send_page("404", 404)
            self.path = path + ".html"
        return super().send_head()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Previewing at http://localhost:{port}  (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass

#!/usr/bin/env python3
"""Preview the site on your Mac the way GitHub Pages serves it.

    python3 serve.py          then open http://localhost:8000
    python3 serve.py 8080     to use another port

Like GitHub Pages, it opens /projects as projects.html and shows 404.html for
addresses that don't exist. Press Ctrl+C to stop it.
"""
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_head(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        local = self.translate_path(path)
        # /projects -> projects.html, like GitHub Pages (even though a projects/ folder exists)
        folder_page = os.path.isdir(local) and not os.path.isfile(os.path.join(local, "index.html"))
        if (not os.path.exists(local) or folder_page) and os.path.isfile(local.rstrip("/") + ".html"):
            path = path.rstrip("/")
            self.path = path + ".html"
        elif not os.path.exists(local):
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            with open(os.path.join(ROOT, "404.html"), "rb") as f:
                self.wfile.write(f.read())
            return None
        return super().send_head()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Previewing at http://localhost:{port}  (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass

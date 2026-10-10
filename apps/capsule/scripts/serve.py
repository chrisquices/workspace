from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class BrowserRuntimeHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    web_root = Path(__file__).resolve().parent.parent / "build" / "web"
    if not (web_root / "index.html").is_file():
        raise SystemExit("Browser artifact is missing. Run make build first.")

    handler = partial(BrowserRuntimeHandler, directory=str(web_root))
    with ThreadingHTTPServer(("127.0.0.1", 8082), handler) as server:
        print("Capsule: http://127.0.0.1:8082", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

"""Flask application: share / open / download, plus static frontend."""

from __future__ import annotations

import logging
import mimetypes
import threading
import time
from pathlib import Path

from flask import Flask, Response, jsonify, request, send_from_directory

from . import crypto
from .store import ExpiredError, Store

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
MAX_FILE_SIZE_MB = 20
TTL_SECONDS = 600  # 10 minutes
PURGE_INTERVAL_SECONDS = 15

HERE = Path(__file__).resolve().parent
FRONTEND_DIR = HERE.parent / "frontend"

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_FILE_SIZE_MB * 1024 * 1024
app.logger.setLevel(logging.INFO)

store = Store(ttl=TTL_SECONDS)


# ---------------------------------------------------------------------------
# Background purge
# ---------------------------------------------------------------------------
def _purge_loop() -> None:
    while True:
        time.sleep(PURGE_INTERVAL_SECONDS)
        removed = store.purge_expired()
        if removed:
            app.logger.info("purged %d expired entr%s", removed,
                            "y" if removed == 1 else "ies")


def start_purger() -> threading.Thread:
    t = threading.Thread(target=_purge_loop, name="purge", daemon=True)
    t.start()
    return t


# ---------------------------------------------------------------------------
# Static frontend
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/<path:filename>")
def static_files(filename: str):
    # Serve any built asset (css/js/img) from the frontend dir.
    return send_from_directory(FRONTEND_DIR, filename)


# ---------------------------------------------------------------------------
# API
# ---------------------------------------------------------------------------
@app.post("/api/share")
def api_share():
    file = request.files.get("file")
    if file is None or not file.filename:
        return jsonify({"error": "no file provided"}), 400

    data = file.read()
    if len(data) > MAX_FILE_SIZE_MB * 1024 * 1024:
        return jsonify({"error": "file too large (max 20 MB)"}), 413
    if not data:
        return jsonify({"error": "empty file"}), 400

    code = crypto.generate_code()
    # In the (astronomically unlikely) collision case, roll a new code.
    for _ in range(5):
        try:
            store.put(code, file.filename, len(data), crypto.encrypt(code, data))
            break
        except ValueError:
            code = crypto.generate_code()
    else:
        return jsonify({"error": "could not allocate a code"}), 500

    return jsonify(
        {
            "code": code,
            "filename": file.filename,
            "size": len(data),
            "ttl_seconds": store.ttl,
            "expires_at": time.time() + store.ttl,
        }
    ), 201


def _code_or_404(code: str):
    try:
        return store.peek(code)
    except ExpiredError:
        return None


@app.get("/api/open/<code>")
def api_open(code: str):
    meta = _code_or_404(code)
    if meta is None:
        return jsonify({"error": "code not found or expired"}), 404
    return jsonify(
        {
            "code": code,
            "filename": meta["filename"],
            "size": meta["size"],
            "mime": mimetypes.guess_type(meta["filename"])[0] or "application/octet-stream",
            "remaining_seconds": meta["remaining"],
        }
    )


@app.get("/api/download/<code>")
def api_download(code: str):
    try:
        filename, _size, blob = store.take(code)  # deletes entry
    except ExpiredError:
        return jsonify({"error": "code not found or expired"}), 404

    data = crypto.decrypt(code, blob)
    mime = mimetypes.guess_type(filename)[0] or "application/octet-stream"
    resp = Response(
        data,
        mimetype=mime,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
    resp.headers["X-Deleted-After-Download"] = "true"
    return resp


@app.post("/api/delete/<code>")
def api_delete(code: str):
    """Immediately remove a pending share (sender's 'Remove' action)."""
    if store.discard(code):
        return jsonify({"deleted": True, "code": code})
    return jsonify({"error": "code not found or already erased"}), 404


@app.get("/api/health")
def health():
    return jsonify({"ok": True, "pending": len(store), "ttl_seconds": store.ttl})


def create_app() -> tuple[Flask, threading.Thread]:
    """Return (app, purge_thread)."""
    return app, start_purger()


if __name__ == "__main__":
    app, _ = create_app()
    app.run(host="127.0.0.1", port=5000, debug=True)

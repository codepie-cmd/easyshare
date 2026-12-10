#!/usr/bin/env python3
"""Entry point: `uv run python run.py`  →  http://127.0.0.1:5000"""

from backend.app import create_app

if __name__ == "__main__":
    app, _purge = create_app()
    app.run(host="127.0.0.1", port=5000, debug=False)

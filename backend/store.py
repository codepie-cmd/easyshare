"""Thread-safe in-memory store with per-entry TTL and single-use deletion.

Entries live only in process memory — nothing extra is written to disk.
A download atomically *removes* the entry ("100% deleted from the backend"),
and the background cleanup thread reaps anything whose 10-minute TTL lapses.
"""

from __future__ import annotations

import threading
import time


class ExpiredError(Exception):
    pass


class Store:
    def __init__(self, ttl: int = 600):
        self.ttl = ttl
        self._items: dict[str, dict] = {}
        self._lock = threading.Lock()

    # ------------------------------------------------------------------ write
    def put(self, code: str, filename: str, size: int, blob: bytes) -> int:
        """Store an encrypted blob. Returns seconds until expiry."""
        now = time.time()
        expires_at = now + self.ttl
        with self._lock:
            # Never clobber a live entry (code collision).
            if code in self._items:
                raise ValueError("code collision")
            self._items[code] = {
                "filename": filename,
                "size": size,
                "blob": blob,
                "expires_at": expires_at,
            }
        return int(self.ttl)

    # ----------------------------------------------------------------- lookup
    def peek(self, code: str) -> dict:
        """Non-mutating lookup. Returns metadata or raises ExpiredError."""
        with self._lock:
            entry = self._items.get(code)
            if entry is None:
                raise ExpiredError("no such code")
            if time.time() > entry["expires_at"]:
                del self._items[code]
                raise ExpiredError("code expired")
            return {
                "filename": entry["filename"],
                "size": entry["size"],
                "remaining": max(0, int(entry["expires_at"] - time.time())),
            }

    # ------------------------------------------------------------ consume
    def take(self, code: str) -> tuple[str, int, bytes]:
        """Return (filename, size, blob) and permanently delete the entry.

        The delete is part of the same atomic step, so a successful download
        guarantees the file and the code are gone from the backend.
        """
        with self._lock:
            entry = self._items.get(code)
            if entry is None:
                raise ExpiredError("no such code")
            if time.time() > entry["expires_at"]:
                del self._items[code]
                raise ExpiredError("code expired")
            del self._items[code]  # 100% deleted
            return entry["filename"], entry["size"], entry["blob"]

    # ---------------------------------------------------------- discard
    def discard(self, code: str) -> bool:
        """Immediately delete the entry, whether or not it's been consumed.

        Used by the sender's 'Remove' action to wipe a pending share right now
        instead of waiting for its TTL. Returns True if something was removed.
        """
        with self._lock:
            if code in self._items:
                del self._items[code]
                return True
            return False

    # ------------------------------------------------------------- housekeeping
    def purge_expired(self) -> int:
        now = time.time()
        with self._lock:
            stale = [c for c, e in self._items.items() if now > e["expires_at"]]
            for c in stale:
                del self._items[c]
            return len(stale)

    def __len__(self) -> int:
        with self._lock:
            return len(self._items)

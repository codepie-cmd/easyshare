"""Simple, deterministic encryption helpers.

The 10-character share code *is* the key material. A Fernet (AES-128-CBC +
HMAC) key is derived from it with SHA-256, so the bytes stored on the server
can only ever be read by whoever holds the code. No account, no separate key
management, no server-side secrets to leak.
"""

from __future__ import annotations

import base64
import hashlib
import secrets

# Unambiguous, URL-safe alphabet (no 0/O, no l/I/1 confusion, no -_ padding).
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
CODE_LENGTH = 10


def generate_code(length: int = CODE_LENGTH) -> str:
    """Return a cryptographically random share code."""
    return "".join(secrets.choice(ALPHABET) for _ in range(length))


def _key_for(code: str) -> bytes:
    """Derive a 32-byte Fernet key from the code (deterministic)."""
    digest = hashlib.sha256(b"easyshare::" + code.encode("utf-8")).digest()
    return base64.urlsafe_b64encode(digest[:32])


def fernet_for(code: str):
    from cryptography.fernet import Fernet  # lazy import

    return Fernet(_key_for(code))


def encrypt(code: str, data: bytes) -> bytes:
    return fernet_for(code).encrypt(data)


def decrypt(code: str, token: bytes) -> bytes:
    return fernet_for(code).decrypt(token)

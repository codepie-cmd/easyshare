"""Unit tests for the in-memory store semantics (TTL + one-time deletion)."""

import sys, time, unittest
sys.path.insert(0, ".")
from backend.store import ExpiredError, Store


class TestStore(unittest.TestCase):
    def test_put_and_peek(self):
        s = Store(ttl=600)
        ttl = s.put("ABC123", "a.txt", 3, b"enc")
        self.assertEqual(ttl, 600)
        meta = s.peek("ABC123")
        self.assertEqual(meta["filename"], "a.txt")
        self.assertGreater(meta["remaining"], 500)

    def test_peek_missing(self):
        s = Store(ttl=600)
        with self.assertRaises(ExpiredError):
            s.peek("nope")

    def test_take_deletes_atomically(self):
        s = Store(ttl=600)
        s.put("XYZ", "b.bin", 5, b"blob")
        name, size, blob = s.take("XYZ")
        self.assertEqual((name, size, blob), ("b.bin", 5, b"blob"))
        # gone for good — one-time
        with self.assertRaises(ExpiredError):
            s.peek("XYZ")
        with self.assertRaises(ExpiredError):
            s.take("XYZ")
        self.assertEqual(len(s), 0)

    def test_expiry(self):
        s = Store(ttl=1)
        s.put("SHORT", "c.txt", 1, b"x")
        time.sleep(1.2)
        with self.assertRaises(ExpiredError):
            s.peek("SHORT")
        with self.assertRaises(ExpiredError):
            s.take("SHORT")

    def test_purge_expired(self):
        s = Store(ttl=1)
        s.put("ONE", "a", 1, b"1")
        s.put("TWO", "b", 1, b"2")
        time.sleep(1.2)
        self.assertEqual(s.purge_expired(), 2)
        self.assertEqual(len(s), 0)
        # purge removes only stale entries
        s2 = Store(ttl=1)
        s2.put("KEEP", "a", 1, b"1")
        self.assertEqual(s2.purge_expired(), 0)
        self.assertEqual(len(s2), 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)

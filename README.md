# EasyShare

**Send a file. No accounts. No passwords.**

EasyShare is a small, self-contained web app that lets you share *any* file
using a one-time **10-character code**. There's no sign-up and no login:

- **Share** — drop a file in, and you get a code.
- **Open** — enter a code, and you get the file back.

Every file is **encrypted with its own code** before it's stored, and it is
**erased from the server** the moment it's downloaded — or after **10
minutes**, whichever comes first. One code, one file, one download.

---

## How it works

```
   Sender                              Server                          Receiver
     │                                    │                                 │
     │  pick a file (any type, ≤ 20 MB)   │                                 │
     │ ───────────── POST /api/share ────▶│                                 │
     │                                    │  encrypt bytes with a key      │
     │                                    │  derived from a random code    │
     │ ◀────────  code "Ab3kQz9vXm" ──────│  store ONLY ciphertext         │
     │                                    │                                 │
     │  hand the code to the receiver ─────────────────────────────────▶   │
     │                                    │                                 │
     │                                    │ ◀── GET /api/open/<code> ─────  │
     │                                    │     (peek: does the code exist)│
     │                                    │ ─────── file card + size ─────▶│
     │                                    │                                 │
     │                                    │ ◀── GET /api/download/<code> ──│
     │                                    │  decrypt with the same key     │
     │                                    │  DELETE the entry             │
     │                                    │ ─────── the original file ────▶│
     │                                    │  (ciphertext is gone forever)  │
```

### End-to-end encryption (kept deliberately simple)

The code *is* the key. The server derives a Fernet key from the code with
`SHA-256`, encrypts the file bytes with it, and stores **only the
ciphertext**. The server never holds a separate key, and the ciphertext is
unreadable to anyone who does not have the code. On download the server
re-derives the same key from the code, decrypts, streams the original bytes,
and deletes the entry.

> This is "end-to-end" in the sense that the data is encrypted at rest with a
> key the server does not know and cannot recover. For a stronger guarantee
> (where even the server cannot decrypt) you would derive the key on the client
> and never send it to the server — see [Limitations](#limitations).

### One-time, then gone

- A download **permanently deletes** the entry from the in-memory store.
  Re-using the code after that returns `404`.
- A background thread reaps any entry that lives longer than **10 minutes**
  (`TTL_SECONDS = 600`), so an undownloaded file still disappears on its own.

Both are true by construction — there is no on-disk storage at all.

---

## Quick start

You need [**uv**](https://docs.astral.sh/uv/) (for the Python venv + deps).
Everything is local and the demo works **fully offline** — no CDNs, no fonts,
no network.

```bash
# 1. Install Python dependencies into .venv
uv sync

# 2. Run the server
uv run python run.py
```

Then open <http://127.0.0.1:5000/> in your browser.

<details>
<summary><b>Prefer pip? (requirements.txt)</b></summary>

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python run.py
```
</details>

That's it. No build step required to run the demo — the Tailwind CSS is
pre-compiled and committed, and all icons are inline SVG.

---

## Using it

### Share a file

1. Click **Share a file**.
2. Drop any file (image, video, code, zip, …) into the box, or browse.
3. A new **card** appears: each file gets its own 10‑character code, countdown, and **Remove** button.
4. Click **Copy** on any card and send the code to the receiver.

To replace an existing file, click **Remove** on its card (it deletes from the server) and add a new one. There is no confusing "Change file" — just explicit remove‑then‑add.

To send more files, just add another one. Cards stack; each code is independent.

The dropzone at the top always stays available as "Add more files, or browse" once you have active shares.

### Open with a code
1. Click **Open with code**.
2. Paste in the 10-character code and click **Get file**.
3. The file card shows its type-specific icon, name, and size.
4. Click **Download file**. The file saves to your device, and the code and
   file are **erased from the server** immediately.

The receiver's file type (image, PDF, spreadsheet, document, archive, code,
text, or generic) is reflected by a matching icon so they know what's coming.

---

## API

All endpoints are served by Flask.

| Method | Path                 | Description                                                        | Success |
|--------|----------------------|--------------------------------------------------------------------|---------|
| `POST` | `/api/share`         | Upload a file (multipart field `file`, ≤ 20 MB). Returns a code.   | `201`   |
| `GET`  | `/api/open/<code>`   | Peek: does this code exist? Returns filename/size/mime. No delete. | `200`   |
| `GET`  | `/api/download/<code>` | Decrypt, stream the original file, and **delete the entry**.     | `200`   |
| `GET`  | `/api/health`        | Liveness + current pending count.                                    | `200`   |

**`POST /api/share`** → `201`
```json
{
  "code": "Ab3kQz9vXm",
  "filename": "report.pdf",
  "size": 182331,
  "ttl_seconds": 600,
  "expires_at": 1712345678.9
}
```

**`GET /api/open/<code>`** → `200`
```json
{
  "code": "Ab3kQz9vXm",
  "filename": "report.pdf",
  "size": 182331,
  "mime": "application/pdf",
  "remaining_seconds": 597
}
```

**`GET /api/download/<code>`** → `200`, body is the original file with
`Content-Disposition: attachment; filename="report.pdf"`. A second call (or
any call after expiry) returns `404`.

Errors return JSON `{"error": "..."}` with an appropriate status
(`400` bad request, `404` not found / expired, `413` too large).

---

## Project layout

```
easyshare/
├─ backend/
│  ├─ __init__.py
│  ├─ app.py          # Flask routes + static serving + purge thread
│  ├─ crypto.py       # code generation + Fernet encrypt/decrypt
│  └─ store.py        # thread-safe in-memory store with TTL + one-time delete
├─ frontend/
│  ├─ index.html      # single page (Share / Open tabs)
│  ├─ input.css       # Tailwind v4 source (theme vars, keyframes)
│  ├─ css/tailwind.css# compiled output (committed → offline demo)
│  ├─ js/main.js      # all UI logic, no framework
│  └─ package.json    # Tailwind build tooling (build time only)
├─ tests/
│  ├─ test_store.py   # unit tests for the store (TTL, one-time delete, purge)
│  └─ fixtures/       # sample files used by the icon/UI checks
├─ run.py             # entry point
├─ pyproject.toml     # uv project + dependencies
├─ requirements.txt   # pinned deps for pip
└─ uv.lock
```

### Running the tests

```bash
# Unit tests for the store (TTL + one-time deletion)
uv run python tests/test_store.py

# End-to-end browser check of every file-type icon (server must be running)
bash tests/icon-check.sh
```

### Rebuilding the CSS (optional)

The committed `frontend/css/tailwind.css` is enough to run the app. To
regenerate it after editing `frontend/input.css`:

```bash
cd frontend
npm install            # one time
npx tailwindcss -i input.css -o css/tailwind.css --minify
```

---

## Themes

The UI ships with two themes, toggleable in the top-right corner and
persisted in `localStorage` (dark is the default):

- **Dark** — black background with a **neon-orange** accent.
- **Light** — soft off-white (not blinding) with a **modern purple** accent.

Colors are driven by CSS variables that Tailwind utilities reference, so a
single class flip re-themes every surface, accent, and shadow.

---

## Limitations & notes

- **In-memory store.** Files live in process memory and are gone on a server
  restart. That's intentional for a demo (nothing ever touches disk), but a
  real deployment would want a durable-but-ephemeral store (e.g. an object
  bucket with lifecycle expiry).
- **Single process.** The in-memory store isn't shared across worker
  processes. Run with one worker (`uv run python run.py`) for the demo.
- **Encryption model.** The key is derived from the code, which means the
  server can decrypt files it is holding (to serve them). True E2E where the
  server is a pure courier would require key agreement on the client side.
- **No auth, no rate limiting.** Add a reverse proxy / WAF before exposing
  this anywhere public.
- **HTTPS.** Run behind TLS in production; the demo is plaintext local HTTP.

---

## License

MIT.

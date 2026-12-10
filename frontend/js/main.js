/* EasyShare frontend logic. No framework, no CDN — works fully offline. */

/* ------------------------------------------------------------------ setup */
const $ = (id) => document.getElementById(id);

const els = {
  themeToggle: $("theme-toggle"),
  iconSun: $("icon-sun"),
  iconMoon: $("icon-moon"),

  tabShare: $("tab-share"),
  tabOpen: $("tab-open"),
  panelShare: $("panel-share"),
  panelOpen: $("panel-open"),

  dropzone: $("dropzone"),
  dropzoneWrap: $("share-dropzone-wrap"),
  fileInput: $("file-input"),
  shareError: $("share-error"),

  shareList: $("share-list"),
  shareHint: $("share-hint"),

  openEntry: $("open-entry"),
  openForm: $("open-form"),
  codeInput: $("code-input"),
  openError: $("open-error"),

  openResult: $("open-result"),
  openFileIcon: $("open-file-icon"),
  openFileName: $("open-file-name"),
  openFileSize: $("open-file-size"),
  downloadBtn: $("download-btn"),
  openReset: $("open-reset"),
  openDownloadNote: $("open-download-note"),

  toast: $("toast"),
};

const MAX_BYTES = 20 * 1024 * 1024;

/* ---------------------------------------------------------- file icons */
/* Same file silhouette, different label → a consistent icon system. */
const ICONS = {
  image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-full">
    <rect x="3" y="4" width="18" height="16" rx="2.5"/>
    <circle cx="9" cy="10" r="1.8"/>
    <path d="m3.5 17.5 5-4.5 4 3.5 3-2.5 4.5 3.5"/>
  </svg>`,
  pdf: fileGlyph("PDF"),
  spreadsheet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-full">
    <rect x="3.5" y="4" width="17" height="16" rx="2.5"/>
    <path d="M3.5 9.5h17M3.5 14.5h17M9.5 4v16M15.5 4v16"/>
  </svg>`,
  document: fileGlyph("DOC"),
  archive: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-full">
    <path d="M4.5 7.5 12 3.5l7.5 4v9L12 20.5l-7.5-4z"/>
    <path d="M4.5 7.5 12 11.5l7.5-4M12 11.5v9"/>
  </svg>`,
  code: fileGlyph("</gt>"),
  text: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-full">
    <path d="M6 3.5h8L18.5 8v12.5h-12z"/>
    <path d="M14 3.5V8h4.5"/>
    <path d="M8.5 12.5h7M8.5 16h4.5"/>
  </svg>`,
  generic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-full">
    <path d="M6 3.5h8L18.5 8v12.5h-12z"/>
    <path d="M14 3.5V8h4.5"/>
  </svg>`,
};

function fileGlyph(label) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-full">
    <path d="M6 3.5h8L18.5 8v12.5h-12z"/>
    <path d="M14 3.5V8h4.5"/>
    <text x="12" y="17" text-anchor="middle" font-size="5.4" font-family="ui-monospace,monospace" font-weight="700" fill="currentColor" stroke="none">${label}</text>
  </svg>`;
}

function iconForFilename(name) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "heic", "ico"].includes(ext)) return "image";
  if (ext === "pdf") return "pdf";
  if (["xls", "xlsx", "csv", "ods", "numbers"].includes(ext)) return "spreadsheet";
  if (["doc", "docx", "rtf", "pages", "odt"].includes(ext)) return "document";
  if (["zip", "rar", "7z", "tar", "gz", "dmg", "bz2"].includes(ext)) return "archive";
  if (["js", "ts", "jsx", "tsx", "py", "java", "c", "cpp", "h", "rb", "go", "rs", "php", "sh", "sql", "html", "css"].includes(ext)) return "code";
  if (["txt", "md", "log", "json", "yaml", "yml"].includes(ext)) return "text";
  return "generic";
}

/* ------------------------------------------------------------ helpers */
function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const v = bytes / 1024 ** i;
  return `${v >= 10 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

function formatCountdown(ms) {
  if (ms <= 0) return "0:00";
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

let toastTimer = null;
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove("hidden");
  els.toast.classList.add("anim-pop");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2400);
}

let errorTimer = null;
function showError(msg) {
  els.shareError.textContent = msg;
  els.shareError.classList.remove("hidden");
  clearTimeout(errorTimer);
  errorTimer = setTimeout(() => {
    els.shareError.classList.add("hidden");
  }, 5000);
}

function clearError() {
  els.shareError.classList.add("hidden");
  clearTimeout(errorTimer);
}

/* ------------------------------------------------------------ theme */
function applyTheme(theme) {
  const dark = theme === "dark";
  document.documentElement.classList.toggle("dark", dark);
  els.iconSun.classList.toggle("hidden", dark);
  els.iconMoon.classList.toggle("hidden", !dark);
  // Update CSS variables for icons and other elements
  if (dark) {
    document.documentElement.style.setProperty("--accent", "#ff7a1a");
    document.documentElement.style.setProperty("--accent-soft", "#331c07");
    document.documentElement.style.setProperty("--on-accent", "#000");
    document.documentElement.style.setProperty("--bg", "#000");
    document.documentElement.style.setProperty("--surface", "#0f0f0f");
    document.documentElement.style.setProperty("--surface-2", "#1a1a1a");
    document.documentElement.style.setProperty("--ink", "#f5f5f5");
    document.documentElement.style.setProperty("--muted", "#a1a1aa");
    document.documentElement.style.setProperty("--line", "#2a2a2a");
  } else {
    document.documentElement.style.setProperty("--accent", "#7c5cf6");
    document.documentElement.style.setProperty("--accent-soft", "#ede9fe");
    document.documentElement.style.setProperty("--on-accent", "#000");
    document.documentElement.style.setProperty("--bg", "#f6f6f4");
    document.documentElement.style.setProperty("--surface", "#fff");
    document.documentElement.style.setProperty("--surface-2", "#f0f0ee");
    document.documentElement.style.setProperty("--ink", "#1c1c1e");
    document.documentElement.style.setProperty("--muted", "#6b7280");
    document.documentElement.style.setProperty("--line", "#e4e4e7");
  }
}

els.themeToggle.addEventListener("click", () => {
  const dark = document.documentElement.classList.contains("dark");
  const next = dark ? "light" : "dark";
  localStorage.setItem("es-theme", next);
  applyTheme(next);
  // Force a reflow to ensure theme classes take effect
  void document.documentElement.offsetWidth;
});

applyTheme(localStorage.getItem("es-theme") ?? "dark");

/* ------------------------------------------------------------ tabs */
function setMode(mode) {
  const share = mode === "share";
  els.tabShare.setAttribute("aria-selected", share);
  els.tabOpen.setAttribute("aria-selected", !share);
  [els.tabShare, els.tabOpen].forEach((t, i) => {
    const active = (i === 0) === share;
    t.classList.toggle("bg-surface", active);
    t.classList.toggle("shadow-sm", active);
    t.classList.toggle("text-ink", active);
    t.classList.toggle("text-muted", !active);
  });
  els.panelShare.classList.toggle("hidden", !share);
  els.panelOpen.classList.toggle("hidden", share);
}

els.tabShare.addEventListener("click", () => setMode("share"));
els.tabOpen.addEventListener("click", () => setMode("open"));

/* ------------------------------------------------------------- share */
/*
 * The sender can hold several active shares at once. Each file gets its own
 * card: its own code, countdown, status, and a Remove button that deletes it
 * from the server immediately. 'Change file' no longer exists — to replace a
 * share, remove it and add a new one. To send more, just add more files.
 */
const shares = new Map(); // code -> share record

const COPY_ICON = '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>';
const CHECK_ICON = '<path d="m5 13 4 4L19 7"/>';
const TRASH_ICON = '<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v5m4-5v5M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/></svg>';

function updateListChrome() {
  const has = els.shareList.children.length > 0;
  els.shareList.classList.toggle("hidden", !has);
  els.shareList.classList.toggle("flex", has);
  els.shareHint.classList.toggle("hidden", !has);
  // Compact the dropzone and re-label it once there are active shares.
  els.dropzone.classList.toggle("py-10", !has);
  els.dropzone.classList.toggle("py-6", has);
  const title = document.getElementById("dz-main");
  if (title) title.textContent = has ? "Add more files, or" : "Drop files here, or";
}

function createCard(file) {
  const el = document.createElement("div");
  el.className =
    "share-card anim-rise rounded-2xl border border-line bg-surface-2/60 p-4 transition-all sm:p-5";
  el.innerHTML = `
    <div class="flex items-center gap-3">
      <span class="share-icon grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden="true"></span>
      <div class="min-w-0 flex-1">
        <p class="share-name truncate text-sm font-medium"></p>
        <p class="share-meta text-xs text-muted"></p>
      </div>
      <button
        class="share-remove grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-err/10 hover:text-err"
        aria-label="Remove this file and delete its code now"
        title="Delete this file and its code now"
      >${TRASH_ICON}</button>
    </div>
    <div class="share-body mt-3">
      <div class="share-live">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 pt-0.5">
            <p class="text-[11px] font-medium uppercase tracking-wider text-muted">Your code</p>
            <p class="share-upload-note mt-0.5 text-xs font-medium text-accent">Uploading…</p>
          </div>
          <button
            class="share-copy inline-flex w-24 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent py-2 text-sm font-semibold text-on-accent shadow-[0_8px_24px_-8px_var(--accent)] transition-all hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg class="share-copy-icon size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${COPY_ICON}</svg>
            <span class="share-copy-label">Copy</span>
          </button>
        </div>
        <p class="share-code select-all font-mono text-2xl font-semibold tracking-[0.16em] text-ink" aria-label="Share code"></p>
        <p class="share-countdown mt-1 text-xs text-muted"></p>
      </div>
      <div class="share-dead hidden rounded-xl border border-ok/30 bg-ok/10 p-3.5 text-center">
        <p class="share-dead-title text-sm font-medium text-ink"></p>
        <p class="share-dead-sub mt-0.5 text-xs text-muted"></p>
        <button class="share-dismiss mt-2 text-xs font-medium text-muted underline underline-offset-2 transition-colors hover:text-ink">Dismiss</button>
      </div>
    </div>`;
  el.querySelector(".share-icon").innerHTML = ICONS[iconForFilename(file.name)];
  el.querySelector(".share-name").textContent = file.name;
  el.querySelector(".share-meta").textContent = formatBytes(file.size);
  el.querySelector(".share-code").textContent = "••••••••••";
  return el;
}

function stopTimers(s) {
  clearInterval(s.tickTimer);
  clearInterval(s.pollTimer);
  s.tickTimer = s.pollTimer = null;
}

function startTimers(s) {
  // 1s countdown tick
  s.tickTimer = setInterval(() => {
    const remaining = s.expiresAtLocal - Date.now();
    if (remaining <= 0) {
      markDead(s, "expired");
      return;
    }
    s.countdownEl.textContent = `Auto-erase in ${formatCountdown(remaining)} — one-time code.`;
  }, 1000);

  // 5s poll: did the receiver take the file?
  s.pollTimer = setInterval(async () => {
    if (s.gone) return;
    const res = await fetch(`/api/open/${encodeURIComponent(s.code)}`);
    if (!res.ok && Date.now() < s.expiresAtLocal) {
      markDead(s, "erased"); // 404 before expiry ⇒ receiver downloaded it
    }
  }, 5000);
}

function markDead(s, kind) {
  stopTimers(s);
  s.liveEl.classList.add("hidden");
  s.deadEl.classList.remove("hidden");
  s.deadEl.classList.add("anim-rise");
  s.deadEl.querySelector(".share-dead-title").textContent =
    kind === "erased" ? "Your file was opened" : "This code has expired";
  s.deadEl.querySelector(".share-dead-sub").textContent =
    kind === "erased"
      ? "It has been permanently erased from our servers."
      : "The file was erased from our servers after 10 minutes.";
}

async function removeShare(s, fromServer) {
  if (s.gone) return;
  s.gone = true;
  stopTimers(s);
  if (fromServer && s.code) {
    try {
      await fetch(`/api/delete/${encodeURIComponent(s.code)}`, { method: "POST" });
    } catch { /* offline / already gone — the card still clears locally */ }
  }
  if (s.code) shares.delete(s.code);
  s.card.classList.add("opacity-0", "scale-95");
  setTimeout(() => {
    s.card.remove();
    updateListChrome();
  }, 200);
}

function uploadOne(file) {
  if (file.size > MAX_BYTES) {
    showError(`"${file.name}" is too large. The limit is 20 MB per file.`);
    return;
  }
  // Prevent double upload
  if (window.uploading) return;
  window.uploading = true;

  const card = createCard(file);
  els.shareList.appendChild(card);
  updateListChrome();

  const s = {
    file,
    card,
    code: null,
    expiresAtLocal: null,
    tickTimer: null,
    pollTimer: null,
    gone: false,
    copyRevert: null,
  };
  s.codeEl = card.querySelector(".share-code");
  s.countdownEl = card.querySelector(".share-countdown");
  s.copyBtn = card.querySelector(".share-copy");
  s.copyLabel = card.querySelector(".share-copy-label");
  s.copyIcon = card.querySelector(".share-copy-icon");
  s.liveEl = card.querySelector(".share-live");
  s.deadEl = card.querySelector(".share-dead");
  s.uploadNote = card.querySelector(".share-upload-note");
  s.copyBtn.disabled = true; // no code yet

  card.querySelector(".share-remove").addEventListener("click", () => removeShare(s, true));
  card.querySelector(".share-dismiss").addEventListener("click", () => removeShare(s, false));
  s.copyBtn.addEventListener("click", () => copyCode(s));

  const body = new FormData();
  body.append("file", file);

  fetch("/api/share", { method: "POST", body })
    .then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "upload failed");
      s.code = data.code;
      s.expiresAtLocal = Date.now() + data.ttl_seconds * 1000;
      shares.set(s.code, s);
      s.codeEl.textContent = s.code;
      s.uploadNote.classList.add("hidden");
      s.copyBtn.disabled = false;
      startTimers(s);
      window.uploading = false;
    })
    .catch((err) => {
      showError(
        err.message === "upload failed"
          ? `Upload of "${file.name}" failed. Please try again.`
          : err.message
      );
      removeShare(s, false);
      window.uploading = false;
    });
}

function addFiles(fileList) {
  [...fileList].forEach(uploadOne);
}

async function copyCode(s) {
  if (!s.code || s.copyBtn.disabled) return;
  try {
    await navigator.clipboard.writeText(s.code);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = s.code;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  s.copyLabel.textContent = "Copied";
  s.copyIcon.innerHTML = CHECK_ICON;
  toast("Code copied to clipboard");
  clearTimeout(s.copyRevert);
  s.copyRevert = setTimeout(() => {
    s.copyLabel.textContent = "Copy";
    s.copyIcon.innerHTML = COPY_ICON;
  }, 2000);
}

els.fileInput.addEventListener("change", () => {
  addFiles(els.fileInput.files);
  els.fileInput.value = "";
});

// Drag & drop
["dragover", "dragenter"].forEach((evt) =>
  els.dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    els.dropzone.classList.add("border-accent", "bg-accent-soft/40");
  })
);
["dragleave", "drop"].forEach((evt) =>
  els.dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    els.dropzone.classList.remove("border-accent", "bg-accent-soft/40");
  })
);
els.dropzone.addEventListener("drop", (e) => {
  const files = e.dataTransfer ? e.dataTransfer.files : [];
  if (files.length) addFiles(files);
});
// Don't let the browser open a dropped file on the page.
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());

/* ------------------------------------------------------------- open */
let openState = null; // { code, filename, size, blobUrl }

els.codeInput.addEventListener("input", () => {
  // Keep input clean: alphanumeric only, max 10.
  const cleaned = els.codeInput.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10);
  if (cleaned !== els.codeInput.value) els.codeInput.value = cleaned;
  els.openError.classList.add("hidden");
});

els.openForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = els.codeInput.value.trim();
  els.openError.classList.add("hidden");

  if (code.length !== 10) {
    els.openError.textContent = "Codes are exactly 10 characters. Check for typos.";
    els.openError.classList.remove("hidden");
    return;
  }

  els.downloadBtn.disabled = true;
  els.downloadBtn.classList.add("opacity-50", "cursor-not-allowed");

  try {
    const res = await fetch(`/api/open/${encodeURIComponent(code)}`);
    if (!res.ok) {
      throw new Object({
        message: res.status === 404
          ? "No file matches that code. It may have been already opened, or it expired."
          : "Something went wrong. Please try again.",
      });
    }
    const data = await res.json();
    openState = { code, ...data, blobUrl: null };

    els.openFileIcon.innerHTML = ICONS[iconForFilename(data.filename)];
    els.openFileName.textContent = data.filename;
    els.openFileSize.textContent = formatBytes(data.size);
    els.openDownloadNote.classList.add("hidden");
    els.openEntry.classList.add("hidden");
    els.openResult.classList.remove("hidden");

    els.downloadBtn.disabled = false;
    els.downloadBtn.classList.remove("opacity-50", "cursor-not-allowed");
  } catch (err) {
    els.openError.textContent = err.message || "Failed to find that file.";
    els.openError.classList.remove("hidden");
    els.downloadBtn.disabled = false;
    els.downloadBtn.classList.remove("opacity-50", "cursor-not-allowed");
  }
});

els.downloadBtn.addEventListener("click", async () => {
  if (!openState) return;
  const code = openState.code;
  els.downloadBtn.disabled = true;

  try {
    const res = await fetch(`/api/download/${encodeURIComponent(code)}`);
    if (!res.ok) {
      els.openError.textContent =
        "That file is no longer available (already opened or expired).";
      els.openError.classList.remove("hidden");
      els.openEntry.classList.remove("hidden");
      els.openResult.classList.add("hidden");
      els.downloadBtn.disabled = false;
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = openState.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    // Success state
    els.openDownloadNote.classList.remove("hidden");
    els.openDownloadNote.classList.add("flex");
  } catch {
    toast("Download failed. Please try again.");
    els.downloadBtn.disabled = false;
  }
});

function resetOpenPanel() {
  openState = null;
  els.codeInput.value = "";
  els.openError.classList.add("hidden");
  els.openResult.classList.add("hidden");
  els.openEntry.classList.remove("hidden");
  els.openDownloadNote.classList.add("hidden");
  els.codeInput.focus();
}

els.openReset.addEventListener("click", resetOpenPanel);

/* Focus the code input when opening the Open tab */
els.tabOpen.addEventListener("click", () => setTimeout(() => els.codeInput.focus(), 50));

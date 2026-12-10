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

  shareUploaded: $("share-uploaded"),
  shareFileName: $("share-file-name"),
  shareFileSize: $("share-file-size"),
  shareFileIcon: $("share-file-icon"),
  shareCodeBlock: $("share-code-block"),
  shareCode: $("share-code"),
  shareCountdown: $("share-countdown"),
  shareStatusPill: $("share-status-pill"),
  shareReceived: $("share-received"),

  copyBtn: $("copy-btn"),
  copyIcon: $("copy-icon"),
  copyLabel: $("copy-label"),

  shareReset: $("share-reset"),
  shareReset2: $("share-reset-2"),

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
  code: fileGlyph("&lt;/&gt;"),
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

function showError(msg) {
  els.shareError.textContent = msg;
  els.shareError.classList.remove("hidden");
}

/* ------------------------------------------------------------ theme */
function applyTheme(theme) {
  const dark = theme === "dark";
  document.documentElement.classList.toggle("dark", dark);
  els.iconSun.classList.toggle("hidden", dark);
  els.iconMoon.classList.toggle("hidden", !dark);
}

els.themeToggle.addEventListener("click", () => {
  const dark = document.documentElement.classList.contains("dark");
  const next = dark ? "light" : "dark";
  localStorage.setItem("es-theme", next);
  applyTheme(next);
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
  if (share) resetSharePanel();
}

els.tabShare.addEventListener("click", () => setMode("share"));
els.tabOpen.addEventListener("click", () => setMode("open"));

/* ------------------------------------------------------------- share */
let pollTimer = null;
let tickTimer = null;
let shareState = null; // { code, expiresAtLocal }

function clearTimers() {
  clearInterval(pollTimer);
  clearInterval(tickTimer);
  pollTimer = tickTimer = null;
}

function resetSharePanel() {
  clearTimers();
  shareState = null;
  els.fileInput.value = "";
  els.dropzoneWrap.classList.remove("hidden");
  els.shareUploaded.classList.add("hidden");
  els.shareCodeBlock.classList.add("hidden");
  els.shareReceived.classList.add("hidden");
  els.shareError.classList.add("hidden");
  els.copyLabel.textContent = "Copy";
  els.copyIcon.innerHTML =
    '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>';
}

function startSharing(file) {
  clearTimers();
  els.dropzoneWrap.classList.add("hidden");
  els.shareUploaded.classList.remove("hidden");
  els.shareCodeBlock.classList.add("hidden");
  els.shareReceived.classList.add("hidden");
  els.shareError.classList.add("hidden");

  els.shareFileIcon.innerHTML = ICONS[iconForFilename(file.name)];
  els.shareFileName.textContent = file.name;
  els.shareFileSize.textContent = formatBytes(file.size);

  const body = new FormData();
  body.append("file", file);

  fetch("/api/share", { method: "POST", body })
    .then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "upload failed");
      shareState = { code: data.code, expiresAtLocal: Date.now() + data.ttl_seconds * 1000 };
      els.shareCode.textContent = data.code;
      els.shareCodeBlock.classList.remove("hidden");
      startTimers();
    })
    .catch((err) => {
      resetSharePanel();
      showError(err.message === "upload failed" ? "Upload failed. Please try again." : err.message);
    });
}

function startTimers() {
  // 1s countdown tick
  tickTimer = setInterval(() => {
    if (!shareState) return;
    const remaining = shareState.expiresAtLocal - Date.now();
    if (remaining <= 0) {
      els.shareCountdown.textContent = "This code has expired — the file was erased.";
      els.shareStatusPill.innerHTML = "Expired";
      els.shareStatusPill.classList.remove("text-accent", "bg-accent-soft");
      els.shareStatusPill.classList.add("text-muted");
      clearTimers();
      return;
    }
    els.shareCountdown.textContent = `Auto-erase in ${formatCountdown(remaining)} — one-time code.`;
  }, 1000);

  // 5s poll: did the receiver take the file?
  pollTimer = setInterval(async () => {
    if (!shareState) return;
    const res = await fetch(`/api/open/${encodeURIComponent(shareState.code)}`);
    if (!res.ok && Date.now() < shareState.expiresAtLocal) {
      // 404 before expiry ⇒ receiver downloaded it ⇒ it was erased
      els.shareCodeBlock.classList.add("hidden");
      els.shareReceived.classList.remove("hidden");
      clearTimers();
    }
  }, 5000);
}

els.fileInput.addEventListener("change", () => {
  const file = els.fileInput.files[0];
  if (!file) return;
  if (file.size > MAX_BYTES) {
    showError(`File is too large. The limit is 20 MB.`);
    els.fileInput.value = "";
    return;
  }
  startSharing(file);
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
  const file = e.dataTransfer.files[0];
  if (!file) return;
  if (file.size > MAX_BYTES) {
    showError(`File is too large. The limit is 20 MB.`);
    return;
  }
  startSharing(file);
});
// Don't let the browser open a dropped file on the page.
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());

// Copy
els.copyBtn.addEventListener("click", async () => {
  if (!shareState) return;
  try {
    await navigator.clipboard.writeText(shareState.code);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = shareState.code;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  els.copyLabel.textContent = "Copied";
  els.copyIcon.innerHTML = '<path d="m5 13 4 4L19 7"/>';
  toast("Code copied to clipboard");
  setTimeout(() => {
    els.copyLabel.textContent = "Copy";
    els.copyIcon.innerHTML =
      '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>';
  }, 2000);
});

els.shareReset.addEventListener("click", resetSharePanel);
els.shareReset2.addEventListener("click", resetSharePanel);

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

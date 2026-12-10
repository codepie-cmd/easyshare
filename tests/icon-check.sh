#!/usr/bin/env bash
# Verify each file-type icon renders in the Open panel (clean, one reload per file).
cd /home/debasrich8/projects/easyshare
PW="npx --no-install playwright cli"

for f in tests/fixtures/data.zip tests/fixtures/report.pdf tests/fixtures/app.js tests/fixtures/sheet.xlsx tests/fixtures/doc.docx; do
  base=$(basename "$f")
  $PW reload >/dev/null 2>&1
  sleep 0.4
  $PW click "#dropzone" >/dev/null 2>&1
  $PW upload "$f" >/dev/null 2>&1
  # wait for the 10-char code to appear on the share panel
  code=""
  for i in $(seq 1 25); do
    code=$($PW --raw eval "document.querySelector('#share-code').textContent" 2>/dev/null | grep -vE 'npm notice' | tr -d '"')
    [ ${#code} -eq 10 ] && break
    sleep 0.3
  done
  $PW click "#tab-open" >/dev/null 2>&1
  $PW fill "#code-input" "$code" >/dev/null 2>&1
  $PW click "#open-form button[type=submit]" >/dev/null 2>&1
  r=""
  for i in $(seq 1 25); do
    r=$($PW --raw eval "document.querySelector('#open-file-name').textContent" 2>/dev/null | grep -vE 'npm notice' | tr -d '"')
    [ "$r" = "$base" ] && break
    sleep 0.3
  done
  icon=$($PW --raw eval "(() => { const s = document.querySelector('#open-file-icon svg'); const l = s && s.querySelector('text'); if (l) return 'label:' + l.textContent; if (s && s.querySelector('circle')) return 'image'; const p = s ? s.querySelectorAll('path,rect').length : 0; return 'glyph(' + p + ' shapes)'; })()" 2>/dev/null | grep -vE 'npm notice' | tr -d '"')
  echo "$base => code=$code shown=$r icon=$icon"
  $PW click "#download-btn" >/dev/null 2>&1   # erase from server
  sleep 0.3
done
echo DONE

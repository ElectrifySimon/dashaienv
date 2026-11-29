#!/usr/bin/env bash
# Build the gated single-file page: gated/index.html, encrypted with Staticrypt.
set -euo pipefail
cd "$(dirname "$0")"

python3 build.py
node scripts/check_model.mjs

rm -rf gated
mkdir -p gated/vendor
cp build/index.html gated/index.html
cp vendor/echarts.min.js gated/vendor/

npx --yes staticrypt@3.5.4 gated/index.html \
  --password "compute" \
  --directory gated \
  --remember 0 \
  --short \
  --template-title "DashAI" \
  --template-instructions "Passphrase required" \
  --template-button "Open" \
  --template-color-primary "#e2673a" \
  --template-color-secondary "#0c0b0a"

# The gate shell ignores the page theme and draws a 19px checkbox.
python3 - <<'PY'
import pathlib
p = pathlib.Path("gated/index.html")
html = p.read_text()
css = """<style>
html,body{background:#0c0b0a!important;color:#f4efe8!important;color-scheme:dark}
.staticrypt-html,.staticrypt-body{background:#0c0b0a!important}
body,body *{color:#f4efe8}
form input[type=password],form input[type=text]{background:#1e1a15!important;color:#f4efe8!important;
  border:1px solid #332c25!important;border-radius:10px;min-height:44px}
form input[type=checkbox]{width:22px;height:22px;accent-color:#e2673a}
label{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer}
button[type=submit]{min-height:44px;border-radius:10px;font-weight:600}
@media(prefers-color-scheme:light){
  html,body{background:#f5f2ed!important;color:#17130e!important;color-scheme:light}
  .staticrypt-html,.staticrypt-body{background:#f5f2ed!important}
  body,body *{color:#17130e}
  form input[type=password],form input[type=text]{background:#fffdfa!important;color:#17130e!important;border-color:#e0d7ca!important}
}
</style>
"""
if "staticrypt-html" not in html:
    raise SystemExit("gate shell changed, patch aborted")
if css not in html:
    html = html.replace("</head>", css + "</head>", 1)
p.write_text(html)
print("gate css injected")
PY

# Pages serves the repo root.
cp gated/index.html index.html
rsync -a gated/vendor/ vendor/

du -h index.html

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
  --template-button "Unlock" \
  --template-color-primary "#e2673a" \
  --template-color-secondary "#0c0b0a"

# The gate is a separate document: the page's own CSS never reaches it, and the
# stock Staticrypt template is a white card that reads as a different product.
# Fonts are inlined in the encrypted payload, so they are lifted from the build here.
python3 - <<'PY'
import pathlib, re
p = pathlib.Path("gated/index.html")
html = p.read_text()
built = pathlib.Path("build/index.html").read_text()
faces = "\n".join(re.findall(r"@font-face\{[^}]*\}", built))
css = """<style>
%s
:root{--bg:#0c0b0a;--sur:#16130f;--ink:#f4efe8;--ink2:#a39889;--line:#332c25;--acc:#e2673a;--acc-ink:#1a0d07}
html.staticrypt-html,body.staticrypt-body{background:var(--bg)!important;color:var(--ink)!important;color-scheme:dark;
  margin:0;min-height:100vh;font-family:'Roboto',system-ui,-apple-system,sans-serif;
  background-image:radial-gradient(62%% 46%% at 50%% 0%%,rgba(226,103,58,.11),transparent 72%%)!important;background-repeat:no-repeat!important}
body.staticrypt-body{display:flex!important;align-items:center!important;justify-content:center!important;padding:0}
.staticrypt-content,.staticrypt-page,.staticrypt-form{background:transparent!important;border:0!important;box-shadow:none!important;
  max-width:372px!important;width:100%%!important;margin:0!important}
.staticrypt-form{box-sizing:border-box!important;text-align:left!important;padding:34px 30px 30px!important;background:var(--sur)!important;border:1px solid var(--line)!important;
  border-radius:14px!important;box-shadow:0 30px 70px rgba(0,0,0,.6)!important}
.staticrypt-instructions{margin:0 0 22px!important;text-align:left!important;padding:0!important}
.staticrypt-title{font-family:'Roboto',system-ui,sans-serif!important;font-size:32px!important;
  font-weight:600!important;letter-spacing:-.025em!important;color:var(--ink)!important;margin:0 0 6px!important;line-height:1.05!important}
.gate-label{display:block;font-family:'Roboto',system-ui,sans-serif!important;font-size:12px!important;text-transform:none;letter-spacing:0;color:var(--ink2)!important;
  font-weight:600;margin:0 0 7px!important}
.staticrypt-instructions p{color:var(--ink2)!important;font-size:13.5px!important;margin:0!important;line-height:1.5!important}
.staticrypt-hr,.staticrypt-hr2{display:none!important;border:0!important}
.staticrypt-password-container{display:flex!important;align-items:center!important;position:relative!important}
#staticrypt-password{width:100%%!important;box-sizing:border-box!important;min-height:48px!important;padding:0 46px 0 14px!important;
  background:var(--bg)!important;color:var(--ink)!important;border:1px solid var(--line)!important;border-radius:10px!important;
  font-size:15px!important;font-family:inherit!important}
#staticrypt-password:focus{outline:0!important;border-color:#5c4c3f!important;box-shadow:inset 0 0 0 1px rgba(226,103,58,.18)!important}
.staticrypt-content{min-height:100vh!important;display:flex!important;align-items:center!important;justify-content:center!important;width:100%%!important}
.staticrypt-toggle-password-visibility{color:#cfc4b6!important;background:transparent!important;border:0!important;right:12px!important;font-size:17px!important;width:34px!important;height:34px!important}
.staticrypt-remember,#staticrypt-remember-label{display:none!important}
input.staticrypt-decrypt-button,#staticrypt-form input[type=submit]{width:100%%!important;margin:14px 0 0!important;min-height:48px!important;
  background:var(--acc)!important;color:var(--acc-ink)!important;border:0!important;border-radius:10px!important;font-size:14px!important;
  font-weight:650!important;letter-spacing:.01em!important;font-family:inherit!important;cursor:pointer;text-transform:none!important}
input.staticrypt-decrypt-button:hover{background:#ef7549!important}
.staticrypt-spinner{border-top-color:var(--acc)!important}
#staticrypt_error,#staticrypt-error{color:#f0906b!important}
@media(prefers-color-scheme:light){
  :root{--bg:#f5f2ed;--sur:#fffdfa;--ink:#17130e;--ink2:#5d5449;--line:#e0d7ca}
  html.staticrypt-html,body.staticrypt-body{background:var(--bg)!important;color:var(--ink)!important;color-scheme:light;
    background-image:radial-gradient(62%% 46%% at 50%% 0%%,rgba(226,103,58,.09),transparent 72%%)!important}
  #staticrypt-password{background:#f8f5ef!important}
  input.staticrypt-decrypt-button{color:#fff!important}
  .staticrypt-form{box-shadow:0 24px 50px rgba(40,30,20,.16)!important}
}
</style>
""" % faces
if "staticrypt-html" not in html:
    raise SystemExit("gate shell changed, patch aborted")
if "staticrypt-toggle-password-visibility{color" not in html:
    html = html.replace("</head>", css + "</head>", 1)
js = """<script>(function(){var i=document.getElementById('staticrypt-password');
if(i){i.removeAttribute('placeholder');i.setAttribute('aria-label','Passphrase');
var lab=document.createElement('label');lab.className='gate-label';lab.htmlFor='staticrypt-password';lab.textContent='Passphrase';
i.parentNode.parentNode.insertBefore(lab,i.parentNode);
var t=document.querySelector('.staticrypt-toggle-password-visibility'); if(t){t.setAttribute('aria-label','Show passphrase'); t.style.color='#a39889';}}})();</script>"""
if "Show passphrase" not in html:
    html = html.replace("</body>", js + "</body>", 1)
p.write_text(html)
print("gate css injected")
PY

# Pages serves the repo root.
cp gated/index.html index.html
rsync -a gated/vendor/ vendor/

du -h index.html

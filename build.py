#!/usr/bin/env python3
"""Inline the data, the calculator and the application into one HTML file."""
import datetime
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
data = json.loads((ROOT / "data" / "dashaienv.json").read_text())
data["meta"]["built"] = datetime.date.today().strftime("%d %B %Y").lstrip("0")

compact = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
model = (ROOT / "src" / "model.js").read_text()
app = (ROOT / "src" / "app.js").read_text()
html = (ROOT / "index.tpl.html").read_text()

for token, payload in (
    ("/*__DATA__*/", "window.DASHAI_DATA=" + compact(data) + ";"),
    ("/*__MODEL__*/", model),
    ("/*__APP__*/", app),
):
    if token not in html:
        raise SystemExit(f"template placeholder {token} missing")
    html = html.replace(token, payload)

if "/*__" in html:
    raise SystemExit("template placeholder left unfilled")
if len(data["clusters"]) != 192:
    raise SystemExit(f"cluster count {len(data['clusters'])} is not 192")
for need in ("'c-fan'", "'c-wall'", "'c-ladder'", "'c-epath'"):
    if need not in app:
        raise SystemExit("panel missing from app: " + need)
panel_count = app.count("{ id: 'c-")
if panel_count < 30:
    raise SystemExit("panel count low: %d" % panel_count)

build = ROOT / "build"
build.mkdir(exist_ok=True)
(build / "index.html").write_text(html)
print(f"build/index.html {len(html):,} bytes, {len(data['clusters'])} clusters, "
      f"{len(data['inference'])} archetypes, {len(data['scenarios'])} scenarios")

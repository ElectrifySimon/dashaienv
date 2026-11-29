#!/usr/bin/env python3
"""QA sweep for DashAI. Visits every view, counts what rendered, checks overflow
and interactivity, and writes screenshots.

Usage: python3 scripts/qa.py <url> [outdir]
Exits 1 when a check fails.
"""
import json
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099/build/index.html"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/tmp/dashai"
VIEWS = ["overview", "explorer", "portfolio", "usecases", "footprint", "sensitivity", "benchmarks", "method"]

PROBE = """() => ({
  vw: innerWidth,
  kpis: document.querySelectorAll('#kpis .kpi').length,
  tabs: document.querySelectorAll('.tab').length,
  canvases: document.querySelectorAll('canvas').length,
  charts: Object.keys(window.CHARTS||{}).length,
  scrollH: document.documentElement.scrollHeight,
  overflow: document.documentElement.scrollWidth - innerWidth,
  title: document.title
})"""


def main():
    msgs, fail, report = [], [], {"views": {}}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome-stable",
                              args=["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader"])
        pg = b.new_page(viewport={"width": 1440, "height": 1100}, device_scale_factor=1)
        pg.on("console", lambda m: msgs.append(f"{m.type}: {m.text}"[:400]) if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: msgs.append(f"pageerror: {e}"[:400]))
        pg.goto(URL, wait_until="load", timeout=45000)
        pg.wait_for_timeout(2200)
        report["page"] = pg.evaluate(PROBE)

        for v in VIEWS:
            pg.click(f"#tab-{v}")
            pg.wait_for_timeout(750)
            info = pg.evaluate("""(v) => {
              const el = document.getElementById('v-'+v);
              const canv = el.querySelectorAll('canvas').length;
              const empties = [...el.querySelectorAll('.plot')].filter(d => !d.querySelector('canvas')).length;
              const rows = el.querySelectorAll('tbody tr').length;
              const table = !!el.querySelector('table');
              const overflow = el.scrollWidth - el.clientWidth;
              return {canvases: canv, emptyPlots: empties, rows, table, overflow, height: el.getBoundingClientRect().height};
            }""", v)
            report["views"][v] = info
            if info["canvases"] < 2:
                fail.append(f"{v}: only {info['canvases']} canvases")
            if info["emptyPlots"]:
                fail.append(f"{v}: {info['emptyPlots']} plots with no canvas")
            if not info["table"]:
                fail.append(f"{v}: no table")
            if info["overflow"] > 2:
                fail.append(f"{v}: horizontal overflow {info['overflow']}px")

        # interactivity: default preset, then move the agent slider
        pg.click("#tab-explorer")
        pg.wait_for_timeout(600)
        before = pg.evaluate("() => window.DASHAI_MODEL.compute(Object.assign({}, window.DASHAI_MODEL.defaults, {agent:45})).energy")
        pg.eval_on_selector("#in-agent", "el => { el.value = 65; el.dispatchEvent(new Event('input',{bubbles:true})); }")
        pg.wait_for_timeout(500)
        after = pg.evaluate("() => window.DASHAI_MODEL.compute({gen:40,agent:65,size:0,tokens:0,hw:4.4,pue:1.15,grid:0.41}).energy")
        report["interactive"] = {"before": round(before, 1), "after": round(after, 1)}
        if abs(after - before) < 50:
            fail.append("slider did not change the output")
        badge = pg.eval_on_selector("#srcbadge", "el => el.textContent")
        report["badge"] = badge
        if badge.strip().lower() != "interpolated":
            fail.append(f"badge did not flip to interpolated: {badge}")

        # preset restores a published match
        pg.click('[data-preset="high"]')
        pg.wait_for_timeout(500)
        report["preset_badge"] = pg.eval_on_selector("#srcbadge", "el => el.textContent")
        if report["preset_badge"].strip().lower() != "matches paper":
            fail.append(f"preset badge wrong: {report['preset_badge']}")

        pg.screenshot(path=f"{OUT}-1440-explorer.png", full_page=True)
        pg.click("#tab-overview")
        pg.wait_for_timeout(600)
        pg.screenshot(path=f"{OUT}-1440-overview.png", full_page=True)

        # phone
        pg.set_viewport_size({"width": 390, "height": 844})
        pg.wait_for_timeout(700)
        m = pg.evaluate("""() => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
          tabs: document.querySelectorAll('.tab').length,
          kpis: document.querySelectorAll('#kpis .kpi').length
        })""")
        report["phone"] = m
        if m["overflow"] > 2:
            fail.append(f"phone overflow {m['overflow']}px")
        pg.screenshot(path=f"{OUT}-390-overview.png", full_page=True)
        pg.click("#tab-usecases")
        pg.wait_for_timeout(700)
        pg.screenshot(path=f"{OUT}-390-usecases.png", full_page=True)
        b.close()

    report["console"] = msgs[:12]
    report["fail"] = fail
    print(json.dumps(report, indent=1))
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())

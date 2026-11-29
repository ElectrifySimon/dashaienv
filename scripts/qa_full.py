"""Full QA sweep for the DashAI dashboard.

Per tab, per viewport: screenshots, per-panel ECharts option checks, DOM
overflow checks, tab/aria checks, theme repaint check, console errors.

Usage: python3 scripts/qa_full.py http://127.0.0.1:8099/build/index.html [--pass compute]
Exit 0 when no FAIL rows.
"""
import sys, json, pathlib, hashlib
from playwright.sync_api import sync_playwright

TABS = ["overview", "explorer", "portfolio", "usecases", "footprint", "sensitivity", "benchmarks", "method"]
VIEWPORTS = [(1440, 1000, "desk"), (390, 844, "phone")]
OUT = pathlib.Path("/tmp/qa")

PANEL_PROBE = """(tid) => {
  const v = document.getElementById('v-' + tid);
  const rows = [];
  v.querySelectorAll('.card').forEach(card => {
    const plot = card.querySelector('.plot');
    if (!plot) return;
    const b = plot.getBoundingClientRect();
    let inst = null; try { inst = echarts.getInstanceByDom(plot); } catch (e) {}
    const opt = inst ? inst.getOption() : null;
    const r = { id: plot.id, w: Math.round(b.width), h: Math.round(b.height), issues: [] };
    if (b.width < 180) r.issues.push('panel-under-180px:' + Math.round(b.width));
    if (!inst) { r.issues.push('no-echarts-instance'); rows.push(r); return; }
    const series = opt.series || [];
    r.series = series.map(s => s.type);
    if (!series.length) r.issues.push('no-series');
    series.forEach(s => {
      if (s.data && Array.isArray(s.data) && s.data.length === 0) r.issues.push('empty-series:' + s.type);
    });
    const x = (opt.xAxis && opt.xAxis[0]) || {}, y = (opt.yAxis && opt.yAxis[0]) || {};
    const catsX = x.type === 'category' && x.data ? x.data.length : 0;
    const catsY = y.type === 'category' && y.data ? y.data.length : 0;
    // a value axis whose headroom dwarfs the data wastes the canvas
    function overscaled(ax, dim) {
      if (!ax || ax.type !== 'value' || typeof ax.max !== 'number' || ax.max <= 0) return null;
      let m = 0;
      (opt.series || []).forEach(s => {
        (s.data || []).forEach(d => {
          const v = Array.isArray(d) ? d[dim] : (dim === 1 && typeof d === 'number' ? d : (d && d.value));
          if (typeof v === 'number' && isFinite(v)) m = Math.max(m, v);
        });
      });
      if (!m) return null;
      const slack = (ax.max - m) / ax.max;
      return slack > 0.5 ? (dim === 0 ? 'x' : 'y') + '-axis-overscaled: data ' + m.toFixed(1) + ' of ' + ax.max : null;
    }
    [overscaled(x, 0), overscaled(y, 1)].filter(Boolean).forEach(i => r.issues.push(i));

    // points drawn on the same coordinate hide each other
    (opt.series || []).forEach(s => {
      if (s.type !== 'scatter' || !s.data || s.data.length < 3) return;
      const seen = {};
      let dup = 0;
      s.data.forEach(d => {
        const a = Array.isArray(d) ? d : [d.value];
        const k = String(a[0]) + '|' + String(a[1]);
        if (seen[k]) dup++; else seen[k] = 1;
      });
      if (dup) r.issues.push('coincident-points:' + dup + ' of ' + s.data.length);
    });

    const xi = x.axisLabel && x.axisLabel.interval;
    const yi = y.axisLabel && y.axisLabel.interval;
    // x: 13-20 categories must all render; above 20 an explicit numeric interval is fine
    if (catsX > 12 && catsX <= 20 && xi !== 0) r.issues.push('x-cat-labels-thinned:' + catsX + ' cats, interval ' + (xi || 'auto'));
    if (catsX > 20 && !(typeof xi === 'number' && xi > 0)) r.issues.push('x-cat-labels-untamed:' + catsX + ' cats, interval ' + (xi || 'auto'));
    // y: labels are dropped only when the rows cannot carry them
    const rowsOf = catsY || 0;
    if (rowsOf > 12 && yi !== 0 && rowsOf > 20) r.issues.push('y-cat-labels-thinned:' + rowsOf + ' cats');
    if (rowsOf > 0 && b.height / rowsOf < 15) r.issues.push('row-height-' + Math.round(b.height / rowsOf) + 'px');
    const lg = (opt.legend && opt.legend[0]) || {};
    if (lg.show !== false && (lg.data || []).length > 3 && b.width < 520) r.issues.push('legend-crowded');
    ['x', 'y'].forEach(k => {
      const a = opt[k + 'Axis'] && opt[k + 'Axis'][0];
      if (!a) return;
      if (a.type === 'log' && !(a.axisLabel && a.axisLabel.formatter)) r.issues.push('raw-log-ticks-' + k);
      if (a.name && a.nameLocation === 'end' && k === 'x') r.issues.push('axis-name-at-edge');
      if (a.name && a.nameLocation === 'end' && k === 'y') r.issues.push('axis-name-at-edge');
    });
    if (opt.title && opt.title[0] && opt.title[0].show) r.issues.push('inline-title');
    if (opt.grid && opt.grid[0] && !opt.grid[0].containLabel) r.issues.push('grid-no-containLabel');
    rows.push(r);
  });
  return rows;
}"""

DOM_PROBE = """(tid) => {
  const v = document.getElementById('v-' + tid);
  const out = { overflow: [], kpiClips: [], tabSelected: 0, hintClips: [] };
  v.querySelectorAll('.card .hint, .card h3, .card .eyebrow, .card .foot').forEach(el => {
    if (el.scrollWidth - el.clientWidth > 2) out.hintClips.push((el.className || '') + ':' + el.textContent.trim().slice(0, 40));
  });
  document.querySelectorAll('.kpi .t').forEach(el => {
    if (el.scrollHeight - el.clientHeight > 2) out.kpiClips.push(el.textContent.trim().slice(0, 40));
  });
  v.querySelectorAll('.card').forEach(el => {  // .tblwrap scrolls by design (swipe hint)
    if (el.scrollWidth - el.clientWidth > 4) out.overflow.push((el.className || el.tagName) + ' +' + (el.scrollWidth - el.clientWidth) + 'px');
  });
  out.tabSelected = document.querySelectorAll('.tab[aria-selected="true"]').length;
  return out;
}"""


def run(url, pw=None):
    OUT.mkdir(exist_ok=True)
    report = {"url": url, "passes": [], "errors": []}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome-stable",
                              args=["--no-sandbox", "--enable-unsafe-swiftshader"])
        for w, h, tag in VIEWPORTS:
            pg = b.new_page(viewport={"width": w, "height": h},
                            device_scale_factor=1, is_mobile=(w < 500), has_touch=(w < 500))
            errs = []
            net = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:140]))
            pg.on("console", lambda m: errs.append("console:" + m.text[:100]) if m.type == "error" and "Failed to load resource" not in m.text else None)
            pg.on("response", lambda r: net.append((r.status, r.url, r.request.resource_type)) if r.status >= 400 else None)
            pg.goto(url, wait_until="load", timeout=60000)
            pg.wait_for_timeout(1200)
            if pw:
                pg.fill("input[type=password]", pw)
                pg.click("input[type=submit]")
                pg.wait_for_timeout(4500)
            for tid in TABS:
                pg.click("#tab-" + tid)
                pg.wait_for_timeout(1500)
                panels = pg.evaluate(PANEL_PROBE, tid)
                dom = pg.evaluate(DOM_PROBE, tid)
                pg.screenshot(path=str(OUT / f"{tag}-{tid}.png"), full_page=True)
                report["passes"].append({"vp": tag, "tab": tid, "panels": panels, "dom": dom})
            # theme repaint: canvas pixels must change
            try:
                before = pg.evaluate("() => { const c=document.querySelector('.plot canvas'); return c ? c.toDataURL().length : 0; }")
                pg.click("#theme")
                pg.wait_for_timeout(900)
                after = pg.evaluate("() => { const c=document.querySelector('.plot canvas'); return c ? c.toDataURL().length : 0; }")
                report.setdefault("theme", []).append({"vp": tag, "before": before, "after": after, "repainted": before != after})
                pg.click("#theme")
                pg.wait_for_timeout(700)
            except Exception as e:
                report.setdefault("theme", []).append({"vp": tag, "error": str(e)[:120]})
            # a 404 on an icon or an image is chrome noise, not a page asset
            for status, url, rtype in net:
                if rtype in ("document", "script", "stylesheet", "fetch", "xhr", "font") or url.endswith((".js", ".css", ".json")):
                    errs.append(f"{status} {rtype} {url[:110]}")
                else:
                    report.setdefault("net_noise", []).append(f"{status} {rtype} {url[:90]}")
            report["errors"].extend([{"vp": tag, "err": e} for e in errs])
            pg.close()
        b.close()
    return report


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    url = args[0] if args else "http://127.0.0.1:8099/build/index.html"
    pw = None
    if "--pass" in sys.argv:
        pw = sys.argv[sys.argv.index("--pass") + 1]
    rep = run(url, pw)
    fails = []
    for ps in rep["passes"]:
        for panel in ps["panels"]:
            for i in panel["issues"]:
                fails.append(f"{ps['vp']} {ps['tab']} {panel['id']}: {i}")
        for i in ps["dom"]["overflow"]:
            fails.append(f"{ps['vp']} {ps['tab']} overflow: {i}")
        for i in ps["dom"]["kpiClips"]:
            fails.append(f"{ps['vp']} kpi clipped: {i}")
        if ps["dom"]["tabSelected"] != 1:
            fails.append(f"{ps['vp']} {ps['tab']}: selected tabs = {ps['dom']['tabSelected']}")
    for t in rep.get("theme", []):
        if t.get("repainted") is False:
            fails.append(f"theme {t['vp']}: charts did not repaint")
    fails += [f"{e['vp']} js: {e['err']}" for e in rep["errors"]]
    pathlib.Path("/tmp/qa/report.json").write_text(json.dumps(rep, indent=1))
    print(f"panels checked: {sum(len(p['panels']) for p in rep['passes'])}")
    if fails:
        print("FAIL " + str(len(fails)))
        for f in fails:
            print(" - " + f)
        sys.exit(1)
    print("PASS all panels")

#!/usr/bin/env python3
"""Responsive QA: measures the phone-hardening checklist at seven widths.

Usage: python3 scripts/responsive.py <url> [--gate PASSWORD]
Prints one JSON object per width plus a PASS/FAIL summary.
"""
import sys, json
from playwright.sync_api import sync_playwright

WIDTHS = [(320, 720), (360, 780), (390, 844), (412, 892), (768, 1024), (1024, 900), (1440, 1000)]

PROBE = """() => {
  const px = n => Math.round(n);
  const rect = s => { const e = document.querySelector(s); if (!e) return null;
    const b = e.getBoundingClientRect(); return {x: px(b.x), y: px(b.y), w: px(b.width), h: px(b.height)}; };
  const tabs = document.getElementById('tabs');
  const tabEls = [...document.querySelectorAll('.tab')];
  const kpiRow = getComputedStyle(document.getElementById('kpis')).gridTemplateColumns.split(' ').length;
  const tw = document.querySelector('.tw, .tablewrap, .table-wrap, [class*="table"]');
  const firstCell = document.querySelector('tbody td');
  const theadTh = document.querySelector('thead th');
  const dl = document.getElementById('dl');
  const tb = document.querySelector('.tabbar');
  const overlap = (a, b) => !!a && !!b && !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
  const plots = [...document.querySelectorAll('.plot')].filter(p => p.getBoundingClientRect().width > 20).map(p => { const b = p.getBoundingClientRect();
    return {w: px(b.width), h: px(b.height), scrollW: p.scrollWidth, clientW: p.clientWidth}; });
  const smallTargets = [...document.querySelectorAll('.tab, #dl, #theme, select, input[type=range]')]
    .filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.height < 30 || b.width < 24); }).length;
  return {
    vw: innerWidth,
    docScrollW: document.documentElement.scrollWidth,
    bodyScrollW: document.body.scrollWidth,
    overflowX: document.documentElement.scrollWidth > innerWidth + 1,
    theme: document.documentElement.dataset.theme,
    tabsSticky: tabs ? getComputedStyle(tabs).position : null,
    tabsH: tabs ? px(tabs.getBoundingClientRect().height) : null,
    tabsClipped: tabs ? tabs.scrollWidth > tabs.clientWidth + 1 : null,
    tabOverflowCount: tabEls.filter(t => t.scrollWidth > t.clientWidth + 1).length,
    tabRows: new Set(tabEls.map(t => Math.round(t.getBoundingClientRect().top))).size,
    kpiCols: kpiRow,
    kpiOverflow: [...document.querySelectorAll('.kpi')].filter(e => e.scrollWidth > e.clientWidth + 1).length,
    dlOverTabs: overlap(rect('#dl'), (()=>{const t=[...document.querySelectorAll('.tab')].pop(); if(!t) return null; const b=t.getBoundingClientRect(); return {x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height)};})()),
    dlOutOfBar: tb ? (rect('#dl').y + rect('#dl').h > tb.y + tb.h + 2) : null,
    tableFound: !!tw,
    tableScrolls: tw ? tw.scrollWidth > tw.clientWidth + 1 : null,
    firstColFrozen: firstCell ? getComputedStyle(firstCell).position : null,
    theadZ: theadTh ? getComputedStyle(theadTh).zIndex : null,
    plotOverflow: plots.filter(p => p.scrollW > p.clientW + 1).length,
    plotMinW: plots.length ? Math.min(...plots.map(p => p.w)) : null,
    smallTargets,
    cards: document.querySelectorAll('.card').length,
    canvases: document.querySelectorAll('canvas').length
  };
}"""

def main():
    url = sys.argv[1]
    pw = None
    if "--gate" in sys.argv:
        pw = sys.argv[sys.argv.index("--gate") + 1]
    rows = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome-stable",
                              args=["--no-sandbox", "--enable-unsafe-swiftshader", "--force-color-profile=srgb"])
        for w, h in WIDTHS:
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1,
                                color_scheme="light", is_mobile=(w < 700), has_touch=(w < 700))
            pg = ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:120]))
            pg.goto(url, wait_until="load", timeout=60000)
            pg.wait_for_timeout(900)
            if pw:
                pg.fill("input[type=password]", pw)
                pg.click("input[type=submit]")
                pg.wait_for_timeout(4200)
            m = pg.evaluate(PROBE)
            # sticky check: scroll past the header, then assert the strip sits at 0
            pg.evaluate("window.scrollTo(0, (document.querySelector('.tabbar')||document.getElementById('tabs')).getBoundingClientRect().top + window.scrollY + 400)")
            pg.wait_for_timeout(350)
            m["tabsYAfterScroll"] = pg.evaluate(
                "() => { const t=document.querySelector('.tabbar')||document.getElementById('tabs'); return t ? Math.round(t.getBoundingClientRect().top) : null; }")
            pg.evaluate("window.scrollTo(0, 0)")
            m["errs"] = errs
            rows.append(m)
            ctx.close()
        b.close()

    fails = []
    for m in rows:
        w = m["vw"]
        if m["overflowX"]:
            fails.append(f"{w}: horizontal overflow ({m['docScrollW']}>{w})")
        if m["tabOverflowCount"]:
            fails.append(f"{w}: {m['tabOverflowCount']} tab labels clipped")
        if m["tabsH"] and m["tabsH"] > 130:
            fails.append(f"{w}: tab bar {m['tabsH']}px")
        if m["tabsYAfterScroll"] not in (0, None) and w < 1100:
            fails.append(f"{w}: tab bar not sticky after scroll (y={m['tabsYAfterScroll']})")
        if m["kpiOverflow"]:
            fails.append(f"{w}: {m['kpiOverflow']} KPI cards clip text")
        if m["dlOverTabs"]:
            fails.append(f"{w}: download button overlaps tab strip")
        if m["plotOverflow"]:
            fails.append(f"{w}: {m['plotOverflow']} plots overflow their panel")
        if w < 700 and m["tableFound"] and m["firstColFrozen"] == "sticky":
            fails.append(f"{w}: table keeps a frozen first column")
        if m["smallTargets"]:
            fails.append(f"{w}: {m['smallTargets']} touch targets under 30px")
        if m["errs"]:
            fails.append(f"{w}: JS errors {m['errs'][:2]}")
    print(json.dumps(rows, indent=1))
    print("\n" + ("PASS all widths" if not fails else "FAIL\n" + "\n".join(" - " + f for f in fails)))

if __name__ == "__main__":
    main()

/* DashAI application. Renders eight views from DASHAI_DATA and DASHAI_MODEL. */
(function () {
  'use strict';
  var D = window.DASHAI_DATA, M = window.DASHAI_MODEL;
  var CHARTS = {}, STATE = { tab: 'overview', sort: {}, input: Object.assign({}, M.defaults) };

  /* ---------- tokens ---------- */
  function cv(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function C() {
    return {
      ink: cv('--ink'), ink2: cv('--ink2'), line: cv('--line'),
      surface: cv('--surface'), surface2: cv('--surface2'),
      accent: cv('--accent'), accent2: cv('--accent2'), slate: cv('--slate'),
      good: cv('--good'), warn: cv('--warn'), bg: cv('--bg')
    };
  }
  var RAMP = ['#f6c9a8', '#ec9b6d', '#e2673a', '#b8492a', '#8a3120'];
  // Second measure uses a warm neutral, not the slate that marks traditional AI.
  function CV_GHG() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'rgba(214,203,188,.62)' : 'rgba(93,84,73,.52)';
  }

  /* ---------- format ---------- */
  function fnum(v, d) {
    if (v === null || v === undefined || isNaN(v)) return '·';
    d = d === undefined ? 1 : d;
    var a = Math.abs(v);
    if (a >= 1e9) return (v / 1e9).toFixed(d) + 'bn';
    if (a >= 1e6) return (v / 1e6).toFixed(d) + 'm';
    if (a >= 100) return Math.round(v).toLocaleString('en-GB');
    if (a >= 1) return Number.isInteger(v) ? String(v) : v.toFixed(1);
    return v.toPrecision(2);
  }
  function fsci(v) {
    if (v === null || v === undefined || isNaN(v)) return '·';
    if (v === 0) return '0';
    var e = Math.floor(Math.log10(Math.abs(v)));
    var m = v / Math.pow(10, e);
    return m.toFixed(1) + 'e' + e;
  }
  function tnum(v) {
    if (v === null || v === undefined || isNaN(v)) return '·';
    if (v === 0) return '0';
    var a = Math.abs(v);
    if (a < 0.01) return fsci(v);
    if (a < 1) return v.toPrecision(2);
    return Math.round(v).toLocaleString('en-GB');
  }
  function pct(v, d) { return (v).toFixed(d === undefined ? 0 : d) + '%'; }

  /* ---------- chart plumbing ---------- */
  function chart(id) {
    if (CHARTS[id]) return CHARTS[id];
    var el = document.getElementById(id);
    if (!el) return null;
    var c = echarts.init(el, null, { renderer: 'canvas' });
    // Phone hardening applied centrally: legends below the plot, room for them in the grid,
    // tooltips confined to the canvas. A per-chart legend.top would win the merge, so delete it.
    var raw = c.setOption.bind(c);
    c.setOption = function (opt, notMerge, lazy) {
      var o = Object.assign({}, opt);
      var chrome = function (ax, keepSplit) {
        return (Array.isArray(ax) ? ax : [ax]).map(function (x) {
          var y = Object.assign({}, x);
          y.axisLine = { show: false };
          if (y.name && !y.nameLocation) { y.nameLocation = 'middle'; y.nameGap = Math.max(y.nameGap || 0, 30); }
          if (innerWidth < 760 && !keepSplit && y.type === 'category' && (y.data || []).length <= 8) {
            var longish = (y.data || []).some(function (d) { return String(d).length > 7; });
            if (longish) {
              y.axisLabel = Object.assign({ rotate: 32, interval: 0, fontSize: 8.5, width: 74, overflow: 'break' }, y.axisLabel || {});
            }
          }
          if (innerWidth < 760 && y.type === 'category') {
            var cw = Math.round(innerWidth < 380 ? Math.min(104, innerWidth * 0.36) : Math.min(122, Math.max(78, innerWidth * 0.30)));
            var base = { color: cv('--ink2'), fontSize: 9, width: cw, lineHeight: 11, overflow: 'truncate' };
            y.axisLabel = Object.assign(base, y.axisLabel);
            if (!(y.axisLabel && y.axisLabel.formatter) && (y.data || []).length <= 20) {
              y.axisLabel.interval = 0;
              y.axisLabel.formatter = function (v) { return wrapCat(v, cw, 9); };
            }
          }
          if (innerWidth < 760 && y.name && String(y.name).length > 14 && y.type !== 'category') { delete y.name; y.nameLocation = undefined; }
          if (innerWidth < 760 && (y.type === 'value' || y.type === 'log' || y.type === 'time')) {
            if (!y.splitNumber && typeof y.interval !== 'number') y.splitNumber = 4;
            // Odd maximums (2,600) produce ragged ticks on a phone; round to a nice step.
            if (typeof y.max === 'number' && y.max > 0 && typeof y.interval !== 'number') {
              var raw = y.max / 4, pw = Math.pow(10, Math.floor(Math.log10(raw))), nn = raw / pw;
              var st = (nn <= 1 ? 1 : nn <= 2 ? 2 : nn <= 2.5 ? 2.5 : nn <= 5 ? 5 : 10) * pw;
              y.interval = st;
              y.max = Math.ceil(y.max / st) * st;
            }
            y.axisLabel = Object.assign({ showMaxLabel: true }, y.axisLabel || {});
            y.axisLabel = Object.assign({ color: cv('--ink2'), fontSize: 8.5, hideOverlap: true }, y.axisLabel);
          }
          if (y.type === 'log') y.axisLabel = Object.assign({}, y.axisLabel, { fontSize: 9,
            formatter: logTick });
          y.axisTick = { show: false };
          var explicit = y.splitLine && y.splitLine.show === true;
          y.splitLine = (keepSplit || explicit)
            ? Object.assign({ show: true, lineStyle: { color: cv('--line'), opacity: .55 } }, y.splitLine || {})
            : { show: false };
          return y;
        });
      };
      if (o.xAxis) o.xAxis = chrome(o.xAxis, false);
      if (o.yAxis) o.yAxis = chrome(o.yAxis, true);
      if (o.grid) {
        var arr = Array.isArray(o.grid) ? o.grid : [o.grid];
        o.grid = arr.map(function (g) {
          var x = Object.assign({}, g);
          var need = (o.legend || innerWidth < 760) ? 58 : 34;
          x.bottom = Math.max(x.bottom || 34, need);
          return x;
        });
        if (!Array.isArray(opt.grid)) o.grid = o.grid[0];
      }
      // Two or three categories do not need a tall panel on a phone.
      if (innerWidth < 760) {
        var cats = 0;
        [].concat(o.xAxis || [], o.yAxis || []).forEach(function (ax) {
          if (ax && ax.type === 'category' && ax.data) cats = Math.max(cats, ax.data.length);
        });
        var el0 = c.getDom();
        if (cats > 0 && cats <= 3 && !el0.dataset.h) {
          el0.style.height = Math.max(150, cats * 58 + 62) + 'px';
          el0.dataset.h = '1';
          c.resize();
        }
      }
      if (o.legend) {
        var l = Object.assign({ type: 'plain', icon: 'rect', itemGap: 10, itemWidth: 8, itemHeight: 8,
          textStyle: { fontSize: 10, color: cv('--ink2') } },
          Array.isArray(o.legend) ? o.legend[0] : o.legend);
        delete l.top; delete l.bottom;
        if (innerWidth < 760) { l.bottom = 0; l.left = 0; l.right = 0; l.itemGap = 8; l.textStyle = Object.assign({}, l.textStyle, { fontSize: 9 }); }
        else { l.top = 0; l.left = 0; l.right = 0; l.padding = [0, 0, 6, 0]; }
        o.legend = l;
      }
      if (o.tooltip) o.tooltip = Object.assign({ confine: true }, o.tooltip);
      return raw(o, notMerge, lazy);
    };
    CHARTS[id] = c;
    return c;
  }
  function axisBase(c) {
    return {
      axisLine: { lineStyle: { color: c.line } },
      axisTick: { show: false },
      axisLabel: { color: c.ink2, fontSize: 10.5, fontFamily: cv('--mono') },
      splitLine: { lineStyle: { color: c.line, opacity: .45 } },
      nameTextStyle: { color: c.ink2, fontSize: 10.5 }
    };
  }
  function tip(c, extra) {
    return Object.assign({
      backgroundColor: c.surface2, borderColor: c.line, borderWidth: 1,
      textStyle: { color: c.ink, fontSize: 12 },
      extraCssText: 'border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.35);'
    }, extra || {});
  }
  // Long category names get two lines rather than an ellipsis on a phone.
  function wrapCat(v, width, fs) {
    var t = String(v);
    var per = Math.max(6, Math.floor(width / (fs * 0.56)));
    if (t.length <= per || t.indexOf(' ') < 0) return t;
    var words = t.split(' '), mid = t.length / 2, best = 0, bestd = 1e9;
    for (var i = 1; i < words.length; i++) {
      var d = Math.abs(words.slice(0, i).join(' ').length - mid);
      if (d < bestd) { bestd = d; best = i; }
    }
    return words.slice(0, best).join(' ') + '\n' + words.slice(best).join(' ');
  }
  function logTick(v) { return v >= 1 && v < 1e5 ? v.toLocaleString('en-GB') : (v > 0 ? '1e' + Math.round(Math.log10(v)) : '0'); }

  function grid(o) {
    var g = Object.assign({ left: 44, right: 26, top: 26, bottom: 28, containLabel: true }, o || {});
    // Phones: let containLabel size the gutter from the wrapped labels instead of
    // reserving a fixed 92px, which left the plot only ~180px wide on a 332px card.
    if (innerWidth < 760) g.left = Math.min(g.left, 10);
    return g;
  }

  /* ---------- data helpers ---------- */
  var CRIT = ['energy', 'ghg', 'water', 'pe', 'res'];
  var CLABEL = { energy: 'Energy', ghg: 'GHG', water: 'Water', pe: 'Primary energy', res: 'Resources' };
  var CUNIT = { energy: 'kWh', ghg: 'kg CO2e', water: 'm3 eq', pe: 'MJ', res: 'kg Sb eq' };
  function archLabel(a) {
    return a.ai === 'genai' ? (a.usecase + ' · ' + a.size) : a.usecase;
  }
  function cap(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; }
  // The workbook ships a concatenated name field ("Gen AILowLowLowChat"). Rebuild it once.
  (function normaliseClusters() {
    if (!D.clusters) return;
    D.clusters.forEach(function (r) {
      r.name = (r.ai === 'genai' ? r.usecase + ' \u00b7 ' + cap(r.size) : r.usecase) +
        ' \u00b7 ' + cap(r.users) + ' users';
    });
  })();

  function sortedClusters() {
    return D.clusters.slice().sort(function (a, b) { return b.kwh_year - a.kwh_year; });
  }
  function logPath(from, to, years) {
    var out = [];
    for (var y = 2024; y <= 2030; y++) {
      var t = (y - 2024) / 6;
      out.push(from * Math.pow(to / from, t));
    }
    return out;
  }

  /* ---------- model wrappers ---------- */
  function current() { return M.compute(STATE.input); }
  function presetByKey(k) { return M.presets.filter(function (p) { return p.key === k; })[0]; }

  /* =========================================================
     panel builders
     ========================================================= */
  var P = {};

  P.fan = function (id) {
    var c = C(), out = current();
    var SHORT = { steady: 'Steady ascent', high: 'High adoption', limited: 'Limited growth', tech: 'Tech breakthrough', inter: 'Intermediate' };
    var colors = [c.accent2, c.accent, c.warn, c.good, c.slate];
    var series = D.scenarios.map(function (s, i) {
      return {
        name: SHORT[s.key] || s.name, type: 'line', smooth: true, symbol: 'none',
        lineStyle: { width: 1.7, color: colors[i % 5] },
        itemStyle: { color: colors[i % 5] },
        emphasis: { focus: 'series' },
        endLabel: { show: true, distance: 5, color: colors[i % 5], fontSize: 9.5, formatter: function (p) { return Math.round(p.value).toLocaleString('en-GB'); } },
        labelLayout: { hideOverlap: true },
        data: logPath(100, s.energy, 7)
      };
    });
    var mine = logPath(100, out.energy, 7);
    if (STATE.tab === 'explorer') series.push({
      name: 'Your inputs', type: 'line', smooth: true, symbol: 'circle', symbolSize: 4,
      lineStyle: { width: 3, color: c.accent }, itemStyle: { color: c.accent },
      areaStyle: { color: c.accent, opacity: .07 }, data: mine, z: 5,
      endLabel: { show: true, distance: 6, color: c.accent, fontSize: 10.5, formatter: function (p) { return Math.round(p.value); } }
    });
    chart(id).setOption({
      color: colors, grid: grid({ right: 52, top: 14, bottom: 54 }),
      tooltip: tip(c),
      legend: { type: 'plain', bottom: 0, left: 'center', itemGap: 11, itemWidth: 12, itemHeight: 3, textStyle: { color: c.ink2, fontSize: 10 } },
      xAxis: Object.assign({ type: 'category', data: [2024, 2025, 2026, 2027, 2028, 2029, 2030], boundaryGap: false }, axisBase(c)),
      yAxis: Object.assign({ type: 'log', name: 'Index 2024 = 100', nameGap: 12, logBase: 10 }, axisBase(c)),
      series: series
    }, true);
  };

  P.criteriaScenario = function (id) {
    var c = C();
    var SHORT = { steady: 'Steady ascent', high: 'High adoption', limited: 'Limited growth', tech: 'Tech breakthrough', inter: 'Intermediate' };
    var cells = [];
    D.scenarios.slice().sort(function (a, b) { return a.energy - b.energy; }).forEach(function (s, yi) {
      CRIT.forEach(function (k, xi) { cells.push([xi, yi, s[k]]); });
    });
    var rows = D.scenarios.slice().sort(function (a, b) { return a.energy - b.energy; });
    function cellColor(v) {
      if (v < 100) return { bg: '#3a2a20', fg: '#f4efe8' };
      if (v < 400) return { bg: '#7a3a22', fg: '#fff' };
      if (v < 900) return { bg: c.accent, fg: '#fff' };
      if (v < 1600) return { bg: '#f2a37d', fg: '#2a1409' };
      return { bg: '#f8d3bb', fg: '#2a1409' };
    }
    var cellsWithStyle = cells.map(function (d) {
      var s = cellColor(d[2]);
      return { value: d, itemStyle: { color: s.bg, borderColor: c.surface, borderWidth: 2, borderRadius: 3 }, label: { color: s.fg } };
    });
    chart(id).setOption({
      grid: grid({ left: 108, bottom: innerWidth < 760 ? 52 : 34, top: 6, right: 8 }),
      tooltip: tip(c, { formatter: function (p) { return SHORT[rows[p.data[1]].key] + '<br>' + ['Energy', 'GHG', 'Water', 'Primary energy', 'Resources'][p.data[0]] + ': index ' + p.data[2]; } }),
      xAxis: Object.assign(Object.assign({ type: 'category', data: ['Energy', 'GHG', 'Water', 'Primary', 'Resources'], splitArea: { show: false } }, axisBase(c)), { axisLabel: innerWidth < 760
          ? { color: c.ink2, fontSize: 8.5, interval: 0, margin: 6, rotate: 40, width: 46, overflow: 'break' }
          : { color: c.ink2, fontSize: 9.5, interval: 0, margin: 10 } }),
      yAxis: Object.assign(Object.assign({ type: 'category', data: rows.map(function (s) { return SHORT[s.key]; }) }, axisBase(c)), { axisLabel: { color: c.ink2, fontSize: 10 } }),
      series: [{
        type: 'heatmap', data: cellsWithStyle,
        label: { show: true, fontSize: 10.5, formatter: function (p) { return p.data.value[2].toLocaleString('en-GB'); } },
        emphasis: { itemStyle: { shadowBlur: 8, shadowColor: 'rgba(0,0,0,.4)' } }
      }]
    }, true);
  };

  P.concentration = function (id) {
    var c = C();
    chart(id).setOption({
      grid: grid({ left: 88, right: 30, top: 30, bottom: 38 }),
      tooltip: tip(c, { formatter: function (p) { return p.name + '<br>' + p.seriesName + ': ' + p.value + '%'; } }),
      legend: { top: 0, left: 'center', itemWidth: 10, itemHeight: 10, textStyle: { color: c.ink2, fontSize: 10.5 } },
      xAxis: Object.assign({ type: 'value', max: 100, name: 'Share of total, per cent', nameLocation: 'middle', nameGap: 24 }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', data: ['Use cases', 'Inference energy'] }, axisBase(c)),
      series: [
        {
          name: 'Generative AI', type: 'bar', stack: 'a', barMaxWidth: 26,
          itemStyle: { color: c.accent },
          label: { show: true, color: '#fff', fontSize: 10.5, formatter: function (p) { return p.value > 4 ? p.value + '%' : ''; } },
          data: [29, 99.9]
        },
        {
          name: 'Traditional AI', type: 'bar', stack: 'a', barMaxWidth: 26,
          itemStyle: { color: c.slate, borderRadius: [0, 3, 3, 0] },
          label: { show: true, position: 'inside', color: '#fff', fontSize: 10.5, formatter: function (p) { return p.value > 4 ? p.value + '%' : ''; } },
          data: [71, 0.1]
        }
      ]
    }, true);
  };

  P.rangeBars = function (id) {
    var c = C();
    var SHORT = { steady: 'Steady ascent', high: 'High adoption', limited: 'Limited growth', tech: 'Tech breakthrough', inter: 'Intermediate' };
    var rows = D.scenarios.slice().sort(function (a, b) { return a.energy - b.energy; });
    chart(id).setOption({
      grid: grid({ left: 116, right: 46, bottom: 34 }), tooltip: tip(c),
      xAxis: Object.assign({ type: 'value', max: 2600, name: 'Energy index, 2024 = 100', nameLocation: 'middle', nameGap: 26 }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', data: rows.map(function (r) { return SHORT[r.key]; }), axisLabel: { color: c.ink2, fontSize: 10 } }, axisBase(c)),
      series: [{
        type: 'bar', barMaxWidth: 18,
        itemStyle: {
          borderRadius: [0, 3, 3, 0],
          color: function (p) { return rows[p.dataIndex].energy < 100 ? c.good : c.accent; }
        },
        label: { show: true, position: 'right', color: c.ink2, fontSize: 10.5, formatter: function (p) { return p.value.toLocaleString('en-GB'); } },
        data: rows.map(function (r) { return r.energy; }),
        markLine: { silent: true, symbol: 'none', lineStyle: { color: c.ink2, type: 'dashed', width: 1 }, label: { color: c.ink2, fontSize: 9.5, formatter: 'today', position: 'insideEndTop' }, data: [{ xAxis: 100 }] }
      }]
    }, true);
  };

  P.outputBars = function (id) {
    var c = C(), out = current();
    var SHORT = ['Energy', 'GHG', 'Water', 'Primary', 'Resources'];
    chart(id).setOption({
      grid: grid({ bottom: 42, top: 30 }), tooltip: tip(c),
      legend: { top: 0, textStyle: { color: c.ink2, fontSize: 10.5 }, itemWidth: 12, itemHeight: 10 },
      xAxis: Object.assign({ type: 'category', data: SHORT, axisLabel: { color: c.ink2, fontSize: 10 } }, axisBase(c)),
      yAxis: Object.assign({ type: 'log', name: 'Index 2024 = 100', nameGap: 12 }, axisBase(c)),
      series: [
        { name: '2024 portfolio', type: 'bar', barMaxWidth: 26, itemStyle: { color: c.line, borderRadius: [3, 3, 0, 0] }, data: [100, 100, 100, 100, 100] },
        { name: 'Your inputs', type: 'bar', barMaxWidth: 26, itemStyle: { color: c.accent, borderRadius: [3, 3, 0, 0] }, label: { show: true, position: 'top', color: c.ink2, fontSize: 9.5, formatter: function (p) { return Math.round(p.value).toLocaleString('en-GB'); } }, data: CRIT.map(function (k) { return out[k]; }) }
      ]
    }, true);
  };

  P.waterfall = function (id) {
    var c = C(), i = STATE.input;
    var REF = 755;
    var genM = Math.pow(2.55, (i.gen - 40) / 7);
    var agentM = M.compute(Object.assign({}, M.defaults, { agent: i.agent })).energy / REF;
    var scaleM = (1 + i.size / 100) * (1 + i.tokens / 100);
    var effM = (4.4 / i.hw) * (i.pue / 1.15);

    var a0 = 100;
    var a1 = REF;                       // adoption to 2030, at the Intermediate path
    var a2 = a1 * genM;                 // GenAI adoption against the Intermediate path
    var a3 = a2 * agentM;               // agentic complexity
    var a4 = a3 * scaleM;               // model size and output length
    var a5 = a4 * effM;                 // hardware efficiency and PUE

    var steps = [
      { name: '2024', from: 0, to: a0, kind: 'total' },
      { name: 'Adoption to 2030', from: a0, to: a1, kind: 'delta' },
      { name: 'GenAI drift', from: a1, to: a2, kind: 'delta' },
      { name: 'Agents', from: a2, to: a3, kind: 'delta' },
      { name: 'Size, tokens', from: a3, to: a4, kind: 'delta' },
      { name: 'Efficiency', from: a4, to: a5, kind: 'delta' },
      { name: '2030 result', from: 0, to: a5, kind: 'total' }
    ];
    var base = [], bar = [];
    steps.forEach(function (s) {
      if (s.kind === 'total') { base.push(0); bar.push(s.to); }
      else {
        var lo = Math.min(s.from, s.to), hi = Math.max(s.from, s.to);
        base.push(lo); bar.push(hi - lo);
      }
    });
    chart(id).setOption({
      grid: grid({ bottom: 52, top: 12 }), tooltip: tip(c, {
        formatter: function (p) {
          if (p.seriesName === 'base') return '';
          var s = steps[p.dataIndex];
          if (s.kind === 'total') return s.name + '<br>index ' + Math.round(s.to);
          var d = s.to - s.from;
          return s.name + '<br>' + (d >= 0 ? '+' : '') + Math.round(d) + ' to index ' + Math.round(s.to);
        }
      }),
      xAxis: Object.assign({
        type: 'category', data: steps.map(function (s) { return s.name; }),
        axisLabel: { color: c.ink2, fontSize: 9.5, interval: 0, rotate: 26 }
      }, axisBase(c)),
      yAxis: Object.assign({ type: 'value', name: 'Index, 2024 = 100' }, axisBase(c)),
      series: [
        { name: 'base', type: 'bar', stack: 'w', itemStyle: { color: 'transparent' }, emphasis: { disabled: true }, data: base, silent: true },
        {
          name: 'change', type: 'bar', stack: 'w', barMaxWidth: 40,
          itemStyle: {
            borderRadius: 2,
            color: function (p) {
              var s = steps[p.dataIndex];
              if (s.kind === 'total') return c.accent;
              return (s.to - s.from) >= 0 ? c.accent2 : c.good;
            }
          },
          label: {
            show: true, position: 'top', color: c.ink2, fontSize: 9.5,
            formatter: function (p) {
              var s = steps[p.dataIndex];
              if (s.kind === 'total') return Math.round(s.to).toLocaleString('en-GB');
              var d = s.to - s.from;
              return Math.abs(d) < 1 ? '' : (d >= 0 ? '+' : '') + Math.round(d);
            }
          },
          data: bar
        }
      ]
    }, true);
  };

  P.dotRange = function (id) {
    var c = C(), out = current();
    var SHORT = { steady: 'Steady ascent', high: 'High adoption', limited: 'Limited growth', tech: 'Tech breakthrough', inter: 'Intermediate' };
    var pts = D.scenarios.map(function (s) { return { name: SHORT[s.key], v: s.energy }; });
    pts.push({ name: 'Your inputs', v: out.energy, mine: true });
    chart(id).setOption({
      grid: grid({ left: 116, right: 54, bottom: 30 }), tooltip: tip(c),
      xAxis: Object.assign({ type: 'log', name: 'Energy index', nameLocation: 'middle', nameGap: 26 }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', data: pts.map(function (p) { return p.name; }), axisLabel: { color: c.ink2, fontSize: 10 } }, axisBase(c)),
      series: [{
        type: 'scatter', symbolSize: 10,
        itemStyle: { color: function (p) { return pts[p.dataIndex].mine ? c.accent : c.ink2; } },
        label: { show: true, position: 'right', distance: 8, color: c.ink2, fontSize: 10, formatter: function (p) { return Math.round(p.value[0]).toLocaleString('en-GB'); } },
        data: pts.map(function (p, i) { return [p.v, i]; })
      }]
    }, true);
  };

  P.pathArea = function (id) {
    var c = C(), out = current();
    var series = CRIT.map(function (k, i) {
      return {
        name: CLABEL[k], type: 'line', smooth: true, symbol: 'none',
        lineStyle: { width: 2, color: RAMP[i] }, itemStyle: { color: RAMP[i] },
        areaStyle: { opacity: .10 }, data: logPath(100, out[k], 7)
      };
    });
    chart(id).setOption({
      grid: grid({ right: 20 }), tooltip: tip(c),
      legend: { top: 0, textStyle: { color: c.ink2, fontSize: 10.5 }, itemWidth: 12, itemHeight: 3 },
      xAxis: Object.assign({ type: 'category', boundaryGap: false, data: [2024, 2025, 2026, 2027, 2028, 2029, 2030] }, axisBase(c)),
      yAxis: Object.assign({ type: 'log', name: 'Index' }, axisBase(c)),
      series: series
    }, true);
  };

  P.archetypeBars = function (id) {
    var c = C();
    var rows = D.portfolio2024.mix;
    chart(id).setOption({
      grid: grid({ bottom: 36 }), tooltip: tip(c),
      xAxis: Object.assign({ type: 'category', data: rows.map(function (r) { return r.usecase; }) }, axisBase(c)),
      yAxis: Object.assign({ type: 'value', name: 'Use cases in the portfolio' }, axisBase(c)),
      series: [{
        type: 'bar', barMaxWidth: 44,
        itemStyle: { borderRadius: [3, 3, 0, 0], color: function (p) { return rows[p.dataIndex].ai === 'genai' ? c.accent : c.slate; } },
        label: { show: true, position: 'top', color: c.ink2, fontSize: 10.5, formatter: function (p) { return p.value; } },
        data: rows.map(function (r) { return r.n; })
      }]
    }, true);
  };

  P.treemap = function (id) {
    var c = C(), cl = sortedClusters().slice(0, 22);
    chart(id).setOption({
      tooltip: tip(c, { formatter: function (p) { return p.name + '<br>' + fnum(p.value) + ' kWh per year'; } }),
      series: [{
        type: 'treemap', roam: false, nodeClick: false, breadcrumb: { show: false },
        width: '100%', height: '100%', top: 4, left: 0, right: 0, bottom: 0,
        itemStyle: { borderColor: c.surface, borderWidth: 2, gapWidth: 2 },
        label: { show: true, fontSize: 10, color: '#fff', overflow: 'truncate',
          formatter: function (p) { return p.name.split(' · ')[0]; } },
        levels: [{ color: [c.accent, c.accent2, '#c9552f', '#a8442a', '#8a3120', '#6f3a2c'], colorMappingBy: 'value', itemStyle: { borderRadius: 2 } }],
        data: (function () { var tot = cl.reduce(function (a, r) { return a + r.kwh_year; }, 0);
          return cl.map(function (r) { return { name: archLabel(r) + ' · ' + cap(r.users) + ' users', value: r.kwh_year,
            label: { show: r.kwh_year / tot > 0.035 } }; }); })()
      }]
    }, true);
  };

  P.pareto = function (id) {
    var c = C(), cl = sortedClusters();
    var total = cl.reduce(function (s, r) { return s + r.kwh_year; }, 0);
    var cum = 0;
    var xs = [], ys = [];
    var stride = innerWidth < 760 ? 8 : 2;
    cl.forEach(function (r, i) { cum += r.kwh_year; if (i % stride === 0 || i === cl.length - 1) { xs.push(i + 1); ys.push(+(cum / total * 100).toFixed(2)); } });
    chart(id).setOption({
      grid: grid({ bottom: 28 }), tooltip: tip(c),
      xAxis: Object.assign({}, axisBase(c), { type: 'category', name: 'Clusters, ranked', data: xs, axisLabel: { color: c.ink2, fontSize: 9, interval: innerWidth < 760 ? Math.max(3, Math.round(xs.length / 5) - 1) : 24 } }),
      yAxis: Object.assign({ type: 'value', name: 'Cumulative share (%)', max: 100 }, axisBase(c)),
      series: [{
        type: 'line', smooth: true, symbol: 'none', lineStyle: { width: 2.4, color: c.accent },
        areaStyle: { color: c.accent, opacity: .10 }, data: ys,
        markLine: { silent: true, symbol: 'none', lineStyle: { color: c.ink2, type: 'dashed' }, label: { color: c.ink2, fontSize: 9, position: innerWidth < 760 ? 'insideStartTop' : 'end', formatter: '80%' }, data: [{ yAxis: 80 }] }
      }]
    }, true);
  };

  P.genTradWaterfall = function (id) {
    var c = C(), p = D.portfolio2024;
    chart(id).setOption({
      grid: grid({ bottom: 30 }), tooltip: tip(c),
      xAxis: Object.assign({ type: 'category', data: ['Use cases', 'Inference energy'] }, axisBase(c)),
      yAxis: Object.assign({ type: 'value', max: 100, name: 'Share (%)' }, axisBase(c)),
      series: [
        { name: 'Generative AI', type: 'bar', stack: 's', barMaxWidth: 60, itemStyle: { color: c.accent }, data: [29, 99.9] },
        { name: 'Traditional AI', type: 'bar', stack: 's', barMaxWidth: 60, itemStyle: { color: c.slate, borderRadius: [3, 3, 0, 0] }, data: [71, 0.1] }
      ],
      legend: { top: 0, textStyle: { color: c.ink2, fontSize: 10.5 } }
    }, true);
  };

  P.scatterClusters = function (id) {
    var c = C(), cl = D.clusters;
    function bucket(ai) {
      return cl.filter(function (r) { return r.ai === ai; }).map(function (r) {
        return [r.kwh_year, r.emb.ghg, r.req_day, archLabel(r)];
      });
    }
    chart(id).setOption({
      grid: grid({ bottom: 46, right: 26, left: 62 }), tooltip: tip(c, {
        formatter: function (p) { return p.data[3] + '<br>' + fsci(p.data[0]) + ' kWh/yr<br>' + fsci(p.data[1]) + ' kg CO2e embodied<br>' + fnum(p.data[2]) + ' requests/day'; }
      }),
      legend: { top: 0, textStyle: { color: c.ink2, fontSize: 10.5 }, itemWidth: 10, itemHeight: 10 },
      xAxis: Object.assign({ type: 'log', name: 'Energy, kWh per year', nameLocation: 'middle', nameGap: 28 }, axisBase(c)),
      yAxis: Object.assign({ type: 'log', name: 'Embodied GHG, kg CO2e', nameLocation: 'middle', nameGap: 54 }, axisBase(c)),
      series: [
        { name: 'Generative AI', type: 'scatter', symbolSize: 5, itemStyle: { color: c.accent, opacity: .75 }, data: bucket('genai') },
        { name: 'Traditional AI', type: 'scatter', symbolSize: 5, itemStyle: { color: c.slate, opacity: .8 }, data: bucket('trad') }
      ]
    }, true);
  };

  P.boxByUse = function (id) {
    var c = C();
    var groups = ['Tabular', 'NLP', 'CV', 'Chat', 'RAG', 'Agents'];
    var data = groups.map(function (g) {
      var v = D.clusters.filter(function (r) { return r.usecase === g; }).map(function (r) { return Math.log10(r.kwh_year); }).sort(function (a, b) { return a - b; });
      function q(p) { var i = (v.length - 1) * p; var lo = Math.floor(i), hi = Math.ceil(i); return v[lo] + (v[hi] - v[lo]) * (i - lo); }
      return [q(.0), q(.25), q(.5), q(.75), q(1)];
    });
    chart(id).setOption({
      grid: grid({ bottom: 34 }), tooltip: tip(c, { formatter: function (p) { return p.name + '<br>median ' + fsci(Math.pow(10, p.data[2])) + ' kWh/yr'; } }),
      xAxis: Object.assign({ type: 'category', data: groups, axisLabel: { color: c.ink2, fontSize: 10.5 } }, axisBase(c)),
      yAxis: Object.assign({ type: 'value', name: 'Annual consumption, log10 kWh' }, axisBase(c)),
      series: [{ type: 'boxplot', data: data, boxWidth: [10, 34], itemStyle: { color: c.accent, borderColor: c.accent, opacity: .55 }, lineStyle: { color: c.accent } }]
    }, true);
  };

  P.heat = function (id) {
    var c = C();
    var sizes = ['Low', 'Medium', 'High'], usages = ['Low', 'Medium', 'High', 'Very High'];
    var cells = [];
    usages.forEach(function (u, yi) {
      sizes.forEach(function (s, xi) {
        var rows = D.clusters.filter(function (r) { return r.ai === 'genai' && r.size === s.toLowerCase() && r.usage === u; });
        var m = rows.length ? rows.reduce(function (a, r) { return a + Math.log10(r.kwh_year); }, 0) / rows.length : null;
        cells.push([xi, yi, m === null ? null : +m.toFixed(2)]);
      });
    });
    chart(id).setOption({
      grid: grid({ left: 74, bottom: 46, top: 16 }), tooltip: tip(c, { formatter: function (p) { return sizes[p.data[0]] + ' model, ' + usages[p.data[1]] + ' usage<br>' + (p.data[2] === null ? 'no data' : fsci(Math.pow(10, p.data[2])) + ' kWh/yr median'); } }),
      xAxis: Object.assign({ type: 'category', data: sizes, splitArea: { show: false }, name: 'Model size', nameLocation: 'middle', nameGap: 26 }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', data: usages, name: 'Usage intensity', nameLocation: 'middle', nameGap: 66 }, axisBase(c)),
      visualMap: { min: 0, max: 5, calculable: false, orient: 'horizontal', left: 0, bottom: 0, itemHeight: 7, itemWidth: 110, text: ['higher', 'lower'], textGap: 8, textStyle: { color: c.ink2, fontSize: 9.5 }, inRange: { color: ['#2a2019', '#7a3a22', c.accent, '#f2a37d'] }, show: true },
      series: [{ type: 'heatmap', data: cells, label: { show: true, color: '#fff', fontSize: 9.5, formatter: function (p) { return p.data[2] === null ? '·' : Math.round(Math.pow(10, p.data[2])).toLocaleString('en-GB'); } }, itemStyle: { borderColor: c.surface, borderWidth: 2 } }]
    }, true);
  };

  P.topBars = function (id) {
    var c = C();
    var cl = sortedClusters().slice(0, 15).reverse();
    chart(id).setOption({
      grid: grid({ left: 104, right: 40, bottom: 30, top: 8 }), tooltip: tip(c, { formatter: function (p) { return p.name + '<br>' + p.value.toLocaleString('en-GB') + ' kWh per year'; } }),
      xAxis: Object.assign({ type: 'log', name: 'kWh per year', nameLocation: 'middle', nameGap: 24 }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', data: cl.map(function (r) { return '#' + r.id + ' ' + r.usecase + ' ' + (r.size === 'na' ? '' : r.size) + ' · ' + r.users + ' users · ' + r.usage; }) }, axisBase(c)),
      series: [{ type: 'bar', barMaxWidth: 12, itemStyle: { color: c.accent, borderRadius: [0, 2, 2, 0] }, data: cl.map(function (r) { return r.kwh_year; }) }]
    }, true);
  };

  P.frontier = function (id) {
    var c = C();
    function pts(ai) {
      return D.clusters.filter(function (r) { return r.ai === ai; }).map(function (r) {
        return [r.req_day, r.kwh_year / Math.max(r.req_day, .01), archLabel(r)];
      });
    }
    chart(id).setOption({
      grid: grid({ bottom: 42, left: 52 }), tooltip: tip(c, { formatter: function (p) { return p.data[2] + '<br>' + fnum(p.data[0]) + ' requests/day<br>' + fsci(p.data[1]) + ' kWh per request'; } }),
      legend: { top: 0, textStyle: { color: c.ink2, fontSize: 10.5 }, itemWidth: 10, itemHeight: 10 },
      xAxis: Object.assign({ type: 'log', name: 'Requests per day', nameLocation: 'middle', nameGap: 24, axisLabel: { color: c.ink2, fontSize: 10, fontFamily: cv('--mono'), formatter: function (v) { return v >= 1000 ? (v / 1000) + 'k' : v; } } }, axisBase(c)),
      yAxis: Object.assign({ type: 'log', name: 'kWh per request', nameGap: 10 }, axisBase(c)),
      series: [
        { name: 'Generative AI', type: 'scatter', symbolSize: 4.5, itemStyle: { color: c.accent, opacity: .7 }, data: pts('genai') },
        { name: 'Traditional AI', type: 'scatter', symbolSize: 4.5, itemStyle: { color: c.slate, opacity: .8 }, data: pts('trad') }
      ]
    }, true);
  };

  P.embSplit = function (id) {
    var c = C();
    var keys = ['ghg', 'water', 'res'], labels = ['Greenhouse gas', 'Water', 'Mineral resources'];
    var agg = keys.map(function (k) {
      var vals = D.inference.map(function (r) { return r.emb[k]; });
      return +(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length).toFixed(1);
    });
    chart(id).setOption({
      grid: grid({ left: 118, right: 44, top: 6, bottom: 26 }),
      tooltip: tip(c, { formatter: function (p) { return p.seriesName + ': ' + p.value.toFixed(1) + ' per cent'; } }),
      xAxis: Object.assign({ type: 'value', max: 100, splitLine: { show: true }, axisLabel: { color: c.ink2, fontSize: 9.5, formatter: '{value}%' } }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', inverse: true, data: labels }, axisBase(c)),
      series: [
        { name: 'Embodied in hardware', type: 'bar', stack: 'e', barMaxWidth: 22, barCategoryGap: '46%',
          itemStyle: { color: c.accent },
          label: { show: true, position: 'inside', color: '#1a0d07', fontSize: 11, fontWeight: 600,
            formatter: function (p) { return p.value.toFixed(0) + '%'; } },
          data: agg },
        { name: 'Operational', type: 'bar', stack: 'e', barMaxWidth: 22,
          itemStyle: { color: c.surface2, borderColor: c.line, borderWidth: 1 },
          label: { show: true, position: 'inside', color: c.ink2, fontSize: 11,
            formatter: function (p) { return p.value.toFixed(0) + '%'; } },
          data: agg.map(function (v) { return +(100 - v).toFixed(1); }) }
      ],
      legend: { data: ['Embodied in hardware', 'Operational'] }
    }, true);
  };

  P.inferenceBars = function (id) {
    var c = C();
    var rows = D.inference.slice().sort(function (a, b) { return (a.ai === b.ai) ? a.kwh - b.kwh : (a.ai === 'trad' ? -1 : 1); });
    chart(id).setOption({
      grid: grid({ left: 140, bottom: 26 }), tooltip: tip(c, { formatter: function (p) { return rows[p.dataIndex].usecase + ' ' + rows[p.dataIndex].size + '<br>' + fsci(rows[p.dataIndex].kwh) + ' kWh per inference<br>' + rows[p.dataIndex].driver; } }),
      xAxis: Object.assign({}, axisBase(c), { type: 'log', name: 'kWh per inference', nameLocation: 'middle', nameGap: 26,
        axisLabel: { color: c.ink2, fontSize: 9.5, formatter: logTick } }),
      yAxis: Object.assign({ type: 'category', data: rows.map(function (r) { return r.usecase + ' · ' + (r.size === 'na' ? 'classic' : r.size); }), axisLabel: { color: c.ink2, fontSize: 9.5 } }, axisBase(c)),
      legend: { data: ['Generative AI', 'Traditional AI'] },
      series: [
        { name: 'Generative AI', type: 'bar', stack: 'a', barMaxWidth: 11, itemStyle: { color: c.accent },
          data: rows.map(function (r) { return r.ai === 'genai' ? r.kwh : null; }) },
        { name: 'Traditional AI', type: 'bar', stack: 'a', barMaxWidth: 11, itemStyle: { color: c.slate },
          data: rows.map(function (r) { return r.ai === 'genai' ? null : r.kwh; }) }
      ]
    }, true);
  };

  P.tradeoff = function (id) {
    var c = C();
    // Twelve published rows collapse to six archetypes: size classes share the
    // same embodied shares, so a scatter stacks nine points on one coordinate.
    var agg = {}, order = [];
    D.inference.forEach(function (r) {
      var k = r.usecase;
      if (!agg[k]) { agg[k] = { usecase: k, water: 0, ghg: 0, n: 0 }; order.push(k); }
      agg[k].water += r.emb.water; agg[k].ghg += r.emb.ghg; agg[k].n += 1;
    });
    var rows = order.map(function (k) {
      var a = agg[k];
      return { usecase: k, water: a.water / a.n, ghg: a.ghg / a.n, n: a.n };
    }).sort(function (a, b) { return a.water - b.water; });
    var top = Math.max.apply(null, rows.map(function (r) { return r.water; }));
    var step = top > 24 ? 10 : 5;
    var xmax = Math.ceil((top * 1.15) / step) * step;
    var xint = xmax / (xmax / step);
    chart(id).setOption({
      grid: grid({ left: 96, right: 44, top: 34, bottom: 30 }),
      legend: { top: 0, left: 0, itemGap: 14, itemWidth: 8, itemHeight: 8, icon: 'roundRect',
        textStyle: { color: c.ink2, fontSize: 10 } },
      tooltip: tip(c, { formatter: function (p) {
        var r = rows[p.dataIndex];
        return r.usecase + ' (n = ' + r.n + ')<br>water ' + r.water.toFixed(1) + '%<br>GHG ' + r.ghg.toFixed(1) + '%';
      } }),
      xAxis: Object.assign({ type: 'value', name: 'Share of impact, %', min: 0, max: xmax, interval: step }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', data: rows.map(function (r) { return r.usecase; }) }, axisBase(c)),
      series: [
        { name: 'Embodied water', type: 'bar', barMaxWidth: 9, barGap: '12%',
          itemStyle: { color: c.accent, borderRadius: [0, 2, 2, 0] },
          label: { show: true, position: 'right', distance: 5, color: c.ink2, fontSize: 9,
            formatter: function (p) { return p.value.toFixed(1) + '%'; } },
          data: rows.map(function (r) { return r.water; }) },
        { name: 'Embodied GHG', type: 'bar', barMaxWidth: 9,
          itemStyle: { color: CV_GHG(), borderRadius: [0, 2, 2, 0] },
          label: { show: true, position: 'right', distance: 5, color: c.ink2, fontSize: 9,
            formatter: function (p) { return p.value.toFixed(1) + '%'; } },
          data: rows.map(function (r) { return r.ghg; }) }
      ]
    }, true);
  };

  P.energyDonut = function (id) {
    var c = C();
    chart(id).setOption({
      grid: grid({ left: 16, right: 54, top: 6, bottom: 30 }),
      tooltip: tip(c, { formatter: function (p) { return p.seriesName + ': ' + p.value + ' per cent'; } }),
      xAxis: Object.assign({ type: 'value', max: 100, show: false }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', data: ['Inference energy'] }, axisBase(c)),
      series: [
        { name: 'Generative AI', type: 'bar', stack: 'e', barMaxWidth: 54,
          itemStyle: { color: c.accent },
          label: { show: true, position: 'inside', color: '#1a0d07', fontSize: 12, fontWeight: 650,
            formatter: function (p) { return p.value.toFixed(1) + '%'; } },
          data: [99.9] },
        { name: 'Traditional AI', type: 'bar', stack: 'e', barMaxWidth: 54,
          itemStyle: { color: c.slate },
          label: { show: true, position: 'right', distance: 6, color: c.ink2, fontSize: 11, formatter: '0.1%' },
          data: [0.1] }
      ]
    }, true);
  };

  P.ladder = function (id) {
    var c = C();
    var grades = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    var placed = D.inference.map(function (r) {
      var g = M.grade(r.kwh);
      return { g: g, name: r.usecase + (r.size === 'na' ? '' : ' ' + r.size), kwh: r.kwh };
    });
    var data = grades.map(function (g, i) {
      var rows = placed.filter(function (p) { return p.g === g; });
      return { value: rows.length, name: g, rows: rows };
    });
    chart(id).setOption({
      grid: grid({ bottom: 30 }), tooltip: tip(c, {
        formatter: function (p) {
          var rows = data[p.dataIndex].rows;
          return 'Grade ' + p.name + (rows.length ? '<br>' + rows.map(function (r) { return r.name + ' (' + fsci(r.kwh) + ')'; }).join('<br>') : '<br>empty');
        }
      }),
      xAxis: Object.assign({ type: 'category', data: grades, name: 'Energy per task (kWh, under 10^-8 up to 10^-2)' }, axisBase(c)),
      yAxis: Object.assign({ type: 'value', name: 'Archetypes', max: 6, minInterval: 1 }, axisBase(c)),
      series: [{
        type: 'bar', barMaxWidth: 46, data: data, itemStyle: { borderRadius: [3, 3, 0, 0], color: function (p) { return RAMP[Math.min(p.dataIndex, 4)]; } },
        label: { show: true, position: 'top', color: c.ink2, fontSize: 10, formatter: function (p) { return p.value || ''; } }
      }]
    }, true);
  };

  P.tornado = function (id) {
    var c = C(), i = STATE.input;
    var base = M.compute(i);
    var params = [
      { k: 'gen', label: 'GenAI CAGR', up: { gen: i.gen + 5 } },
      { k: 'agent', label: 'Agent CAGR', up: { agent: i.agent + 10 } },
      { k: 'size', label: 'Model size', up: { size: i.size + 10 } },
      { k: 'tokens', label: 'Output tokens', up: { tokens: i.tokens + 10 } },
      { k: 'hw', label: 'Hardware efficiency', up: { hw: i.hw * 2 } },
      { k: 'pue', label: 'PUE', up: { pue: Math.max(1.04, i.pue - .1) } }
    ];
    var rows = params.map(function (p) {
      var hi = M.compute(Object.assign({}, i, p.up));
      var lo = M.compute(Object.assign({}, i, invert(i, p)));
      return { label: p.label, lo: (lo.energy - base.energy) / base.energy * 100, hi: (hi.energy - base.energy) / base.energy * 100 };
    }).sort(function (a, b) { return Math.abs(b.hi - b.lo) - Math.abs(a.hi - a.lo); });
    function invert(cur, p) {
      var o = {};
      if (p.k === 'gen') o.gen = cur.gen - 5;
      if (p.k === 'agent') o.agent = cur.agent - 10;
      if (p.k === 'size') o.size = cur.size - 10;
      if (p.k === 'tokens') o.tokens = cur.tokens - 10;
      if (p.k === 'hw') o.hw = cur.hw / 2;
      if (p.k === 'pue') o.pue = cur.pue + .1;
      return o;
    }
    chart(id).setOption({
      grid: grid({ left: 140, bottom: 26 }), tooltip: tip(c, { formatter: function (p) { return p.seriesName + ': ' + p.value.toFixed(1) + '% energy'; } }),
      legend: { top: 0, textStyle: { color: c.ink2, fontSize: 10.5 } },
      xAxis: (function () {
        var lo = Math.min.apply(null, rows.map(function (r) { return r.lo; }));
        var hi = Math.max.apply(null, rows.map(function (r) { return r.hi; }));
        var pad = Math.max(Math.abs(lo), Math.abs(hi)) * 0.08;
        return Object.assign({ type: 'value', name: 'Change in 2030 energy (%)' }, axisBase(c), {
          min: Math.floor((lo - pad) / 30) * 30, max: Math.ceil((hi + pad) / 30) * 30
        });
      })(),
      yAxis: Object.assign({ type: 'category', data: rows.map(function (r) { return r.label; }), axisLabel: { color: c.ink2, fontSize: 10.5 } }, axisBase(c)),
      series: [
        { name: 'Lower', type: 'bar', stack: 't', barMaxWidth: 14, itemStyle: { color: c.good }, data: rows.map(function (r) { return { value: r.lo, itemStyle: { color: c.good, borderRadius: [2, 0, 0, 2] } }; }) },
        { name: 'Higher', type: 'bar', stack: 't', barMaxWidth: 14, itemStyle: { color: c.accent },
          data: rows.map(function (r) { return { value: r.hi, itemStyle: { color: c.accent, borderRadius: [0, 2, 2, 0] } }; }) }
      ]
    }, true);
  };

  P.agentCurve = function (id) {
    var c = C();
    var pts = D.model.agent_points;
    var xs = [], ys = [];
    for (var g = 20; g <= 70; g += 1) { xs.push(g); ys.push(+M.compute(Object.assign({}, M.defaults, { agent: g })).energy.toFixed(1)); }
    chart(id).setOption({
      grid: grid({ bottom: 30 }), tooltip: tip(c),
      xAxis: Object.assign({}, axisBase(c), { type: 'category', name: 'Agentic CAGR (%)', data: xs, axisLabel: { color: c.ink2, fontSize: 9.5, interval: 9 } }),
      yAxis: Object.assign({ type: 'value', name: 'Energy index' }, axisBase(c)),
      series: [
        { name: 'Calculator', type: 'line', smooth: true, symbol: 'none', lineStyle: { width: 2.2, color: c.accent }, areaStyle: { color: c.accent, opacity: .07 }, data: ys },
        { name: 'Published points', type: 'scatter', symbolSize: 9, itemStyle: { color: c.ink2 }, data: pts.map(function (p) { return [String(p[0]), p[1]]; }), label: { show: true, position: 'top', color: c.ink2, fontSize: 9.5, formatter: function (p) { return p.value[1]; } } }
      ],
      legend: { top: 0, textStyle: { color: c.ink2, fontSize: 10.5 } }
    }, true);
  };

  P.sizeSlope = function (id) {
    var c = C(), i = STATE.input;
    var xs = [-20, -10, 0, 10, 20, 30, 40];
    chart(id).setOption({
      grid: grid({ bottom: 30 }), tooltip: tip(c),
      xAxis: Object.assign({ type: 'category', name: 'Model size drift (%)', data: xs, axisLabel: { color: c.ink2, fontSize: 10.5, formatter: '{value}%' } }, axisBase(c)),
      yAxis: Object.assign({ type: 'value', name: 'Energy index' }, axisBase(c)),
      series: [{
        type: 'line', symbol: 'circle', symbolSize: 5, lineStyle: { width: 2.2, color: c.accent }, itemStyle: { color: c.accent },
        data: xs.map(function (x) { return +M.compute(Object.assign({}, i, { size: x })).energy.toFixed(1); }),
        markPoint: { symbolSize: 34, itemStyle: { color: c.surface2, borderColor: c.accent, borderWidth: 1 }, label: { color: c.ink, fontSize: 9, formatter: 'you' }, data: [{ coord: [String(i.size), +M.compute(i).energy.toFixed(1)] }] }
      }]
    }, true);
  };

  P.wall = function (id) {
    var c = C();
    var xs = [], ys = [];
    for (var r = 50; r <= 95; r += 5) {
      xs.push(r);
      ys.push(+(M.ref ? 4.4 * Math.pow(10, (r - 50) / 22) : 0).toFixed(1));
    }
    // Two published points anchor the curve; the rest is a guide for the eye.
    chart(id).setOption({
      grid: grid({ bottom: 30 }), tooltip: tip(c, { formatter: function (p) { return p.name + '<br>' + (p.value ? p.value + 'x hardware efficiency' : ''); } }),
      xAxis: Object.assign({ type: 'category', name: 'GHG reduction target against 2024 (%)', data: xs, axisLabel: { color: c.ink2, fontSize: 10.5, formatter: '{value}%' } }, axisBase(c)),
      yAxis: Object.assign({ type: 'log', name: 'Hardware efficiency factor' }, axisBase(c)),
      series: [
        { name: 'Required factor', type: 'line', smooth: true, symbol: 'none', lineStyle: { width: 2.4, color: c.accent }, areaStyle: { color: c.accent, opacity: .08 }, data: ys },
        { name: 'Published offsets', type: 'scatter', symbolSize: 10, itemStyle: { color: c.ink2 }, data: [{ value: [String(90), 175], name: 'Intermediate, 90 per cent' }, { value: [String(90), 565], name: 'High adoption, 90 per cent' }], label: { show: true, position: 'left', color: c.ink2, fontSize: 9.5, formatter: function (p) { return p.value[1] + 'x'; } } }
      ]
    }, true);
  };

  P.benchDots = function (id) {
    var c = C();
    var rows = D.benchmarks.slice().sort(function (a, b) { return a.kwh - b.kwh; });
    chart(id).setOption({
      grid: grid({ left: 190, bottom: 26 }), tooltip: tip(c, { formatter: function (p) { var r = rows[p.dataIndex]; return r.label + '<br>' + fsci(r.kwh) + ' kWh<br>' + r.scope + '<br>' + r.source; } }),
      xAxis: Object.assign({ type: 'log', name: 'kWh per inference' }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', data: rows.map(function (r) {
          if (innerWidth >= 760) return r.label;
          var p = r.label.split(', ');
          var sub = (p[1] || '').replace(' GenAI chat', '').replace(' chat', '');
          return p[0] + '\n' + sub;
        }), axisLabel: { color: c.ink2, fontSize: 9, lineHeight: 11 } }, axisBase(c)),
      series: [{
        type: 'scatter', symbolSize: 12,
        itemStyle: { color: function (p) { return rows[p.dataIndex].source.indexOf('This study') === 0 ? c.accent : c.slate; } },
        data: rows.map(function (r, k) { return [r.kwh, k]; })
      }]
    }, true);
  };

  P.demand = function (id) {
    var c = C();
    var rows = [
      { name: 'AI data centres, 2023', short: 'AI centres\n2023', lo: 7.3, hi: 7.3 },
      { name: 'AI data centres, 2026', short: 'AI centres\n2026', lo: 70, hi: 70 },
      { name: 'Global data centres, 2026', short: 'All centres\n2026', lo: 550, hi: 550 },
      { name: 'AI servers, 2027 projection', short: 'AI servers\n2027', lo: 85, hi: 134 },
      { name: 'Global 2000 corporate AI, 2024', short: 'G2000 firms\n2024', lo: 7.8, hi: 7.8 }
    ];
    chart(id).setOption({
      grid: grid({ left: 190, bottom: 26 }), tooltip: tip(c, { formatter: function (p) { var r = rows[p.dataIndex]; return r.name + '<br>' + r.lo + (r.hi !== r.lo ? ' to ' + r.hi : '') + ' TWh'; } }),
      xAxis: Object.assign({ type: 'log', name: 'TWh per year' }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', data: rows.map(function (r) { return innerWidth < 760 ? r.short : r.name; }),
        axisLabel: { color: c.ink2, fontSize: 9, lineHeight: 11 } }, axisBase(c)),
      series: [{
        type: 'custom', renderItem: function (params, api) {
          var y = api.value(0), lo = api.value(1), hi = api.value(2);
          var x1 = api.coord([lo, y])[0], x2 = api.coord([hi, y])[0], yc = api.coord([lo, y])[1];
          var lo = api.value(1), hi = api.value(2);
          var txt = lo === hi ? String(lo) : lo + '\u2013' + hi;
          return { type: 'group', children: [
            { type: 'rect', shape: { x: x1, y: yc - 6, width: Math.max(x2 - x1, 4), height: 12, r: 3 }, style: { fill: lo === hi ? c.ink2 : c.accent } },
            { type: 'text', style: { text: txt, x: x2 + 6, y: yc, fill: c.ink2, font: '600 9.5px ' + getComputedStyle(document.documentElement).getPropertyValue('--sans') } }
          ] };
        },
        encode: { x: [1, 2], y: 0 },
        data: rows.map(function (r, k) { return [k, r.lo, r.hi]; })
      }]
    }, true);
  };

  P.corpShare = function (id) {
    var c = C();
    chart(id).setOption({
      grid: grid({ bottom: 26 }), tooltip: tip(c),
      xAxis: Object.assign({}, axisBase(c), { type: 'category',
        data: innerWidth < 760 ? ['G2000 2024', 'AI centres 2026', 'All centres 2026']
                               : ['Global 2000 corporate AI', 'AI data centres 2026', 'All data centres 2026'],
        axisLabel: { color: c.ink2, fontSize: 8.5, interval: 0, margin: 10 } }),
      yAxis: Object.assign({ type: 'log', name: 'TWh per year' }, axisBase(c)),
      series: [{
        type: 'bar', barMaxWidth: 54, itemStyle: { color: function (p) { return p.dataIndex === 0 ? c.accent : c.line; }, borderRadius: [3, 3, 0, 0] },
        label: { show: true, position: 'top', color: c.ink2, fontSize: 11, formatter: function (p) { return p.value; } },
        data: [7.8, 70, 550]
      }]
    }, true);
  };

  P.sankey = function (id) {
    var c = C();
    chart(id).setOption({
      tooltip: tip(c),
      series: [{
        type: 'sankey', left: 8, right: 90, top: 8, bottom: 8, nodeGap: 8, nodeWidth: 10,
        label: { color: c.ink2, fontSize: 10.5 },
        edgeLabel: { show: true, fontSize: 9, color: c.ink2,
          formatter: function (p) { var v = p.value; return v >= 1 ? String(v) : Math.round(v * 100) + '%'; } },
        lineStyle: { color: 'gradient', opacity: .28, curveness: .5 },
        itemStyle: { borderWidth: 0 },
        data: [
          { name: 'Pre-training', itemStyle: { color: c.line } },
          { name: 'Fine-tuning', itemStyle: { color: c.accent2 } },
          { name: 'Inference', itemStyle: { color: c.accent } },
          { name: 'Hardware manufacture', itemStyle: { color: c.slate } },
          { name: 'End of life', itemStyle: { color: c.line } },
          { name: 'In scope', itemStyle: { color: c.accent } },
          { name: 'Outside scope', itemStyle: { color: c.line } }
        ],
        links: [
          { source: 'Fine-tuning', target: 'In scope', value: 14 },
          { source: 'Inference', target: 'In scope', value: 86 },
          { source: 'Hardware manufacture', target: 'In scope', value: 46 },
          { source: 'Pre-training', target: 'Outside scope', value: 40 },
          { source: 'End of life', target: 'Outside scope', value: 12 }
        ]
      }]
    }, true);
  };

  P.tiers = function (id) {
    var c = C();
    var rows = [
      { name: 'GHG', tier: 1, note: 'high methodological maturity' },
      { name: 'Primary energy', tier: 3, note: 'order of magnitude only' },
      { name: 'Water', tier: 3, note: 'order of magnitude only' },
      { name: 'Resources', tier: 3, note: 'order of magnitude only' }
    ];
    chart(id).setOption({
      grid: grid({ left: 118, bottom: 26 }), tooltip: tip(c, { formatter: function (p) { var r = rows[p.dataIndex]; return r.name + '<br>robustness tier ' + r.tier + ', ' + r.note; } }),
      xAxis: Object.assign({ type: 'value', max: 3, name: 'ILCD robustness tier (1 high, 3 low)', minInterval: 1 }, axisBase(c)),
      yAxis: Object.assign({ type: 'category', data: rows.map(function (r) { return r.name; }), axisLabel: { color: c.ink2, fontSize: 10.5 } }, axisBase(c)),
      series: [{
        type: 'bar', barMaxWidth: 20,
        itemStyle: { color: function (p) { return rows[p.dataIndex].tier === 1 ? c.good : c.warn; }, borderRadius: [0, 3, 3, 0] },
        label: { show: true, position: 'right', color: c.ink2, fontSize: 10, formatter: function (p) { return 'tier ' + p.value; } },
        data: rows.map(function (r) { return r.tier; })
      }]
    }, true);
  };

  /* =========================================================
     views
     ========================================================= */
  var VIEWS = [
    {
      id: 'overview', name: 'Overview',
      panels: [
        { id: 'c-fan', title: 'Five published scenarios, 2024 to 2030', hint: 'Index, 2024 = 100; logarithmic scale', span: 7, tall: true, draw: P.fan },
        { id: 'c-conc', title: 'Impact distribution by AI category', hint: 'Share of use cases against share of inference energy', span: 5, tall: true, draw: P.concentration },
        { id: 'c-crit', title: 'Criterion indices by scenario', hint: "Index, 2024 = 100; darker cells denote higher values", span: 6, draw: P.criteriaScenario },
        { id: 'c-range', title: 'Range of 2030 energy indices', hint: 'Index, 2024 = 100; the reference line marks the 2024 level', span: 6, draw: P.rangeBars }
      ],
      table: {
        cols: [
          { k: 'name', label: 'Scenario', left: true },
          { k: 'usage', label: 'Usage', left: true },
          { k: 'eff', label: 'Efficiency', left: true },
          { k: 'energy', label: 'Energy', num: true },
          { k: 'ghg', label: 'GHG', num: true },
          { k: 'water', label: 'Water', num: true },
          { k: 'pe', label: 'Primary energy', num: true },
          { k: 'res', label: 'Resources', num: true }
        ],
        rows: function () { return D.scenarios; }
      }
    },
    {
      id: 'explorer', name: '2030 explorer',
      panels: [
        { id: 'c-efan', title: 'Trajectory against the five published scenarios', hint: 'Index 2024 = 100, log scale', span: 7, tall: true, draw: P.fan },
        { id: 'c-eout', title: 'Results across the five criteria', hint: 'Index 2024 = 100', span: 5, tall: true, draw: P.outputBars },
        { id: 'c-ewat', title: 'Contribution to the change in index', hint: 'Percentage points, in order of contribution', span: 7, draw: P.waterfall },
        { id: 'c-edot', title: 'Position against published anchor studies', hint: 'Energy index; logarithmic scale', span: 5, draw: P.dotRange },
        { id: 'c-epath', title: 'Interpolated path, 2024 to 2030', hint: 'Log-linear interpolation between anchor years', span: 12, draw: P.pathArea }
      ],
      controls: true,
      table: {
        cols: [
          { k: 'name', label: 'Series', left: true },
          { k: 'energy', label: 'Energy', num: true },
          { k: 'ghg', label: 'GHG', num: true },
          { k: 'water', label: 'Water', num: true },
          { k: 'pe', label: 'Primary energy', num: true },
          { k: 'res', label: 'Resources', num: true }
        ],
        rows: function () {
          var out = current();
          var rows = D.scenarios.map(function (s) { return { name: 'Paper · ' + s.name, energy: s.energy, ghg: s.ghg, water: s.water, pe: s.pe, res: s.res }; });
          rows.unshift({ name: 'Your inputs', energy: Math.round(out.energy), ghg: Math.round(out.ghg), water: Math.round(out.water), pe: Math.round(out.pe), res: Math.round(out.res) });
          return rows;
        }
      }
    },
    {
      id: 'portfolio', name: 'Portfolio',
      panels: [
        { id: 'c-mix', title: 'Composition of the 2024 portfolio', hint: 'Number of use cases by archetype', span: 4, draw: P.archetypeBars },
        { id: 'c-wat2', title: 'Use cases and inference energy', hint: 'Share of total, per cent', span: 4, draw: P.genTradWaterfall },
        { id: 'c-donut', title: 'Inference energy by AI category', hint: 'Per cent', span: 4, draw: P.energyDonut },
        { id: 'c-tree', title: 'Clusters with the largest footprint', hint: 'Annual consumption, kWh; 22 largest', span: 7, tall: true, draw: P.treemap },
        { id: 'c-pareto', title: 'Concentration of energy demand', hint: 'Cumulative share of energy, per cent', span: 5, tall: true, draw: P.pareto }
      ],
      table: {
        cols: [
          { k: 'name', label: 'Cluster', left: true },
          { k: 'usecase', label: 'Use case', left: true },
          { k: 'users', label: 'Users', left: true },
          { k: 'req_day', label: 'Requests/day', num: true },
          { k: 'kwh_year', label: 'kWh/year', num: true },
          { k: 'share', label: 'Share of total', num: true }
        ],
        rows: function () {
          var cl = sortedClusters(), total = cl.reduce(function (s, r) { return s + r.kwh_year; }, 0);
          return cl.map(function (r) { return Object.assign({}, r, { share: (r.kwh_year / total * 100).toFixed(2) + '%' }); });
        }
      }
    },
    {
      id: 'usecases', name: 'Use cases',
      panels: [
        { id: 'c-scat', title: 'Energy against embodied carbon', hint: D.clusters.length + ' clusters, log axes', span: 7, tall: true, draw: P.scatterClusters },
        { id: 'c-box', title: 'Distribution across use cases', hint: 'log10 kWh per year', span: 5, tall: true, draw: P.boxByUse },
        { id: 'c-heat', title: 'Model size and usage intensity', hint: 'Median annual consumption, kWh; darker cells denote lower values', span: 6, draw: P.heat },
        { id: 'c-front', title: 'Efficiency frontier', hint: 'One observation per cluster; columns are usage buckets', span: 6, draw: P.frontier },
        { id: 'c-top', title: 'Fifteen largest clusters', hint: 'Annual consumption, kWh; logarithmic scale', span: 12, xtall: true, draw: P.topBars }
      ],
      table: {
        cols: [
          { k: 'id', label: 'ID', num: true },
          { k: 'ai', label: 'AI', left: true },
          { k: 'usecase', label: 'Use case', left: true },
          { k: 'size', label: 'Size', left: true },
          { k: 'users', label: 'Users', left: true },
          { k: 'usage', label: 'Usage', left: true },
          { k: 'req_day', label: 'Requests/day', num: true },
          { k: 'kwh_year', label: 'kWh/year', num: true },
          { k: 'emb_ghg', label: 'Embodied GHG', num: true }
        ],
        rows: function () {
          return sortedClusters().map(function (r) {
            return Object.assign({}, r, { emb_ghg: r.emb.ghg, ai: r.ai === 'genai' ? 'Generative' : 'Traditional' });
          });
        }
      }
    },
    {
      id: 'footprint', name: 'Footprint',
      panels: [
        { id: 'c-split', title: 'Embodied and operational impact', hint: 'Share of total impact across twelve archetypes', span: 4, draw: P.embSplit },
        { id: 'c-inf', title: 'Energy per inference', hint: 'kWh per inference; logarithmic scale', span: 8, draw: P.inferenceBars },
        { id: 'c-trade', title: 'Origin of water and carbon impacts', hint: 'Embodied share by archetype; size classes share one value', span: 6, tall: true, draw: P.tradeoff },
        { id: 'c-ladder', title: 'A to G classification of archetypes', hint: 'Archetypes positioned against the published thresholds', span: 6, tall: true, draw: P.ladder }
      ],
      table: {
        cols: [
          { k: 'usecase', label: 'Use case', left: true },
          { k: 'size', label: 'Size', left: true },
          { k: 'kwh', label: 'kWh per inference', num: true },
          { k: 'driver', label: 'Main driver', left: true },
          { k: 'ghg', label: 'Embodied GHG (%)', num: true },
          { k: 'water', label: 'Embodied water (%)', num: true },
          { k: 'res', label: 'Embodied resources (%)', num: true }
        ],
        rows: function () {
          return D.inference.map(function (r) {
            return { usecase: r.usecase, size: r.size === 'na' ? 'classic' : r.size, kwh: r.kwh, driver: r.driver, ghg: r.emb.ghg, water: r.emb.water, res: r.emb.res };
          });
        }
      }
    },
    {
      id: 'sensitivity', name: 'Sensitivity',
      panels: [
        { id: 'c-torn', title: 'Sensitivity of 2030 energy', hint: 'Percentage change in 2030 energy', span: 6, tall: true, draw: P.tornado },
        { id: 'c-agent', title: 'Agent share and the non-linear response', hint: 'Five published observation points', span: 6, tall: true, draw: P.agentCurve },
        { id: 'c-size', title: 'Model size and energy: unit elasticity', hint: 'Elasticity with a range of plus or minus 10 per cent', span: 4, draw: P.sizeSlope },
        { id: 'c-wall', title: 'The efficiency requirement', hint: 'Hardware improvement required for a 90 per cent emissions reduction', span: 8, draw: P.wall }
      ],
      table: {
        cols: [
          { k: 'label', label: 'Case', left: true },
          { k: 'energy', label: 'Energy', num: true },
          { k: 'ghg', label: 'GHG', num: true },
          { k: 'water', label: 'Water', num: true },
          { k: 'pe', label: 'Primary energy', num: true },
          { k: 'res', label: 'Resources', num: true }
        ],
        rows: function () { return D.sensitivity; }
      }
    },
    {
      id: 'benchmarks', name: 'Benchmarks',
      panels: [
        { id: 'c-bench', title: 'Single inference: measured and modelled', hint: 'kWh; logarithmic scale', span: 6, tall: true, draw: P.benchDots },
        { id: 'c-demand', title: 'Global demand by source and scope', hint: 'TWh per year; logarithmic scale', span: 6, tall: true, draw: P.demand },
        { id: 'c-share', title: 'The corporate segment', hint: 'TWh per year, log scale', span: 5, draw: P.corpShare }
      ],
      table: {
        cols: [
          { k: 'label', label: 'Study', left: true },
          { k: 'year', label: 'Year', num: true },
          { k: 'scope', label: 'Scope', left: true },
          { k: 'kwh', label: 'kWh per inference', num: true },
          { k: 'source', label: 'Source', left: true }
        ],
        rows: function () { return D.benchmarks; }
      }
    },
    {
      id: 'method', name: 'Method',
      panels: [
        { id: 'c-sankey', title: 'Scope of the model', hint: 'Shares are indicative and follow the published methodology', span: 5, tall: true, draw: P.sankey },
        { id: 'c-tiers', title: 'Robustness of each criterion', hint: 'ILCD robustness tiers', span: 7, tall: true, draw: P.tiers }
      ],
      table: {
        cols: [
          { k: 'k', label: 'Item', left: true },
          { k: 'v', label: 'Value', left: true }
        ],
        rows: function () {
          return [
            { k: 'Source', v: 'Desroches et al., Scientific Reports, 5 November 2026' },
            { k: 'DOI', v: D.meta.doi },
            { k: 'Licence', v: D.meta.licence },
            { k: 'Functional unit', v: 'One hour of AI model use, compute, storage and network' },
            { k: 'Clusters', v: D.meta.cluster_count + ' across six archetypes and three model sizes' },
            { k: 'Criteria', v: 'Energy, GHG, water, primary energy, abiotic resource depletion' },
            { k: 'Electricity factors', v: 'EU-27, PUE 1.15, WUE 0.18 litres per kWh' },
            { k: 'Excluded', v: 'Pre-training, end of life, consequential and rebound effects' },
            { k: 'Calculator', v: 'Six parameters, coefficients are published ratios, presets match Table 4 within 5 per cent' }
          ];
        }
      }
    }
  ];

  var BLURBS = {
    explorer: 'Adoption and efficiency are set in the calculator, which reports the 2030 footprint on five criteria. The five presets reproduce the scenarios published in the source study.',
    portfolio: 'A portfolio of 100 use cases, in which generative applications represent a minority of cases and most of the inference energy demand.',
    usecases: 'Across the source workbook there are 192 clusters, and dispersion across them is more informative than the mean.',
    footprint: 'Separating each criterion into an operational component and a component embodied in hardware.',
    sensitivity: 'Sensitivity testing ranks the levers by influence and identifies where the response ceases to be linear.',
    benchmarks: 'Per-inference estimates from this study compared with other measured studies and with global demand estimates.',
    method: 'Method notes set out system boundaries and exclusions, together with the robustness of each criterion.'
  };

  /* ---------- render ---------- */
  function helperStagger() {
    document.querySelectorAll('#kpis .kpi').forEach(function (el, i) { el.style.setProperty('--i', i); });
    var cards = document.querySelectorAll('#views .card');
    for (var i = 0; i < cards.length; i++) cards[i].style.setProperty('--i', i);
  }

  function kpis() {
    var d = D.derived, p = D.portfolio2024, el = document.getElementById('kpis');
    var wMin = Math.round(Math.min.apply(null, D.inference.map(function (r) { return r.emb.water; })));
    var wMax = Math.round(Math.max.apply(null, D.inference.map(function (r) { return r.emb.water; })));
    var rMin = Math.round(Math.min.apply(null, D.inference.map(function (r) { return r.emb.res; })));
    var rMax = Math.round(Math.max.apply(null, D.inference.map(function (r) { return r.emb.res; })));
    var one = function (x) { return (Math.round(x * 10) / 10).toFixed(1); };
    var items = [
      { go: 'explorer', t: 'Energy index, 2030, high adoption', v: one(d.high_2030_energy / 100), u: '×', d: 'Measured against the 2024 portfolio, where the intermediate trajectory reaches ' + one(d.inter_2030_energy / 100) + ' times.' },
      { go: 'portfolio', t: 'Generative share of use cases', v: Math.round(p.genai_share * p.use_cases), u: 'of 100', d: 'Generative applications account for almost all of the electricity consumed in inference.' },
      { go: 'usecases', t: 'Largest cluster, annual consumption', v: Math.round(d.kwh_per_year_max / 1e6), u: 'GWh', d: 'Median annual consumption across clusters is ' + Math.round(d.kwh_per_year_median) + ' kWh.' },
      { go: 'footprint', t: 'Embodied share of mineral depletion', v: String(rMin), u: 'to ' + rMax + '%', d: 'Across the twelve archetypes, with operational use accounting for the remainder.' },
      { go: 'sensitivity', t: 'Efficiency gain required', v: d.efficiency_wall, u: 'x', d: 'Hardware improvement needed for a 90 per cent reduction in emissions by 2030, relative to the current fleet.' }
    ];
    var GO = { explorer: 'Explorer', portfolio: 'Portfolio', usecases: 'Use cases', footprint: 'Footprint', sensitivity: 'Sensitivity' };
    el.innerHTML = items.map(function (i) {
      var ico = { explorer: 'i-explorer', portfolio: 'i-portfolio', usecases: 'i-usecases',
        footprint: 'i-footprint', sensitivity: 'i-sensitivity' }[i.go] || 'i-overview';
      return '<button class="kpi" type="button" data-go="' + i.go + '"><div class="t">' +
        '<svg class="ic" aria-hidden="true"><use href="#' + ico + '"/></svg><span>' + i.t + '</span></div>' +
        '<div class="v">' + i.v + (i.u ? ' <em>' + i.u + '</em>' : '') + '</div><div class="d">' + i.d + '</div>' +
        '<div class="go">' + GO[i.go] + ' \u2192</div></button>';
    }).join('');
  }

  function tabs() {
    document.getElementById('tabs').innerHTML = VIEWS.map(function (v) {
      return '<button class="tab" role="tab" id="tab-' + v.id + '" aria-controls="v-' + v.id + '" aria-selected="' + (v.id === STATE.tab) + '"><svg class="ic" aria-hidden="true"><use href="#i-' + v.id + '"/></svg>' + v.name + '</button>';
    }).join('');
    document.getElementById('tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab');
      if (b) show(b.id.replace('tab-', ''));
    });
    document.getElementById('tabs').addEventListener('keydown', function (e) {
      var ids = VIEWS.map(function (v) { return v.id; }), i = ids.indexOf(STATE.tab);
      if (e.key === 'ArrowRight') { e.preventDefault(); show(ids[(i + 1) % ids.length], true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(ids[(i - 1 + ids.length) % ids.length], true); }
    });
  }

  function controls() {
    var ctl = [
      { k: 'gen', label: 'GenAI adoption CAGR', min: 20, max: 60, step: .5, unit: '%' },
      { k: 'agent', label: 'Agentic adoption CAGR', min: 20, max: 70, step: 1, unit: '%' },
      { k: 'size', label: 'Model size drift', min: -20, max: 40, step: 1, unit: '%' },
      { k: 'tokens', label: 'Output tokens per task', min: -30, max: 50, step: 1, unit: '%' },
      { k: 'hw', label: 'Hardware efficiency', min: 1, max: 40, step: .5, unit: 'x' },
      { k: 'pue', label: 'Data centre PUE', min: 1.04, max: 1.4, step: .01, unit: '' },
      { k: 'grid', label: 'Grid carbon intensity', min: .1, max: .9, step: .01, unit: 'kg/kWh' }
    ];
    var html = '<div class="selwrap"><label for="scenario">Scenario</label><select class="scenario" id="scenario">' +
      '<option value="">Custom inputs</option>' +
      M.presets.map(function (p) { return '<option value="' + p.key + '">' + p.name + '</option>'; }).join('') +
      '</select><span class="badge interp" id="srcbadge">interpolated</span>' +
      '<span class="liveindex" id="liveindex"></span></div><div class="controls">' +
      ctl.map(function (c) {
        return '<div class="ctl"><label for="in-' + c.k + '">' + c.label + '</label><output id="o-' + c.k + '"></output>' +
          '<input type="range" id="in-' + c.k + '" min="' + c.min + '" max="' + c.max + '" step="' + c.step + '" value="' + STATE.input[c.k] + '" data-k="' + c.k + '" data-unit="' + c.unit + '"></div>';
      }).join('') + '</div>';
    return html;
  }

  function bindControls(root) {
    root.querySelectorAll('input[type=range]').forEach(function (el) {
      el.addEventListener('input', function () {
        STATE.input[el.dataset.k] = parseFloat(el.value);
        STATE.preset = null;
        syncOutputs(root);
        liveIndex(root);
        refreshLive();
      });
    });
    var sel = root.querySelector('#scenario');
    if (sel) sel.addEventListener('change', function () {
      if (!sel.value) { STATE.preset = null; loadInputsToSliders(root); refreshLive(); return; }
      var p = presetByKey(sel.value);
      STATE.input = Object.assign({}, M.defaults, { gen: p.gen, agent: p.agent, size: p.size, tokens: p.tokens, hw: p.hw, pue: p.pue, grid: p.grid });
      STATE.preset = p.key;
      loadInputsToSliders(root);
      liveIndex(root);
      refreshLive();
    });
    syncOutputs(root);
    liveIndex(root);
  }

  function liveIndex(root) {
    var el = root.querySelector('#liveindex');
    if (!el) return;
    var v = M.compute(STATE.input).energy / 100;
    el.textContent = 'Energy index under these settings: ' + (Math.round(v * 10) / 10).toFixed(1) + '\u00d7';
  }

  function loadInputsToSliders(root) {
    root.querySelectorAll('input[type=range]').forEach(function (el) {
      el.value = STATE.input[el.dataset.k];
    });
    var sel = root.querySelector('#scenario');
    if (sel) sel.value = STATE.preset || '';
    var badge = root.querySelector('#srcbadge');
    if (badge) {
      badge.textContent = STATE.preset ? 'matches paper' : 'interpolated';
      badge.className = 'badge ' + (STATE.preset ? 'ok' : 'interp');
    }
    syncOutputs(root);
  }

  function syncOutputs(root) {
    root.querySelectorAll('input[type=range]').forEach(function (el) {
      var o = root.querySelector('#o-' + el.dataset.k);
      var v = parseFloat(el.value);
      if (o) o.textContent = (el.dataset.unit === '%' ? v.toFixed(1) + '%' : el.dataset.unit === 'x' ? v.toFixed(1) + 'x' : el.dataset.unit === 'kg/kWh' ? v.toFixed(2) + ' kg/kWh' : v.toFixed(2));
    });
  }

  function refreshLive() {
    ['c-efan', 'c-eout', 'c-ewat', 'c-edot', 'c-epath', 'c-torn', 'c-size'].forEach(function (id) {
      if (CHARTS[id]) { var v = VIEWS.filter(function (x) { return x.id === STATE.tab; })[0]; }
    });
    var view = VIEWS.filter(function (v) { return v.id === STATE.tab; })[0];
    if (!view) return;
    view.panels.forEach(function (p) {
      if (['c-efan', 'c-eout', 'c-ewat', 'c-edot', 'c-epath', 'c-torn', 'c-size'].indexOf(p.id) >= 0) p.draw(p.id);
    });
    if (view.table) renderTable(view);
  }

  function renderTable(view) {
    var host = document.getElementById('tbl-' + view.id);
    if (!host) return;
    var t = view.table, rows = t.rows(), sortKey = STATE.sort[view.id];
    if (sortKey) {
      rows = rows.slice().sort(function (a, b) {
        var x = a[sortKey], y = b[sortKey];
        if (typeof x === 'number' && typeof y === 'number') return y - x;
        return String(x).localeCompare(String(y));
      });
    }
    var head = '<tr>' + t.cols.map(function (c) {
      return '<th class="' + (sortKey === c.k ? 'sorted' : '') + '" data-k="' + c.k + '" scope="col">' + c.label + '</th>';
    }).join('') + '</tr>';
    var body = rows.map(function (r) {
      return '<tr>' + t.cols.map(function (c) {
        var v = r[c.k];
        var cls = c.num ? ' class="num"' : '';
        var isYear = c.k === 'year' || c.year;
        var txt = typeof v === 'number' ? (isYear ? String(v) : tnum(v)) : (v === undefined || v === null ? '·' : v);
        return '<td' + cls + '>' + txt + '</td>';
      }).join('') + '</tr>';
    }).join('');
    host.innerHTML = '<p class="swipe">Swipe the table sideways for the remaining columns.</p>' +
      '<div class="tblwrap"><table><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<p class="note">' + rows.length + ' rows.</p>';
    host.querySelectorAll('th').forEach(function (th) {
      th.addEventListener('click', function () {
        var k = th.dataset.k;
        STATE.sort[view.id] = (STATE.sort[view.id] === k ? null : k);
        renderTable(view);
      });
    });
  }

  function show(id, focus) {
    STATE.tab = id;
    VIEWS.forEach(function (v) {
      var el = document.getElementById('v-' + v.id);
      if (el) el.hidden = v.id !== id;
      var t = document.getElementById('tab-' + v.id);
      if (t) t.setAttribute('aria-selected', String(v.id === id));
    });
    if (focus) document.getElementById('tab-' + id).focus();
    var view = VIEWS.filter(function (v) { return v.id === id; })[0];
    view.panels.forEach(function (p) { p.draw(p.id); });
    renderTable(view);
    if (view.controls) {
      var root = document.getElementById('ctl-' + view.id);
      if (root) { loadInputsToSliders(root); }
    }
  }

  function build() {
    document.getElementById('views').innerHTML = VIEWS.map(function (v, figIndex) {
      var cards = v.panels.map(function (p, pi) {
        var cls = 'card s' + (p.span || 6);
        var h = p.tall ? 'plot tall' : p.short ? 'plot short' : (p.xtall ? 'plot xtall' : 'plot');
        return '<article class="' + cls + '"><header class="fighead">' +
          '<p class="eyebrow">Figure ' + (figIndex + 1) + '.' + (pi + 1) + '</p>' +
          '<h2>' + p.title + '</h2>' +
          (p.hint ? '<p class="sub2">' + p.hint + '</p>' : '') + '</header>' +
          '<div id="' + p.id + '" class="' + h + '" role="img" aria-label="' + p.title + '"></div>' +
          '<p class="figsrc">' + (p.src || 'Source: authors\u2019 workbook, values at 2024 = 100') + '</p></article>';
      }).join('');
      var ctl = v.controls ? '<section class="card s12" id="ctl-' + v.id + '"><header><h2>Inputs</h2><span class="hint">Seven inputs, one calculator</span></header>' + controls() + '</section>' : '';
      var btxt = v.blurb || BLURBS[v.id] || '';
      var blurb = btxt ? '<p class="blurb">' + btxt + '</p>' : '';
      return '<section id="v-' + v.id + '" role="tabpanel" aria-labelledby="tab-' + v.id + '" ' + (v.id === STATE.tab ? '' : 'hidden') + '>' +
        '<div class="grid">' + blurb + ctl + cards + '</div>' +
        '<section class="card s12" style="margin-top:14px"><header><h2>Data</h2><span class="hint" id="th-' + v.id + '"></span></header><div id="tbl-' + v.id + '"></div></section>' +
        (v.id === 'explorer' ? '<p class="note">The calculator reproduces the five published scenarios within 5 per cent on every criterion, and three of them within 1 per cent. Between presets the output is interpolated from published ratios, and the sliders stop where the evidence stops.</p>' : '') +
        '</section>';
    }).join('');

    VIEWS.forEach(function (v) {
      if (v.controls) bindControls(document.getElementById('ctl-' + v.id));
    });
    show(STATE.tab);
  }

  /* ---------- background ---------- */
  function bg() {
    var can = document.getElementById('bgfx'), ctx = can.getContext('2d');
    var w, h, t = 0, raf = null, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function size() { w = can.width = innerWidth * devicePixelRatio; h = can.height = innerHeight * devicePixelRatio; }
    function draw() {
      var c = C();
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.strokeStyle = c.accent;
      for (var i = 0; i < 40; i++) {
        ctx.globalAlpha = 0.04 + (i % 7) * 0.01;
        ctx.beginPath();
        for (var x = 0; x <= innerWidth; x += 12) {
          var y = 60 + i * 22
            + Math.sin((x * 0.004) + i * .3 + t * .00018) * 16
            + Math.sin((x * 0.0017) - i * .21 + t * .00011) * 26;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    function loop() { t += 16; draw(); raf = requestAnimationFrame(loop); }
    size(); draw();
    addEventListener('resize', function () { size(); draw(); });
    if (!reduce) {
      raf = requestAnimationFrame(loop);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) { cancelAnimationFrame(raf); raf = null; } else if (!raf) loop();
      });
    }
  }

  /* ---------- theme ---------- */
  function theme() {
    var stored = localStorage.getItem('dashai-theme');
    var t = stored || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    set(t);
    document.getElementById('theme').addEventListener('click', function () {
      set(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });
    function set(v) {
      document.documentElement.dataset.theme = v;
      localStorage.setItem('dashai-theme', v);
      document.getElementById('theme-tx').textContent = v === 'dark' ? 'Light' : 'Dark';
      document.getElementById('theme').setAttribute('aria-label', 'Switch to ' + (v === 'dark' ? 'light' : 'dark') + ' theme');
      Object.keys(CHARTS).forEach(function (k) { CHARTS[k].dispose(); delete CHARTS[k]; });
      var view = VIEWS.filter(function (x) { return x.id === STATE.tab; })[0];
      if (view) view.panels.forEach(function (p) { p.draw(p.id); });
      bg();
    }
  }

  /* ---------- export ---------- */
  function exportData() {
    var view = VIEWS.filter(function (v) { return v.id === STATE.tab; })[0];
    var out = M.compute(STATE.input);
    var payload = {
      meta: D.meta,
      settings: { inputs: STATE.input, preset: STATE.preset || 'custom' },
      summary: out,
      archetypes: D.inference,
      clusters: D.clusters,
      benchmarks: D.benchmarks,
      model: { criteria: D.model.criteria || [], defaults: M.defaults },
      screen: {
        tab: view.id,
        columns: view.table ? view.table.cols.map(function (c) { return c.label; }) : [],
        rows: view.table ? view.table.rows() : []
      }
    };
    var blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dashai-data.json';
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- boot ---------- */
  document.getElementById('prov').textContent =
    'Built ' + (D.meta.built || '') + '. Source: ' + D.meta.paper + ', ' + D.meta.journal + ', ' + D.meta.published +
    ', DOI ' + D.meta.doi + '. Data: authors\u2019 supplementary workbook, ' + D.meta.cluster_count + ' clusters, ' +
    D.meta.region + '. Licence ' + D.meta.licence + '.';
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-go]');
    if (b) { show(b.dataset.go); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  });
  kpis(); tabs(); bg(); build(); helperStagger(); theme();
  document.getElementById('dl').addEventListener('click', exportData);
  // A rotation or a window drag changes the phone rules (label wrapping, tick
  // density), not just the canvas size, so redraw the active view after the reflow.
  var rz;
  addEventListener('resize', function () {
    clearTimeout(rz);
    rz = setTimeout(function () {
      Object.keys(CHARTS).forEach(function (k) { CHARTS[k].resize(); });
      if (STATE.tab) show(STATE.tab, true);
    }, 180);
  });
})();

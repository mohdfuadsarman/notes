/* =========================================================
   Visual components for the notes
   - Line charts drawn from the real functions (data-chart="...")
     with direct labels, a hover crosshair and a "show the numbers" table
   - Loop visualiser (data-loops): every cell is one run of the
     innermost statement, so step counts become areas you can see
   ========================================================= */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function el(name, attrs, text) {
    var e = document.createElementNS(NS, name);
    for (var a in attrs) e.setAttribute(a, attrs[a]);
    if (text != null) e.textContent = text;
    return e;
  }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function lg(x) { return Math.log(x) / Math.LN2; }
  function fmt(v) { return Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(2); }

  // ---------------- chart definitions ----------------
  var CHARTS = {
    // Big-O / Omega / Theta "sandwich" for f(n) = 3n + 2
    bounds: {
      title: 'f(n) = 3n + 2 sits between a floor (3n) and a ceiling (4n) once n ≥ 2',
      x: [0, 8], y: [0, 34], xTicks: [0, 1, 2, 3, 4, 5, 6, 7, 8], yTicks: [0, 8, 16, 24, 32],
      xLabel: 'input size n', yLabel: 'steps',
      samples: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      shadeBefore: 2,
      vline: { x: 2, label: 'N = 2: from here on, the rules hold' },
      band: { lo: 2, hi: 0, from: 2 },          // fill between series[2] (floor) and series[0] (ceiling) for x ≥ 2
      series: [
        { name: '🏠 Ceiling 4n → O(n)', fn: function (n) { return 4 * n; }, slot: 1 },
        { name: 'f(n) = 3n + 2', fn: function (n) { return 3 * n + 2; }, slot: 2, thick: true },
        { name: '🪵 Floor 3n → Ω(n)', fn: function (n) { return 3 * n; }, slot: 3 }
      ],
      notes: [
        { x: 0.15, y: 26, text: 'before N: ignore', muted: true },
        { x: 5.6, y: 13, text: '🥪 trapped between → Θ(n)' }
      ]
    },
    // the Big-O ladder
    growth: {
      title: 'How fast each class grows (the line leaves the top when it gets too big)',
      x: [1, 20], y: [0, 100], xTicks: [1, 5, 10, 15, 20], yTicks: [0, 25, 50, 75, 100],
      xLabel: 'input size n', yLabel: 'steps',
      samples: [1, 2, 4, 8, 10, 16, 20],
      series: [
        { name: 'log n', fn: function (n) { return lg(n); }, slot: 1 },
        { name: 'n', fn: function (n) { return n; }, slot: 2 },
        { name: 'n log n', fn: function (n) { return n * lg(n); }, slot: 3 },
        { name: 'n²', fn: function (n) { return n * n; }, slot: 4 },
        { name: '2ⁿ', fn: function (n) { return Math.pow(2, n); }, slot: 5 }
      ]
    },
    // a·n^k / lg n is O(n^k) but not Θ(n^k): divide everything by n^k
    lgn: {
      title: 'Divide everything by nᵏ: f(n)/nᵏ = a / lg n (here a = 1)',
      x: [2, 256], y: [0, 1.2], xTicks: [2, 64, 128, 192, 256], yTicks: [0, 0.25, 0.5, 0.75, 1],
      xLabel: 'input size n', yLabel: 'f(n) / nᵏ',
      samples: [2, 4, 8, 16, 32, 64, 128, 256],
      series: [
        { name: '🏠 Ceiling c = a ✔', fn: function () { return 1; }, slot: 1 },
        { name: 'a / lg n', fn: function (n) { return 1 / lg(n); }, slot: 2, thick: true },
        { name: '🪵 Floor c = 0.2 ✘', fn: function () { return 0.2; }, slot: 3, dash: true }
      ],
      vline: { x: 32, label: 'n = 2^(a/c) = 32: floor broken ✘' },
      notes: [
        { x: 60, y: 0.62, text: 'a / lg n keeps sinking, so it drops below ANY floor', muted: true }
      ]
    }
  };

  function lineChart(host, cfg) {
    var W = 680, H = 360, M = { l: 52, r: 210, t: 16, b: 46 };
    var pw = W - M.l - M.r, ph = H - M.t - M.b;
    function X(v) { return M.l + (v - cfg.x[0]) / (cfg.x[1] - cfg.x[0]) * pw; }
    function Y(v) { return M.t + ph - (v - cfg.y[0]) / (cfg.y[1] - cfg.y[0]) * ph; }
    var wrap = h('figure', 'ig-chart-fig');
    var cap = h('figcaption', 'ig-chart-title'); cap.textContent = cfg.title; wrap.appendChild(cap);
    var box = h('div', 'ig-chart-box');
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'ig-svg', role: 'img', 'aria-label': cfg.title });
    box.appendChild(svg); wrap.appendChild(box);

    // grid + axes (recessive)
    cfg.yTicks.forEach(function (t) {
      svg.appendChild(el('line', { x1: M.l, x2: M.l + pw, y1: Y(t), y2: Y(t), class: 'g-grid' }));
      svg.appendChild(el('text', { x: M.l - 8, y: Y(t) + 4, 'text-anchor': 'end', class: 'g-tick' }, fmt(t)));
    });
    cfg.xTicks.forEach(function (t) {
      svg.appendChild(el('text', { x: X(t), y: M.t + ph + 18, 'text-anchor': 'middle', class: 'g-tick' }, fmt(t)));
    });
    svg.appendChild(el('line', { x1: M.l, x2: M.l + pw, y1: Y(cfg.y[0]), y2: Y(cfg.y[0]), class: 'g-axis' }));
    svg.appendChild(el('line', { x1: M.l, x2: M.l, y1: M.t, y2: M.t + ph, class: 'g-axis' }));
    svg.appendChild(el('text', { x: M.l + pw / 2, y: H - 8, 'text-anchor': 'middle', class: 'g-label' }, cfg.xLabel + ' →'));
    svg.appendChild(el('text', { x: 14, y: M.t + ph / 2, 'text-anchor': 'middle', class: 'g-label', transform: 'rotate(-90 14 ' + (M.t + ph / 2) + ')' }, cfg.yLabel + ' →'));

    var clipId = 'clip' + Math.random().toString(36).slice(2);
    var defs = el('defs', {}); var cp = el('clipPath', { id: clipId });
    cp.appendChild(el('rect', { x: M.l, y: M.t, width: pw, height: ph })); defs.appendChild(cp); svg.appendChild(defs);
    var plot = el('g', { 'clip-path': 'url(#' + clipId + ')' }); svg.appendChild(plot);

    if (cfg.shadeBefore != null) plot.appendChild(el('rect', { x: M.l, y: M.t, width: X(cfg.shadeBefore) - M.l, height: ph, class: 'g-ignore' }));
    var STEPS = 240;
    function pts(fn, from, to) {
      var out = [];
      for (var i = 0; i <= STEPS; i++) { var v = from + (to - from) * i / STEPS; out.push([v, fn(v)]); }
      return out;
    }
    if (cfg.band) {
      var lo = cfg.series[cfg.band.lo].fn, hi = cfg.series[cfg.band.hi].fn;
      var top = pts(hi, cfg.band.from, cfg.x[1]), bot = pts(lo, cfg.band.from, cfg.x[1]).reverse();
      var d = top.concat(bot).map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join('') + 'Z';
      plot.appendChild(el('path', { d: d, class: 'g-band' }));
    }
    if (cfg.vline) {
      svg.appendChild(el('line', { x1: X(cfg.vline.x), x2: X(cfg.vline.x), y1: M.t, y2: M.t + ph, class: 'g-vline' }));
      svg.appendChild(el('text', { x: X(cfg.vline.x) + 6, y: M.t + 14, class: 'g-vtext' }, cfg.vline.label));
    }
    // series lines + end labels
    var ends = [];
    cfg.series.forEach(function (s) {
      var p = pts(s.fn, cfg.x[0] === 0 && s.fn(0) !== s.fn(0) ? 0.01 : cfg.x[0], cfg.x[1]).filter(function (q) { return isFinite(q[1]); });
      var d = p.map(function (q, i) { return (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ',' + Y(Math.min(q[1], cfg.y[1] * 1.5)).toFixed(1); }).join('');
      plot.appendChild(el('path', { d: d, class: 'g-line s' + s.slot + (s.thick ? ' thick' : '') + (s.dash ? ' dash' : '') }));
      // label at the right edge, or where it leaves the top
      var last = p[p.length - 1], ex = last[0], ey = last[1];
      if (ey > cfg.y[1]) { for (var i = 0; i < p.length; i++) if (p[i][1] > cfg.y[1]) { ex = p[i][0]; ey = cfg.y[1]; break; } }
      ends.push({ s: s, x: X(ex), y: Y(ey), clipped: ex < cfg.x[1] });
    });
    // de-collide labels on the right gutter
    var right = ends.filter(function (e) { return !e.clipped; }).sort(function (a, b) { return a.y - b.y; });
    for (var i = 1; i < right.length; i++) if (right[i].y - right[i - 1].y < 18) right[i].y = right[i - 1].y + 18;
    ends.forEach(function (e) {
      var lx = e.clipped ? e.x + 4 : M.l + pw + 10, ly = e.clipped ? M.t - 2 + 12 : e.y + 4;
      if (e.clipped) { lx = e.x + 6; ly = M.t + 12; }
      var g = el('g', {});
      g.appendChild(el('line', { x1: lx, x2: lx + 14, y1: ly - 4, y2: ly - 4, class: 'g-line s' + e.s.slot + (e.s.dash ? ' dash' : '') }));
      g.appendChild(el('text', { x: lx + 18, y: ly, class: 'g-end' }, e.s.name + (e.clipped ? ' ↑' : '')));
      svg.appendChild(g);
    });
    (cfg.notes || []).forEach(function (nt) {
      svg.appendChild(el('text', { x: X(nt.x), y: Y(nt.y), class: 'g-note' + (nt.muted ? ' muted' : '') }, nt.text));
    });

    // hover crosshair + tooltip (snaps to the sample points)
    var tip = h('div', 'ig-tip'); tip.hidden = true; box.appendChild(tip);
    var cross = el('line', { y1: M.t, y2: M.t + ph, class: 'g-cross', visibility: 'hidden' }); svg.appendChild(cross);
    var dots = cfg.series.map(function (s) { var c = el('circle', { r: 5, class: 'g-dot s' + s.slot, visibility: 'hidden' }); svg.appendChild(c); return c; });
    var hit = el('rect', { x: M.l, y: M.t, width: pw, height: ph, fill: 'transparent' }); svg.appendChild(hit);
    function move(evt) {
      var r = svg.getBoundingClientRect(), sx = (evt.clientX - r.left) / r.width * W;
      var best = cfg.samples[0];
      cfg.samples.forEach(function (v) { if (Math.abs(X(v) - sx) < Math.abs(X(best) - sx)) best = v; });
      cross.setAttribute('x1', X(best)); cross.setAttribute('x2', X(best)); cross.setAttribute('visibility', 'visible');
      var rows = cfg.series.map(function (s, i) {
        var v = s.fn(best);
        if (v <= cfg.y[1]) { dots[i].setAttribute('cx', X(best)); dots[i].setAttribute('cy', Y(v)); dots[i].setAttribute('visibility', 'visible'); }
        else dots[i].setAttribute('visibility', 'hidden');
        return '<div><i class="sw s' + s.slot + '"></i>' + s.name + ': <b>' + fmt(v) + '</b></div>';
      });
      tip.innerHTML = '<div class="tt-h">n = ' + best + '</div>' + rows.join('');
      tip.hidden = false;
      var px = X(best) / W * r.width;
      tip.style.left = Math.min(px + 12, r.width - 200) + 'px';
      tip.style.top = '10px';
    }
    function leave() { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); dots.forEach(function (d) { d.setAttribute('visibility', 'hidden'); }); }
    hit.addEventListener('mousemove', move); hit.addEventListener('mouseleave', leave);
    hit.addEventListener('touchstart', function (e) { move(e.touches[0]); }, { passive: true });

    // table view
    var det = h('details', 'ig-table'); det.appendChild(h('summary', null, 'Show the numbers'));
    var tbl = '<div class="tbl"><table><tr><th>n</th>' + cfg.series.map(function (s) { return '<th>' + s.name + '</th>'; }).join('') + '</tr>' +
      cfg.samples.map(function (v) { return '<tr><td>' + v + '</td>' + cfg.series.map(function (s) { return '<td>' + fmt(s.fn(v)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
    det.appendChild(h('div', 'body', tbl));
    wrap.appendChild(det);
    host.innerHTML = ''; host.appendChild(wrap);
  }

  // ---------------- loop visualiser ----------------
  var LOOPS = {
    linear: { label: 'One loop', code: 'for (i = 1; i <= n; i++)\n  cout << "*";', rows: function (n) { return [n]; }, formula: function (n) { return 'n = ' + n; }, big: 'O(n)', nMax: 12 },
    square: { label: 'Nested n × n', code: 'for (i = 1; i <= n; i++)\n  for (j = 1; j <= n; j++)\n    cout << "*";', rows: function (n) { var r = []; for (var i = 0; i < n; i++) r.push(n); return r; }, formula: function (n) { return 'n × n = ' + n * n; }, big: 'O(n²)', nMax: 12 },
    triangle: { label: 'Inner j < i', code: 'for (i = 1; i <= n; i++)\n  for (j = 1; j < i; j++)\n    cout << "*";', rows: function (n) { var r = []; for (var i = 1; i <= n; i++) r.push(i - 1); return r; }, formula: function (n) { return 'n(n−1)/2 = ' + n * (n - 1) / 2; }, big: 'O(n²)', nMax: 12 },
    doubling: { label: 'i = i * 2', code: 'for (i = 1; i <= n; i = i * 2)\n  cout << "*";', rows: function (n) { return [Math.floor(lg(n)) + 1]; }, formula: function (n) { return '⌊log₂n⌋ + 1 = ' + (Math.floor(lg(n)) + 1); }, big: 'O(log n)', nMax: 64, cellLabel: function (r, c) { return String(Math.pow(2, c)); } },
    nlogn: { label: 'n × doubling', code: 'for (i = 1; i <= n; i++)\n  for (j = 1; j <= n; j = j * 2)\n    cout << "*";', rows: function (n) { var r = [], d = Math.floor(lg(n)) + 1; for (var i = 0; i < n; i++) r.push(d); return r; }, formula: function (n) { return 'n × (⌊log₂n⌋ + 1) = ' + n * (Math.floor(lg(n)) + 1); }, big: 'O(n log n)', nMax: 16 }
  };
  function loopViz(host) {
    var state = { kind: host.dataset.loops || 'square', n: 6 };
    if (state.kind === 'doubling') state.n = 16;
    host.classList.add('loopviz');
    var tabs = h('div', 'lv-tabs'), body = h('div', 'lv-body'), code = h('pre', 'lv-code'), side = h('div', 'lv-side');
    var grid = h('div', 'lv-grid'), out = h('div', 'lv-out');
    var ctrl = h('div', 'lv-ctrl');
    var lab = h('label', null, 'n = <b>6</b>'), rng = document.createElement('input');
    rng.type = 'range'; rng.min = 1; rng.setAttribute('aria-label', 'n');
    var play = h('button', 'lv-play', '▶ Watch it run'); play.type = 'button';
    ctrl.appendChild(lab); ctrl.appendChild(rng); ctrl.appendChild(play);
    Object.keys(LOOPS).forEach(function (k) {
      var b = h('button', null, LOOPS[k].label); b.type = 'button'; b.dataset.k = k;
      b.addEventListener('click', function () { state.kind = k; state.n = Math.min(state.n, LOOPS[k].nMax); if (k === 'doubling' && state.n < 8) state.n = 16; draw(); });
      tabs.appendChild(b);
    });
    rng.addEventListener('input', function () { state.n = Number(rng.value); draw(); });
    play.addEventListener('click', function () { draw(true); });
    side.appendChild(code); side.appendChild(ctrl); side.appendChild(out);
    body.appendChild(side); body.appendChild(grid);
    host.innerHTML = ''; host.appendChild(tabs); host.appendChild(body);
    host.appendChild(h('div', 'lv-hint', 'Each square = one run of the innermost line. The <b>shape</b> of the squares is the complexity: a line = n, a square = n², a triangle = about half a square (still n²), a short row = log n.'));
    function draw(animate) {
      var L = LOOPS[state.kind], n = state.n;
      Array.prototype.forEach.call(tabs.children, function (b) { b.classList.toggle('on', b.dataset.k === state.kind); });
      rng.max = L.nMax; rng.value = n; lab.innerHTML = 'n = <b>' + n + '</b>';
      code.textContent = L.code;
      grid.innerHTML = '';
      var rows = L.rows(n), k = 0, total = 0;
      rows.forEach(function (cnt, r) {
        var row = h('div', 'lv-row');
        var tag = h('span', 'lv-tag', rows.length > 1 ? 'i=' + (r + 1) : ''); row.appendChild(tag);
        if (!cnt) row.appendChild(h('span', 'lv-zero', '0 runs'));
        for (var c = 0; c < cnt; c++) {
          var cell = h('span', 'lv-cell k-' + state.kind, L.cellLabel ? L.cellLabel(r, c) : '');
          if (animate) { cell.style.animationDelay = (k * Math.min(60, 2400 / Math.max(1, rows.reduce(function (a, b) { return a + b; }, 0)))) + 'ms'; cell.classList.add('pop'); }
          row.appendChild(cell); k++;
        }
        total += cnt;
        grid.appendChild(row);
      });
      out.innerHTML = '<div class="lv-count">' + total + ' runs</div><div>' + L.formula(n) + '</div><div class="lv-big">' + L.big + '</div>';
    }
    draw();
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-chart]'), function (host) {
      var cfg = CHARTS[host.dataset.chart]; if (cfg) lineChart(host, cfg);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-loops]'), loopViz);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

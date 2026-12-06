/* ============================================================================
   AsyPad interface, part 1: state, the view, and drawing the preview.
   The preview follows Asymptote's own rules (pen widths in bp, dash fitting,
   label alignment, marker sizes) so what is on screen is what compiles.
   ========================================================================== */
var C = AsyCore;
var PI = Math.PI, TAU = Math.PI * 2;

var doc = C.newDoc();
var view = { cx: 0, cy: 0, z: 60 };          // z = screen pixels per unit
var ui = {
  tool: 'move', picks: [], sel: [], hover: null, cand: null, chooser: null, drag: null, press: null,
  grid: true, snap: true, paper: 'theme', minor: 0.2,
  opts: { radius: 2, length: 3, angle: 60, tickN: 1, tickT: 'stick', polyFill: true, circMode: 'point', inMode: 'in',
    withCentre: true, center: 'I', fn: 'x^2/4', fx0: -4, fx1: 4, fillCol: '#00ffff', fillTint: 0.1, multi: false },
  W: 800, H: 600, k: 2, a: C.BP_PER_CM, fig: null, labs: [], layout: [], raf: 0, gridKey: '', touch: false,
  recent: []
};
var el = {};
var KMIN = 1.4, KMAX = 9;

function $(id) { return document.getElementById(id); }
function sx(x) { return ui.W / 2 + (x - view.cx) * view.z; }
function sy(y) { return ui.H / 2 - (y - view.cy) * view.z; }
function ux(px) { return view.cx + (px - ui.W / 2) / view.z; }
function uy(py) { return view.cy - (py - ui.H / 2) / view.z; }
function n2(v) { return String(Math.round(v * 100) / 100); }
function n4(v) { return String(Math.round(v * 10000) / 10000); }
function colOf(c) { return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : '#000000'; }
function escHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function byId(id) { return doc._by ? doc._by.get(id) : C.getObj(doc, id); }

/* ---------- labels: TeX on screen --------------------------------------- */

var measureCache = {}, measurer = null, labelNodes = {};
var LOOK_FONTS = {
  times: 'STIX+Two+Text:ital,wght@0,400;0,700;1,400', utopia: 'Source+Serif+4:ital,wght@0,400;0,700;1,400',
  garamond: 'EB+Garamond:ital,wght@0,400;0,700;1,400', crimson: 'Crimson+Pro:ital,wght@0,400;0,700;1,400',
  libertine: 'Crimson+Pro:ital,wght@0,400;0,700;1,400', baskerville: 'Libre+Baskerville:ital,wght@0,400;0,700;1,400',
  charter: 'Charis+SIL:ital,wght@0,400;0,700;1,400', noto: 'Noto+Serif:ital,wght@0,400;0,700;1,400',
  humanist: 'Noto+Sans:ital,wght@0,400;0,700;1,400'
};
var loadedLooks = {};
function fontLook() { return C.fontById(doc.settings.font).look; }
function ensureLookFont() {
  var look = fontLook(), fam = LOOK_FONTS[look];
  if (!fam || loadedLooks[fam]) return;
  loadedLooks[fam] = 1;
  var l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=' + fam + '&display=swap';
  document.head.appendChild(l);
}

function texToKatex(tex) {
  var parts = String(tex).split('$'), out = '';
  for (var i = 0; i < parts.length; i++) {
    if (i % 2) out += parts[i];
    else if (parts[i]) out += '\\text{' + parts[i] + '}';
  }
  return out;
}

var GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ',
  iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ',
  chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  angle: '∠', triangle: '△', circ: '∘', cdot: '·', times: '×', perp: '⊥', parallel: '∥', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠',
  infty: '∞', ell: 'ℓ', pm: '±', sqrt: '√', approx: '≈', sim: '∼', cong: '≅', degree: '°', prime: '′', to: '→', quad: ' ', ldots: '…', dots: '…' };

// A rough stand-in used only until KaTeX has loaded (or when it cannot be reached).
function plainTex(tex) {
  var parts = String(tex).split('$'), out = '';
  for (var i = 0; i < parts.length; i++) {
    var s = parts[i];
    if (i % 2 === 0) { out += escHtml(s); continue; }
    s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1/$2').replace(/\\(?:text|mathrm|mathbf|mathit|overline|vec|hat|widehat|bar)\s*\{([^{}]*)\}/g, '$1');
    s = s.replace(/\^\s*\\circ/g, '°').replace(/\\([a-zA-Z]+)/g, function (m, w) { return GREEK[w] || w; }).replace(/\\[,;:! ]/g, ' ');
    s = escHtml(s).replace(/&#39;/g, '′');
    s = s.replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>').replace(/_(\S)/g, '<sub>$1</sub>').replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>').replace(/\^(\S)/g, '<sup>$1</sup>');
    s = s.replace(/[{}]/g, '').replace(/([A-Za-zα-ωΑ-Ω]+)(?![^<]*>)/g, '<i>$1</i>');
    out += s;
  }
  return '<span class="plain">' + out + '</span>';
}

function labelHTML(tex) {
  if (window.katex) {
    try { return window.katex.renderToString(texToKatex(tex), { throwOnError: false, output: 'html', strict: false }); } catch (e) { /* fall through */ }
  }
  return plainTex(tex);
}

// size and offset of a label's ink box, in ems
function measureLabel(tex) {
  var look = fontLook(), key = look + (window.katex ? '|k|' : '|p|') + tex, m = measureCache[key];
  if (m) return m;
  if (!measurer) {
    measurer = document.createElement('div');
    measurer.style.cssText = 'visibility:hidden;left:0;top:0;font-size:40px';
    el.labels.appendChild(measurer);
  }
  measurer.className = 'lbl';
  if (look !== 'cm') measurer.setAttribute('data-look', look); else measurer.removeAttribute('data-look');
  var html = labelHTML(tex);
  measurer.innerHTML = html;
  var base = measurer.getBoundingClientRect(), nodes = measurer.querySelectorAll('.base');
  var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, i, r;
  if (nodes.length) {
    for (i = 0; i < nodes.length; i++) {
      r = nodes[i].getBoundingClientRect();
      x0 = Math.min(x0, r.left); x1 = Math.max(x1, r.right); y0 = Math.min(y0, r.top); y1 = Math.max(y1, r.bottom);
    }
  } else {
    r = (measurer.firstChild && measurer.firstChild.getBoundingClientRect) ? measurer.firstChild.getBoundingClientRect() : base;
    x0 = r.left; x1 = r.right; y0 = r.top + 0.18 * 40; y1 = r.top + 0.9 * 40;
  }
  if (!(x1 > x0)) { x0 = base.left; x1 = base.left + 20; y0 = base.top; y1 = base.top + 28; }
  m = { ox: (x0 - base.left) / 40, oy: (y0 - base.top) / 40, w: (x1 - x0) / 40, h: (y1 - y0) / 40, html: html };
  measureCache[key] = m;
  return m;
}
function measureBp(tex, fs) { var m = measureLabel(tex), f = fs * C.TEXPT; return { w: m.w * f, h: m.h * f }; }
function forgetMeasures() { measureCache = {}; for (var k in labelNodes) { labelNodes[k].remove(); } labelNodes = {}; }

/* ---------- render loop ----------------------------------------------------- */

function invalidate() { if (!ui.raf) ui.raf = requestAnimationFrame(frame); }
function frame() { ui.raf = 0; render(); }

function render() {
  C.evalDoc(doc);
  ensureLookFont();
  ui.fig = C.figureScale(doc, measureBp);
  ui.a = ui.fig.a;
  ui.k = C.clamp(view.z / ui.a, KMIN, KMAX);
  ui.labs = C.labelItems(doc);
  layoutLabels();
  drawGrid();
  drawSheet();
  drawLabels();
  drawOverlay();
  updateCode();
  updateReadout();
}

function resize() {
  var r = el.canvas.getBoundingClientRect();
  ui.W = Math.max(50, r.width); ui.H = Math.max(50, r.height);
  ui.gridKey = '';
  if (ui.autoFit) fitView(); else invalidate();     // until the first touch, keep a fresh drawing framed while the page settles
}

function fitView() {
  C.evalDoc(doc);
  var fig = C.figureScale(doc, measureBp);
  if (!fig.box) { view.cx = 0; view.cy = 0; view.z = 60; ui.gridKey = ''; invalidate(); return; }
  var b = fig.box, w = Math.max(b[2] - b[0], 1e-6), h = Math.max(b[3] - b[1], 1e-6);
  var pad = ui.W < 520 ? 0.74 : 0.8;
  var z = Math.min(ui.W * pad / w, (ui.H - 40) * pad / h);
  if (!isFinite(z) || z > 400) z = Math.min(400, z || 60);
  view.z = C.clamp(z, 2, 20000); view.cx = (b[0] + b[2]) / 2; view.cy = (b[1] + b[3]) / 2;
  ui.gridKey = '';
  invalidate();
}

function updateReadout() {
  var f = ui.fig, t = '';
  if (f && !f.empty) t = 'figure ' + C.fmt(f.wBp / C.BP_PER_CM, 1) + ' × ' + C.fmt(f.hBp / C.BP_PER_CM, 1) + ' cm';
  if (el.readout.textContent !== t) el.readout.textContent = t;
}

/* ---------- grid --------------------------------------------------------------- */

function niceStep(raw) {
  var p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

function drawGrid() {
  var key = [view.cx, view.cy, view.z, ui.W, ui.H, ui.grid].join(',');
  if (key === ui.gridKey) return;
  ui.gridKey = key;
  var W = ui.W, H = ui.H, step = niceStep(80 / view.z), lead = Math.round(step / Math.pow(10, Math.floor(Math.log(step) / Math.LN10 + 1e-9)));
  var minor = step / (lead === 2 ? 4 : 5), s = '', i, v, p;
  ui.minor = minor;
  if (!ui.grid) { el.grid.innerHTML = ''; return; }
  var x0 = ux(0), x1 = ux(W), y0 = uy(H), y1 = uy(0), a = '', b = '';
  for (i = Math.ceil(x0 / minor); i * minor <= x1; i++) {
    v = i * minor; p = n2(sx(v));
    if (Math.abs(v / step - Math.round(v / step)) < 1e-6) b += 'M' + p + ' 0V' + n2(H); else a += 'M' + p + ' 0V' + n2(H);
  }
  for (i = Math.ceil(y0 / minor); i * minor <= y1; i++) {
    v = i * minor; p = n2(sy(v));
    if (Math.abs(v / step - Math.round(v / step)) < 1e-6) b += 'M0 ' + p + 'H' + n2(W); else a += 'M0 ' + p + 'H' + n2(W);
  }
  s += '<path d="' + a + '" stroke="var(--grid)" stroke-width="1" fill="none"/>';
  s += '<path d="' + b + '" stroke="var(--grid-strong)" stroke-width="1" fill="none"/>';
  var ax = sx(0), ay = sy(0);
  s += '<path d="M0 ' + n2(ay) + 'H' + n2(W) + 'M' + n2(ax) + ' 0V' + n2(H) + '" stroke="var(--axis)" stroke-width="1.2" fill="none"/>';
  var ty = C.clamp(ay + 13, 12, H - 6), tx = C.clamp(ax - 5, 26, W - 4), dec = Math.max(0, -Math.floor(Math.log(step) / Math.LN10 + 1e-9));
  for (i = Math.ceil(x0 / step); i * step <= x1; i++) {
    if (i === 0) continue;
    s += '<text class="grid-num" x="' + n2(sx(i * step)) + '" y="' + n2(ty) + '" text-anchor="middle">' + (i * step).toFixed(dec) + '</text>';
  }
  for (i = Math.ceil(y0 / step); i * step <= y1; i++) {
    if (i === 0) continue;
    s += '<text class="grid-num" x="' + n2(tx) + '" y="' + n2(sy(i * step) + 3.5) + '" text-anchor="end">' + (i * step).toFixed(dec) + '</text>';
  }
  el.grid.innerHTML = s;
}

/* ---------- shapes ---------------------------------------------------------------- */

function circleD(cx, cy, r) {
  // drawn anticlockwise from angle 0, as Asymptote does, so dashes land in the same places
  var X = sx(cx), Y = sy(cy), R = r * view.z;
  return 'M' + n2(X + R) + ' ' + n2(Y) + 'A' + n2(R) + ' ' + n2(R) + ' 0 1 0 ' + n2(X - R) + ' ' + n2(Y) + 'A' + n2(R) + ' ' + n2(R) + ' 0 1 0 ' + n2(X + R) + ' ' + n2(Y) + 'Z';
}
function arcD(X, Y, R, a0, sw) {
  // centre and radius in pixels, angles in radians, anticlockwise
  if (sw >= TAU - 1e-9) return 'M' + n2(X + R) + ' ' + n2(Y) + 'A' + n2(R) + ' ' + n2(R) + ' 0 1 0 ' + n2(X - R) + ' ' + n2(Y) + 'A' + n2(R) + ' ' + n2(R) + ' 0 1 0 ' + n2(X + R) + ' ' + n2(Y);
  return 'M' + n2(X + R * Math.cos(a0)) + ' ' + n2(Y - R * Math.sin(a0)) + 'A' + n2(R) + ' ' + n2(R) + ' 0 ' + (sw > PI ? 1 : 0) + ' 0 ' + n2(X + R * Math.cos(a0 + sw)) + ' ' + n2(Y - R * Math.sin(a0 + sw));
}
function dutyOf(o) { var p = C.dashPattern(o) || [8, 8]; return p[0] + p[1] > 0 ? C.clamp(p[0] / (p[0] + p[1]), 0.05, 0.95) : 0.5; }

function dashAttr(o, w, lenPx, cyclic) {
  if (!o.ds) return '';
  var n = o.dn | 0, k = ui.k, arr;
  if (n > 0) {
    if (o.ds === 'dotted') arr = [0, cyclic ? lenPx / n : (lenPx - 0.02) / Math.max(1, n - 1)];
    else { var duty = dutyOf(o), per = cyclic ? lenPx / n : lenPx / (n - 1 + duty); arr = [duty * per, (1 - duty) * per]; }
  } else {
    var pat = C.dashPattern(o); if (!pat) return '';
    arr = C.adjustDash(pat, w, lenPx / k, cyclic).map(function (v) { return v * k; });
  }
  return ' stroke-dasharray="' + arr.map(n4).join(' ') + '"';
}
function penW(o) { return o.w == null ? doc.settings.lw : o.w; }
function strokeAttr(o, lenPx, cyclic) {
  var w = penW(o);
  return ' fill="none" stroke="' + colOf(o.col) + '" stroke-width="' + n2(w * ui.k) + '"' + dashAttr(o, w, lenPx, cyclic);
}
function fillAttr(o) {
  return ' fill="' + C.tintHex(colOf(o.fill), o.ft) + '"' + (o.fo != null && o.fo < 1 ? ' fill-opacity="' + n2(o.fo) + '"' : '') + ' stroke="none"';
}

// tick marks (and the other interval markers) centred at a point, with the path running along (dx, dy)
function marksSvg(X, Y, dx, dy, o, scale) {
  var S = doc.settings, k = ui.k, n = o.tk | 0, kind = o.tkt || 'stick', w = penW(o), col = colOf(o.col), s = '', j;
  var nx = dy, ny = -dx;       // the mathematical left normal, in screen coordinates
  var common = ' fill="none" stroke="' + col + '" stroke-width="' + n2(w * k) + '"';
  if (kind === 'cross') {
    var L = S.tick * 0.5 * k;
    for (j = 0; j < 4; j++) {
      var a = PI / 4 + j * PI / 2, ex = Math.cos(a) * dx + Math.sin(a) * nx, ey = Math.cos(a) * dy + Math.sin(a) * ny;
      s += 'M' + n2(X) + ' ' + n2(Y) + 'L' + n2(X + L * ex) + ' ' + n2(Y + L * ey);
    }
    return '<path d="' + s + '"' + common + '/>';
  }
  if (kind === 'circle') return '<circle cx="' + n2(X) + '" cy="' + n2(Y) + '" r="' + n2(S.tick * 0.4 * k) + '"' + common + '/>';
  var offs = [], space, m = (n + 1) % 2, pos = 0, sign = 1;
  for (j = 1; j <= n; j++) { offs.push(pos - 0.5 * m); pos += j * sign; sign = -sign; }
  if (kind === 'tilde') {
    var sz = S.tick * 0.35 * k;
    space = 1.5 * sz;
    var pts = [[-1.5, -0.625], [-1.70320, 0.01124], [-1.29553, 0.69070], [-0.75, 0.625], [-0.43959, 0.58762], [-0.20983, 0.28910], [0, 0],
      [0.20983, -0.28910], [0.43959, -0.58762], [0.75, -0.625], [1.29553, -0.69070], [1.70320, -0.01124], [1.5, 0.625]];
    for (j = 0; j < offs.length; j++) {
      var d = '';
      for (var q = 0; q < pts.length; q++) {
        var lx = pts[q][0] * sz + offs[j] * space, ly = pts[q][1] * sz;
        d += (q === 0 ? 'M' : q % 3 === 1 ? 'C' : ' ') + n2(X + lx * dx + ly * nx) + ' ' + n2(Y + lx * dy + ly * ny);
      }
      s += d;
    }
    return '<path d="' + s + '"' + common + '/>';
  }
  var half = S.tick * (scale || 1) * k / 2;
  space = S.tickGap * k;
  for (j = 0; j < offs.length; j++) {
    var cx = X + offs[j] * space * dx, cy = Y + offs[j] * space * dy;
    s += 'M' + n2(cx - half * nx) + ' ' + n2(cy - half * ny) + 'L' + n2(cx + half * nx) + ' ' + n2(cy + half * ny);
  }
  return '<path d="' + s + '"' + common + '/>';
}

// one arrowhead with its tip at (X, Y), pointing along (dx, dy)
function headSvg(X, Y, dx, dy, o, size) {
  var k = ui.k, w = penW(o), col = colOf(o.col), L = size * k, nx = dy, ny = -dx;
  if (o.arh === 'simple') {
    var c = Math.cos(15 * PI / 180), sn = Math.sin(15 * PI / 180);
    return '<path d="M' + n2(X - L * (c * dx + sn * nx)) + ' ' + n2(Y - L * (c * dy + sn * ny)) + 'L' + n2(X) + ' ' + n2(Y) + 'L' + n2(X - L * (c * dx - sn * nx)) + ' ' + n2(Y - L * (c * dy - sn * ny)) +
      '" fill="none" stroke="' + col + '" stroke-width="' + n2(w * k) + '"/>';
  }
  var t = Math.tan((o.arh === 'hook' ? 22.5 : 15) * PI / 180) * L, bx = X - L * dx, by = Y - L * dy;
  return '<path d="M' + n2(X) + ' ' + n2(Y) + 'L' + n2(bx + t * nx) + ' ' + n2(by + t * ny) + 'L' + n2(bx - t * nx) + ' ' + n2(by - t * ny) + 'Z" fill="' + col + '" stroke="' + col + '" stroke-width="' + n2(w * k) + '"/>';
}
function arrowSize(o, lenPx) { return Math.min(o.ars || 15 * penW(o), 0.5 * lenPx / ui.k); }

function segSvg(o, g) {
  var X0 = sx(g.x0), Y0 = sy(g.y0), X1 = sx(g.x1), Y1 = sy(g.y1), len = C.hyp(X1 - X0, Y1 - Y0), s = '';
  if (len < 1e-6) return '';
  var dx = (X1 - X0) / len, dy = (Y1 - Y0) / len, size = arrowSize(o, len), cut = o.arh === 'simple' ? 0 : 0.6 * size * ui.k;
  var a0x = X0, a0y = Y0, a1x = X1, a1y = Y1, heads = '';
  if (o.ar === 'end' || o.ar === 'both') { heads += headSvg(X1, Y1, dx, dy, o, size); a1x -= cut * dx; a1y -= cut * dy; }
  if (o.ar === 'start' || o.ar === 'both') { heads += headSvg(X0, Y0, -dx, -dy, o, size); a0x += cut * dx; a0y += cut * dy; }
  if (o.ar === 'mid') {
    if ((o.arn | 0) > 1) {
      var tips = C.midArrowTips(o, doc.settings, len / ui.k);
      for (var j = 0; j < tips.length; j++) heads += headSvg(X0 + tips[j] * len * dx, Y0 + tips[j] * len * dy, dx, dy, o, size);
    } else heads += headSvg(X0 + (len / 2 + size * ui.k / 2) * dx, Y0 + (len / 2 + size * ui.k / 2) * dy, dx, dy, o, size);
  }
  s += '<path d="M' + n2(a0x) + ' ' + n2(a0y) + 'L' + n2(a1x) + ' ' + n2(a1y) + '"' + strokeAttr(o, len, false) + '/>' + heads;
  if (o.tk) {
    var p = C.segPoint(g, o.tkp == null ? 0.5 : o.tkp, o.k === 'pp');
    s += marksSvg(sx(p.x), sy(p.y), dx, dy, o, 1);
  }
  return s;
}

function arcSvg(o, g) {
  var X = sx(g.cx), Y = sy(g.cy), R = g.r * view.z, len = R * g.sw, s = '';
  s += '<path d="' + arcD(X, Y, R, g.a0, g.sw) + '"' + strokeAttr(o, len, false) + '/>';
  var size = arrowSize(o, len);
  function at(th, dir) { return [X + R * Math.cos(th), Y - R * Math.sin(th), -Math.sin(th) * dir, -Math.cos(th) * dir]; }
  var e;
  if (o.ar === 'end' || o.ar === 'both') { e = at(g.a0 + g.sw, 1); s += headSvg(e[0], e[1], e[2], e[3], o, size); }
  if (o.ar === 'start' || o.ar === 'both') { e = at(g.a0, -1); s += headSvg(e[0], e[1], e[2], e[3], o, size); }
  if (o.ar === 'mid') { e = at(g.a0 + g.sw / 2 + size * ui.k / 2 / R, 1); s += headSvg(e[0], e[1], e[2], e[3], o, size); }
  if (o.tk) { e = at(g.a0 + (o.tkp == null ? 0.5 : o.tkp) * g.sw, 1); s += marksSvg(e[0], e[1], e[2], e[3], o, 1); }
  return s;
}

function angSvg(o, g) {
  var S = doc.settings, m = C.angleMetrics(o, S), k = ui.k, X = sx(g.ox), Y = sy(g.oy), col = colOf(o.col), sw = n2(m.w * k), s = '';
  var square = o.rt === 'on' || (o.rt !== 'off' && g.right);
  if (square) {
    var L = m.side * k, ax = Math.cos(g.st), ay = -Math.sin(g.st), bx = Math.cos(g.st + g.sw), by = -Math.sin(g.st + g.sw);
    var p1 = n2(X + L * ax) + ' ' + n2(Y + L * ay), p2 = n2(X + L * (ax + bx)) + ' ' + n2(Y + L * (ay + by)), p3 = n2(X + L * bx) + ' ' + n2(Y + L * by);
    if (o.fill) s += '<path d="M' + n2(X) + ' ' + n2(Y) + 'L' + p1 + 'L' + p2 + 'L' + p3 + 'Z"' + fillAttr(o) + '/>';
    return s + '<path d="M' + p1 + 'L' + p2 + 'L' + p3 + '" fill="none" stroke="' + col + '" stroke-width="' + sw + '"/>';
  }
  if (o.fill) s += '<path d="M' + n2(X) + ' ' + n2(Y) + 'L' + arcD(X, Y, m.outer * k, g.st, g.sw).slice(1) + 'Z"' + fillAttr(o) + '/>';
  var mid = g.st + g.sw / 2;
  for (var i = 0; i < m.n; i++) {
    var R = (m.r + i * m.space) * k;
    s += '<path d="' + arcD(X, Y, R, g.st, g.sw) + '" fill="none" stroke="' + col + '" stroke-width="' + sw + '" stroke-linecap="butt"/>';
    if (o.tk) s += marksSvg(X + R * Math.cos(mid), Y - R * Math.sin(mid), -Math.sin(mid), -Math.cos(mid), { tk: o.tk, col: o.col, w: o.w }, 0.75);
  }
  return s;
}

function dotSvg(o, g) {
  if (o.ps === 'none') return '';
  var S = doc.settings, k = ui.k, d = (o.sz == null ? S.dot : o.sz), col = colOf(o.col), X = n2(sx(g.x)), Y = n2(sy(g.y));
  if (o.ps === 'open') return '<circle cx="' + X + '" cy="' + Y + '" r="' + n2(Math.max(0.2, (d - S.lw) / 2) * k) + '" fill="#ffffff" stroke="' + col + '" stroke-width="' + n2(S.lw * k) + '"/>';
  return '<circle cx="' + X + '" cy="' + Y + '" r="' + n2(d / 2 * k) + '" fill="' + col + '"/>';
}

function fnSvg(o, g) {
  var runs = C.sampleFn(g, 240), d = '', len = 0;
  for (var a = 0; a < runs.length; a++) {
    for (var i = 0; i < runs[a].length; i++) {
      var X = sx(runs[a][i][0]), Y = sy(runs[a][i][1]);
      if (Y < -4000 || Y > ui.H + 4000) { Y = C.clamp(Y, -4000, ui.H + 4000); }
      d += (i ? 'L' : 'M') + n2(X) + ' ' + n2(Y);
      if (i) len += C.hyp(X - sx(runs[a][i - 1][0]), Y - sy(runs[a][i - 1][1]));
    }
  }
  return d ? '<path d="' + d + '"' + strokeAttr(o, len, false) + '/>' : '';
}

function axesSvg() {
  // mirrors xaxis/yaxis with Ticks(NoZero, Step=1, Size=2) and Arrow(5) from Asymptote's graph module
  var r = C.axesRange(doc), k = ui.k, lw = doc.settings.lw, s = '', col = '#000000', i;
  var o = { col: col, w: lw, arh: '' };
  var X0 = sx(r[0]), X1 = sx(r[1]), Y0 = sy(0), Yb = sy(r[2]), Yt = sy(r[3]), Xz = sx(0), cut = 3 * k;
  s += '<path d="M' + n2(X0) + ' ' + n2(Y0) + 'L' + n2(X1 - cut) + ' ' + n2(Y0) + 'M' + n2(Xz) + ' ' + n2(Yb) + 'L' + n2(Xz) + ' ' + n2(Yt + cut) + '" fill="none" stroke="' + col + '" stroke-width="' + n2(lw * k) + '"/>';
  s += headSvg(X1, Y0, 1, 0, o, 5) + headSvg(Xz, Yt, 0, -1, o, 5);
  var t = '', fs = doc.settings.fs * C.TEXPT * k, font = ' font-size="' + n2(fs) + '" font-family="KaTeX_Main, Times New Roman, serif"';
  for (i = Math.ceil(r[0] - 1e-9); i <= Math.floor(r[1] + 1e-9); i++) if (i !== 0) {
    t += 'M' + n2(sx(i)) + ' ' + n2(Y0 - 2 * k) + 'V' + n2(Y0 + 2 * k);
    s += '<text x="' + n2(sx(i)) + '" y="' + n2(Y0 + 2 * k + fs * 1.05) + '" text-anchor="middle"' + font + '>' + (i < 0 ? '\u2212' + (-i) : i) + '</text>';
  }
  for (i = Math.ceil(r[2] - 1e-9); i <= Math.floor(r[3] + 1e-9); i++) if (i !== 0) {
    t += 'M' + n2(Xz - 2 * k) + ' ' + n2(sy(i)) + 'H' + n2(Xz + 2 * k);
    s += '<text x="' + n2(Xz - 2 * k - fs * 0.35) + '" y="' + n2(sy(i) + fs * 0.33) + '" text-anchor="end"' + font + '>' + (i < 0 ? '\u2212' + (-i) : i) + '</text>';
  }
  if (t) s += '<path d="' + t + '" fill="none" stroke="' + col + '" stroke-width="' + n2(lw * k) + '"/>';
  var it = ' font-size="' + n2(fs) + '" font-style="italic" font-family="KaTeX_Math, Times New Roman, serif"';
  s += '<text x="' + n2(X1 - fs * 0.2) + '" y="' + n2(Y0 + 2 * k + fs * 2.2) + '" text-anchor="middle"' + it + '>x</text>';
  s += '<text x="' + n2(Xz - 2 * k - fs * 1.9) + '" y="' + n2(Yt + fs * 0.4) + '" text-anchor="middle"' + it + '>y</text>';
  return s;
}

function drawSheet() {
  var fills = '', angs = '', strokes = '', dots = '', i, o, g;
  var ordered = doc.objs.slice().sort(function (p, q) { return (p.z || 0) - (q.z || 0); });
  for (i = 0; i < ordered.length; i++) {
    o = ordered[i]; g = o._g;
    if (!g || !g.ok || o.hide) continue;
    switch (o.t) {
      case 'poly':
        if (o.fill) fills += '<polygon points="' + g.pts.map(function (p) { return n2(sx(p.x)) + ',' + n2(sy(p.y)); }).join(' ') + '"' + fillAttr(o) + '/>';
        break;
      case 'circ':
        if (o.fill) fills += '<path d="' + circleD(g.cx, g.cy, g.r) + '"' + fillAttr(o) + '/>';
        if (!o.nostroke) strokes += '<path d="' + circleD(g.cx, g.cy, g.r) + '"' + strokeAttr(o, TAU * g.r * view.z, true) + '/>';
        break;
      case 'seg': strokes += segSvg(o, g); break;
      case 'arc': strokes += arcSvg(o, g); break;
      case 'ang': angs += angSvg(o, g); break;
      case 'fn': strokes += fnSvg(o, g); break;
    }
  }
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i]; g = o._g;
    if (o.t === 'pt' && g && g.ok && !o.hide) dots += dotSvg(o, g);
  }
  var holes = '';
  for (i = 0; i < ui.layout.length; i++) {
    var L = ui.layout[i];
    if (L.it.unfill) holes += '<rect x="' + n2(L.x0) + '" y="' + n2(L.y0) + '" width="' + n2(L.x1 - L.x0) + '" height="' + n2(L.y1 - L.y0) + '" fill="#ffffff"/>';
  }
  el.draw.innerHTML = '<g stroke-linecap="round" stroke-linejoin="round">' + (doc.settings.axes ? axesSvg() : '') + fills + angs + strokes + dots + ownSvg() + holes + '</g>';
}

// what the person's own code draws (loops and the like), as the small reader worked it out
function ownSvg() {
  var xp = doc._x ? doc._x.prims : [], out = '', k = ui.k, z = view.z, lw = doc.settings.lw, i;
  for (i = 0; i < xp.length; i++) {
    var pm = xp[i];
    if (pm.k === 'dot') {
      out += pm.open ? '<circle cx="' + n2(sx(pm.x)) + '" cy="' + n2(sy(pm.y)) + '" r="' + n2(Math.max(0.2, (pm.d - lw) / 2) * k) + '" fill="#ffffff" stroke="' + colOf(pm.col) + '" stroke-width="' + n2(lw * k) + '"/>'
        : '<circle cx="' + n2(sx(pm.x)) + '" cy="' + n2(sy(pm.y)) + '" r="' + n2(pm.d / 2 * k) + '" fill="' + colOf(pm.col) + '"/>';
      continue;
    }
    if (pm.k !== 'path') continue;
    var d = '', len = 0, cyc = true, last = null, firstPc = null, marks = '', fake = { col: pm.pen.col, w: pm.pen.w };
    pm.subs.forEach(function (sub) {
      d += 'M' + n2(sx(sub.s.x)) + ' ' + n2(sy(sub.s.y));
      sub.pcs.forEach(function (c) {
        if (!firstPc) firstPc = c;
        last = c;
        if (c.L) { d += 'L' + n2(sx(c.x1)) + ' ' + n2(sy(c.y1)); len += C.hyp(c.x1 - c.x0, c.y1 - c.y0) * z; }
        else {
          var R = n2(c.r * z), sweep = c.sw >= 0 ? 0 : 1, a1 = c.a0 + c.sw, am = c.a0 + c.sw / 2;
          var pt = function (a) { return n2(sx(c.cx + c.r * Math.cos(a))) + ' ' + n2(sy(c.cy + c.r * Math.sin(a))); };
          if (Math.abs(c.sw) > PI + 1e-9) d += 'A' + R + ' ' + R + ' 0 0 ' + sweep + ' ' + pt(am) + 'A' + R + ' ' + R + ' 0 0 ' + sweep + ' ' + pt(a1);
          else d += 'A' + R + ' ' + R + ' 0 0 ' + sweep + ' ' + pt(a1);
          len += Math.abs(c.sw) * c.r * z;
        }
        if (pm.mk) {
          var mid = C.asyPieces.at(c, 0.5), e0 = C.asyPieces.at(c, 0.49), e1 = C.asyPieces.at(c, 0.51), L = C.hyp(e1.x - e0.x, e1.y - e0.y) || 1;
          marks += marksSvg(sx(mid.x), sy(mid.y), (e1.x - e0.x) / L, -(e1.y - e0.y) / L, { tk: pm.mk.n, tkt: pm.mk.kind === 'stick' ? undefined : pm.mk.kind, col: pm.pen.col, w: pm.pen.w }, 1);
        }
      });
      if (sub.closed) d += 'Z'; else cyc = false;
    });
    var attr = pm.fill ? ' fill="' + colOf(pm.fill) + '"' + (pm.fo < 1 ? ' fill-opacity="' + n2(pm.fo) + '"' : '') : ' fill="none"';
    if (pm.stroke) {
      attr += ' stroke="' + colOf(pm.pen.col) + '" stroke-width="' + n2(pm.pen.w * k) + '"' + (pm.pen.op < 1 ? ' stroke-opacity="' + n2(pm.pen.op) + '"' : '');
      if (pm.pen.pat) attr += ' stroke-dasharray="' + C.adjustDash(pm.pen.pat, pm.pen.w, len / k, cyc).map(function (v) { return n2(v * k); }).join(' ') + '"';
    } else attr += ' stroke="none"';
    if (pm.stroke || pm.fill) out += '<path d="' + d + '"' + attr + '/>';
    out += marks;
    if (pm.ar && pm.stroke && last) {
      var tip = function (c, t, back) {
        var a = C.asyPieces.at(c, t), b = C.asyPieces.at(c, t + (back ? 0.02 : -0.02)), L2 = C.hyp(a.x - b.x, a.y - b.y) || 1;
        return [sx(a.x), sy(a.y), (a.x - b.x) / L2, -(a.y - b.y) / L2];
      };
      var ao = { col: pm.pen.col, w: pm.pen.w, arh: pm.ar.head, ars: pm.ar.size }, size = arrowSize(ao, len), e;
      if (pm.ar.arrow === 'end' || pm.ar.arrow === 'both') { e = tip(last, 1, false); out += headSvg(e[0], e[1], e[2], e[3], ao, size); }
      if (pm.ar.arrow === 'start' || pm.ar.arrow === 'both') { e = tip(firstPc, 0, true); out += headSvg(e[0], e[1], e[2], e[3], ao, size); }
      if (pm.ar.arrow === 'mid') { e = tip(last, 0.5, false); out += headSvg(e[0] + size * k / 2 * e[2], e[1] + size * k / 2 * e[3], e[2], e[3], ao, size); }
    }
  }
  return out;
}

/* ---------- labels ------------------------------------------------------------------ */

function layoutLabels() {
  var k = ui.k, out = [];
  for (var i = 0; i < ui.labs.length; i++) {
    var it = ui.labs[i], m = measureLabel(it.tex), F = it.fs * C.TEXPT;
    var bx = C.labelBox(it, m.w * F, m.h * F);
    var cx = sx(it.x) + bx.cx * k, cy = sy(it.y) - bx.cy * k, w = m.w * F * k, h = m.h * F * k;
    out.push({ it: it, m: m, cx: cx, cy: cy, x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2, F: F * k });
  }
  ui.layout = out;
}

function drawLabels() {
  var seen = {}, look = fontLook();
  for (var i = 0; i < ui.layout.length; i++) {
    var L = ui.layout[i], key = L.it.kind + L.it.id, node = labelNodes[key];
    seen[key] = 1;
    if (!node) {
      node = document.createElement('div'); node.className = 'lbl';
      el.labels.appendChild(node); labelNodes[key] = node;
    }
    if (node._html !== L.m.html) { node.innerHTML = L.m.html; node._html = L.m.html; }
    if (node._look !== look) { if (look !== 'cm') node.setAttribute('data-look', look); else node.removeAttribute('data-look'); node._look = look; }
    node.style.fontSize = n2(L.F) + 'px';
    node.style.left = n2(L.cx - (L.m.ox + L.m.w / 2) * L.F) + 'px';
    node.style.top = n2(L.cy - (L.m.oy + L.m.h / 2) * L.F) + 'px';
    node.style.color = colOf(L.it.col);
  }
  for (var k2 in labelNodes) if (!seen[k2]) { labelNodes[k2].remove(); delete labelNodes[k2]; }
}

/* ============================================================================
   AsyPad core, part 1: geometry and the construction model.
   Pure functions, no DOM: this file also runs under Node for the tests.
   ========================================================================== */
var AsyCore = (function () {
'use strict';

var PI = Math.PI, TAU = Math.PI * 2;
var BP_PER_CM = 72 / 2.54;   // PostScript points per centimetre
var TEXPT = 72 / 72.27;      // one TeX point, in PostScript points

function hyp(x, y) { return Math.sqrt(x * x + y * y); }
function norm2pi(a) { a = a % TAU; if (a < 0) a += TAU; return a; }
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/* ---------- primitive intersections ------------------------------------ */

// Lines A + t*d and B + s*e. Returns {x, y, t} or null when parallel.
function lineLine(ax, ay, dx, dy, bx, by, ex, ey) {
  var den = dx * ey - dy * ex;
  var sc = hyp(dx, dy) * hyp(ex, ey);
  if (sc === 0 || Math.abs(den) <= 1e-12 * sc) return null;
  var t = ((bx - ax) * ey - (by - ay) * ex) / den;
  return { x: ax + t * dx, y: ay + t * dy, t: t };
}

// Line A + t*d against a circle. Result is sorted by t; a tangent line gives one point.
function lineCircle(ax, ay, dx, dy, cx, cy, r) {
  var L2 = dx * dx + dy * dy;
  if (L2 < 1e-24) return [];
  var fx = ax - cx, fy = ay - cy;
  var b = (fx * dx + fy * dy) / L2;
  var d2 = fx * fx + fy * fy - b * b * L2;
  var disc = r * r - d2;
  var tol = 1e-9 * Math.max(1e-6, r * r, d2);
  if (disc < -tol) return [];
  if (disc < tol) return [{ x: ax - b * dx, y: ay - b * dy, t: -b }];
  var s = Math.sqrt(disc / L2);
  return [
    { x: ax + (-b - s) * dx, y: ay + (-b - s) * dy, t: -b - s },
    { x: ax + (-b + s) * dx, y: ay + (-b + s) * dy, t: -b + s }
  ];
}

// Two circles. Index 0 lies to the left of the direction centre1 -> centre2, index 1 to the right.
function circleCircle(x1, y1, r1, x2, y2, r2) {
  var dx = x2 - x1, dy = y2 - y1, d = hyp(dx, dy);
  if (d < 1e-12) return [];
  var tol = 1e-9 * Math.max(1e-6, r1 + r2, d);
  if (d > r1 + r2 + tol || d < Math.abs(r1 - r2) - tol) return [];
  var a = (d * d + r1 * r1 - r2 * r2) / (2 * d);
  var h2 = r1 * r1 - a * a;
  var ux = dx / d, uy = dy / d;
  var px = x1 + a * ux, py = y1 + a * uy;
  if (h2 <= tol * Math.max(r1, 1e-6)) return [{ x: px, y: py }];
  var h = Math.sqrt(h2);
  return [{ x: px - h * uy, y: py + h * ux }, { x: px + h * uy, y: py - h * ux }];
}

// Tangency points on a circle seen from P. Index 0 is counter-clockwise from the ray centre -> P.
function tangentPoints(px, py, cx, cy, r) {
  var dx = px - cx, dy = py - cy, d = hyp(dx, dy);
  var tol = 1e-9 * Math.max(1e-6, r, d);
  if (d < r - tol) return [];
  if (d <= r + tol) return [{ x: px, y: py }];
  var th = Math.atan2(dy, dx), be = Math.acos(r / d);
  return [
    { x: cx + r * Math.cos(th + be), y: cy + r * Math.sin(th + be) },
    { x: cx + r * Math.cos(th - be), y: cy + r * Math.sin(th - be) }
  ];
}

// Common tangent lines of two circles: index 0, 1 are the outer pair, 2, 3 the inner (crossing) pair.
// Each entry holds the two tangency points (or null where that tangent does not exist).
function commonTangents(x1, y1, r1, x2, y2, r2) {
  var dx = x2 - x1, dy = y2 - y1, D = hyp(dx, dy), out = [null, null, null, null];
  if (D < 1e-12) return out;
  var ux = dx / D, uy = dy / D, vx = -uy, vy = ux;
  for (var k = 0; k < 4; k++) {
    var s2 = k < 2 ? 1 : -1, sg = (k % 2) ? -1 : 1;
    var c = (s2 * r2 - r1) / D;
    if (Math.abs(c) > 1 + 1e-12) continue;
    var s = Math.sqrt(Math.max(0, 1 - c * c));
    var nx = c * ux + sg * s * vx, ny = c * uy + sg * s * vy;
    out[k] = {
      x1: x1 - r1 * nx, y1: y1 - r1 * ny,
      x2: x2 - s2 * r2 * nx, y2: y2 - s2 * r2 * ny
    };
  }
  return out;
}

function circumcircle(ax, ay, bx, by, cx, cy) {
  var d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  var sc = (hyp(bx - ax, by - ay) * hyp(cx - ax, cy - ay)) || 1;
  if (Math.abs(d) < 1e-12 * sc) return null;
  var a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
  var ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
  var uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  return { x: ux, y: uy, r: hyp(ax - ux, ay - uy) };
}

// Incircle (ex = false) or the excircle opposite the first vertex (ex = true).
function inExCircle(ax, ay, bx, by, cx, cy, ex) {
  var la = hyp(bx - cx, by - cy), lb = hyp(cx - ax, cy - ay), lc = hyp(ax - bx, ay - by);
  var area2 = Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  var wa = ex ? -la : la, s = wa + lb + lc;
  if (s < 1e-12 || area2 < 1e-12) return null;
  return { x: (wa * ax + lb * bx + lc * cx) / s, y: (wa * ay + lb * by + lc * cy) / s, r: area2 / s };
}

function solve3(e1, e2, e3) {
  // rows [a, b, c, rhs]; Cramer's rule
  var det = e1[0] * (e2[1] * e3[2] - e2[2] * e3[1]) - e1[1] * (e2[0] * e3[2] - e2[2] * e3[0]) + e1[2] * (e2[0] * e3[1] - e2[1] * e3[0]);
  var sc = hyp(hyp(e1[0], e1[1]), e1[2]) * hyp(hyp(e2[0], e2[1]), e2[2]) * hyp(hyp(e3[0], e3[1]), e3[2]);
  if (sc === 0 || Math.abs(det) < 1e-11 * sc) return null;
  var dx = e1[3] * (e2[1] * e3[2] - e2[2] * e3[1]) - e1[1] * (e2[3] * e3[2] - e2[2] * e3[3]) + e1[2] * (e2[3] * e3[1] - e2[1] * e3[3]);
  var dy = e1[0] * (e2[3] * e3[2] - e2[2] * e3[3]) - e1[3] * (e2[0] * e3[2] - e2[2] * e3[0]) + e1[2] * (e2[0] * e3[3] - e2[3] * e3[0]);
  var dz = e1[0] * (e2[1] * e3[3] - e2[3] * e3[1]) - e1[1] * (e2[0] * e3[3] - e2[3] * e3[0]) + e1[3] * (e2[0] * e3[1] - e2[1] * e3[0]);
  return [dx / det, dy / det, dz / det];
}

/* Circles tangent to three things, each a point {k:'p',x,y}, a line {k:'l',x,y,nx,ny}
   (a point on it and its unit normal) or a circle {k:'c',x,y,r}. Returns every solution. */
function apollonius(items) {
  var sols = [], nSigned = 0, i;
  for (i = 0; i < items.length; i++) if (items[i].k !== 'p') nSigned++;
  var scale = 1e-9;
  for (i = 0; i < items.length; i++) scale = Math.max(scale, Math.abs(items[i].x), Math.abs(items[i].y), items[i].r || 0);
  function push(x, y, r, sig) {
    if (!(r > 1e-9 * scale) || !isFinite(x + y + r) || r > 1e6 * scale) return;
    for (var j = 0; j < sols.length; j++) {
      var s = sols[j];
      if (Math.abs(s.x - x) + Math.abs(s.y - y) + Math.abs(s.r - r) < 1e-7 * scale) return;
    }
    sols.push({ x: x, y: y, r: r, sig: sig });
  }
  for (var mask = 0; mask < (1 << nSigned); mask++) {
    var bit = 0, lin = [], quad = [];
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.k === 'p') { quad.push({ x: it.x, y: it.y, s: 0 }); continue; }
      var sg = ((mask >> bit++) & 1) ? -1 : 1;
      if (it.k === 'c') quad.push({ x: it.x, y: it.y, s: sg * it.r });
      else lin.push([it.nx, it.ny, -sg, it.nx * it.x + it.ny * it.y]);
    }
    for (i = 1; i < quad.length; i++) {
      var q0 = quad[0], q = quad[i];
      lin.push([-2 * (q.x - q0.x), -2 * (q.y - q0.y), -2 * (q.s - q0.s),
        (q.s * q.s - q0.s * q0.s) - (q.x * q.x + q.y * q.y - q0.x * q0.x - q0.y * q0.y)]);
    }
    if (quad.length === 0) {
      var s3 = solve3(lin[0], lin[1], lin[2]);
      if (s3) push(s3[0], s3[1], s3[2], mask + '/0');
      continue;
    }
    if (lin.length < 2) continue;
    var e1 = lin[0], e2 = lin[1];
    var D = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    var X0 = solve3(e1, e2, [D[0], D[1], D[2], 0]);
    if (!X0) continue;
    var c0 = quad[0];
    var fx = X0[0] - c0.x, fy = X0[1] - c0.y, fr = X0[2] + c0.s;
    var A = D[0] * D[0] + D[1] * D[1] - D[2] * D[2];
    var B = 2 * (fx * D[0] + fy * D[1] - fr * D[2]);
    var C = fx * fx + fy * fy - fr * fr;
    var dn = D[0] * D[0] + D[1] * D[1] + D[2] * D[2];
    var roots = [];
    if (Math.abs(A) < 1e-12 * dn) {
      if (Math.abs(B) > 1e-300) roots.push(-C / B);
    } else {
      var disc = B * B - 4 * A * C;
      var tol = 1e-9 * (B * B + Math.abs(4 * A * C));
      if (disc < -tol) continue;
      if (disc < 0) disc = 0;
      var sq = Math.sqrt(disc);
      roots.push((-B - sq) / (2 * A));
      if (sq > 0) roots.push((-B + sq) / (2 * A));
    }
    for (i = 0; i < roots.length; i++) {
      var t = roots[i];
      push(X0[0] + t * D[0], X0[1] + t * D[1], X0[2] + t * D[2], mask + '/' + i);
    }
  }
  return sols;
}

/* ---------- the document ------------------------------------------------ */

var DEFAULT_SETTINGS = {
  sizeMode: 'size',  // 'size' = fit inside sizeCm, 'unit' = fixed unitCm per unit
  sizeCm: 8,
  unitCm: 1,
  lw: 0.5,           // default line width, bp
  fs: 10,            // label font size, pt
  font: 'default',
  preamble: '',      // extra LaTeX preamble lines
  dot: 4,            // point diameter, bp
  tick: 6,           // tick-mark length, bp
  tickGap: 2.5,      // spacing between double/triple ticks, bp
  angR: 12,          // angle-mark radius, bp
  prec: 3,           // decimals in the code
  format: 'asy',     // 'asy' | 'latex' | 'aops'
  labelNew: true,    // show names of new points
  axes: false,       // draw coordinate axes in the figure
  axr: null,         // their range [x0, x1, y0, y1]
  fontPkg: '',       // package name(s) when font is 'custom'
  comments: true,    // write comments into the code
  extra: ''          // extra Asymptote lines appended to the code
};

function newDoc() {
  var s = {}, k;
  for (k in DEFAULT_SETTINGS) s[k] = DEFAULT_SETTINGS[k];
  return { v: 1, settings: s, objs: [], nextId: 1 };
}

function stripTransient(key, value) { return key.charAt(0) === '_' ? undefined : value; }
function serialize(doc) { return JSON.stringify({ v: 1, settings: doc.settings, objs: doc.objs, nextId: doc.nextId }, stripTransient); }
function cloneDoc(doc) { return JSON.parse(serialize(doc)); }

function loadDoc(data) {
  if (typeof data === 'string') data = JSON.parse(data);
  if (!data || !Array.isArray(data.objs)) throw new Error('This file is not an AsyPad drawing.');
  var doc = newDoc(), k;
  if (data.settings) for (k in data.settings) {
    // keep each setting only if it has the right kind of value
    if (!(k in DEFAULT_SETTINGS)) continue;
    var v = data.settings[k], d = DEFAULT_SETTINGS[k];
    if (typeof d === 'number') { if (typeof v === 'number' && isFinite(v) && v > 0) doc.settings[k] = v; }
    else if (typeof d === 'boolean') doc.settings[k] = !!v;
    else if (typeof d === 'string') { if (typeof v === 'string') doc.settings[k] = v; }
    else if (k === 'axr') { if (Array.isArray(v) && v.length === 4 && v.every(function (n) { return typeof n === 'number' && isFinite(n); })) doc.settings[k] = v.slice(); }
  }
  doc.settings.prec = Math.max(0, Math.min(8, Math.round(doc.settings.prec)));
  var maxId = 0;
  for (var i = 0; i < data.objs.length; i++) {
    var o = data.objs[i];
    if (!o || typeof o.id !== 'number' || typeof o.t !== 'string') continue;
    doc.objs.push(o);
    if (o.id > maxId) maxId = o.id;
  }
  doc.nextId = Math.max(maxId + 1, data.nextId | 0);
  return doc;
}

var REF_KEYS = ['a', 'b', 'c', 'o', 'p', 'l', 'h', 'o1', 'o2', 'c1', 'c2', 'q'];

// ids an object is built from (line-end snaps are listed separately)
function refs(o) {
  var out = [], i;
  for (i = 0; i < REF_KEYS.length; i++) if (typeof o[REF_KEYS[i]] === 'number') out.push(o[REF_KEYS[i]]);
  if (o.pts) for (i = 0; i < o.pts.length; i++) out.push(o.pts[i]);
  if (o.items) for (i = 0; i < o.items.length; i++) out.push(o.items[i]);
  return out;
}

function getObj(doc, id) {
  if (doc._by) { var q = doc._by.get(id); if (q) return q; }
  for (var i = 0; i < doc.objs.length; i++) if (doc.objs[i].id === id) return doc.objs[i];
  return null;
}

/* ---------- names ------------------------------------------------------- */

function usedNames(doc) {
  var s = {};
  for (var i = 0; i < doc.objs.length; i++) if (doc.objs[i].t === 'pt' && doc.objs[i].name) s[doc.objs[i].name] = 1;
  return s;
}

function nextName(doc, prefer) {
  var used = usedNames(doc), i, n;
  if (prefer) {
    for (i = 0; i < prefer.length; i++) if (!used[prefer[i]]) return prefer[i];
  }
  var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (n = 0; n < 50; n++) {
    for (i = 0; i < 26; i++) {
      var nm = letters.charAt(i) + (n ? '_' + (n < 10 ? n : '{' + n + '}') : '');
      if (!used[nm]) return nm;
    }
  }
  return 'P';
}

/* ---------- adding objects ---------------------------------------------- */

function add(doc, o) {
  o.id = doc.nextId++;
  if (o.t === 'pt') {
    if (!o.name) o.name = nextName(doc, o._prefer);
    delete o._prefer;
    if (o.sl === undefined) o.sl = doc.settings.labelNew ? 1 : 0;
  }
  doc.objs.push(o);
  doc._by = null;
  return o.id;
}

/* ---------- evaluation --------------------------------------------------- */

function G(by, id) { var q = by.get(id); return q && q._g && q._g.ok ? q._g : null; }
var BAD = { ok: false };

function carrierOf(q) {
  // a line-like object as point + direction, or null
  if (!q || !q._g || !q._g.ok || q.t !== 'seg') return null;
  var g = q._g;
  return { x: g.ax, y: g.ay, dx: g.bx - g.ax, dy: g.by - g.ay };
}
function circleOf(q) {
  if (!q || !q._g || !q._g.ok || (q.t !== 'circ' && q.t !== 'arc')) return null;
  return { x: q._g.cx, y: q._g.cy, r: q._g.r };
}

function intersectObjs(q1, q2) {
  // every intersection of two objects, in their stable index order
  var l1 = carrierOf(q1), l2 = carrierOf(q2), c1 = circleOf(q1), c2 = circleOf(q2);
  if (l1 && l2) { var p = lineLine(l1.x, l1.y, l1.dx, l1.dy, l2.x, l2.y, l2.dx, l2.dy); return p ? [p] : []; }
  if (l1 && c2) return lineCircle(l1.x, l1.y, l1.dx, l1.dy, c2.x, c2.y, c2.r);
  if (c1 && l2) return lineCircle(l2.x, l2.y, l2.dx, l2.dy, c1.x, c1.y, c1.r);
  if (c1 && c2) return circleCircle(c1.x, c1.y, c1.r, c2.x, c2.y, c2.r);
  return [];
}

function evalPoint(o, by) {
  var A, B, C, P, h, g, c, r, l;
  switch (o.k) {
    case 'free': return { ok: true, x: o.x, y: o.y };
    case 'on':
      h = by.get(o.h); g = h && h._g;
      if (!g || !g.ok) return BAD;
      if (h.t === 'seg') return { ok: true, x: g.ax + o.u * (g.bx - g.ax), y: g.ay + o.u * (g.by - g.ay) };
      if (h.t === 'circ' || h.t === 'arc') return { ok: true, x: g.cx + g.r * Math.cos(o.u), y: g.cy + g.r * Math.sin(o.u) };
      if (h.t === 'fn') { var yv = g.f(o.u); return isFinite(yv) ? { ok: true, x: o.u, y: yv } : BAD; }
      return BAD;
    case 'mid':
      A = G(by, o.a); B = G(by, o.b); if (!A || !B) return BAD;
      return { ok: true, x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    case 'int':
      r = intersectObjs(by.get(o.o1), by.get(o.o2));
      if (!r.length) return BAD;
      P = r[Math.min(o.i | 0, r.length - 1)];
      return { ok: true, x: P.x, y: P.y };
    case 'foot':
      P = G(by, o.p); l = carrierOf(by.get(o.l)); if (!P || !l) return BAD;
      c = l.dx * l.dx + l.dy * l.dy; if (c < 1e-24) return BAD;
      r = ((P.x - l.x) * l.dx + (P.y - l.y) * l.dy) / c;
      return { ok: true, x: l.x + r * l.dx, y: l.y + r * l.dy };
    case 'tan':
      P = G(by, o.p); c = circleOf(by.get(o.c)); if (!P || !c) return BAD;
      r = tangentPoints(P.x, P.y, c.x, c.y, c.r);
      if (!r.length) return BAD;
      P = r[Math.min(o.i | 0, r.length - 1)];
      return { ok: true, x: P.x, y: P.y };
    case 'ctan':
      A = circleOf(by.get(o.c1)); B = circleOf(by.get(o.c2)); if (!A || !B) return BAD;
      r = commonTangents(A.x, A.y, A.r, B.x, B.y, B.r)[o.i | 0];
      if (!r) return BAD;
      return o.wh === 2 ? { ok: true, x: r.x2, y: r.y2 } : { ok: true, x: r.x1, y: r.y1 };
    case 'center':
      c = circleOf(by.get(o.c)); if (!c) return BAD;
      return { ok: true, x: c.x, y: c.y };
    case 'dist':
      A = G(by, o.a); if (!A) return BAD;
      return { ok: true, x: A.x + o.len * Math.cos(o.ang), y: A.y + o.len * Math.sin(o.ang) };
    case 'refl':
      P = G(by, o.p); l = carrierOf(by.get(o.l)); if (!P || !l) return BAD;
      c = l.dx * l.dx + l.dy * l.dy; if (c < 1e-24) return BAD;
      r = ((P.x - l.x) * l.dx + (P.y - l.y) * l.dy) / c;
      return { ok: true, x: 2 * (l.x + r * l.dx) - P.x, y: 2 * (l.y + r * l.dy) - P.y };
    case 'reflp':
      P = G(by, o.p); A = G(by, o.q); if (!P || !A) return BAD;
      return { ok: true, x: 2 * A.x - P.x, y: 2 * A.y - P.y };
    case 'rot':
      P = G(by, o.p); A = G(by, o.q); if (!P || !A) return BAD;
      c = Math.cos(o.deg * PI / 180); r = Math.sin(o.deg * PI / 180);
      return { ok: true, x: A.x + (P.x - A.x) * c - (P.y - A.y) * r, y: A.y + (P.x - A.x) * r + (P.y - A.y) * c };
    case 'tri':
      A = G(by, o.a); B = G(by, o.b); C = G(by, o.c); if (!A || !B || !C) return BAD;
      if (o.wh === 'G') return { ok: true, x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
      if (o.wh === 'I') { r = inExCircle(A.x, A.y, B.x, B.y, C.x, C.y, false); return r ? { ok: true, x: r.x, y: r.y } : BAD; }
      r = circumcircle(A.x, A.y, B.x, B.y, C.x, C.y); if (!r) return BAD;
      if (o.wh === 'O') return { ok: true, x: r.x, y: r.y };
      return { ok: true, x: A.x + B.x + C.x - 2 * r.x, y: A.y + B.y + C.y - 2 * r.y };   // orthocentre
    case 'bisf':
      A = G(by, o.a); B = G(by, o.b); C = G(by, o.o); if (!A || !B || !C) return BAD;
      c = hyp(A.x - C.x, A.y - C.y); r = hyp(B.x - C.x, B.y - C.y);
      if (c + r < 1e-12) return BAD;
      return { ok: true, x: (r * A.x + c * B.x) / (c + r), y: (r * A.y + c * B.y) / (c + r) };
  }
  return BAD;
}

function evalSeg(o, by) {
  var A, B, C, l, c, ax, ay, bx, by2, d, ux, uy;
  switch (o.k) {
    case 'pp':
      A = G(by, o.a); B = G(by, o.b); if (!A || !B) return BAD;
      ax = A.x; ay = A.y; bx = B.x; by2 = B.y;
      break;
    case 'perp': case 'para':
      A = G(by, o.p); l = carrierOf(by.get(o.l)); if (!A || !l) return BAD;
      d = hyp(l.dx, l.dy); if (d < 1e-12) return BAD;
      ux = l.dx / d; uy = l.dy / d;
      if (o.k === 'perp') { c = ux; ux = -uy; uy = c; }
      ax = A.x; ay = A.y; bx = ax + ux; by2 = ay + uy;
      break;
    case 'bis':
      A = G(by, o.a); B = G(by, o.b); C = G(by, o.o); if (!A || !B || !C) return BAD;
      d = hyp(A.x - C.x, A.y - C.y); c = hyp(B.x - C.x, B.y - C.y);
      if (d < 1e-12 || c < 1e-12) return BAD;
      ux = (A.x - C.x) / d + (B.x - C.x) / c; uy = (A.y - C.y) / d + (B.y - C.y) / c;
      if (hyp(ux, uy) < 1e-9) { ux = -(A.y - C.y) / d; uy = (A.x - C.x) / d; }
      d = hyp(ux, uy);
      ax = C.x; ay = C.y; bx = ax + ux / d; by2 = ay + uy / d;
      break;
    case 'pbis':
      A = G(by, o.a); B = G(by, o.b); if (!A || !B) return BAD;
      d = hyp(B.x - A.x, B.y - A.y); if (d < 1e-12) return BAD;
      ax = (A.x + B.x) / 2; ay = (A.y + B.y) / 2;
      bx = ax - (B.y - A.y) / d; by2 = ay + (B.x - A.x) / d;
      break;
    case 'tan':
      A = G(by, o.p); c = circleOf(by.get(o.c)); if (!A || !c) return BAD;
      d = hyp(A.x - c.x, A.y - c.y); if (d < 1e-12) return BAD;
      ax = A.x; ay = A.y; bx = ax - (A.y - c.y) / d; by2 = ay + (A.x - c.x) / d;
      break;
    default: return BAD;
  }
  var t0 = o.t0 === undefined ? 0 : o.t0, t1 = o.t1 === undefined ? 1 : o.t1;
  return {
    ok: true, ax: ax, ay: ay, bx: bx, by: by2, t0: t0, t1: t1,
    x0: ax + t0 * (bx - ax), y0: ay + t0 * (by2 - ay), x1: ax + t1 * (bx - ax), y1: ay + t1 * (by2 - ay)
  };
}

function apolloItem(q) {
  if (!q || !q._g || !q._g.ok) return null;
  var g = q._g;
  if (q.t === 'pt') return { k: 'p', x: g.x, y: g.y };
  if (q.t === 'circ' || q.t === 'arc') return { k: 'c', x: g.cx, y: g.cy, r: g.r };
  if (q.t === 'seg') {
    var d = hyp(g.bx - g.ax, g.by - g.ay); if (d < 1e-12) return null;
    return { k: 'l', x: g.ax, y: g.ay, nx: -(g.by - g.ay) / d, ny: (g.bx - g.ax) / d };
  }
  return null;
}

function tangentCircleSolutions(doc, ids) {
  var by = doc._by, items = [];
  for (var i = 0; i < ids.length; i++) { var it = apolloItem(by.get(ids[i])); if (!it) return []; items.push(it); }
  return apollonius(items);
}

function evalCirc(o, by) {
  var A, B, C, r, q, c, d, l;
  switch (o.k) {
    case 'cp':
      A = G(by, o.o); B = G(by, o.p); if (!A || !B) return BAD;
      return { ok: true, cx: A.x, cy: A.y, r: hyp(B.x - A.x, B.y - A.y) };
    case 'cr':
      A = G(by, o.o); if (!A || !(o.r > 0)) return BAD;
      return { ok: true, cx: A.x, cy: A.y, r: o.r };
    case '3p':
      A = G(by, o.a); B = G(by, o.b); C = G(by, o.c); if (!A || !B || !C) return BAD;
      r = circumcircle(A.x, A.y, B.x, B.y, C.x, C.y); if (!r) return BAD;
      return { ok: true, cx: r.x, cy: r.y, r: r.r };
    case 'diam':
      A = G(by, o.a); B = G(by, o.b); if (!A || !B) return BAD;
      return { ok: true, cx: (A.x + B.x) / 2, cy: (A.y + B.y) / 2, r: hyp(B.x - A.x, B.y - A.y) / 2 };
    case 'comp':   // compass: the radius is the distance between two other points
      A = G(by, o.a); B = G(by, o.b); C = G(by, o.o); if (!A || !B || !C) return BAD;
      r = hyp(B.x - A.x, B.y - A.y); if (!(r > 1e-12)) return BAD;
      return { ok: true, cx: C.x, cy: C.y, r: r };
    case 'in': case 'ex':
      A = G(by, o.a); B = G(by, o.b); C = G(by, o.c); if (!A || !B || !C) return BAD;
      r = inExCircle(A.x, A.y, B.x, B.y, C.x, C.y, o.k === 'ex'); if (!r) return BAD;
      return { ok: true, cx: r.x, cy: r.y, r: r.r };
    case 'ct':
      A = G(by, o.o); q = by.get(o.h); if (!A || !q) return BAD;
      l = carrierOf(q); c = circleOf(q);
      if (l) {
        d = hyp(l.dx, l.dy); if (d < 1e-12) return BAD;
        r = Math.abs((A.x - l.x) * l.dy - (A.y - l.y) * l.dx) / d;
      } else if (c) {
        d = hyp(A.x - c.x, A.y - c.y);
        r = (o.i | 0) ? d + c.r : Math.abs(d - c.r);
      } else return BAD;
      if (!(r > 1e-12)) return BAD;
      return { ok: true, cx: A.x, cy: A.y, r: r };
    case 'tan3':
      var items = [], i;
      for (i = 0; i < o.items.length; i++) { var it = apolloItem(by.get(o.items[i])); if (!it) return BAD; items.push(it); }
      var sols = apollonius(items);
      if (!sols.length) return BAD;
      var best = null, bd = Infinity, pass, s;
      // prefer the same branch (signature); among those, the one nearest the last position
      for (pass = 0; pass < 2 && !best; pass++) {
        for (i = 0; i < sols.length; i++) {
          s = sols[i];
          if (pass === 0 && s.sig !== o.sig) continue;
          d = o.hx === undefined ? 0 : Math.abs(s.x - o.hx) + Math.abs(s.y - o.hy) + Math.abs(s.r - o.hr);
          if (d < bd) { bd = d; best = s; }
        }
      }
      o.hx = best.x; o.hy = best.y; o.hr = best.r; o.sig = best.sig;
      return { ok: true, cx: best.x, cy: best.y, r: best.r };
  }
  return BAD;
}

function evalArc(o, by) {
  var O = G(by, o.o), A = G(by, o.a), B = G(by, o.b);
  if (!O || !A || !B) return BAD;
  var r = hyp(A.x - O.x, A.y - O.y);
  if (r < 1e-12) return BAD;
  var a0 = Math.atan2(A.y - O.y, A.x - O.x);
  var sw = norm2pi(Math.atan2(B.y - O.y, B.x - O.x) - a0);
  if (sw < 1e-9) sw = TAU;
  return { ok: true, cx: O.x, cy: O.y, r: r, a0: a0, sw: sw };
}

function evalAng(o, by) {
  var A = G(by, o.a), O = G(by, o.o), B = G(by, o.b);
  if (!A || !O || !B) return BAD;
  if (hyp(A.x - O.x, A.y - O.y) < 1e-12 || hyp(B.x - O.x, B.y - O.y) < 1e-12) return BAD;
  var ta = Math.atan2(A.y - O.y, A.x - O.x), tb = Math.atan2(B.y - O.y, B.x - O.x);
  var sw = norm2pi(tb - ta), st = ta, first = o.a, second = o.b;
  if (Math.abs(sw - PI) > 1e-12 && ((sw > PI) !== !!o.flip)) { st = tb; sw = TAU - sw; first = o.b; second = o.a; }
  var deg = sw * 180 / PI;
  return { ok: true, ox: O.x, oy: O.y, st: st, sw: sw, deg: deg, first: first, second: second, right: Math.abs(deg - 90) < 0.05 };
}

function evalDoc(doc) {
  var by = new Map(), i, o, g;
  doc._by = by;
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i];
    by.set(o.id, o);
    switch (o.t) {
      case 'pt': g = evalPoint(o, by); break;
      case 'seg': g = evalSeg(o, by); break;
      case 'circ': g = evalCirc(o, by); break;
      case 'arc': g = evalArc(o, by); break;
      case 'ang': g = evalAng(o, by); break;
      case 'poly':
        g = { ok: true, pts: [] };
        for (var j = 0; j < o.pts.length; j++) { var p = G(by, o.pts[j]); if (!p) { g = BAD; break; } g.pts.push(p); }
        if (g.ok && g.pts.length < 3) g = BAD;
        break;
      case 'txt': g = { ok: true, x: o.x, y: o.y }; break;
      case 'fn': g = evalFn(o); break;
      default: g = BAD;
    }
    o._g = g;
  }
  // second pass: line ends cut at another object
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i];
    if (o.t !== 'seg' || !o._g.ok || (!o.s0 && !o.s1)) continue;
    g = o._g;
    for (var e = 0; e < 2; e++) {
      var sn = e ? o.s1 : o.s0;
      if (!sn) continue;
      var hits = intersectWithCarrier(g, by.get(sn.o));
      if (!hits.length) continue;
      var t = hits[Math.min(sn.i | 0, hits.length - 1)];
      if (e) g.t1 = t; else g.t0 = t;
    }
    g.x0 = g.ax + g.t0 * (g.bx - g.ax); g.y0 = g.ay + g.t0 * (g.by - g.ay);
    g.x1 = g.ax + g.t1 * (g.bx - g.ax); g.y1 = g.ay + g.t1 * (g.by - g.ay);
  }
  // code the person wrote by hand (loops and so on) is run for the preview
  doc._x = null;
  if (doc.settings && doc.settings.extra && !doc._noExtra && typeof AsyCore !== 'undefined' && AsyCore.runExtra) doc._x = AsyCore.runExtra(doc);
  return doc;
}

// parameters (along the carrier of g) where it meets object q, ascending
function intersectWithCarrier(g, q) {
  var dx = g.bx - g.ax, dy = g.by - g.ay, out = [], l = carrierOf(q), c = circleOf(q), r, i;
  if (l) { r = lineLine(g.ax, g.ay, dx, dy, l.x, l.y, l.dx, l.dy); if (r) out.push(r.t); }
  else if (c) { r = lineCircle(g.ax, g.ay, dx, dy, c.x, c.y, c.r); for (i = 0; i < r.length; i++) out.push(r[i].t); }
  else if (q && q.t === 'pt' && q._g && q._g.ok) {
    var L2 = dx * dx + dy * dy;
    if (L2 > 1e-24) out.push(((q._g.x - g.ax) * dx + (q._g.y - g.ay) * dy) / L2);
  }
  return out;
}

/* ---------- function graphs: a small safe expression parser -------------- */

var FN_NAMES = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp, log: Math.log, ln: Math.log, floor: Math.floor, ceil: Math.ceil,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, cbrt: Math.cbrt };

function isFn(id) { return Object.prototype.hasOwnProperty.call(FN_NAMES, id); }

function parseExpr(src) {
  var s = String(src || '').replace(/\s+/g, ''), pos = 0;
  function fail(msg) { throw new Error(msg); }
  function peek() { return s.charAt(pos); }
  function expr() {
    var n = term();
    while (peek() === '+' || peek() === '-') { var op = s.charAt(pos++); n = { op: op, a: n, b: term() }; }
    return n;
  }
  function startsAtom() { var ch = peek(); return ch === '(' || /[0-9.a-zA-Z]/.test(ch); }
  function term() {
    var n = unary();
    for (;;) {
      var ch = peek();
      if (ch === '*' || ch === '/') { pos++; n = { op: ch, a: n, b: unary() }; }
      else if (ch && startsAtom()) n = { op: '*', a: n, b: power() };   // 2x, 3sin(x), (x+1)(x-1)
      else break;
    }
    return n;
  }
  function unary() {
    if (peek() === '-') { pos++; return { op: 'neg', a: unary() }; }
    if (peek() === '+') { pos++; return unary(); }
    return power();
  }
  function power() {
    var base = atom();
    if (peek() === '^') { pos++; return { op: '^', a: base, b: unary() }; }
    return base;
  }
  function atom() {
    var ch = peek(), m;
    if (ch === '(') { pos++; var e = expr(); if (peek() !== ')') fail('Missing )'); pos++; return e; }
    m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(pos));
    if (m) { pos += m[0].length; return { num: parseFloat(m[0]) }; }
    m = /^[a-zA-Z]+/.exec(s.slice(pos));
    if (m) {
      var id = m[0];
      if (isFn(id) && s.charAt(pos + id.length) === '(') {
        pos += id.length + 1;
        var arg = expr(); if (peek() !== ')') fail('Missing )'); pos++;
        return { fn: id, a: arg };
      }
      if (id.slice(0, 2) === 'pi') { pos += 2; return { cst: 'pi' }; }
      if (id.charAt(0) === 'x') { pos += 1; return { v: 'x' }; }
      if (id.charAt(0) === 'e' && !isFn(id)) { pos += 1; return { cst: 'e' }; }
      fail(isFn(id) ? 'Write ' + id + '(...) with brackets' : 'Unknown name "' + id + '"');
    }
    fail(pos >= s.length ? 'The formula ends too early' : 'Unexpected "' + ch + '"');
  }
  if (!s) fail('Type a formula in x, such as x^2 - 1');
  var tree = expr();
  if (pos < s.length) fail('Unexpected "' + peek() + '"');
  return tree;
}

function evalTree(n, x) {
  if (n.num !== undefined) return n.num;
  if (n.v) return x;
  if (n.cst) return n.cst === 'pi' ? PI : Math.E;
  if (n.fn) return FN_NAMES[n.fn](evalTree(n.a, x));
  var a = evalTree(n.a, x);
  if (n.op === 'neg') return -a;
  var b = evalTree(n.b, x);
  switch (n.op) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return a / b;
    case '^': return Math.pow(a, b);
  }
  return NaN;
}

// A number as a person writes it: 2.5, 3/2, sqrt(3), 2√3, 3π/4, \sqrt{3}, \frac{1}{2}.
// Gives NaN when the text is not a finished number.
var UNI_FRACS = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4' };
// the text of a typed number as a plain formula: \sqrt{3} -> sqrt(3), 2√3 -> 2sqrt(3), ½ -> (1/2)
function numberFormula(src) {
  var s = String(src === undefined || src === null ? '' : src).trim().toLowerCase(), prev;
  s = s.replace(/(\d),(\d)/g, '$1.$2');                                  // a decimal comma
  do {                                                                    // TeX, innermost braces first
    prev = s;
    s = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))')
         .replace(/\\sqrt\s*\[([^\[\]{}]*)\]\s*\{([^{}]*)\}/g, '(($2)^(1/($1)))')
         .replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)')
         .replace(/\^\s*\{([^{}]*)\}/g, '^($1)');
  } while (s !== prev);
  s = s.replace(/\\sqrt\s*(\d+\.?\d*|[a-z])/g, 'sqrt($1)')
       .replace(/\\(?:cdot|times)(?![a-z])/g, '*').replace(/\\div(?![a-z])/g, '/').replace(/\\pi(?![a-z])/g, 'pi')
       .replace(/\\(?:left|right)(?![a-z])|\\[,;:! ]/g, '').replace(/[{}$]/g, '');
  return s.replace(/([√∛])\s*(\d+\.?\d*|π|pi)/g, function (m, r, a) { return (r === '√' ? 'sqrt(' : 'cbrt(') + a + ')'; })
       .replace(/√\s*\(/g, 'sqrt(').replace(/∛\s*\(/g, 'cbrt(')
       .replace(/(\d*)([½⅓⅔¼¾])/g, function (m, n, f) { return '(' + (n ? n + '+' : '') + UNI_FRACS[f] + ')'; })
       .replace(/π/g, 'pi').replace(/[×·⋅∙]/g, '*').replace(/[÷∕]/g, '/').replace(/[−–—]/g, '-')
       .replace(/²/g, '^2').replace(/³/g, '^3').replace(/°/g, '');
}
function evalNumber(src) {
  var s = String(src === undefined || src === null ? '' : src).trim().toLowerCase(), tree, v;
  if (!s) return NaN;
  if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/.test(s)) return parseFloat(s);
  try { tree = parseExpr(numberFormula(s)); } catch (e) { return NaN; }
  v = evalTree(tree, NaN);                                                // an x in it makes this NaN
  return isFinite(v) ? v : NaN;
}
// What was typed, written as Asymptote (sqrt(3), 3/2, pi/3), but only while it still gives the number v.
function numberAsy(src, v) {
  var s = String(src === undefined || src === null ? '' : src).trim(), tree, w;
  if (!s || /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return '';
  try { tree = parseExpr(numberFormula(s)); } catch (e) { return ''; }
  w = evalTree(tree, NaN);
  if (!isFinite(w) || Math.abs(w - v) > 1e-9 * Math.max(1, Math.abs(v))) return '';
  return treeToAsy(tree, 0);
}

// the same formula written out for Asymptote, with every multiplication explicit
function treeToAsy(n, parentPrec) {
  var s, prec;
  if (n.num !== undefined) return String(n.num);
  if (n.v) return 'x';
  if (n.cst) return n.cst === 'pi' ? 'pi' : 'exp(1)';
  if (n.fn) return (n.fn === 'ln' ? 'log' : n.fn) + '(' + treeToAsy(n.a, 0) + ')';
  if (n.op === 'neg') { s = '-' + treeToAsy(n.a, 3); prec = 3; }
  else if (n.op === '^') { s = treeToAsy(n.a, 5) + '^' + treeToAsy(n.b, 4); prec = 4; }
  else if (n.op === '*' || n.op === '/') { s = treeToAsy(n.a, 2) + n.op + treeToAsy(n.b, 2.5); prec = 2; }
  else { s = treeToAsy(n.a, 1) + ' ' + n.op + ' ' + treeToAsy(n.b, 1.5); prec = 1; }
  return prec < parentPrec ? '(' + s + ')' : s;
}

function evalFn(o) {
  var tree;
  try { tree = parseExpr(o.expr); } catch (e) { return { ok: false, err: e.message }; }
  var x0 = Math.min(o.x0, o.x1), x1 = Math.max(o.x0, o.x1);
  if (!(x1 > x0)) return { ok: false, err: 'The range is empty' };
  return { ok: true, x0: x0, x1: x1, tree: tree, f: function (x) { return evalTree(tree, x); } };
}

// polyline runs of a graph, broken where the function is undefined or jumps
function sampleFn(g, n) {
  var runs = [], cur = null, i, x, y, py = null;
  var span = g.x1 - g.x0, lim = 1e4 * (span || 1);
  for (i = 0; i <= n; i++) {
    x = g.x0 + span * i / n; y = g.f(x);
    if (!isFinite(y) || Math.abs(y) > lim || (py !== null && Math.abs(y - py) > 40 * span)) { cur = null; py = null; continue; }
    if (!cur) { cur = []; runs.push(cur); }
    cur.push([x, y]); py = y;
  }
  return runs;
}

/* ---------- geometry queries used by the editor --------------------------- */

function segPoint(g, tau, isPP) {
  // a point along a line: between its two defining points (isPP) or along the drawn part
  var t = isPP ? tau : g.t0 + tau * (g.t1 - g.t0);
  return { x: g.ax + t * (g.bx - g.ax), y: g.ay + t * (g.by - g.ay) };
}

function distToSeg(g, x, y) {
  var dx = g.x1 - g.x0, dy = g.y1 - g.y0, L2 = dx * dx + dy * dy;
  var t = L2 < 1e-24 ? 0 : clamp(((x - g.x0) * dx + (y - g.y0) * dy) / L2, 0, 1);
  return hyp(x - (g.x0 + t * dx), y - (g.y0 + t * dy));
}

function angleInArc(g, th) { return norm2pi(th - g.a0) <= g.sw + 1e-9; }

function distToArc(g, x, y) {
  var th = Math.atan2(y - g.cy, x - g.cx);
  if (angleInArc(g, th)) return Math.abs(hyp(x - g.cx, y - g.cy) - g.r);
  var e0x = g.cx + g.r * Math.cos(g.a0), e0y = g.cy + g.r * Math.sin(g.a0);
  var e1x = g.cx + g.r * Math.cos(g.a0 + g.sw), e1y = g.cy + g.r * Math.sin(g.a0 + g.sw);
  return Math.min(hyp(x - e0x, y - e0y), hyp(x - e1x, y - e1y));
}

function insidePoly(pts, x, y) {
  var inside = false;
  for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    var xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// nearest position on an object, as the parameter a "point on object" stores
function projectOn(q, x, y) {
  var g = q._g; if (!g || !g.ok) return null;
  if (q.t === 'seg') {
    var dx = g.bx - g.ax, dy = g.by - g.ay, L2 = dx * dx + dy * dy;
    if (L2 < 1e-24) return null;
    var u = ((x - g.ax) * dx + (y - g.ay) * dy) / L2;
    u = clamp(u, Math.min(g.t0, g.t1), Math.max(g.t0, g.t1));
    return { u: u, x: g.ax + u * dx, y: g.ay + u * dy };
  }
  if (q.t === 'circ' || q.t === 'arc') {
    var th = Math.atan2(y - g.cy, x - g.cx);
    if (q.t === 'arc' && !angleInArc(g, th)) {
      var d0 = Math.abs(norm2pi(th - g.a0 + PI) - PI), d1 = Math.abs(norm2pi(th - g.a0 - g.sw + PI) - PI);
      th = d0 < d1 ? g.a0 : g.a0 + g.sw;
    }
    return { u: th, x: g.cx + g.r * Math.cos(th), y: g.cy + g.r * Math.sin(th) };
  }
  if (q.t === 'fn') {
    var xx = clamp(x, g.x0, g.x1), yy = g.f(xx);
    return isFinite(yy) ? { u: xx, x: xx, y: yy } : null;
  }
  return null;
}

// free points that carry an object when it is dragged
function freeAncestors(doc, ids) {
  var by = doc._by, seen = {}, out = [];
  function walk(id) {
    if (seen[id]) return; seen[id] = 1;
    var o = by.get(id); if (!o) return;
    if (o.t === 'pt' && o.k === 'free') { out.push(o); return; }
    if (o.t === 'txt') { out.push(o); return; }
    var r = refs(o);
    for (var i = 0; i < r.length; i++) walk(r[i]);
  }
  for (var i = 0; i < ids.length; i++) walk(ids[i]);
  return out;
}

// everything that must go when the given objects are deleted
function deletionSet(doc, ids) {
  var gone = {}, i, j, changed = true, n = 0;
  for (i = 0; i < ids.length; i++) gone[ids[i]] = 1;
  while (changed) {
    changed = false;
    for (i = 0; i < doc.objs.length; i++) {
      var o = doc.objs[i];
      if (gone[o.id]) continue;
      var r = refs(o);
      for (j = 0; j < r.length; j++) if (gone[r[j]]) { gone[o.id] = 1; changed = true; break; }
    }
    // helper points made by a construction leave with it
    var used = {};
    for (i = 0; i < doc.objs.length; i++) {
      if (gone[doc.objs[i].id]) continue;
      r = refs(doc.objs[i]);
      for (j = 0; j < r.length; j++) used[r[j]] = 1;
    }
    for (i = 0; i < doc.objs.length; i++) {
      o = doc.objs[i];
      if (!gone[o.id] && o.au && o._wasUsed && !used[o.id]) { gone[o.id] = 1; changed = true; }
    }
    if (++n > 1000) break;
  }
  return gone;
}

function remove(doc, ids) {
  var i, j, used = {};
  // remember which helper points are in use now, so only newly orphaned ones are removed
  for (i = 0; i < doc.objs.length; i++) { var r = refs(doc.objs[i]); for (j = 0; j < r.length; j++) used[r[j]] = 1; }
  for (i = 0; i < doc.objs.length; i++) doc.objs[i]._wasUsed = !!used[doc.objs[i].id];
  var gone = deletionSet(doc, ids);
  doc.objs = doc.objs.filter(function (o) { return !gone[o.id]; });
  for (i = 0; i < doc.objs.length; i++) {
    var o = doc.objs[i];
    delete o._wasUsed;
    if (o.s0 && gone[o.s0.o]) { o.t0 = o._g && o._g.ok ? o._g.t0 : o.t0; delete o.s0; }
    if (o.s1 && gone[o.s1.o]) { o.t1 = o._g && o._g.ok ? o._g.t1 : o.t1; delete o.s1; }
  }
  doc._by = null;
  return gone;
}

/* ---------- copying ------------------------------------------------------ */

// Everything joined to the given objects through the points and lines they are built on: the whole shape.
function connected(doc, ids) {
  var adj = {}, seen = {}, stack = ids.slice(), out = [], i, j, r;
  function link(a, b) { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); }
  for (i = 0; i < doc.objs.length; i++) { r = refs(doc.objs[i]); for (j = 0; j < r.length; j++) link(doc.objs[i].id, r[j]); }
  while (stack.length) {
    var id = stack.pop(); if (seen[id]) continue;
    seen[id] = 1; r = adj[id] || [];
    for (j = 0; j < r.length; j++) if (!seen[r[j]]) stack.push(r[j]);
  }
  for (i = 0; i < doc.objs.length; i++) if (seen[doc.objs[i].id]) out.push(doc.objs[i].id);
  return out;
}

// A stand-alone copy of some objects, as plain data that pasteIn can add to any drawing.
// Whatever they are built from comes along. Choosing corner points or a filled shape also brings
// the sides, arcs, fills and angle marks that join those corners.
function copyOut(doc, ids) {
  var by = {}, want = {}, corner = {}, objs = [], i, j, o, r;
  for (i = 0; i < doc.objs.length; i++) by[doc.objs[i].id] = doc.objs[i];
  function need(id) {
    if (want[id] || !by[id]) return;
    want[id] = 1;
    var rr = refs(by[id]);
    for (var q = 0; q < rr.length; q++) need(rr[q]);
  }
  for (i = 0; i < ids.length; i++) {
    o = by[ids[i]]; if (!o) continue;
    need(o.id);
    if (o.t === 'pt') corner[o.id] = 1;
    else if (o.t === 'poly') for (j = 0; j < o.pts.length; j++) corner[o.pts[j]] = 1;
  }
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i];
    if (want[o.id] || !((o.t === 'seg' && o.k === 'pp') || o.t === 'poly' || o.t === 'ang' || o.t === 'arc')) continue;
    r = refs(o);
    for (j = 0; j < r.length; j++) if (!corner[r[j]]) break;
    if (r.length >= 2 && j === r.length) want[o.id] = 1;
  }
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i]; if (!want[o.id]) continue;
    var c = JSON.parse(JSON.stringify(o, stripTransient));
    // a line cut off at something that stays behind keeps its length as a plain cut
    if (c.s0 && !want[c.s0.o]) { if (o._g && o._g.ok) c.t0 = o._g.t0; delete c.s0; }
    if (c.s1 && !want[c.s1.o]) { if (o._g && o._g.ok) c.t1 = o._g.t1; delete c.s1; }
    objs.push(c);
  }
  return { objs: objs, top: ids.filter(function (id) { return !!want[id]; }) };
}

// Add a copy made by copyOut, moved by (dx, dy). Points get fresh names.
// Gives { ids: every new object, top: the copies of what was chosen }.
function pasteIn(doc, clip, dx, dy) {
  var map = {}, out = [], i, j, k;
  function m(id) { return map[id] !== undefined ? map[id] : id; }
  function shift(v, d) { return Math.round((v + d) * 1e9) / 1e9; }
  dx = dx || 0; dy = dy || 0;
  for (i = 0; i < clip.objs.length; i++) {
    var c = JSON.parse(JSON.stringify(clip.objs[i])), old = c.id;
    for (j = 0; j < REF_KEYS.length; j++) { k = REF_KEYS[j]; if (typeof c[k] === 'number') c[k] = m(c[k]); }
    if (c.pts) c.pts = c.pts.map(m);
    if (c.items) c.items = c.items.map(m);
    if (c.s0) c.s0.o = m(c.s0.o);
    if (c.s1) c.s1.o = m(c.s1.o);
    if ((c.t === 'pt' && c.k === 'free') || c.t === 'txt') { c.x = shift(c.x, dx); c.y = shift(c.y, dy); }
    if (c.hx !== undefined) { c.hx += dx; c.hy += dy; }             // where a tangent circle was last seen
    if (c.t === 'pt') delete c.name;
    delete c.id;
    map[old] = add(doc, c);
    out.push(map[old]);
  }
  return { ids: out, top: (clip.top || []).map(m) };
}

return {
  PI: PI, TAU: TAU, BP_PER_CM: BP_PER_CM, TEXPT: TEXPT,
  hyp: hyp, norm2pi: norm2pi, clamp: clamp,
  lineLine: lineLine, lineCircle: lineCircle, circleCircle: circleCircle, tangentPoints: tangentPoints,
  commonTangents: commonTangents, circumcircle: circumcircle, inExCircle: inExCircle, apollonius: apollonius,
  DEFAULT_SETTINGS: DEFAULT_SETTINGS, newDoc: newDoc, serialize: serialize, cloneDoc: cloneDoc, loadDoc: loadDoc,
  refs: refs, getObj: getObj, nextName: nextName, add: add, remove: remove, deletionSet: deletionSet,
  connected: connected, copyOut: copyOut, pasteIn: pasteIn,
  evalDoc: evalDoc, intersectObjs: intersectObjs, intersectWithCarrier: intersectWithCarrier,
  tangentCircleSolutions: tangentCircleSolutions, carrierOf: carrierOf, circleOf: circleOf,
  parseExpr: parseExpr, evalNumber: evalNumber, numberAsy: numberAsy, numberFormula: numberFormula, treeToAsy: treeToAsy, sampleFn: sampleFn,
  segPoint: segPoint, distToSeg: distToSeg, distToArc: distToArc, angleInArc: angleInArc,
  insidePoly: insidePoly, projectOn: projectOn, freeAncestors: freeAncestors
};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = AsyCore;

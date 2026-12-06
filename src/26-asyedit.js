/* ============================================================================
   AsyPad core, part 4: typing in the code box.
   The page writes the code from the drawing. When a person edits that text, the change is
   read back line by line: a changed line updates the thing that wrote it, a new line becomes
   a new point, line, circle, label or fill when it is simple enough, and anything else
   (loops, functions, clever paths) is kept word for word as "your own code" and drawn by
   the small reader in part 3.
   ========================================================================== */
(function (C) {
'use strict';

var PI = C.PI, hyp = C.hyp;
var REFK = ['a', 'b', 'c', 'o', 'p', 'l', 'h', 'o1', 'o2', 'c1', 'c2', 'q'];

// knock off float dust (0.1 + 0.2), but leave a value like sqrt(3) exactly as worked out
function tidy(v) { var r = Math.round(v * 1e9) / 1e9; return Math.abs(r - v) < 1e-12 ? r : v; }
function splitLines(t) { var a = String(t).split('\n'); if (a.length && a[a.length - 1] === '') a.pop(); return a; }
function squish(s) { return String(s).replace(/\s+/g, ''); }
function codeOf(line) {                       // the line without its // comment
  var out = '', q = null, i, c;
  for (i = 0; i < line.length; i++) {
    c = line.charAt(i);
    if (q) { out += c; if (c === '\\') out += line.charAt(++i) || ''; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; out += c; continue; }
    if (c === '/' && line.charAt(i + 1) === '/') break;
    out += c;
  }
  return out.trim();
}

function pointVars(doc) {
  var names = C.varNames(doc), vars = {}, i, o;
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i];
    if (o.t === 'pt' && o._g && o._g.ok) vars[names.get(o.id)] = { x: o._g.x, y: o._g.y, ref: o.id };
  }
  return vars;
}

// run the hand-written part of a drawing; evalDoc calls this
C.runExtra = function (doc) {
  var S = doc.settings, M = C.asyMachine({ lw: S.lw, fs: S.fs, dot: S.dot, vars: pointVars(doc) });
  M.run(String(S.extra || ''));
  return { prims: M.prims, issues: M.issues };
};

/* ---------- which lines changed ------------------------------------------------------------ */

function diffLines(a, b) {
  var n = a.length, m = b.length, pre = 0, suf = 0, ops = [], i, j, pairs = [];
  while (pre < n && pre < m && a[pre] === b[pre]) pre++;
  while (suf < n - pre && suf < m - pre && a[n - 1 - suf] === b[m - 1 - suf]) suf++;
  for (i = 0; i < pre; i++) ops.push({ k: 'same', a: i, b: i });
  var A = a.slice(pre, n - suf), B = b.slice(pre, m - suf);
  if (A.length && B.length && A.length * B.length <= 400000) {
    var w = B.length + 1, T = [];
    for (i = 0; i < (A.length + 1) * w; i++) T.push(0);
    for (i = A.length - 1; i >= 0; i--) for (j = B.length - 1; j >= 0; j--) T[i * w + j] = A[i] === B[j] ? T[(i + 1) * w + j + 1] + 1 : Math.max(T[(i + 1) * w + j], T[i * w + j + 1]);
    i = 0; j = 0;
    while (i < A.length && j < B.length) {
      if (A[i] === B[j]) { if (A[i].trim() !== '') pairs.push([i, j]); i++; j++; }      // blank lines are no anchor
      else if (T[(i + 1) * w + j] >= T[i * w + j + 1]) i++; else j++;
    }
  }
  var ai = 0, bi = 0;
  function head(t) { var q = /^\s*([A-Za-z_]+)/.exec(t); return q ? q[1] : t.trim() === '' ? '' : '?'; }
  function gap(aEnd, bEnd) {      // between two matching lines: an old line pairs with a new one that starts the same way
    while (ai < aEnd && bi < bEnd) {
      if (A[ai] === B[bi]) ops.push({ k: 'same', a: pre + ai++, b: pre + bi++ });
      else if (head(A[ai]) === head(B[bi])) ops.push({ k: 'mod', a: pre + ai++, b: pre + bi++ });
      else {
        var later = false, q;
        for (q = bi + 1; q < bEnd; q++) if (head(B[q]) === head(A[ai])) { later = true; break; }
        if (later) ops.push({ k: 'ins', b: pre + bi++ }); else ops.push({ k: 'del', a: pre + ai++ });
      }
    }
    while (ai < aEnd) ops.push({ k: 'del', a: pre + ai++ });
    while (bi < bEnd) ops.push({ k: 'ins', b: pre + bi++ });
  }
  pairs.forEach(function (pq) { gap(pq[0], pq[1]); ops.push({ k: 'same', a: pre + ai++, b: pre + bi++ }); });
  gap(A.length, B.length);
  for (i = 0; i < suf; i++) ops.push({ k: 'same', a: n - suf + i, b: m - suf + i });
  return ops;
}

/* ---------- reading one statement ------------------------------------------------------------ */

function callOf(st) { return st && st.t === 'expr' && st.e.t === 'call' && st.e.f.t === 'id' ? { name: st.e.f.v, args: st.e.args, named: st.e.named } : null; }
function bare(n) { while (n && n.t === 'paren') n = n.a; return n; }
function unTex(s) { var m = /^\$([^$]*)\$$/.exec(s); return m && C.texLabel(m[1]) === s ? m[1] : s; }
function ptSpec(z) { return z.ref !== undefined ? { id: z.ref, x: z.x, y: z.y } : { x: z.x, y: z.y, cut: z.cut || null }; }

// the simple shapes a path can be: a chain of points, a circle, an arc
function pathSpec(M, node, src) {
  var n = bare(node), list = [], pts = [], closed = false, i, v;
  if (n.t === 'bin' && n.op === '--') {
    (function flat(q) { if (q.t === 'bin' && q.op === '--') { flat(q.a); flat(q.b); } else list.push(q); })(n);
    if (list[list.length - 1].t === 'id' && list[list.length - 1].v === 'cycle') { closed = true; list.pop(); }
    for (i = 0; i < list.length; i++) { v = M.eval(list[i]); if (!C.isPair(v)) return null; pts.push(ptSpec(v)); }
    return pts.length >= 2 ? { kind: 'chain', pts: pts, closed: closed } : null;
  }
  if (n.t === 'id' && n.v === 'unitcircle') return { kind: 'circle', c: { x: 0, y: 0 }, r: 1, rsrc: '' };
  if (n.t !== 'call' || n.f.t !== 'id') return null;
  var a = n.args, f = n.f.v;
  if (f === 'circle' && a.length === 2) {
    var c = M.eval(a[0]), r = M.eval(a[1]), through;
    if (!C.isPair(c) || typeof r !== 'number' || !(r > 0)) return null;
    var q = bare(a[1]);
    if (q.t === 'call' && q.f.t === 'id' && (q.f.v === 'abs' || q.f.v === 'length') && q.args.length === 1 && bare(q.args[0]).t === 'bin' && bare(q.args[0]).op === '-') {
      var u = M.eval(bare(q.args[0]).a), w = M.eval(bare(q.args[0]).b);
      if (c.ref !== undefined && C.isPair(u) && C.isPair(w)) { if (u.ref === c.ref && w.ref !== undefined) through = w.ref; else if (w.ref === c.ref && u.ref !== undefined) through = u.ref; }
    }
    return { kind: 'circle', c: ptSpec(c), r: r, rsrc: src.slice(a[1].pos, a[1].end).trim(), through: through };
  }
  if (f === 'arc' && (a.length === 3 || a.length === 4)) {
    var vs = a.map(function (x) { return M.eval(x); });
    if (C.isPair(vs[0]) && C.isPair(vs[1]) && C.isPair(vs[2]) && vs[3] !== false) return { kind: 'arc', o: ptSpec(vs[0]), a: ptSpec(vs[1]), b: ptSpec(vs[2]) };
    if (a.length === 4 && C.isPair(vs[0]) && typeof vs[1] === 'number' && typeof vs[2] === 'number' && typeof vs[3] === 'number' && vs[1] > 0 && vs[2] !== vs[3]) {
      var lo = Math.min(vs[2], vs[3]) * PI / 180, hi = Math.max(vs[2], vs[3]) * PI / 180;
      return { kind: 'arc', o: ptSpec(vs[0]), a: { x: vs[0].x + vs[1] * Math.cos(lo), y: vs[0].y + vs[1] * Math.sin(lo) }, b: { x: vs[0].x + vs[1] * Math.cos(hi), y: vs[0].y + vs[1] * Math.sin(hi) } };
    }
  }
  if (f === 'box' && a.length === 2) {
    var p0 = M.eval(a[0]), p1 = M.eval(a[1]);
    if (C.isPair(p0) && C.isPair(p1)) return { kind: 'chain', closed: true, pts: [ptSpec(p0), { x: p1.x, y: p0.y }, ptSpec(p1), { x: p0.x, y: p1.y }] };
  }
  return null;
}

// everything after the path: pens, arrow, marker, label, where the label sits
function readExtras(M, nodes, named) {
  var o = { pen: {}, pens: [], arrow: null, marker: null, label: null, align: undefined, unfill: false, pairs: [] }, i, v, k;
  function take(x) {
    if (typeof x === 'string') { if (!o.label) o.label = { s: x }; }
    else if (x === null || x === undefined) return;
    else if (x.label) o.label = x;
    else if (x.pen) { o.pens.push(x); for (k in x) if (k !== 'pen' && x[k] !== undefined) o.pen[k] = x[k]; }
    else if (x.arrow) o.arrow = x;
    else if (x.marker) o.marker = x;
    else if (x.filltype) o.unfill = x.filltype === 'UnFill';
    else if (C.isPair(x)) o.pairs.push(x);
    else throw new C.AsyError('I do not know what to do with one of the things in the brackets', 0);
  }
  for (i = 0; i < nodes.length; i++) take(M.eval(nodes[i]));
  for (k in named) {
    v = M.eval(named[k]);
    if (k === 'align') { if (C.isPair(v)) o.align = v; } else if (k === 'L') take(typeof v === 'string' ? v : v); else take(v);
  }
  if (o.label && o.label.align && o.align === undefined) o.align = o.label.align;
  return o;
}
function alignOf(z) { return z && (z.x || z.y) ? { deg: Math.round(Math.atan2(z.y, z.x) * 180 / PI), dist: Math.round(hyp(z.x, z.y) * 100) / 100 } : null; }

function applyStroke(o, st, S) {
  var p = st.pen, pat = p.pat;
  if (p.col && p.col !== '#000000') o.col = p.col; else delete o.col;
  if (p.w !== undefined && Math.abs(p.w - S.lw) > 1e-9) o.w = p.w; else delete o.w;
  delete o.ds; delete o.da; delete o.db; delete o.dn;
  if (pat && pat.length) {
    if (pat[0] === 0) { o.ds = 'dotted'; if (pat[1] !== 4) o.db = pat[1]; }
    else if (pat.length >= 4) { o.ds = 'dashdot'; if (pat[0] !== 8) o.da = pat[0]; if (pat[1] !== 8) o.db = pat[1]; }
    else if (pat[0] === 24 && pat[1] === 8) o.ds = 'longdash';
    else { o.ds = 'dashed'; if (pat[0] !== 8) o.da = pat[0]; if (pat[1] !== 8) o.db = pat[1]; }
  }
  if (o.t === 'circ') return;
  delete o.ar; delete o.arh; delete o.ars; delete o.arn;
  if (st.arrow) { o.ar = st.arrow.arrow; if (st.arrow.head) o.arh = st.arrow.head; if (st.arrow.size) o.ars = st.arrow.size; }
  delete o.tk; delete o.tkt;
  if (st.marker) { o.tk = Math.max(1, Math.min(6, Math.round(st.marker.n) || 1)); if (st.marker.kind !== 'stick') o.tkt = st.marker.kind; }
}
function applyFill(o, pen) { o.fill = pen.col || '#000000'; delete o.ft; if (pen.op !== undefined && pen.op < 1) o.fo = pen.op; else delete o.fo; }

/* ---------- the edit itself ------------------------------------------------------------------ */

// base: { text, map } as written by toAsy for this drawing. Changes doc in place.
// Returns { issues: [{ line, msg, kind }] } with lines counted in the new text.
C.applyCode = function (doc, base, text) {
  var A = splitLines(base.text), B = splitLines(text), map = base.map || [], S = doc.settings, issues = [];
  var ops = diffLines(A, B);
  var ex = map.extra, exFrom = ex ? ex[0] : Infinity, exTo = ex ? ex[0] + ex[1] : Infinity;
  var wrapHead = map.head || 0, wrapTail = A.length - (map.tail || 0);
  var xKeep = [], xKeepSrc = [], xNew = [], xNewSrc = [], M = null, vars = {}, i;

  function kindOfLine(a) { return a < wrapHead || a >= wrapTail ? 'wrap' : a >= exFrom && a < exTo ? 'x' : map[a] !== null && map[a] !== undefined ? 'obj' : 'gen'; }
  function obj(id) { for (var q = 0; q < doc.objs.length; q++) if (doc.objs[q].id === id) return doc.objs[q]; return null; }
  function issue(line, msg, kind) { issues.push({ line: line, msg: msg, kind: kind || 'error' }); }
  function used(id) { for (var q = 0; q < doc.objs.length; q++) if (C.refs(doc.objs[q]).indexOf(id) >= 0) return true; return false; }
  function refresh() {
    doc._noExtra = true; C.evalDoc(doc);
    var names = C.varNames(doc), fresh = {}, q, o;
    for (q = 0; q < doc.objs.length; q++) { o = doc.objs[q]; if (o.t === 'pt') { fresh[names.get(o.id)] = o.id; if (o._g && o._g.ok && M) M.set(names.get(o.id), { x: o._g.x, y: o._g.y, ref: o.id }); } }
    if (M) for (q in vars) if (!(q in fresh)) M.unset(q);
    vars = fresh;
  }
  function nameOf(id) { for (var q in vars) if (vars[q] === id) return q; return '?'; }
  function helper(sp) {
    if (sp.id !== undefined) return sp.id;
    for (var q = 0; q < doc.objs.length; q++) { var o = doc.objs[q]; if (o.t === 'pt' && o.k === 'free' && Math.abs(o.x - sp.x) < 1e-9 && Math.abs(o.y - sp.y) < 1e-9) return o.id; }
    return C.add(doc, { t: 'pt', k: 'free', x: tidy(sp.x), y: tidy(sp.y), sl: 0, ps: 'none' });
  }
  function detach(o) {
    var x = o._g && o._g.ok ? o._g.x : 0, y = o._g && o._g.ok ? o._g.y : 0;
    REFK.forEach(function (k) { delete o[k]; });
    ['u', 'i', 'wh', 'len', 'ang', 'deg', 'au', 'ex'].forEach(function (k) { delete o[k]; });
    o.k = 'free'; o.x = tidy(x); o.y = tidy(y);
  }
  function typed(o, key, src, v) { if (src && C.numberAsy(src, v)) { if (!o.ex) o.ex = {}; o.ex[key] = src; } else if (o.ex) { delete o.ex[key]; if (!Object.keys(o.ex).length) delete o.ex; } }
  function placePoint(o, z, node, src) {
    if (o.k !== 'free') detach(o);
    o.x = tidy(z.x); o.y = tidy(z.y); delete o.ex;
    var n = bare(node);
    if (n.t === 'pair') { typed(o, 'x', src.slice(n.a.pos, n.a.end).trim(), z.x); typed(o, 'y', src.slice(n.b.pos, n.b.end).trim(), z.y); }
  }
  function setPointLabel(o, s) {
    var m = /^\$([^$]*)\$$/.exec(s);
    if (m && m[1].trim() && !o.lab) o.name = m[1]; else if (s === '') { o.sl = 0; return; } else o.lab = unTex(s);
    o.sl = 1;
  }

  /* --- lines that were removed --- */
  function removeLine(a, gone) {
    var id = map[a], o = obj(id), code = codeOf(A[a]), k;
    if (!o || !code) return;
    var first = true;
    for (k = 0; k < a; k++) if (map[k] === id && /^(draw|for|\{)/.test(codeOf(A[k]))) first = false;
    if (o.t === 'pt') {
      if (/^pair\b/.test(code)) gone.push(id);
      else if (/^(dot|dotfactor)\b/.test(code)) { o.ps = 'none'; if (/\bdot\s*\(\s*"/.test(code)) o.sl = 0; }
      else if (/^label\b/.test(code)) o.sl = 0;
    } else if (o.t === 'seg' || o.t === 'arc' || o.t === 'fn') {
      if (/^label\b/.test(code)) { delete o.lb; delete o.lbm; }
      else if (first) gone.push(id);
      else if (/\binvisible\b/.test(code)) { delete o.tk; delete o.tkt; }
      else { delete o.ar; delete o.arn; }
    } else if (o.t === 'circ') {
      if (/^fill\b/.test(code)) { delete o.fill; delete o.ft; delete o.fo; if (o.nostroke) gone.push(id); }
      else if (o.fill) o.nostroke = 1; else gone.push(id);
    } else if (o.t === 'ang') {
      if (/^label\b/.test(code)) { delete o.lb; delete o.lbm; } else gone.push(id);
    } else gone.push(id);
  }

  /* --- new statements --- */
  function newPoint(name, z, node, src) {
    var o = { t: 'pt', k: 'free', x: tidy(z.x), y: tidy(z.y), name: name, sl: 0, ps: 'none' };
    if (z.mid) { o = { t: 'pt', k: 'mid', a: z.mid[0], b: z.mid[1], name: name, sl: 0, ps: 'none' }; }
    var id = C.add(doc, o);
    if (o.k === 'free' && node) placePoint(o, z, node, src);
    return id;
  }
  function nameFree(nm) { return vars[nm] === undefined && !M.declared(nm) && !M.builtin(nm) && C.varFromName(nm) === nm; }
  function makeStroke(sp, st) {
    var made = [], p = sp.pts, k, o;
    if (sp.kind === 'chain') {
      if (p.length === 2 && !sp.closed && p[0].cut && p[1].cut && p[0].cut.a === p[1].cut.a && p[0].cut.b === p[1].cut.b) {
        o = { t: 'seg', k: 'pp', a: p[0].cut.a, b: p[0].cut.b };
        if (Math.abs(p[0].cut.t) > 1e-9) o.t0 = p[0].cut.t;
        if (Math.abs(p[1].cut.t - 1) > 1e-9) o.t1 = p[1].cut.t;
        made.push(o);
      } else {
        var ids = p.map(helper);
        for (k = 0; k + 1 < ids.length; k++) if (ids[k] !== ids[k + 1]) made.push({ t: 'seg', k: 'pp', a: ids[k], b: ids[k + 1] });
        if (sp.closed && ids.length > 2) made.push({ t: 'seg', k: 'pp', a: ids[ids.length - 1], b: ids[0] });
      }
    } else if (sp.kind === 'circle') {
      if (sp.through !== undefined) made.push({ t: 'circ', k: 'cp', o: helper(sp.c), p: sp.through });
      else { o = { t: 'circ', k: 'cr', o: helper(sp.c), r: sp.r }; typed(o, 'r', sp.rsrc, sp.r); made.push(o); }
    } else if (sp.kind === 'arc') made.push({ t: 'arc', o: helper(sp.o), a: helper(sp.a), b: helper(sp.b) });
    made.forEach(function (q, n) {
      if (st) { applyStroke(q, st, S); if (n === 0 && st.label && st.label.s && q.t !== 'circ') q.lb = unTex(st.label.s); }
      C.add(doc, q);
    });
    return made.length > 0;
  }
  function makeFill(sp, pen) {
    var o, q;
    if (sp.kind === 'chain' && sp.pts.length >= 3) { o = { t: 'poly', pts: sp.pts.map(helper) }; applyFill(o, pen); C.add(doc, o); return true; }
    if (sp.kind === 'circle') {
      var c = helper(sp.c);
      for (q = 0; q < doc.objs.length; q++) { o = doc.objs[q]; if (o.t === 'circ' && !o.fill && o._g && o._g.ok && (o.o === c) && Math.abs(o._g.r - sp.r) < 1e-9) { applyFill(o, pen); return true; } }
      o = { t: 'circ', k: 'cr', o: c, r: sp.r, nostroke: 1 }; typed(o, 'r', sp.rsrc, sp.r); applyFill(o, pen); C.add(doc, o); return true;
    }
    return false;
  }
  // one statement that the drawing can take in as a thing of its own; false sends it to "your own code"
  function absorb(st, src) {
    var c, sp, ex, k, o, z;
    if (st.t === 'decl' && st.type === 'pair' && !st.arr) {
      var vals = [];
      for (k = 0; k < st.items.length; k++) {
        if (!nameFree(st.items[k].name)) return false;
        z = st.items[k].init ? M.eval(st.items[k].init) : { x: 0, y: 0 };
        if (!C.isPair(z)) return false;
        vals.push(z);
        M.set(st.items[k].name, { x: z.x, y: z.y });                 // so a later name in the same line can lean on it
      }
      for (k = 0; k < st.items.length; k++) { M.unset(st.items[k].name); newPoint(st.items[k].name, vals[k], st.items[k].init, src); }
      return true;
    }
    c = callOf(st); if (!c) return false;
    if (c.name === 'size' || c.name === 'unitsize' || c.name === 'defaultpen') return setting(st, src);
    if (c.name !== 'draw' && c.name !== 'fill' && c.name !== 'filldraw' && c.name !== 'dot' && c.name !== 'label') return false;
    var args = c.args.slice(), lead = [];
    if (c.name === 'dot' || c.name === 'label') {
      ex = readExtras(M, args, c.named);
      if (!ex.pairs.length) return false;
      z = ex.pairs[0];
      var al = alignOf(ex.align !== undefined ? ex.align : ex.pairs[1]);
      if (c.name === 'dot') {
        if (z.ref === undefined) {
          var m = ex.label ? /^\$([A-Za-z][A-Za-z0-9_']*)\$$/.exec(ex.label.s) : null;
          o = { t: 'pt', k: 'free', x: tidy(z.x), y: tidy(z.y), sl: 0 };
          if (m && nameFree(C.varFromName(m[1]))) o.name = m[1];
          C.add(doc, o);
        } else o = obj(z.ref);
        if (!o) return false;
        if (ex.unfill) o.ps = 'open'; else delete o.ps;
        if (ex.pen.col && ex.pen.col !== '#000000') o.col = ex.pen.col;
        if (ex.pen.w !== undefined) o.sz = ex.pen.w;
        if (ex.label && ex.label.s) { setPointLabel(o, ex.label.s); if (al) { o.ld = al.deg; if (Math.abs(al.dist - 1) > 1e-9) o.ldist = al.dist; } }
        return true;
      }
      if (!ex.label || !ex.label.s) return false;
      if (z.ref !== undefined && (o = obj(z.ref)) && !o.sl) {              // the name of a point that has none showing
        setPointLabel(o, ex.label.s);
        if (al) { o.ld = al.deg; if (Math.abs(al.dist - 1) > 1e-9) o.ldist = al.dist; } else delete o.ld;
        if (ex.pen.col && ex.pen.col !== '#000000') o.lcol = ex.pen.col;
        return true;
      }
      o = { t: 'txt', x: tidy(z.x), y: tidy(z.y), lb: unTex(ex.label.s) };
      if (al) o.ld = al.deg;
      if (ex.pen.col && ex.pen.col !== '#000000') o.col = ex.pen.col;
      if (ex.pen.fs !== undefined && Math.abs(ex.pen.fs - S.fs) > 1e-6) o.fsz = ex.pen.fs;
      if (ex.unfill) o.bg = 1;
      C.add(doc, o);
      return true;
    }
    while (args.length && args[0].t === 'str') lead.push(args.shift());      // draw("label", path, ...)
    if (!args.length) return false;
    sp = pathSpec(M, args[0], src); if (!sp) return false;
    ex = readExtras(M, lead.concat(args.slice(1)), c.named);
    if (c.name === 'draw') { if (ex.pen.inv) return false; return makeStroke(sp, ex); }
    if (sp.kind === 'chain' && !sp.closed) return false;
    if (c.name === 'fill') return makeFill(sp, ex.pen);
    var fp = c.named.fillpen ? M.eval(c.named.fillpen) : ex.pens[0] || {}, dp = c.named.drawpen ? M.eval(c.named.drawpen) : ex.pens[1] || {};
    if (!makeFill(sp, fp)) return false;
    refresh();
    return makeStroke(sp, { pen: dp, arrow: null, marker: null, label: null });
  }

  /* --- figure settings typed in the code --- */
  function setting(st, src) {
    var c = callOf(st), v;
    if (c && (c.name === 'size' || c.name === 'unitsize') && c.args.length >= 1) {
      v = M.eval(c.args[0]); if (typeof v !== 'number' || !(v > 0)) return false;
      var cm = Math.round(v / (72 / 2.54) * 1000) / 1000;
      if (c.name === 'size') { S.sizeMode = 'size'; S.sizeCm = cm; } else { S.sizeMode = 'unit'; S.unitCm = cm; }
      return true;
    }
    if (c && c.name === 'defaultpen' && c.args.length === 1) {
      v = M.eval(c.args[0]); if (!v || !v.pen) return false;
      S.lw = v.w !== undefined && v.w > 0 ? v.w : 0.5;
      S.fs = v.fs !== undefined && v.fs > 0 ? Math.round(v.fs * 100) / 100 : 12;
      return true;
    }
    if (st.t === 'expr' && st.e.t === 'assign' && st.e.op === '=' && st.e.target.t === 'id' && st.e.target.v === 'dotfactor') {
      v = M.eval(st.e.value); if (typeof v !== 'number' || !(v > 0)) return false;
      S.dot = Math.round(v * S.lw * 1000) / 1000; return true;
    }
    return false;
  }

  // how the line read before the edit; names in it may be gone by now, and then everything counts as changed
  function before(cw) {
    try { return readExtras(M, cw.args, cw.named); }
    catch (e) { return { pen: { changed: 1 }, pens: [], arrow: null, marker: null, label: null, align: undefined, unfill: null, pairs: [{ x: NaN, y: NaN }] }; }
  }

  /* --- a line that was changed --- */
  function parse1(code) { var st = C.asyParse(code); return st.length === 1 ? st[0] : null; }
  function changeLine(a, b, code) {
    var id = map[a], o = obj(id), oldCode = codeOf(A[a]), st, was, c, cw, ex, exw, sp, k, z;
    if (!o) return false;                                      // its object went with a deleted line: read it as new
    if (/^(for\b|\{|dotfactor\b)/.test(oldCode)) return 'AsyPad counts this pattern out itself. Change it in the Style panel instead';
    st = parse1(code); was = parse1(oldCode);
    if (!st || !was) return 'Keep one statement on this line';
    if (o.t === 'pt' && was.t === 'decl') {
      if (st.t !== 'decl' || st.type !== 'pair' || st.arr) return 'This line says where point ' + was.items[0].name + ' is. Keep its shape: pair ' + was.items[0].name + ' = (x, y);';
      var it = st.items[0], old = was.items[0].name;
      if (it.name !== old) {
        if (!nameFree(it.name)) return 'The name ' + it.name + ' is taken or cannot be used for a point';
        o.name = it.name; delete o.lab;
      }
      if (it.init && squish(code.slice(it.init.pos, it.init.end)) !== squish(oldCode.slice(was.items[0].init.pos, was.items[0].init.end))) {
        z = M.eval(it.init);
        if (!C.isPair(z)) return 'A point needs two coordinates, as in (1, 2)';
        placePoint(o, z, it.init, code);
      }
      refresh();
      for (k = 1; k < st.items.length; k++) {
        if (!nameFree(st.items[k].name)) return 'The name ' + st.items[k].name + ' is taken or cannot be used for a point';
        z = st.items[k].init ? M.eval(st.items[k].init) : { x: 0, y: 0 };
        if (!C.isPair(z)) return 'A point needs two coordinates, as in (1, 2)';
        newPoint(st.items[k].name, z, st.items[k].init, code); refresh();
      }
      return null;
    }
    c = callOf(st); cw = callOf(was);
    if (!c || !cw) return 'I cannot match this line to the thing it draws';
    if (c.name !== cw.name) return 'Keep this line as ' + cw.name + '(...). To draw something else, add a new line';
    if (c.name === 'markangle' || c.name === 'rightangle') return 'Angle marks are changed in the Style panel';
    if (o.t === 'pt') {
      ex = readExtras(M, c.args, c.named); exw = before(cw);
      if (!ex.pairs.length || ex.pairs[0].ref !== o.id) return 'This line belongs to point ' + nameOf(o.id) + '. Keep ' + nameOf(o.id) + ' in it';
      var al = alignOf(ex.align !== undefined ? ex.align : ex.pairs[1]), alw = alignOf(exw.align !== undefined ? exw.align : exw.pairs[1]);
      if ((ex.label ? ex.label.s : '') !== (exw.label ? exw.label.s : '')) setPointLabel(o, ex.label ? ex.label.s : '');
      if (JSON.stringify(al) !== JSON.stringify(alw)) { delete o.ld; delete o.ldist; if (al) { o.ld = al.deg; if (Math.abs(al.dist - 1) > 1e-9) o.ldist = al.dist; } }
      if (JSON.stringify(ex.pen) !== JSON.stringify(exw.pen)) {
        if (c.name === 'dot') { if (ex.pen.col && ex.pen.col !== '#000000') o.col = ex.pen.col; else delete o.col; if (ex.pen.w !== undefined) o.sz = ex.pen.w; else delete o.sz; }
        else if (ex.pen.col && ex.pen.col !== '#000000') o.lcol = ex.pen.col; else delete o.lcol;
      }
      if (ex.unfill !== exw.unfill) { if (ex.unfill) o.ps = 'open'; else delete o.ps; }
      return null;
    }
    if (c.name === 'label') {
      ex = readExtras(M, c.args, c.named); exw = before(cw);
      if (!ex.label || !ex.pairs.length) return 'A label needs its text in quotes and a place';
      if (ex.label.s !== (exw.label ? exw.label.s : '')) { o.lb = unTex(ex.label.s); delete o.lbm; }
      var la = alignOf(ex.align !== undefined ? ex.align : ex.pairs[1]), law = alignOf(exw.align !== undefined ? exw.align : exw.pairs[1]);
      if (o.t === 'txt') {
        var pn = c.args.filter(function (n) { return n.t !== 'str'; })[0];
        if (hyp(ex.pairs[0].x - exw.pairs[0].x, ex.pairs[0].y - exw.pairs[0].y) > 1e-12 || (pn && squish(code.slice(pn.pos, pn.end)) !== squish(oldCode.slice(cw.args.filter(function (n) { return n.t !== 'str'; })[0].pos, cw.args.filter(function (n) { return n.t !== 'str'; })[0].end)))) {
          o.x = tidy(ex.pairs[0].x); o.y = tidy(ex.pairs[0].y); delete o.ex;
          if (pn && bare(pn).t === 'pair') { typed(o, 'x', code.slice(bare(pn).a.pos, bare(pn).a.end).trim(), o.x); typed(o, 'y', code.slice(bare(pn).b.pos, bare(pn).b.end).trim(), o.y); }
        }
        if (JSON.stringify(la) !== JSON.stringify(law)) { if (la) o.ld = la.deg; else delete o.ld; }
        if (JSON.stringify(ex.pen) !== JSON.stringify(exw.pen)) {
          if (ex.pen.col && ex.pen.col !== '#000000') o.col = ex.pen.col; else delete o.col;
          if (ex.pen.fs !== undefined && Math.abs(ex.pen.fs - S.fs) > 1e-6) o.fsz = ex.pen.fs; else delete o.fsz;
        }
        if (ex.unfill !== exw.unfill) { if (ex.unfill) o.bg = 1; else delete o.bg; }
      } else if (o.t === 'seg' || o.t === 'arc') {
        if (JSON.stringify(la) !== JSON.stringify(law) && o._g && o._g.ok) {
          if (!la) o.lbs = 0;
          else {
            var nrm = o.t === 'seg' ? Math.atan2(o._g.by - o._g.ay, o._g.bx - o._g.ax) + PI / 2 : 0;
            if (o.t === 'seg' && Math.cos(la.deg * PI / 180 - nrm) < 0) o.lbs = -1; else delete o.lbs;
            if (Math.abs(la.dist - 1) > 1e-9) o.lbd = la.dist; else delete o.lbd;
          }
        }
        if (JSON.stringify(ex.pen) !== JSON.stringify(exw.pen)) { if (ex.pen.col && ex.pen.col !== '#000000') o.lbc = ex.pen.col; else delete o.lbc; }
      }
      return null;
    }
    if (c.name === 'fill') {
      if (squish(code.slice(c.args[0].pos, c.args[0].end)) !== squish(oldCode.slice(cw.args[0].pos, cw.args[0].end))) {
        sp = pathSpec(M, c.args[0], code);
        if (o.t === 'poly' && sp && sp.kind === 'chain' && sp.closed && sp.pts.length >= 3) o.pts = sp.pts.map(helper);
        else return o.t === 'poly' ? 'A filled shape is written as A--B--C--cycle' : 'This fill follows its circle. Change the circle instead';
      }
      ex = readExtras(M, c.args.slice(1), c.named);
      applyFill(o, ex.pen);
      return null;
    }
    if (c.name !== 'draw') return 'I cannot match this line to the thing it draws';
    var first = true;
    for (k = 0; k < a; k++) if (map[k] === id && /^(draw|for|\{)/.test(codeOf(A[k]))) first = false;
    if (!first) return 'This line carries the tick marks or arrowheads. Change those in the Style panel';
    var args = c.args.slice(), argsw = cw.args.slice(), lead = [];
    while (args.length && args[0].t === 'str') lead.push(args.shift());
    while (argsw.length && argsw[0].t === 'str') argsw.shift();
    if (!args.length) return 'draw needs a path, such as A--B';
    var pathNew = squish(code.slice(args[0].pos, args[0].end)), pathOld = argsw.length ? squish(oldCode.slice(argsw[0].pos, argsw[0].end)) : '';
    if (pathNew !== pathOld) {
      sp = pathSpec(M, args[0], code);
      var p = sp && sp.pts;
      if (o.t === 'seg' && sp && sp.kind === 'chain' && p.length === 2 && !sp.closed) {
        if (o.k !== 'pp') { REFK.forEach(function (q) { delete o[q]; }); o.k = 'pp'; }
        delete o.t0; delete o.t1; delete o.s0; delete o.s1;
        if (p[0].cut && p[1].cut && p[0].cut.a === p[1].cut.a && p[0].cut.b === p[1].cut.b) {
          o.a = p[0].cut.a; o.b = p[0].cut.b;
          if (Math.abs(p[0].cut.t) > 1e-9) o.t0 = p[0].cut.t;
          if (Math.abs(p[1].cut.t - 1) > 1e-9) o.t1 = p[1].cut.t;
        } else { o.a = helper(p[0]); o.b = helper(p[1]); }
        if (o.a === o.b) return 'A line needs two different points';
      } else if (o.t === 'circ' && sp && sp.kind === 'circle') {
        REFK.forEach(function (q) { delete o[q]; }); delete o.i; delete o.items; delete o.sig; delete o.hx; delete o.hy; delete o.hr; delete o.ex;
        o.o = helper(sp.c);
        if (sp.through !== undefined) { o.k = 'cp'; o.p = sp.through; delete o.r; } else { o.k = 'cr'; o.r = sp.r; typed(o, 'r', sp.rsrc, sp.r); }
      } else if (o.t === 'arc' && sp && sp.kind === 'arc') { o.o = helper(sp.o); o.a = helper(sp.a); o.b = helper(sp.b); }
      else {
        if (used(id)) return 'Other things are built on this one, so its shape cannot be retyped. Change its points, or delete it first';
        C.remove(doc, [id]); refresh();
        return false;                                            // read the new text as a new statement
      }
    }
    var restNew = squish(lead.concat(args.slice(1)).map(function (n) { return code.slice(n.pos, n.end); }).join(',') + JSON.stringify(Object.keys(c.named).map(function (q) { return q + code.slice(c.named[q].pos, c.named[q].end); })));
    var restOld = squish(cw.args.filter(function (n) { return n !== argsw[0]; }).map(function (n) { return oldCode.slice(n.pos, n.end); }).join(',') + JSON.stringify(Object.keys(cw.named).map(function (q) { return q + oldCode.slice(cw.named[q].pos, cw.named[q].end); })));
    if (restNew !== restOld) {
      ex = readExtras(M, lead.concat(args.slice(1)), c.named);
      if (ex.pen.inv) return 'An invisible line cannot be shown here';
      applyStroke(o, ex, S);
      if (o.t !== 'circ' && lead.length) { o.lb = unTex(ex.label.s); delete o.lbm; }
    }
    return null;
  }

  /* --- go --- */
  doc._noExtra = true;
  var gone = [], lastA = -1, pend = null, r, inOwn = false;
  ops.forEach(function (op) {
    if (op.k === 'del' && kindOfLine(op.a) === 'obj') removeLine(op.a, gone);
    else if (op.k === 'mod' && kindOfLine(op.a) === 'obj' && !codeOf(B[op.b]) && codeOf(A[op.a])) { removeLine(op.a, gone); op.k = 'gone'; }
  });
  if (gone.length) C.remove(doc, gone);
  C.evalDoc(doc);
  M = C.asyMachine({ lw: S.lw, fs: S.fs, dot: S.dot, vars: pointVars(doc) });
  M.run(String(S.extra || '')); M.prims.length = 0; M.issues.length = 0;
  refresh();

  function flush() {
    if (!pend) return;
    var block = pend; pend = null;
    C.asyChunks(block.lines.join('\n')).forEach(function (ch) {
      var done = false, stmts = null, q;
      try {
        if (ch.bad) throw ch.bad;
        stmts = C.asyParse(ch.text);
        if (stmts.length === 1) {
          if (stmts[0].t === 'import') done = /^(markers|graph)$/.test(stmts[0].name);
          else if (stmts[0].t === 'empty') done = true;
          else done = absorb(stmts[0], ch.text) || setting(stmts[0], ch.text);
        }
        if (done) refresh();
      } catch (e) { done = false; }
      if (done) return;
      var src = ch.text.split('\n');
      for (q = 0; q < src.length; q++) { xNew.push(src[q]); xNewSrc.push(block.at[Math.min(block.at.length - 1, ch.line0 + q)]); }
      if (stmts) { try { stmts.forEach(function (s2) { M.exec(s2); }); } catch (e2) { /* the reader reports it when the drawing is evaluated */ } M.prims.length = 0; }
    });
  }
  function addText(t, b) {
    if (!codeOf(t) && t.trim()) { flush(); xNew.push(t); xNewSrc.push(b); return; }      // a note of the person's own
    if (!pend) pend = { lines: [], at: [] };
    pend.lines.push(t); pend.at.push(b);
  }
  function addNew(b) { addText(B[b], b); }

  for (i = 0; i < ops.length; i++) {
    var op = ops[i], ka = op.a === undefined ? null : kindOfLine(op.a);
    // a new line counts as typed inside "your own code" when the line above it there was kept
    var inExtra = inOwn;
    if (op.a !== undefined) { lastA = op.a; if (op.k === 'same' || op.k === 'mod') inOwn = !!ex && (ka === 'x' || op.a === exFrom - 1); }
    if (ka === 'x') { flush(); if (op.k !== 'del') { xKeep.push(B[op.b]); xKeepSrc.push(op.b); } continue; }
    if (op.k === 'ins') {
      if (inExtra) { flush(); xKeep.push(B[op.b]); xKeepSrc.push(op.b); }
      else if (B[op.b].trim() !== '' || pend) addNew(op.b);
      continue;
    }
    if (op.k !== 'mod') { flush(); continue; }
    var oldCode = codeOf(A[op.a]), newCode = codeOf(B[op.b]);
    if (ka === 'wrap' || squish(oldCode) === squish(newCode)) { flush(); continue; }
    if (ka === 'gen') {
      if (!oldCode) { addNew(op.b); continue; }
      flush();
      try { r = parse1(newCode); r = r ? setting(r, newCode) : false; } catch (e) { r = false; }
      if (r) refresh(); else issue(op.b, 'AsyPad writes this line itself from the figure settings, so a change here is not kept');
      continue;
    }
    flush();
    var parts = C.asyChunks(newCode), firstCode = parts.length > 1 && !parts[0].bad ? parts[0].text : newCode;
    try { r = changeLine(op.a, op.b, firstCode); }
    catch (e) { r = e instanceof C.AsyError ? e.message : 'I could not follow this change'; }
    if (r === false) { addText(firstCode, op.b); flush(); }
    else if (r) issue(op.b, r);
    else refresh();
    if (firstCode !== newCode) { addText(parts.slice(1).map(function (q) { return q.text; }).join(' '), op.b); flush(); }
  }
  flush();

  while (xNew.length && xNew[xNew.length - 1].trim() === '') { xNew.pop(); xNewSrc.pop(); }
  var all = xKeep.concat(xNew), allSrc = xKeepSrc.concat(xNewSrc);
  while (all.length && all[all.length - 1].trim() === '') { all.pop(); allSrc.pop(); }
  while (all.length && all[0].trim() === '') { all.shift(); allSrc.shift(); }
  S.extra = all.join('\n');
  delete doc._noExtra;
  C.evalDoc(doc);
  if (doc._x) doc._x.issues.forEach(function (q) { issue(allSrc[q.line] === undefined ? -1 : allSrc[q.line], q.msg, q.kind); });
  return { issues: issues, own: allSrc };
};

C.diffLines = diffLines;
})(AsyCore);

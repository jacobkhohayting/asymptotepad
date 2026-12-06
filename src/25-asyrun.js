/* ============================================================================
   AsyPad core, part 3: a small Asymptote reader.
   It runs the everyday part of the language (variables, arithmetic on numbers and pairs,
   for and while loops, if, functions, arrays, draw, dot, label, fill) and gives back plain
   shapes for the preview. It is not Asymptote; where a line is beyond it, it says so for
   that line and carries on with the rest.
   ========================================================================== */
(function (C) {
'use strict';

var PI = C.PI, TAU = C.TAU, hyp = C.hyp;

// kind: 'syntax' (cannot be read), 'error' (reads, but fails), 'unseen' (fine Asymptote the preview cannot show)
function AsyError(msg, line, kind) { this.message = msg; this.line = line === undefined ? -1 : line; this.kind = kind || 'error'; }

/* ---------- words ------------------------------------------------------------------------ */

var OPS = ['--', '..', '++', '+=', '-=', '*=', '/=', '%=', '^=', '==', '!=', '<=', '>=', '&&', '||', '^^',
  '+', '-', '*', '/', '^', '%', '#', '(', ')', '[', ']', '{', '}', ',', ';', ':', '=', '<', '>', '!', '.', '?', '&', '|'];

function lex(src) {
  var toks = [], i = 0, n = src.length, line = 0, c, m, j;
  while (i < n) {
    c = src.charAt(i);
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '/' && src.charAt(i + 1) === '/') { while (i < n && src.charAt(i) !== '\n') i++; continue; }
    if (c === '/' && src.charAt(i + 1) === '*') {
      j = src.indexOf('*/', i + 2); if (j < 0) j = n;
      for (m = i; m < j; m++) if (src.charAt(m) === '\n') line++;
      i = j + 2; continue;
    }
    if (c === '"' || c === "'") {
      var s = '', l0 = line; j = i + 1;
      while (j < n && src.charAt(j) !== c) {
        if (src.charAt(j) === '\\' && j + 1 < n) {
          var d = src.charAt(j + 1);
          if (d === c) { s += c; j += 2; continue; }
          if (c === "'") { s += d === 'n' ? '\n' : d === 't' ? '\t' : d; j += 2; continue; }
          s += '\\' + d; j += 2; continue;                     // TeX backslashes stay as they are
        }
        if (src.charAt(j) === '\n') line++;
        s += src.charAt(j++);
      }
      if (j >= n) throw new AsyError('This text is missing its closing quote', l0, 'syntax');
      toks.push({ t: 'str', v: s, line: l0, pos: i, end: j + 1 });
      i = j + 1; continue;
    }
    m = /^(?:\d+(?:\.(?!\.)\d*)?(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)/.exec(src.slice(i, i + 40));
    if (m) { toks.push({ t: 'num', v: parseFloat(m[0]), s: m[0], line: line, pos: i, end: i + m[0].length }); i += m[0].length; continue; }
    m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i, i + 80));
    if (m) { toks.push({ t: 'id', v: m[0], line: line, pos: i, end: i + m[0].length }); i += m[0].length; continue; }
    for (j = 0; j < OPS.length; j++) if (src.substr(i, OPS[j].length) === OPS[j]) break;
    if (j === OPS.length) throw new AsyError('Unexpected character ' + c, line, 'syntax');
    toks.push({ t: 'op', v: OPS[j], line: line, pos: i, end: i + OPS[j].length });
    i += OPS[j].length;
  }
  return toks;
}

// Cut a program into its top-level statements, so one bad line cannot hide the rest.
function chunks(src) {
  var toks, out = [], depth = 0, start = -1, sawAssign = false, i, t;
  try { toks = lex(src); } catch (e) { return [{ text: src, pos: 0, end: src.length, line0: 0, line1: src.split('\n').length - 1, bad: e }]; }
  function close(k) {
    var a = toks[start], b = toks[k];
    out.push({ text: src.slice(a.pos, b.end), pos: a.pos, end: b.end, line0: a.line, line1: b.line });
    start = -1; sawAssign = false;
  }
  for (i = 0; i < toks.length; i++) {
    t = toks[i];
    if (start < 0) start = i;
    if (t.t !== 'op') continue;
    if (t.v === '(' || t.v === '[' || t.v === '{') depth++;
    else if (t.v === ')' || t.v === ']') depth = Math.max(0, depth - 1);
    else if (t.v === '=' && depth === 0) sawAssign = true;
    else if (t.v === ';' && depth === 0) { if (!(toks[i + 1] && toks[i + 1].t === 'id' && toks[i + 1].v === 'else')) close(i); }
    else if (t.v === '}') {
      depth = Math.max(0, depth - 1);
      var nx = toks[i + 1];
      if (depth === 0 && !sawAssign && !(nx && ((nx.t === 'id' && nx.v === 'else') || (nx.t === 'op' && nx.v === ';')))) close(i);
    }
  }
  if (start >= 0) close(toks.length - 1);
  return out;
}

/* ---------- grammar ---------------------------------------------------------------------- */

var TYPES = { int: 1, real: 1, pair: 1, path: 1, guide: 1, pen: 1, string: 1, bool: 1, transform: 1, Label: 1, void: 1, var: 1, marker: 1, arrowbar: 1, picture: 1, frame: 1, triple: 1 };

function parse(src) {
  var toks = lex(src), p = 0;
  function isOp(v, k) { var t = toks[p + (k || 0)]; return !!t && t.t === 'op' && t.v === v; }
  function isId(v, k) { var t = toks[p + (k || 0)]; return !!t && t.t === 'id' && (v === undefined || t.v === v); }
  function here() { var t = toks[p] || toks[toks.length - 1]; return t ? t.line : 0; }
  function show(t) { return t ? (t.t === 'str' ? 'the text "' + t.v + '"' : String(t.t === 'num' ? t.s : t.v)) : 'the end'; }
  function fail(msg) { throw new AsyError(msg, here(), 'syntax'); }
  function eat(v) { if (!isOp(v)) fail(toks[p] ? 'Expected ' + v + ' before ' + show(toks[p]) : 'Something is missing at the end: ' + v); return toks[p++]; }
  function name() { if (!isId()) fail('A name was expected' + (toks[p] ? ' before ' + show(toks[p]) : '')); return toks[p++].v; }
  function N(o) { o.line = here(); return o; }

  // type name ...   or   type[] name ...
  function typeAt(k) {
    var t = toks[p + k]; if (!t || t.t !== 'id' || !TYPES[t.v]) return 0;
    var j = k + 1;
    while (isOp('[', j) && isOp(']', j + 1)) j += 2;
    return isId(undefined, j) ? j : 0;
  }
  function dims() { var d = 0; while (isOp('[') && isOp(']', 1)) { p += 2; d++; } return d; }

  function program() { var out = []; while (p < toks.length) out.push(statement()); return out; }
  function block() { eat('{'); var body = []; while (!isOp('}')) { if (p >= toks.length) fail('A { is never closed'); body.push(statement()); } eat('}'); return body; }

  function statement() {
    var st = toks[p], s = statement1();
    s.pos = st.pos; s.end = toks[p - 1].end; s.line = st.line; s.line1 = toks[p - 1].line;
    return s;
  }
  function statement1() {
    var s, t = toks[p];
    if (isOp(';')) { p++; return { t: 'empty' }; }
    if (isOp('{')) return { t: 'block', body: block() };
    if (t.t === 'id') {
      switch (t.v) {
        case 'import': case 'access': case 'include': case 'from':
          p++; s = { t: 'import', name: toks[p] && (toks[p].t === 'id' || toks[p].t === 'str') ? toks[p].v : '' };
          while (p < toks.length && !isOp(';')) p++;
          eat(';'); return s;
        case 'for': return forLoop();
        case 'while': p++; eat('('); s = { t: 'while', cond: expr() }; eat(')'); s.body = statement(); return s;
        case 'do': fail('do ... while is not read here; use while or for');
        case 'if':
          p++; eat('('); s = { t: 'if', cond: expr() }; eat(')'); s.a = statement();
          if (isId('else')) { p++; s.b = statement(); }
          return s;
        case 'return': p++; s = { t: 'return', e: isOp(';') ? null : expr() }; eat(';'); return s;
        case 'break': p++; eat(';'); return { t: 'break' };
        case 'continue': p++; eat(';'); return { t: 'continue' };
      }
      if (typeAt(0)) return decl(true);
    }
    s = { t: 'expr', e: expr() }; eat(';'); return s;
  }
  function forLoop() {
    p++; eat('(');
    var s;
    if (typeAt(0) && isOp(':', typeAt(0) + 1)) {
      p++; dims(); s = { t: 'forin', name: name() }; eat(':'); s.arr = expr(); eat(')'); s.body = statement(); return s;
    }
    s = { t: 'for', init: [], cond: null, step: [] };
    if (typeAt(0)) s.init.push(decl(true));
    else { while (!isOp(';')) { s.init.push({ t: 'expr', e: expr() }); if (isOp(',')) p++; else break; } eat(';'); }
    if (!isOp(';')) s.cond = expr();
    eat(';');
    while (!isOp(')')) { s.step.push(expr()); if (isOp(',')) p++; else break; }
    eat(')');
    s.body = statement();
    return s;
  }
  function init() {
    if (!isOp('{')) return expr();
    var a = N({ t: 'arr', items: [] }); p++;
    while (!isOp('}')) { a.items.push(init()); if (isOp(',')) p++; else break; }
    eat('}'); return a;
  }
  function decl(semi) {
    var type = toks[p++].v, d = dims(), nm = name();
    if (isOp('(')) {                                            // a function
      var f = { t: 'func', name: nm, params: [], rtype: type };
      p++;
      while (!isOp(')')) {
        if (isId('explicit')) p++;
        if (!isId() ) fail('A type was expected in the list of ' + nm);
        p++; dims();
        var prm = { name: name(), def: null };
        dims();
        if (isOp('=')) { p++; prm.def = expr(); }
        f.params.push(prm);
        if (isOp(',')) p++; else break;
      }
      eat(')');
      f.body = block();
      return f;
    }
    var s = { t: 'decl', type: type, arr: d > 0, items: [] };
    for (;;) {
      var it = { name: nm, init: null, line: here() };
      if (dims()) s.arr = true;
      if (isOp('=')) { p++; it.init = init(); }
      s.items.push(it);
      if (isOp(',')) { p++; nm = name(); } else break;
    }
    if (semi) eat(';');
    return s;
  }

  function expr() {
    var st = toks[p]; if (!st) fail('Something is missing at the end');
    var n = assign();
    if (n.pos === undefined) n.pos = st.pos;
    n.end = toks[p - 1].end;
    return n;
  }
  function assign() {
    var a = ternary(), t = toks[p];
    if (t && t.t === 'op' && (t.v === '=' || t.v === '+=' || t.v === '-=' || t.v === '*=' || t.v === '/=' || t.v === '^=' || t.v === '%=')) {
      p++; return N({ t: 'assign', op: t.v, target: a, value: assign() });
    }
    return a;
  }
  function ternary() {
    var c = bin(0);
    if (isOp('?')) { p++; var a = assign(); eat(':'); return N({ t: 'cond', c: c, a: a, b: assign() }); }
    return c;
  }
  var LEVELS = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['--', '..', '^^'], ['+', '-'], ['*', '/', '%', '#']];
  function bin(lv) {
    if (lv === LEVELS.length) return unary();
    var a = bin(lv + 1), t;
    for (;;) {
      t = toks[p];
      if (!t || t.t !== 'op' || LEVELS[lv].indexOf(t.v) < 0) return a;
      p++;
      a = N({ t: 'bin', op: t.v, a: a, b: bin(lv + 1) });
    }
  }
  function unary() {
    var t = toks[p];
    if (t && t.t === 'op') {
      if (t.v === '-') { p++; return N({ t: 'neg', a: unary() }); }
      if (t.v === '+') { p++; return unary(); }
      if (t.v === '!') { p++; return N({ t: 'not', a: unary() }); }
      if (t.v === '++' || t.v === '--') { p++; return N({ t: 'pre', op: t.v, target: unary() }); }
    }
    return power();
  }
  function power() {
    var a = postfix();
    if (isOp('^')) { p++; return N({ t: 'bin', op: '^', a: a, b: unary() }); }
    return a;
  }
  function args() {
    var list = [], named = {};
    eat('(');
    while (!isOp(')')) {
      if (isId() && isOp('=', 1) && !isOp('==', 1)) { var nm = toks[p].v; p += 2; named[nm] = expr(); }
      else list.push(expr());
      if (isOp(',')) p++; else break;
    }
    eat(')');
    return { list: list, named: named };
  }
  function postfix() {
    var a = primary(), t;
    for (;;) {
      t = toks[p];
      if (!t || t.t !== 'op') return a;
      if (t.v === '(') { var ar = args(); a = N({ t: 'call', f: a, args: ar.list, named: ar.named }); }
      else if (t.v === '[') { p++; var ix = expr(); eat(']'); a = N({ t: 'index', a: a, i: ix }); }
      else if (t.v === '.' ) { p++; a = N({ t: 'mem', a: a, name: name() }); }
      else if (t.v === '++') fail('Asymptote has no i++. Write ++i instead');
      else return a;
    }
  }
  function primary() {
    var t = toks[p], n;
    if (!t) fail('Something is missing at the end');
    if (t.t === 'num') {
      p++; n = N({ t: 'num', v: t.v, s: t.s });
      var nx = toks[p];                                          // 2pi, 3cm, 2(1,0): a number runs straight into what it scales
      if (nx && nx.pos === t.end && (nx.t === 'id' || (nx.t === 'op' && nx.v === '('))) return N({ t: 'bin', op: '*', a: n, b: postfix() });
      return n;
    }
    if (t.t === 'str') { p++; return N({ t: 'str', v: t.v }); }
    if (t.t === 'id') {
      if (t.v === 'new') {
        p++; name(); n = N({ t: 'arr', items: [] });
        while (isOp('[')) { p++; if (!isOp(']')) expr(); eat(']'); }
        if (isOp('{')) { p++; while (!isOp('}')) { n.items.push(init()); if (isOp(',')) p++; else break; } eat('}'); }
        return n;
      }
      p++; return N({ t: 'id', v: t.v });
    }
    if (t.t === 'op' && t.v === '(') {
      p++; var a = expr();
      if (isOp(',')) {
        p++; var b = expr();
        if (isOp(',')) fail('Points here have two coordinates, not three');
        eat(')'); return N({ t: 'pair', a: a, b: b });
      }
      eat(')'); return N({ t: 'paren', a: a });
    }
    fail('I cannot read ' + show(t) + ' here');
  }
  return program();
}

/* ---------- values ----------------------------------------------------------------------- */

function isNum(v) { return typeof v === 'number'; }
function isPair(v) { return !!v && typeof v === 'object' && typeof v.x === 'number' && typeof v.y === 'number' && !v.path && !v.pen; }
function pr(x, y) { return { x: x, y: y }; }
function mkPath(subs, chain, cyc) { return { path: true, subs: subs, chain: chain || null, cyc: !!cyc }; }
function ptPath(z) { return mkPath([{ pcs: [], closed: false, s: pr(z.x, z.y), e: pr(z.x, z.y) }], [z]); }
function pcStart(c) { return c.L ? pr(c.x0, c.y0) : pr(c.cx + c.r * Math.cos(c.a0), c.cy + c.r * Math.sin(c.a0)); }
function pcEnd(c) { return c.L ? pr(c.x1, c.y1) : pr(c.cx + c.r * Math.cos(c.a0 + c.sw), c.cy + c.r * Math.sin(c.a0 + c.sw)); }
function pcLen(c) { return c.L ? hyp(c.x1 - c.x0, c.y1 - c.y0) : Math.abs(c.sw) * c.r; }
function pcAt(c, t) { return c.L ? pr(c.x0 + (c.x1 - c.x0) * t, c.y0 + (c.y1 - c.y0) * t) : pr(c.cx + c.r * Math.cos(c.a0 + c.sw * t), c.cy + c.r * Math.sin(c.a0 + c.sw * t)); }
function arcPath(cx, cy, r, a0, sw) {
  var c = { A: 1, cx: cx, cy: cy, r: r, a0: a0, sw: sw }, full = Math.abs(sw) >= TAU - 1e-12;
  return mkPath([{ pcs: [c], closed: full, s: pcStart(c), e: pcEnd(c) }]);
}
function polyPath(pts, closed) {
  var pcs = [], i;
  for (i = 0; i + 1 < pts.length; i++) pcs.push({ L: 1, x0: pts[i].x, y0: pts[i].y, x1: pts[i + 1].x, y1: pts[i + 1].y });
  if (closed && pts.length > 1) pcs.push({ L: 1, x0: pts[pts.length - 1].x, y0: pts[pts.length - 1].y, x1: pts[0].x, y1: pts[0].y });
  return mkPath([{ pcs: pcs, closed: !!closed, s: pr(pts[0].x, pts[0].y), e: closed ? pr(pts[0].x, pts[0].y) : pr(pts[pts.length - 1].x, pts[pts.length - 1].y) }], pts.slice(), closed);
}
function joinPaths(a, b) {
  if (!a.subs.length) return b;                                  // a path that has nothing in it yet
  if (!b.subs.length) return a;
  var la = a.subs[a.subs.length - 1], fb = b.subs[0], pcs = la.pcs.slice();
  if (hyp(la.e.x - fb.s.x, la.e.y - fb.s.y) > 1e-12) pcs.push({ L: 1, x0: la.e.x, y0: la.e.y, x1: fb.s.x, y1: fb.s.y });
  var sub = { pcs: pcs.concat(fb.pcs), closed: false, s: la.s, e: fb.e };
  return mkPath(a.subs.slice(0, -1).concat([sub], b.subs.slice(1)), a.chain && b.chain && a.subs.length === 1 && b.subs.length === 1 ? a.chain.concat(b.chain) : null);
}
function closePath(a) {
  if (!a.subs.length) return a;
  var la = a.subs[a.subs.length - 1], pcs = la.pcs.slice();
  if (hyp(la.e.x - la.s.x, la.e.y - la.s.y) > 1e-12) pcs.push({ L: 1, x0: la.e.x, y0: la.e.y, x1: la.s.x, y1: la.s.y });
  return mkPath(a.subs.slice(0, -1).concat([{ pcs: pcs, closed: true, s: la.s, e: la.s }]), a.chain, true);
}
function allPieces(p) { var out = [], i; for (i = 0; i < p.subs.length; i++) out = out.concat(p.subs[i].pcs); return out; }
function emptyPath() { return mkPath([], []); }
function pathLen(p) { var s = 0, pc = allPieces(p), i; for (i = 0; i < pc.length; i++) s += pcLen(pc[i]); return s; }
function relPoint(p, t) {
  var pc = allPieces(p), L = pathLen(p), want = Math.max(0, Math.min(1, t)) * L, i, l;
  if (!p.subs.length) return pr(0, 0);
  if (!pc.length) return pr(p.subs[0].s.x, p.subs[0].s.y);
  for (i = 0; i < pc.length; i++) { l = pcLen(pc[i]); if (want <= l || i === pc.length - 1) return pcAt(pc[i], l > 0 ? Math.min(1, want / l) : 0); want -= l; }
  return pcEnd(pc[pc.length - 1]);
}
// node times as Asymptote counts them: a circle made by circle() has four
function timePoint(p, t) {
  var pc = allPieces(p);
  if (!pc.length) return pr(p.subs[0].s.x, p.subs[0].s.y);
  if (pc.length === 1 && pc[0].A && Math.abs(pc[0].sw) >= TAU - 1e-12) return pcAt(pc[0], t / 4);
  var n = pc.length, closed = p.subs[0].closed && p.subs.length === 1;
  if (closed) t = ((t % n) + n) % n; else t = Math.max(0, Math.min(n, t));
  var i = Math.min(n - 1, Math.floor(t));
  return pcAt(pc[i], t - i);
}
function tfPoint(T, z) { return pr(T[0] * z.x + T[1] * z.y + T[4], T[2] * z.x + T[3] * z.y + T[5]); }
function tfMul(A, B) {   // A after B
  return [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3],
    A[0] * B[4] + A[1] * B[5] + A[4], A[2] * B[4] + A[3] * B[5] + A[5]];
}
function tfPath(T, p) {
  var det = T[0] * T[3] - T[1] * T[2], k2 = T[0] * T[0] + T[2] * T[2], similar = Math.abs(k2 - (T[1] * T[1] + T[3] * T[3])) < 1e-9 * Math.max(1, k2) && Math.abs(T[0] * T[1] + T[2] * T[3]) < 1e-9 * Math.max(1, k2);
  var subs = p.subs.map(function (s) {
    var pcs = [];
    s.pcs.forEach(function (c) {
      var a, b, i;
      if (c.L) { a = tfPoint(T, pr(c.x0, c.y0)); b = tfPoint(T, pr(c.x1, c.y1)); pcs.push({ L: 1, x0: a.x, y0: a.y, x1: b.x, y1: b.y }); }
      else if (similar) {
        var ctr = tfPoint(T, pr(c.cx, c.cy)), st = tfPoint(T, pcStart(c));
        pcs.push({ A: 1, cx: ctr.x, cy: ctr.y, r: c.r * Math.sqrt(k2), a0: Math.atan2(st.y - ctr.y, st.x - ctr.x), sw: det < 0 ? -c.sw : c.sw });
      } else {
        var n = Math.max(8, Math.ceil(Math.abs(c.sw) / TAU * 72)); a = tfPoint(T, pcAt(c, 0));
        for (i = 1; i <= n; i++) { b = tfPoint(T, pcAt(c, i / n)); pcs.push({ L: 1, x0: a.x, y0: a.y, x1: b.x, y1: b.y }); a = b; }
      }
    });
    return { pcs: pcs, closed: s.closed, s: tfPoint(T, s.s), e: tfPoint(T, s.e) };
  });
  return mkPath(subs);
}
function angleOn(c, th) {   // is direction th on the arc, and where (0..1)
  var d = c.sw >= 0 ? C.norm2pi(th - c.a0) : C.norm2pi(c.a0 - th), span = Math.abs(c.sw);
  if (d <= span + 1e-9) return span > 0 ? Math.min(1, d / span) : 0;
  if (TAU - d < 1e-9) return 0;
  return -1;
}
function meet(a, b) {       // crossing points of two pieces, each with its place along a
  var out = [], t, u, d, i;
  if (a.L && b.L) {
    var rx = a.x1 - a.x0, ry = a.y1 - a.y0, sx = b.x1 - b.x0, sy = b.y1 - b.y0, den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-14) return out;
    t = ((b.x0 - a.x0) * sy - (b.y0 - a.y0) * sx) / den; u = ((b.x0 - a.x0) * ry - (b.y0 - a.y0) * rx) / den;
    if (t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) out.push({ t: t, x: a.x0 + rx * t, y: a.y0 + ry * t });
    return out;
  }
  if (a.L !== b.L) {
    var l = a.L ? a : b, c = a.L ? b : a, dx = l.x1 - l.x0, dy = l.y1 - l.y0, fx = l.x0 - c.cx, fy = l.y0 - c.cy;
    var A = dx * dx + dy * dy, B = 2 * (fx * dx + fy * dy), Cc = fx * fx + fy * fy - c.r * c.r, disc = B * B - 4 * A * Cc;
    if (A < 1e-20 || disc < -1e-12) return out;
    disc = Math.sqrt(Math.max(0, disc));
    var ts = disc < 1e-9 ? [-B / (2 * A)] : [(-B - disc) / (2 * A), (-B + disc) / (2 * A)];
    for (i = 0; i < ts.length; i++) {
      t = ts[i]; if (t < -1e-9 || t > 1 + 1e-9) continue;
      var X = l.x0 + dx * t, Y = l.y0 + dy * t; u = angleOn(c, Math.atan2(Y - c.cy, X - c.cx));
      if (u >= 0) out.push({ t: a.L ? t : u, x: X, y: Y });
    }
    return out;
  }
  d = hyp(b.cx - a.cx, b.cy - a.cy);
  if (d < 1e-12 || d > a.r + b.r + 1e-9 || d < Math.abs(a.r - b.r) - 1e-9) return out;
  var al = (a.r * a.r - b.r * b.r + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, a.r * a.r - al * al));
  var mx = a.cx + al * (b.cx - a.cx) / d, my = a.cy + al * (b.cy - a.cy) / d, ox = -(b.cy - a.cy) / d * hh, oy = (b.cx - a.cx) / d * hh;
  var cand = hh < 1e-9 ? [[mx, my]] : [[mx + ox, my + oy], [mx - ox, my - oy]];
  for (i = 0; i < cand.length; i++) {
    t = angleOn(a, Math.atan2(cand[i][1] - a.cy, cand[i][0] - a.cx)); u = angleOn(b, Math.atan2(cand[i][1] - b.cy, cand[i][0] - b.cx));
    if (t >= 0 && u >= 0) out.push({ t: t, x: cand[i][0], y: cand[i][1] });
  }
  return out;
}
function meets(p, q) {
  var a = allPieces(p), b = allPieces(q), out = [], i, j, k;
  for (i = 0; i < a.length; i++) for (j = 0; j < b.length; j++) {
    var m = meet(a[i], b[j]);
    for (k = 0; k < m.length; k++) out.push({ at: i + m[k].t, x: m[k].x, y: m[k].y });
  }
  out.sort(function (u, v) { return u.at - v.at; });
  return out.filter(function (z, n) { return n === 0 || hyp(z.x - out[n - 1].x, z.y - out[n - 1].y) > 1e-7; }).map(function (z) { return pr(z.x, z.y); });
}

function rgbHex(r, g, b) { function h(v) { v = Math.round(Math.max(0, Math.min(1, v)) * 255); return (v < 16 ? '0' : '') + v.toString(16); } return '#' + h(r) + h(g) + h(b); }
function penAdd(a, b) { var o = { pen: true }, k; for (k in a) o[k] = a[k]; for (k in b) if (b[k] !== undefined) o[k] = b[k]; return o; }
var UNITS = { bp: 1, pt: 72 / 72.27, cm: 72 / 2.54, mm: 7.2 / 2.54, inch: 72, inches: 72 };
var DASHES = { solid: null, dashed: [8, 8], dotted: [0, 4], longdashed: [24, 8], dashdotted: [8, 8, 0, 8], longdashdotted: [24, 8, 0, 8] };

/* ---------- the machine -------------------------------------------------------------------- */

// opts: { lw, fs, dot (default sizes in bp and pt), vars: { name: value }, maxSteps }
function machine(opts) {
  opts = opts || {};
  var lw0 = opts.lw || 0.5, fs0 = opts.fs || 12;
  var G = Object.create(null), scopes = [G], prims = [], steps = 0, maxSteps = opts.maxSteps || 300000, depth = 0;
  var defpen = { pen: true }, curLine = 0, siteLine = 0;
  var BRK = { brk: 1 }, CNT = { cnt: 1 };

  function err(msg, kind) { return new AsyError(msg, depth > 0 ? siteLine : curLine, kind); }
  function unseen(what) { return err(what + ' is kept in your code, but this preview does not draw it', 'unseen'); }
  function tick() { if (++steps > maxSteps) throw err('This runs too long to preview. Check that the loop comes to an end'); }
  function lookup(nm) { for (var i = scopes.length - 1; i >= 0; i--) if (nm in scopes[i]) return scopes[i]; return null; }
  function num(v, what) { if (isNum(v)) return v; if (v === true) return 1; if (v === false) return 0; throw err((what || 'A number') + ' was expected here'); }
  function pair(v, what) { if (isPair(v)) return v; if (isNum(v)) return pr(v, 0); throw err((what || 'A point') + ' was expected here'); }
  function path(v) { if (v && v.path) { if (!v.subs.length) throw err('This path has nothing in it yet'); return v; } if (isPair(v)) return ptPath(v); throw err('A path was expected here'); }

  /* --- what the built-in names mean --- */
  function def(nm, v) { G[nm] = v; }
  function fn(nm, f) { G[nm] = { fn: f, name: nm }; }
  function fns(names, f) { names.split(' ').forEach(function (n) { fn(n, f); }); }

  def('pi', PI); def('true', true); def('false', false); def('infinity', Infinity); def('realMax', 1.7976931348623157e308);
  def('dotfactor', (opts.dot || 6 * lw0) / lw0); def('markscalefactor', 0.03);
  def('origin', pr(0, 0)); def('I', pr(0, 1));
  (function () {
    var cmp = { E: 0, N: 90, W: 180, S: 270, NE: 45, NW: 135, SW: 225, SE: 315, ENE: 22.5, NNE: 67.5, NNW: 112.5, WNW: 157.5, WSW: 202.5, SSW: 247.5, SSE: 292.5, ESE: 337.5 }, k;
    for (k in cmp) def(k, pr(Math.round(Math.cos(cmp[k] * PI / 180) * 1e15) / 1e15, Math.round(Math.sin(cmp[k] * PI / 180) * 1e15) / 1e15));
    def('up', pr(0, 1)); def('down', pr(0, -1)); def('left', pr(-1, 0)); def('right', pr(1, 0));
    for (k in UNITS) def(k, UNITS[k]);
    for (k in C.HEX_BY_NAME) def(k, { pen: true, col: C.HEX_BY_NAME[k] });
    C.EXTRA_COLORS.forEach(function (e) { def(e[0], { pen: true, col: e[1] }); });
    def('grey', G.gray);
    for (k in DASHES) def(k, { pen: true, pat: DASHES[k] });
    def('currentpen', { pen: true }); def('nullpen', { pen: true, inv: true }); def('invisible', { pen: true, inv: true });
    def('unitcircle', arcPath(0, 0, 1, 0, TAU)); def('unitsquare', polyPath([pr(0, 0), pr(1, 0), pr(1, 1), pr(0, 1)], true));
    def('UnFill', { filltype: 'UnFill' }); def('Fill', { filltype: 'Fill' }); def('NoFill', { filltype: 'NoFill' }); def('FillDraw', { filltype: 'Fill' });
    def('SimpleHead', { head: 'simple' }); def('HookHead', { head: 'hook' }); def('TeXHead', { head: 'tex' }); def('DefaultHead', { head: '' });
    def('CCW', true); def('CW', false); def('NoAlign', null); def('Center', pr(0, 0)); def('nomarker', null); def('None', null); def('currentpicture', null);
  })();
  [['Arrow', 'end'], ['EndArrow', 'end'], ['ArcArrow', 'end'], ['EndArcArrow', 'end'], ['BeginArrow', 'start'], ['BeginArcArrow', 'start'],
    ['Arrows', 'both'], ['ArcArrows', 'both'], ['MidArrow', 'mid'], ['MidArcArrow', 'mid']].forEach(function (a) {
    G[a[0]] = { arrow: a[1], name: a[0], fn: function (v) {
      var o = { arrow: a[1] };
      v.forEach(function (x) { if (x && x.head !== undefined) o.head = x.head; else if (isNum(x)) o.size = x; });
      return o;
    } };
  });
  [['StickIntervalMarker', 'stick'], ['CrossIntervalMarker', 'cross'], ['CircleBarIntervalMarker', 'circle'], ['TildeIntervalMarker', 'tilde']].forEach(function (m) {
    fn(m[0], function (v, nd) {
      var o = { marker: true, kind: m[1], n: v.length > 1 ? num(v[1]) : nd.n !== undefined ? num(nd.n) : 1 };
      if (nd.size !== undefined) o.size = num(nd.size); else if (isNum(v[2])) o.size = v[2];
      if (nd.space !== undefined) o.space = num(nd.space); else if (isNum(v[3])) o.space = v[3];
      if (nd.p && nd.p.pen) o.pen = nd.p;
      return o;
    });
  });

  function deg(x) { return x * PI / 180; }
  function math1(nm, f) { fn(nm, function (v) { return f(num(v[0])); }); }
  [['sqrt', Math.sqrt], ['cbrt', Math.cbrt], ['exp', Math.exp], ['log', Math.log], ['log10', Math.log10], ['sin', Math.sin], ['cos', Math.cos], ['tan', Math.tan],
    ['asin', Math.asin], ['acos', Math.acos], ['floor', Math.floor], ['ceil', Math.ceil], ['round', Math.round], ['sgn', Math.sign],
    ['Sin', function (x) { return Math.sin(deg(x)); }], ['Cos', function (x) { return Math.cos(deg(x)); }], ['Tan', function (x) { return Math.tan(deg(x)); }],
    ['aSin', function (x) { return Math.asin(x) / PI * 180; }], ['aCos', function (x) { return Math.acos(x) / PI * 180; }], ['aTan', function (x) { return Math.atan(x) / PI * 180; }],
    ['radians', deg], ['Degrees', function (x) { return x * 180 / PI; }]].forEach(function (m) { math1(m[0], m[1]); });
  fn('atan', function (v) { return Math.atan(num(v[0])); });
  fn('atan2', function (v) { return Math.atan2(num(v[0]), num(v[1])); });
  fn('aTan2', function (v) { return Math.atan2(num(v[0]), num(v[1])) * 180 / PI; });
  fn('fmod', function (v) { return num(v[0]) % num(v[1]); });
  fn('quotient', function (v) { return Math.floor(num(v[0]) / num(v[1])); });
  function minmax(nm, f) { fn(nm, function (v) { var a = v.length === 1 && Array.isArray(v[0]) ? v[0] : v; return f.apply(null, a.map(function (x) { return num(x); })); }); }
  minmax('min', Math.min); minmax('max', Math.max);
  fn('sum', function (v) { return (v[0] || []).reduce(function (s, x) { return s + num(x); }, 0); });
  fn('abs', function (v) { return isPair(v[0]) ? hyp(v[0].x, v[0].y) : Math.abs(num(v[0])); });
  fn('length', function (v) {
    if (isPair(v[0])) return hyp(v[0].x, v[0].y);
    if (typeof v[0] === 'string') return v[0].length;
    if (v[0] && v[0].path) { var pc = allPieces(v[0]); return pc.length === 1 && pc[0].A && Math.abs(pc[0].sw) >= TAU - 1e-12 ? 4 : pc.length; }
    throw err('length needs a point, a path or some text');
  });
  fn('arclength', function (v) { return pathLen(path(v[0])); });
  fn('unit', function (v) { var z = pair(v[0]), l = hyp(z.x, z.y); return l > 0 ? pr(z.x / l, z.y / l) : pr(0, 0); });
  fn('xpart', function (v) { return pair(v[0]).x; }); fn('ypart', function (v) { return pair(v[0]).y; });
  fn('conj', function (v) { var z = pair(v[0]); return pr(z.x, -z.y); });
  fn('expi', function (v) { return pr(Math.cos(num(v[0])), Math.sin(num(v[0]))); });
  fn('angle', function (v) { var z = pair(v[0]); return Math.atan2(z.y, z.x); });
  fn('degrees', function (v) { if (isNum(v[0])) return v[0] * 180 / PI; var z = pair(v[0]), d = Math.atan2(z.y, z.x) * 180 / PI; return d < 0 ? d + 360 : d; });
  fn('dir', function (v) {
    if (isNum(v[0])) return pr(Math.cos(deg(v[0])), Math.sin(deg(v[0])));
    if (isPair(v[0])) return G.unit.fn(v);
    throw unseen('dir of a path');
  });
  fn('interp', function (v) {
    if (isNum(v[0])) return v[0] + (num(v[1]) - v[0]) * num(v[2]);
    var a = pair(v[0]), b = pair(v[1]), t = num(v[2]), z = pr(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    if (a.ref !== undefined && b.ref !== undefined) z.cut = { a: a.ref, b: b.ref, t: t };
    return z;
  });
  fn('midpoint', function (v) {
    var p = path(v[0]), z = relPoint(p, 0.5);
    if (p.chain && p.chain.length === 2 && p.chain[0].ref !== undefined && p.chain[1].ref !== undefined) z.mid = [p.chain[0].ref, p.chain[1].ref];
    return z;
  });
  fns('relpoint waypoint', function (v) { return relPoint(path(v[0]), num(v[1])); });
  fn('point', function (v) { return timePoint(path(v[0]), num(v[1])); });
  fn('beginpoint', function (v) { var s = path(v[0]).subs[0].s; return pr(s.x, s.y); });
  fn('endpoint', function (v) { var p = path(v[0]), e = p.subs[p.subs.length - 1].e; return pr(e.x, e.y); });
  fn('reverse', function (v) {
    var p = path(v[0]);
    return mkPath(p.subs.slice().reverse().map(function (s) {
      return { closed: s.closed, s: s.e, e: s.s, pcs: s.pcs.slice().reverse().map(function (c) { return c.L ? { L: 1, x0: c.x1, y0: c.y1, x1: c.x0, y1: c.y0 } : { A: 1, cx: c.cx, cy: c.cy, r: c.r, a0: c.a0 + c.sw, sw: -c.sw }; }) };
    }));
  });
  function lineMeet(a, b, c, d) {
    var rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-14) throw err('These two lines are parallel, so they never meet');
    var t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
    return pr(a.x + rx * t, a.y + ry * t);
  }
  fn('extension', function (v) { return lineMeet(pair(v[0]), pair(v[1]), pair(v[2]), pair(v[3])); });
  fns('intersectionpoints IPs', function (v) { return meets(path(v[0]), path(v[1])); });
  fns('intersectionpoint IP', function (v) { var m = meets(path(v[0]), path(v[1])); if (!m.length) throw err('These two paths do not cross'); return m[0]; });
  function footOf(p, a, b) { var dx = b.x - a.x, dy = b.y - a.y, t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1); return pr(a.x + dx * t, a.y + dy * t); }
  fn('foot', function (v) { return footOf(pair(v[0]), pair(v[1]), pair(v[2])); });
  function tri(v) { return [pair(v[0]), pair(v[1]), pair(v[2])]; }
  function circum(t) { var c = C.circumcircle(t[0].x, t[0].y, t[1].x, t[1].y, t[2].x, t[2].y); if (!c) throw err('These three points are in a line'); return c; }
  function inC(t) {
    var a = hyp(t[1].x - t[2].x, t[1].y - t[2].y), b = hyp(t[0].x - t[2].x, t[0].y - t[2].y), c = hyp(t[0].x - t[1].x, t[0].y - t[1].y), s = a + b + c;
    var x = (a * t[0].x + b * t[1].x + c * t[2].x) / s, y = (a * t[0].y + b * t[1].y + c * t[2].y) / s;
    var area = Math.abs((t[1].x - t[0].x) * (t[2].y - t[0].y) - (t[2].x - t[0].x) * (t[1].y - t[0].y)) / 2;
    return { x: x, y: y, r: 2 * area / s };
  }
  fn('circumcenter', function (v) { var c = circum(tri(v)); return pr(c.x, c.y); });
  fn('circumradius', function (v) { return circum(tri(v)).r; });
  fn('circumcircle', function (v) { var c = circum(tri(v)); return arcPath(c.x, c.y, c.r, 0, TAU); });
  fn('incenter', function (v) { var c = inC(tri(v)); return pr(c.x, c.y); });
  fn('inradius', function (v) { return inC(tri(v)).r; });
  fn('incircle', function (v) { var c = inC(tri(v)); return arcPath(c.x, c.y, c.r, 0, TAU); });
  fn('centroid', function (v) { var t = tri(v); return pr((t[0].x + t[1].x + t[2].x) / 3, (t[0].y + t[1].y + t[2].y) / 3); });
  fn('orthocenter', function (v) { var t = tri(v), c = circum(t); return pr(t[0].x + t[1].x + t[2].x - 2 * c.x, t[0].y + t[1].y + t[2].y - 2 * c.y); });
  fn('rightanglemark', function (v) {
    var a = pair(v[0]), b = pair(v[1]), c = pair(v[2]), s = (isNum(v[3]) ? v[3] : 8) * num(lookup('markscalefactor').markscalefactor);
    var u = G.unit.fn([pr(a.x - b.x, a.y - b.y)]), w = G.unit.fn([pr(c.x - b.x, c.y - b.y)]);
    return polyPath([pr(b.x + s * u.x, b.y + s * u.y), pr(b.x + s * (u.x + w.x), b.y + s * (u.y + w.y)), pr(b.x + s * w.x, b.y + s * w.y)], false);
  });
  fn('anglemark', function (v) {
    var a = pair(v[0]), b = pair(v[1]), c = pair(v[2]), r = (isNum(v[3]) ? v[3] : 8) * num(lookup('markscalefactor').markscalefactor);
    var a0 = Math.atan2(a.y - b.y, a.x - b.x), sw = C.norm2pi(Math.atan2(c.y - b.y, c.x - b.x) - a0);
    return arcPath(b.x, b.y, r, a0, sw);
  });

  fn('circle', function (v) { var c = pair(v[0], 'A centre'), r = num(v[1], 'A radius'); if (!(r > 0)) throw err('A circle needs a radius above zero'); return arcPath(c.x, c.y, r, 0, TAU); });
  fn('arc', function (v) {
    var c = pair(v[0], 'A centre');
    if (isPair(v[1])) {
      var a = v[1], b = pair(v[2]), a0 = Math.atan2(a.y - c.y, a.x - c.x), a1 = Math.atan2(b.y - c.y, b.x - c.x), ccw = v[3] !== false;
      var sw = ccw ? C.norm2pi(a1 - a0) : -C.norm2pi(a0 - a1);
      return arcPath(c.x, c.y, hyp(a.x - c.x, a.y - c.y), a0, sw);
    }
    return arcPath(c.x, c.y, num(v[1], 'A radius'), deg(num(v[2])), deg(num(v[3]) - num(v[2])));
  });
  fn('ellipse', function (v) {
    var c = pair(v[0]), a = num(v[1]), b = num(v[2]), pts = [], i;
    for (i = 0; i < 72; i++) pts.push(pr(c.x + a * Math.cos(i * TAU / 72), c.y + b * Math.sin(i * TAU / 72)));
    return polyPath(pts, true);
  });
  fn('box', function (v) { var a = pair(v[0]), b = pair(v[1]); return polyPath([pr(a.x, a.y), pr(b.x, a.y), pr(b.x, b.y), pr(a.x, b.y)], true); });
  fn('polygon', function (v) { var n = Math.round(num(v[0])), pts = [], i; if (n < 3 || n > 500) throw err('polygon needs between 3 and 500 sides'); for (i = 0; i < n; i++) pts.push(pr(Math.cos(TAU * (i + 0.5) / n - PI / 2), Math.sin(TAU * (i + 0.5) / n - PI / 2))); return polyPath(pts, true); });
  fn('graph', function (v, nd) {
    var f = v[0], a = num(v[1]), b = num(v[2]), n = Math.round(isNum(v[3]) ? v[3] : nd.n !== undefined ? num(nd.n) : 100), pts = [], i;
    if (!f || !f.fn) throw unseen('This kind of graph');
    n = Math.max(1, Math.min(2000, n));
    for (i = 0; i <= n; i++) { var x = a + (b - a) * i / n, y = call(f, [x], {}); if (isNum(y) && isFinite(y)) pts.push(pr(x, y)); else if (isPair(y)) pts.push(y); }
    if (pts.length < 2) throw err('This graph has no points to draw');
    return polyPath(pts, false);
  });

  function tf(a, b, c, d, e, f) { return { tf: [a, b, c, d, e, f] }; }
  fn('identity', function () { return tf(1, 0, 0, 1, 0, 0); });
  fn('shift', function (v) { return isPair(v[0]) ? tf(1, 0, 0, 1, v[0].x, v[0].y) : tf(1, 0, 0, 1, num(v[0]), v.length > 1 ? num(v[1]) : 0); });
  fn('scale', function (v) { return tf(num(v[0]), 0, 0, v.length > 1 ? num(v[1]) : num(v[0]), 0, 0); });
  fn('xscale', function (v) { return tf(num(v[0]), 0, 0, 1, 0, 0); }); fn('yscale', function (v) { return tf(1, 0, 0, num(v[0]), 0, 0); });
  fn('rotate', function (v) {
    var a = deg(num(v[0])), c = Math.cos(a), s = Math.sin(a), z = v.length > 1 ? pair(v[1]) : pr(0, 0);
    return tf(c, -s, s, c, z.x - c * z.x + s * z.y, z.y - s * z.x - c * z.y);
  });
  fn('reflect', function (v) {
    var a = pair(v[0]), b = pair(v[1]), dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy; if (!l) throw err('reflect needs two different points');
    var c = (dx * dx - dy * dy) / l, s = 2 * dx * dy / l;
    return tf(c, s, s, -c, a.x - c * a.x - s * a.y, a.y - s * a.x + c * a.y);
  });

  fn('rgb', function (v) {
    if (typeof v[0] === 'string') { var h = v[0].replace(/^#/, ''); if (!/^[0-9a-fA-F]{6}$/.test(h)) throw err('rgb("...") needs six hex digits'); return { pen: true, col: '#' + h.toLowerCase() }; }
    return { pen: true, col: rgbHex(num(v[0]), num(v[1]), num(v[2])) };
  });
  fns('gray grey', function (v) { var g = num(v[0]); return { pen: true, col: rgbHex(g, g, g) }; });
  fn('cmyk', function (v) { var k = num(v[3]); return { pen: true, col: rgbHex((1 - num(v[0])) * (1 - k), (1 - num(v[1])) * (1 - k), (1 - num(v[2])) * (1 - k)) }; });
  fn('linewidth', function (v) { return { pen: true, w: num(v[0], 'A width') }; });
  fn('linetype', function (v) {
    var a = typeof v[0] === 'string' ? v[0].trim().split(/\s+/).map(Number) : Array.isArray(v[0]) ? v[0].map(function (x) { return num(x); }) : null;
    if (!a || a.some(isNaN)) throw err('linetype needs a list of dash lengths');
    return { pen: true, pat: a.length ? a : null };
  });
  fn('fontsize', function (v) { return { pen: true, fs: Math.round(num(v[0]) / UNITS.pt * 1e6) / 1e6 }; });
  fn('opacity', function (v) { return { pen: true, op: num(v[0]) }; });
  fns('linecap linejoin miterlimit fontcommand font fillrule basealign overwrite makepen', function () { return { pen: true }; });
  fn('defaultpen', function (v) { if (v[0] && v[0].pen) defpen = penAdd(defpen, v[0]); return defpen; });

  fn('string', function (v) { return fmtNum(v[0], isNum(v[1]) ? v[1] : 6); });
  fn('format', function (v) {
    var f = String(v[0]), x = v[1];
    return f.replace(/%(?:\.(\d+))?([dfges])/, function (m, pp, k) {
      if (k === 's') return String(x);
      if (k === 'd') return String(Math.round(num(x)));
      if (k === 'f') return num(x).toFixed(pp === undefined ? 6 : +pp);
      return fmtNum(x, pp === undefined ? 6 : +pp);
    });
  });
  function fmtNum(x, digits) {
    if (typeof x === 'string') return x;
    if (isPair(x)) return '(' + fmtNum(x.x, digits) + ',' + fmtNum(x.y, digits) + ')';
    if (x === true || x === false) return String(x);
    if (!isNum(x)) throw err('string needs a number');
    return String(parseFloat(x.toPrecision(Math.max(1, Math.min(15, digits)))));
  }
  fn('Label', function (v, nd) {
    var o = { label: true, s: typeof v[0] === 'string' ? v[0] : '' }, i;
    for (i = 1; i < v.length; i++) { if (v[i] && v[i].pen) o.pen = v[i]; else if (isPair(v[i])) o.align = v[i]; }
    if (nd.align && isPair(nd.align)) o.align = nd.align;
    if (nd.p && nd.p.pen) o.pen = nd.p;
    return o;
  });
  fns('sequence', function (v) { var a = [], i, n = Math.round(num(v[0])); for (i = 0; i < Math.min(n, 100000); i++) a.push(i); return a; });
  fn('array', function (v) { var a = [], i, n = Math.round(num(v[0])); for (i = 0; i < Math.min(n, 100000); i++) a.push(v[1]); return a; });
  fn('copy', function (v) { return Array.isArray(v[0]) ? v[0].slice() : v[0]; });
  fn('write', function () { return null; });
  fns('size unitsize usepackage texpreamble settings viewportsize', function () { return null; });
  ['xaxis', 'yaxis', 'axes', 'xtick', 'ytick', 'xlimits', 'ylimits', 'limits', 'clip', 'add', 'shipout', 'markangle', 'pathticks', 'layer', 'erase', 'tick', 'arrow', 'bar',
    'unitrand', 'rand', 'srand', 'Ticks', 'LeftTicks', 'RightTicks', 'NoTicks', 'radialshade', 'axialshade', 'latticeshade', 'draw3', 'attach', 'legend', 'newpage',
    'subpath', 'cut', 'buildcycle', 'curve', 'bezier', 'postcontrol', 'precontrol', 'dirtime', 'times', 'intersect', 'windingnumber', 'inside', 'D', 'MP', 'DPA', 'MC', 'CR', 'CP', 'OP', 'Drawing', 'pathpen', 'pointpen']
    .forEach(function (n) { fn(n, function () { throw unseen(n); }); });

  /* --- drawing --- */
  function penOf(p) {
    var q = penAdd(defpen, p || {});
    return { col: q.col || '#000000', w: q.w === undefined ? lw0 : q.w, hasW: q.w !== undefined, pat: q.pat || null, op: q.op === undefined ? 1 : q.op, fs: q.fs === undefined ? fs0 : q.fs, inv: !!q.inv };
  }
  function sortArgs(v, nd) {
    var o = { label: null, geo: [], pens: [], align: undefined, arrow: null, marker: null, fill: null }, i, x;
    for (i = 0; i < v.length; i++) {
      x = v[i];
      if (typeof x === 'string') { if (o.label === null) o.label = { s: x }; }
      else if (x === null || x === undefined) continue;
      else if (x.label) o.label = x;
      else if (x.pen) o.pens.push(x);
      else if (x.arrow) o.arrow = x;
      else if (x.marker) o.marker = x;
      else if (x.filltype) o.fill = x.filltype;
      else if (x.path || Array.isArray(x)) o.geo.push(x);
      else if (isPair(x)) { if (o.geo.length) o.align = x; else o.geo.push(x); }
    }
    if (nd.p && nd.p.pen) o.pens.push(nd.p);
    if (nd.L !== undefined) o.label = typeof nd.L === 'string' ? { s: nd.L } : nd.L;
    if (nd.arrow && nd.arrow.arrow) o.arrow = nd.arrow;
    if (nd.marker && nd.marker.marker) o.marker = nd.marker;
    if (nd.align !== undefined && isPair(nd.align)) o.align = nd.align;
    if (nd.filltype && nd.filltype.filltype) o.fill = nd.filltype.filltype;
    if (o.label && o.label.align && o.align === undefined) o.align = o.label.align;
    return o;
  }
  function push(pm) { if (prims.length >= 6000) throw err('This draws more than the preview can hold'); pm.line = depth > 0 ? siteLine : curLine; prims.push(pm); }
  function addLabel(L, z, align, pen, dflt, unfill) {
    if (!L || !L.s) return;
    var q = penOf(L.pen ? penAdd(pen || {}, L.pen) : pen), a = align === undefined || align === null ? dflt : align, dir = null, dist = 1;
    if (a && (a.x || a.y)) { dir = Math.atan2(a.y, a.x) * 180 / PI; dist = hyp(a.x, a.y); }
    push({ k: 'label', tex: L.s, x: z.x, y: z.y, dir: dir, dist: dist, col: q.col, fs: q.fs, lw: q.hasW ? q.w : lw0, unfill: !!unfill });
  }
  function eachPath(g, f) { if (Array.isArray(g)) g.forEach(function (x) { eachPath(x, f); }); else f(path(g)); }
  fn('draw', function (v, nd) {
    var a = sortArgs(v, nd), pen = a.pens.reduce(penAdd, { pen: true });
    if (!a.geo.length) throw err('draw needs a path, such as A--B or circle(O, 2)');
    eachPath(a.geo[0], function (p) {
      var q = penOf(pen);
      if (!q.inv || a.marker) push({ k: 'path', subs: p.subs, pen: q, stroke: !q.inv, fill: null, ar: a.arrow, mk: a.marker });
      if (a.label) addLabel(a.label, relPoint(p, 0.5), a.align, pen, undefined);
    });
    return null;
  });
  fn('fill', function (v, nd) {
    var a = sortArgs(v, nd), pen = a.pens.reduce(penAdd, { pen: true });
    if (!a.geo.length) throw err('fill needs a closed path, such as A--B--C--cycle');
    eachPath(a.geo[0], function (p) { var q = penOf(pen); push({ k: 'path', subs: p.subs, pen: q, stroke: false, fill: q.col, fo: q.op }); });
    return null;
  });
  fn('unfill', function (v) { eachPath(v[0], function (p) { push({ k: 'path', subs: p.subs, pen: penOf({}), stroke: false, fill: '#ffffff', fo: 1 }); }); return null; });
  fn('filldraw', function (v, nd) {
    var a = sortArgs(v, nd), fp = nd.fillpen && nd.fillpen.pen ? nd.fillpen : a.pens[0] || { pen: true }, dp = nd.drawpen && nd.drawpen.pen ? nd.drawpen : a.pens[1] || { pen: true };
    if (!a.geo.length) throw err('filldraw needs a closed path');
    eachPath(a.geo[0], function (p) { var f = penOf(fp), d = penOf(dp); push({ k: 'path', subs: p.subs, pen: d, stroke: !d.inv, fill: f.col, fo: f.op }); });
    return null;
  });
  fn('dot', function (v, nd) {
    if (v.length === 2 && isPair(v[0]) && isPair(v[1]) && !nd.p) return v[0].x * v[1].x + v[0].y * v[1].y;      // the dot product
    var a = sortArgs(v, nd), pen = a.pens.reduce(penAdd, { pen: true }), q = penOf(pen), g = a.geo[0];
    if (g === undefined) throw err('dot needs a point');
    var d = q.hasW ? q.w : num(lookup('dotfactor').dotfactor) * lw0, pts = [];
    (function gather(x) {
      if (Array.isArray(x)) x.forEach(gather);
      else if (isPair(x)) pts.push(x);
      else if (x && x.path) x.subs.forEach(function (s) { pts.push(s.s); s.pcs.forEach(function (c, i) { if (!(s.closed && i === s.pcs.length - 1)) pts.push(pcEnd(c)); }); });
    })(g);
    pts.forEach(function (z) { push({ k: 'dot', x: z.x, y: z.y, d: d, col: q.col, open: a.fill === 'UnFill' }); });
    if (a.label && pts.length) addLabel(a.label, pts[0], a.align, penAdd(pen, { w: d }), pr(1, 0));
    return null;
  });
  fn('label', function (v, nd) {
    var a = sortArgs(v, nd), pen = a.pens.reduce(penAdd, { pen: true }), g = a.geo[0];
    if (!a.label) throw err('label needs some text in quotes');
    if (g === undefined) throw err('label needs a place, such as a point');
    addLabel(a.label, g.path ? relPoint(g, 0.5) : pair(g), a.align, pen, undefined, a.fill === 'UnFill');
    return null;
  });

  /* --- running --- */
  function call(f, v, nd) {
    if (!f || !f.fn) throw err('This is not something that can be called');
    if (typeof f.fn === 'function') return f.fn(v, nd || {});
    var u = f.fn, local = Object.create(null), i, r;
    if (depth === 0) siteLine = curLine;
    if (++depth > 200) { depth = 0; throw err('This function calls itself too deeply'); }
    var keepLine = curLine;
    scopes.push(local);
    try {
      for (i = 0; i < u.params.length; i++) {
        var pm = u.params[i];
        if (i < v.length) local[pm.name] = v[i];
        else if (nd && pm.name in nd) local[pm.name] = nd[pm.name];
        else if (pm.def) local[pm.name] = ev(pm.def);
        else throw err(u.name + ' needs a value for ' + pm.name);
      }
      r = execAll(u.body);
    } finally { scopes.pop(); depth--; curLine = keepLine; }
    return r && r.ret !== undefined ? r.ret : null;
  }

  function arith(op, a, b) {
    var an = isNum(a), bn = isNum(b), ap = isPair(a), bp = isPair(b);
    if (typeof a === 'boolean') { a = a ? 1 : 0; an = true; }
    if (typeof b === 'boolean') { b = b ? 1 : 0; bn = true; }
    switch (op) {
      case '+':
        if (an && bn) return a + b;
        if (typeof a === 'string' || typeof b === 'string') return (typeof a === 'string' ? a : fmtNum(a, 6)) + (typeof b === 'string' ? b : fmtNum(b, 6));
        if ((ap || an) && (bp || bn)) { a = pair(a); b = pair(b); return pr(a.x + b.x, a.y + b.y); }
        if (a && a.pen && b && b.pen) return penAdd(a, b);
        if (a && a.pen && bn) return penAdd(a, { w: b });
        break;
      case '-':
        if (an && bn) return a - b;
        if ((ap || an) && (bp || bn)) { a = pair(a); b = pair(b); return pr(a.x - b.x, a.y - b.y); }
        break;
      case '*':
        if (an && bn) return a * b;
        if (an && bp) return pr(a * b.x, a * b.y);
        if (ap && bn) return pr(a.x * b, a.y * b);
        if (ap && bp) return pr(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
        if (a && a.tf) {
          if (bp) return tfPoint(a.tf, b);
          if (b && b.path) return tfPath(a.tf, b);
          if (b && b.tf) return { tf: tfMul(a.tf, b.tf) };
          if (Array.isArray(b)) return b.map(function (x) { return arith('*', a, x); });
          if (bn) return tfPoint(a.tf, pr(b, 0));
        }
        if (an && b && b.pen) return b.col ? penAdd(b, { col: scaleHex(b.col, a) }) : b;
        if (a && a.pen && bn) return arith('*', b, a);
        break;
      case '/':
        if (an && bn) { if (b === 0) throw err('Division by zero'); return a / b; }
        if (ap && bn) { if (b === 0) throw err('Division by zero'); return pr(a.x / b, a.y / b); }
        if ((ap || an) && bp) { a = pair(a); var m = b.x * b.x + b.y * b.y; if (!m) throw err('Division by zero'); return pr((a.x * b.x + a.y * b.y) / m, (a.y * b.x - a.x * b.y) / m); }
        break;
      case '%': if (an && bn) { if (b === 0) throw err('Division by zero'); return ((a % b) + b) % b; } break;
      case '#': if (an && bn) { if (b === 0) throw err('Division by zero'); return Math.floor(a / b); } break;
      case '^':
        if (an && bn) return Math.pow(a, b);
        if (ap && bn && b === Math.round(b) && b >= 0 && b < 64) { var z = pr(1, 0), i; for (i = 0; i < b; i++) z = pr(z.x * a.x - z.y * a.y, z.x * a.y + z.y * a.x); return z; }
        break;
    }
    throw err('I cannot work out ' + kindOf(a) + ' ' + op + ' ' + kindOf(b));
  }
  function scaleHex(hex, k) { var c = C.hexRgb(hex); return rgbHex(c[0] / 255 * k, c[1] / 255 * k, c[2] / 255 * k); }
  function kindOf(v) {
    return isNum(v) ? 'a number' : isPair(v) ? 'a point' : typeof v === 'string' ? 'text' : v && v.path ? 'a path' : v && v.pen ? 'a pen' : v && v.tf ? 'a transform' : Array.isArray(v) ? 'a list' : v === null || v === undefined ? 'nothing' : 'that';
  }
  function same(a, b) { return isPair(a) && isPair(b) ? a.x === b.x && a.y === b.y : a === b; }

  function ev(n) {
    var a, b, s, v, i;
    curLine = n.line;
    switch (n.t) {
      case 'num': return n.v;
      case 'str': return n.v;
      case 'paren': return ev(n.a);
      case 'pair': return pr(num(ev(n.a), 'A number for x'), num(ev(n.b), 'A number for y'));
      case 'id':
        if (n.v === 'cycle') return { cycle: true };
        s = lookup(n.v);
        if (!s) throw err('I do not know what ' + n.v + ' is. Is it spelt right, and set before this line?');
        return s[n.v];
      case 'neg': a = ev(n.a); if (isNum(a)) return -a; if (isPair(a)) return pr(-a.x, -a.y); throw err('I cannot take minus ' + kindOf(a));
      case 'not': return !truth(ev(n.a));
      case 'cond': return truth(ev(n.c)) ? ev(n.a) : ev(n.b);
      case 'arr': return n.items.map(ev);
      case 'bin':
        if (n.op === '&&') return truth(ev(n.a)) && truth(ev(n.b));
        if (n.op === '||') return truth(ev(n.a)) || truth(ev(n.b));
        a = ev(n.a); b = ev(n.b); curLine = n.line;
        switch (n.op) {
          case '--':
            if (b && b.cycle) return closePath(path(a));
            if (a && a.path && !a.subs.length) return path(b);
            return joinPaths(path(a), path(b));
          case '^^': a = path(a); b = path(b); return mkPath(a.subs.concat(b.subs));
          case '..': throw unseen('A curved join (..)');
          case '==': return same(a, b);
          case '!=': return !same(a, b);
          case '<': return num(a) < num(b);
          case '>': return num(a) > num(b);
          case '<=': return num(a) <= num(b);
          case '>=': return num(a) >= num(b);
        }
        return arith(n.op, a, b);
      case 'assign':
        v = n.op === '=' ? ev(n.value) : arith(n.op.charAt(0), ev(n.target), ev(n.value));
        store(n.target, v); return v;
      case 'pre':
        v = arith(n.op === '++' ? '+' : '-', ev(n.target), 1); store(n.target, v); return v;
      case 'index':
        a = ev(n.a); i = num(ev(n.i));
        if (!Array.isArray(a)) throw err('Only a list can be indexed with [ ]');
        i = Math.round(i);
        if (a.cyclic && a.length) i = ((i % a.length) + a.length) % a.length;
        if (i < 0 || i >= a.length) throw err('This list has ' + a.length + ' entries, so there is no entry ' + i);
        return a[i];
      case 'mem':
        a = ev(n.a);
        if (isPair(a) && (n.name === 'x' || n.name === 'y')) return a[n.name];
        if (Array.isArray(a)) {
          if (n.name === 'length') return a.length;
          if (n.name === 'cyclic') return !!a.cyclic;
          if (n.name === 'push') return { fn: function (x) { a.push(x[0]); return x[0]; } };
          if (n.name === 'pop') return { fn: function () { return a.pop(); } };
          if (n.name === 'append') return { fn: function (x) { (x[0] || []).forEach(function (y) { a.push(y); }); return null; } };
        }
        if (typeof a === 'string' && n.name === 'length') return a.length;
        throw err('I do not know .' + n.name + ' here');
      case 'call':
        var f = ev(n.f), args = [], named = {}, k;
        for (i = 0; i < n.args.length; i++) args.push(ev(n.args[i]));
        for (k in n.named) named[k] = ev(n.named[k]);
        curLine = n.line; tick();
        if (f && f.tf && !f.fn) throw err('A transform is used with *, as in shift(1,0)*A');
        return call(f, args, named);
    }
    throw err('I cannot read this');
  }
  function truth(v) { if (typeof v === 'boolean') return v; if (isNum(v)) return v !== 0; throw err('A yes-or-no test was expected here'); }
  function store(target, v) {
    if (target.t === 'paren') target = target.a;
    if (target.t === 'id') {
      var s = lookup(target.v);
      if (!s) throw err('I do not know what ' + target.v + ' is. Give it a type first, as in real ' + target.v + ' = ...');
      s[target.v] = v; return;
    }
    if (target.t === 'index') {
      var a = ev(target.a), i = Math.round(num(ev(target.i)));
      if (!Array.isArray(a) || i < 0 || i > 100000) throw err('I cannot set that entry');
      a[i] = v; return;
    }
    if (target.t === 'mem') {
      var o = ev(target.a);
      if (Array.isArray(o) && target.name === 'cyclic') { o.cyclic = truth(v); return; }
      if (isPair(o) && (target.name === 'x' || target.name === 'y')) throw err('Set the whole point, as in A = (1, 2)');
    }
    throw err('I cannot set this');
  }
  function coerce(type, arr, v) {
    if (arr || v === null || v === undefined) return v;
    if (type === 'pair' && isNum(v)) return pr(v, 0);
    if (type === 'int' && isNum(v)) return Math.trunc(v);
    if ((type === 'path' || type === 'guide') && isPair(v)) return ptPath(v);
    if (type === 'pen' && isNum(v)) return { pen: true, w: v };
    if (type === 'pair' && !isPair(v)) throw err('A point was expected here, such as (1, 2)');
    if ((type === 'real' || type === 'int') && !isNum(v)) throw err('A number was expected here');
    return v;
  }
  var ZERO = { int: 0, real: 0, pair: null, string: '', bool: false };

  function execAll(list) { for (var i = 0; i < list.length; i++) { var r = exec(list[i]); if (r) return r; } return null; }
  function exec(s) {
    var r, i, top = scopes[scopes.length - 1];
    curLine = s.line === undefined ? curLine : s.line; tick();
    switch (s.t) {
      case 'empty': case 'import': return null;
      case 'expr': ev(s.e); return null;
      case 'decl':
        for (i = 0; i < s.items.length; i++) {
          var it = s.items[i];
          curLine = it.line;
          top[it.name] = it.init ? coerce(s.type, s.arr, ev(it.init)) : s.arr ? [] : s.type === 'pair' ? pr(0, 0) : s.type === 'pen' ? { pen: true } : s.type === 'path' || s.type === 'guide' ? emptyPath() : s.type in ZERO ? ZERO[s.type] : null;
        }
        return null;
      case 'func': top[s.name] = { fn: s, name: s.name }; return null;
      case 'block': scopes.push(Object.create(null)); try { r = execAll(s.body); } finally { scopes.pop(); } return r;
      case 'if': return truth(ev(s.cond)) ? exec(s.a) : s.b ? exec(s.b) : null;
      case 'while':
        while (truth(ev(s.cond))) { tick(); r = exec(s.body); if (r === BRK) break; if (r && r !== CNT) return r; }
        return null;
      case 'for':
        scopes.push(Object.create(null));
        try {
          execAll(s.init);
          while (!s.cond || truth(ev(s.cond))) {
            tick(); r = exec(s.body);
            if (r === BRK) break;
            if (r && r !== CNT) return r;
            for (i = 0; i < s.step.length; i++) ev(s.step[i]);
          }
        } finally { scopes.pop(); }
        return null;
      case 'forin':
        var arr = ev(s.arr); if (!Array.isArray(arr)) throw err('for (x : list) needs a list');
        scopes.push(Object.create(null));
        try {
          for (i = 0; i < arr.length; i++) { tick(); scopes[scopes.length - 1][s.name] = arr[i]; r = exec(s.body); if (r === BRK) break; if (r && r !== CNT) return r; }
        } finally { scopes.pop(); }
        return null;
      case 'return': return { ret: s.e ? ev(s.e) : null };
      case 'break': return BRK;
      case 'continue': return CNT;
    }
    return null;
  }

  var k;
  if (opts.vars) for (k in opts.vars) G[k] = opts.vars[k];
  var user = Object.create(null); scopes.push(user);            // what the code itself declares sits above the built-in names

  return {
    prims: prims, issues: [],
    eval: function (node) { return ev(node); },
    exec: function (stmt) { return exec(stmt); },
    set: function (nm, v) { user[nm] = v; },
    unset: function (nm) { delete user[nm]; if (opts.vars && nm in opts.vars) { delete G[nm]; delete opts.vars[nm]; } },
    has: function (nm) { return nm in user || nm in G; },
    declared: function (nm) { return nm in user; },
    builtin: function (nm) { return nm in G && !(opts.vars && nm in opts.vars); },
    // run a whole program; each top-level statement stands or falls alone
    run: function (src, lineOffset) {
      var parts = chunks(src), self = this, off = lineOffset || 0;
      parts.forEach(function (ch) {
        var stmts, n0 = prims.length;
        try {
          if (ch.bad) throw ch.bad;
          stmts = parse(ch.text);
          stmts.forEach(function (st) { exec(st); });
        } catch (e) {
          prims.length = Math.min(prims.length, n0 + 6000);
          var known = e instanceof AsyError;
          self.issues.push({ line: off + ch.line0 + (known && e.line >= 0 ? e.line : 0), line0: off + ch.line0, line1: off + ch.line1, msg: known ? e.message : 'I could not follow this line', kind: known ? e.kind : 'error' });
          scopes.length = 2; depth = 0;
        }
        for (var i = n0; i < prims.length; i++) prims[i].line = off + ch.line0 + (prims[i].line || 0);
      });
      return parts;
    }
  };
}

C.AsyError = AsyError; C.asyLex = lex; C.asyParse = parse; C.asyChunks = chunks; C.asyMachine = machine; C.isPair = isPair;
C.asyPieces = { start: pcStart, end: pcEnd, at: pcAt, len: pcLen, all: allPieces, pathLen: pathLen, rel: relPoint };
})(AsyCore);

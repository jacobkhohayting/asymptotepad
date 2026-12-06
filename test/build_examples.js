// Builds the example drawings with the real construction engine and writes src/61-examples.js.
// Each example is a live construction (drag a point and everything follows), not a list of coordinates.
const C = require('./lib.js');
const fs = require('fs'), path = require('path');

const RED = '#ff0000', BLUE = '#0000ff', GREEN = '#008000', ORANGE = '#ff8000', MAGENTA = '#ff00ff', CYAN = '#00ffff', GRAY = '#808080', ROSE = '#db2777';

function maker(settings) {
  const d = C.newDoc();
  Object.assign(d.settings, settings || {});
  const m = {
    d,
    add: o => C.add(d, o),
    P: (name, x, y, o) => C.add(d, Object.assign({ t: 'pt', k: 'free', x, y, name }, o)),
    pt: (name, o) => C.add(d, Object.assign({ t: 'pt', name }, o)),
    seg: (a, b, o) => C.add(d, Object.assign({ t: 'seg', k: 'pp', a, b }, o)),
    ev: () => C.evalDoc(d),
    g: id => { C.evalDoc(d); return C.getObj(d, id)._g; },
    // index of the intersection of two objects that lies farthest from (or nearest to) a point
    idx: (o1, o2, ref, nearest) => {
      C.evalDoc(d);
      const hits = C.intersectObjs(C.getObj(d, o1), C.getObj(d, o2)), r = typeof ref === 'number' ? C.getObj(d, ref)._g : ref;
      let best = 0, bd = nearest ? Infinity : -1;
      hits.forEach((h, i) => { const dist = Math.hypot(h.x - r.x, h.y - r.y); if (nearest ? dist < bd : dist > bd) { bd = dist; best = i; } });
      return best;
    },
    // a circle touching three things, the solution nearest a given centre
    tan3: (items, near, o) => {
      C.evalDoc(d);
      const sols = C.tangentCircleSolutions(d, items);
      let best = null, bd = Infinity;
      sols.forEach(s => { const dist = Math.hypot(s.x - near[0], s.y - near[1]); if (dist < bd) { bd = dist; best = s; } });
      if (!best) throw new Error('no tangent circle');
      return C.add(d, Object.assign({ t: 'circ', k: 'tan3', items, hx: best.x, hy: best.y, hr: best.r, sig: best.sig }, o));
    },
    done: () => { C.evalDoc(d); const bad = d.objs.filter(o => !o._g || !o._g.ok); if (bad.length) throw new Error('undefined objects: ' + bad.map(o => o.id + ':' + o.t + (o.k ? '/' + o.k : '')).join(', ')); return JSON.parse(C.serialize(d)); }
  };
  return m;
}
const deg = a => a * Math.PI / 180;

/* 1. Equal segments, two dashed circles and the equilateral triangle between them */
function twoCircles() {
  const m = maker();
  const B = m.P('B', 0, 0), A = m.P('A', 3.9, 3.8);
  const P = m.pt('P', { k: 'dist', a: B, len: 2.7, ang: deg(20.5) });
  const Q = m.pt('Q', { k: 'dist', a: P, len: 2.7, ang: deg(-12) });
  const Cc = m.pt('C', { k: 'dist', a: Q, len: 2.7, ang: deg(-7.5) });
  m.add({ t: 'poly', pts: [A, B, Cc], fill: CYAN, ft: 0.1 });
  const c1 = m.add({ t: 'circ', k: 'cp', o: P, p: B, col: ROSE, ds: 'dashed' });
  const c2 = m.add({ t: 'circ', k: 'cp', o: Q, p: Cc, col: ROSE, ds: 'dashed' });
  const X = m.pt('X', { k: 'int', o1: c1, o2: c2, i: m.idx(c1, c2, A) });
  m.add({ t: 'poly', pts: [P, Q, X], fill: BLUE, ft: 0.1 });
  m.seg(A, B); m.seg(B, Cc); m.seg(Cc, A);
  m.seg(A, P, { col: BLUE }); m.seg(A, Q, { col: BLUE });
  [[B, P], [P, Q], [Q, Cc], [P, X], [Q, X]].forEach(e => m.seg(e[0], e[1], { col: RED, tk: 2 }));
  return m.done();
}

/* 2. Three chords of a circle and the three circles squeezed between them */
function threeChords() {
  const m = maker({ lw: 1.4, dot: 6, fs: 11 });
  const O = m.P('O', 0, 0, { ld: -90 });
  const big = m.add({ t: 'circ', k: 'cr', o: O, r: 4 });
  const on = a => m.add({ t: 'pt', k: 'on', h: big, u: deg(a), sl: 0 });
  const tl = on(104.2), tr = on(75.8), bl = on(245.3), br = on(-65.3), l = on(206.9), r = on(-26.9);
  const s1 = m.seg(tl, br), s2 = m.seg(tr, bl), s3 = m.seg(l, r);
  const thin = { w: 0.7, fill: GRAY, ft: 0.2 };
  m.tan3([s1, s2, big], [0, 3.28], thin);
  m.tan3([s3, s2, big], [-2.06, -2.54], thin);
  m.tan3([s3, s1, big], [2.06, -2.54], thin);
  return m.done();
}

/* 3. Equal segments and an equilateral triangle built by turning a point through 60 degrees */
function turned() {
  const m = maker();
  const B = m.P('B', 0, 0), A = m.P('A', 3.9, 3.8);
  const P = m.pt('P', { k: 'dist', a: B, len: 2.7, ang: deg(20.5) });
  const Q = m.pt('Q', { k: 'dist', a: P, len: 2.7, ang: deg(-12) });
  const Cc = m.pt('C', { k: 'dist', a: Q, len: 2.7, ang: deg(-7.5) });
  const Pp = m.pt("P'", { k: 'rot', p: Cc, q: Q, deg: 60 });
  m.add({ t: 'poly', pts: [A, B, Cc], fill: CYAN, ft: 0.1 });
  m.add({ t: 'poly', pts: [Q, Pp, Cc], fill: BLUE, ft: 0.1 });
  m.seg(A, B); m.seg(B, Cc); m.seg(Cc, A);
  m.seg(A, Q, { col: BLUE });
  m.seg(A, P, { col: ORANGE, tk: 1 });
  m.seg(A, Pp, { col: GREEN, tk: 1 });
  [[B, P], [P, Q], [Q, Cc], [Q, Pp], [Pp, Cc]].forEach(e => m.seg(e[0], e[1], { col: RED, tk: 2 }));
  return m.done();
}

/* shared start for the two circumcircle figures */
function circumBase(m, hDir) {
  const A = m.P('A', 1.47, 4.39), B = m.P('B', 0, 0), Cc = m.P('C', 4.96, 0);
  m.add({ t: 'poly', pts: [A, B, Cc], fill: CYAN, ft: 0.1 });
  const circ = m.add({ t: 'circ', k: '3p', a: A, b: B, c: Cc });
  const bis = m.add({ t: 'seg', k: 'bis', a: B, o: A, b: Cc, t0: 0, t1: 6, hide: 1 });
  const M = m.pt('M', { k: 'int', o1: bis, o2: circ, i: m.idx(bis, circ, A) });
  const H = m.pt('H', { k: 'tri', a: A, b: B, c: Cc, wh: 'H', ld: hDir });
  const cb = m.add({ t: 'circ', k: '3p', a: A, b: B, c: H, col: RED, ds: 'dashed' });
  const cc = m.add({ t: 'circ', k: '3p', a: A, b: Cc, c: H, col: RED, ds: 'dashed' });
  return { A, B, C: Cc, circ, M, H, cb, cc };
}

/* 4. Parallel chords: BP' and CQ' drawn parallel to AM */
function parallelChords() {
  const m = maker(), b = circumBase(m, -100);
  const AM = m.seg(b.A, b.M, { col: BLUE, ar: 'mid', arh: 'simple', ars: 5 });
  const P = m.pt('P', { k: 'int', o1: AM, o2: b.cb, i: m.idx(AM, b.cb, b.A), ld: 180 });
  const Q = m.pt('Q', { k: 'int', o1: AM, o2: b.cc, i: m.idx(AM, b.cc, b.A), ld: 180 });
  const lb = m.add({ t: 'seg', k: 'para', p: b.B, l: AM, t0: -1, t1: 6, hide: 1 });
  const lc = m.add({ t: 'seg', k: 'para', p: b.C, l: AM, t0: -1, t1: 6, hide: 1 });
  const Pp = m.pt("P'", { k: 'int', o1: lb, o2: b.circ, i: m.idx(lb, b.circ, b.B) });
  const Qp = m.pt("Q'", { k: 'int', o1: lc, o2: b.circ, i: m.idx(lc, b.circ, b.C) });
  m.seg(b.A, b.B); m.seg(b.A, b.C);
  m.seg(b.B, b.C, { col: GREEN, tk: 2 });
  m.seg(Pp, Qp, { col: GREEN, tk: 2 });
  m.seg(Pp, b.B, { col: RED, ar: 'mid', arh: 'simple', ars: 5 });
  m.seg(Qp, b.C, { col: RED, ar: 'mid', arh: 'simple', ars: 5 });
  m.seg(Pp, b.C, { col: BLUE }); m.seg(b.B, Qp, { col: BLUE });
  return m.done();
}

/* 5. Equal angles at A: P' and Q' on the circumcircle with MP' = MQ' = BC */
function equalAngles() {
  const m = maker(), b = circumBase(m, 180);
  const AM = m.seg(b.A, b.M, { col: BLUE, t0: -0.24, t1: 1.07 });
  const P = m.pt('P', { k: 'int', o1: AM, o2: b.cb, i: m.idx(AM, b.cb, b.A), ld: 0 });
  const Q = m.pt('Q', { k: 'int', o1: AM, o2: b.cc, i: m.idx(AM, b.cc, b.A), ld: 30 });
  const comp = m.add({ t: 'circ', k: 'comp', a: b.B, b: b.C, o: b.M, hide: 1 });
  const Pp = m.pt("P'", { k: 'int', o1: comp, o2: b.circ, i: m.idx(comp, b.circ, b.B, true) });
  const Qp = m.pt("Q'", { k: 'int', o1: comp, o2: b.circ, i: m.idx(comp, b.circ, b.C, true) });
  m.add({ t: 'ang', a: Pp, o: b.A, b: b.M, col: MAGENTA, r: 17 });
  m.add({ t: 'ang', a: b.M, o: b.A, b: Qp, col: MAGENTA, r: 21 });
  m.seg(b.A, b.B); m.seg(b.A, b.C);
  m.seg(b.B, b.C, { col: GREEN, tk: 2 });
  m.seg(Pp, b.M, { col: GREEN, tk: 2 }); m.seg(Qp, b.M, { col: GREEN, tk: 2 });
  m.seg(b.A, Pp, { col: ORANGE }); m.seg(b.A, Qp, { col: ORANGE });
  return m.done();
}

/* 6. Incircle, its touch points, the midline through E and F, and two more circles */
function incircleFigure() {
  const m = maker({ sizeCm: 9 });
  const A = m.P('A', 1.28, 4.93), B = m.P('B', 0, 0), Cc = m.P('C', 6.41, 0);
  m.add({ t: 'poly', pts: [A, B, Cc], fill: CYAN, ft: 0.1 });
  const ab = m.seg(A, B, { t1: 1.52 }), ac = m.seg(A, Cc, { t1: 1.1 }), bc = m.seg(B, Cc);
  const inc = m.add({ t: 'circ', k: 'in', a: A, b: B, c: Cc });
  const I = m.pt('I', { k: 'center', c: inc });
  const P = m.pt('P', { k: 'foot', p: I, l: bc }), Q = m.pt('Q', { k: 'foot', p: I, l: ac }), R = m.pt('R', { k: 'foot', p: I, l: ab });
  const m1 = m.add({ t: 'pt', k: 'mid', a: P, b: R, sl: 0 }), m2 = m.add({ t: 'pt', k: 'mid', a: P, b: Q, sl: 0 });
  const mid = m.seg(m1, m2, { col: RED, t0: -1.45, t1: 3.95 });
  const F = m.pt('F', { k: 'int', o1: mid, o2: inc, i: 0 }), E = m.pt('E', { k: 'int', o1: mid, o2: inc, i: 1 });
  const par = m.add({ t: 'seg', k: 'para', p: P, l: mid, t0: -3, t1: 4.9, col: MAGENTA });
  const Rp = m.pt("R'", { k: 'int', o1: par, o2: ab, i: 0 }), Qp = m.pt("Q'", { k: 'int', o1: par, o2: ac, i: 0 });
  m.add({ t: 'circ', k: '3p', a: E, b: F, c: Qp });
  m.add({ t: 'circ', k: '3p', a: B, b: Cc, c: E, col: ORANGE, ds: 'dashed' });
  m.seg(R, m1, { col: GREEN, tk: 2 }); m.seg(m1, P, { col: GREEN, tk: 2 });
  m.seg(Q, m2, { col: GREEN, tk: 1 }); m.seg(m2, P, { col: GREEN, tk: 1 });
  return m.done();
}

/* 7. Rectangle, two dotted circles through X, right angles marked */
function rectangleFigure() {
  const m = maker();
  const A = m.P('A', 0, 3.9), B = m.P('B', 6.2, 3.9), Cc = m.P('C', 6.2, 0), D = m.P('D', 0, 0);
  m.add({ t: 'poly', pts: [A, B, Cc, D], fill: CYAN, ft: 0.1 });
  const ab = m.seg(A, B); m.seg(B, Cc); m.seg(Cc, D); m.seg(D, A);
  const M = m.pt('M', { k: 'mid', a: A, b: B });
  const thales = m.add({ t: 'circ', k: 'diam', a: A, b: B, hide: 1 });
  const X = m.pt('X', { k: 'on', h: thales, u: deg(-99.3) });
  const c1 = m.add({ t: 'circ', k: '3p', a: A, b: D, c: X, col: GRAY, ds: 'dotted', w: 1.1 });
  const c2 = m.add({ t: 'circ', k: '3p', a: B, b: Cc, c: X, col: GRAY, ds: 'dotted', w: 1.1 });
  const O1 = m.pt('O_1', { k: 'center', c: c1 }), O2 = m.pt('O_2', { k: 'center', c: c2 });
  const P1 = m.pt('P_1', { k: 'foot', p: O1, l: ab }), P2 = m.pt('P_2', { k: 'foot', p: O2, l: ab });
  m.add({ t: 'poly', pts: [P1, M, O1], fill: '#00ff00', ft: 0.1 });
  m.add({ t: 'poly', pts: [M, P2, O2], fill: '#00ff00', ft: 0.1 });
  m.seg(A, X, { col: BLUE }); m.seg(B, X, { col: BLUE });
  m.seg(O1, M, { col: GREEN }); m.seg(O2, M, { col: GREEN });
  m.seg(O1, O2);
  [[P1, O1], [P2, O2], [O1, A], [O2, B]].forEach(e => m.seg(e[0], e[1], { col: RED, ds: 'dashed' }));
  m.add({ t: 'ang', a: A, o: X, b: B });
  m.add({ t: 'ang', a: O1, o: M, b: O2, col: GREEN });
  m.add({ t: 'ang', a: O1, o: P1, b: M, col: GREEN });
  m.add({ t: 'ang', a: M, o: P2, b: O2, col: GREEN });
  return m.done();
}

const EXAMPLES = [
  { name: 'Equal segments and two dashed circles', about: 'Fixed lengths, tick marks, an intersection, fills', doc: twoCircles() },
  { name: 'Three chords, three tangent circles', about: 'Circles tangent to two lines and a circle, thick pens', doc: threeChords() },
  { name: 'A point turned through 60 degrees', about: 'Rotation, single and double ticks, coloured segments', doc: turned() },
  { name: 'Parallel chords in a circumcircle', about: 'Orthocentre, parallels, arrow marks, circles through three points', doc: parallelChords() },
  { name: 'Equal angles at a vertex', about: 'Angle marks, a line cut past both ends, a compass circle', doc: equalAngles() },
  { name: 'Incircle with its touch points', about: 'Perpendicular feet, midpoints, long lines, a dashed circle', doc: incircleFigure() },
  { name: 'Rectangle and two dotted circles', about: 'Right-angle marks, dotted and dashed pens, subscripts', doc: rectangleFigure() }
];

const out = '/* Example drawings. Generated by test/build_examples.js: edit that file, not this one. */\nvar EXAMPLES = ' +
  JSON.stringify(EXAMPLES).replace(/</g, '\\u003c') + ';\n';
fs.writeFileSync(path.join(__dirname, '..', 'src', '61-examples.js'), out);
const dir = process.argv[2];
EXAMPLES.forEach((ex, i) => {
  const d = C.loadDoc(JSON.parse(JSON.stringify(ex.doc)));
  const code = C.toAsy(d);
  if (dir) fs.writeFileSync(path.join(dir, 'ex' + (i + 1) + '.asy'), code);
  console.log((i + 1) + '. ' + ex.name + ': ' + ex.doc.objs.length + ' objects, ' + code.split('\n').length + ' lines');
});
console.log('wrote src/61-examples.js', (out.length / 1024).toFixed(1) + ' KB');

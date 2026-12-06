// Property checks on the geometry with random inputs: every construction must satisfy its own definition.
const C = require('./lib.js');
let seed = 12345, fails = 0, checks = 0;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const R = (a, b) => a + (b - a) * rnd();
const near = (a, b, tol) => Math.abs(a - b) <= (tol || 1e-7) * Math.max(1, Math.abs(a), Math.abs(b));
function ok(name, cond, info) { checks++; if (!cond) { fails++; if (fails < 15) console.log('FAIL', name, info || ''); } }
const distToLine = (px, py, l) => Math.abs((px - l.x) * l.ny + (py - l.y) * -l.nx) ;   // l: point and unit normal (nx, ny)

for (let it = 0; it < 3000; it++) {
  const x1 = R(-5, 5), y1 = R(-5, 5), r1 = R(0.3, 3), x2 = R(-5, 5), y2 = R(-5, 5), r2 = R(0.3, 3);
  // common tangents: each tangency point lies on its circle and the line is perpendicular to both radii
  C.commonTangents(x1, y1, r1, x2, y2, r2).forEach((t, k) => {
    if (!t) return;
    ok('ctan on circle 1', near(Math.hypot(t.x1 - x1, t.y1 - y1), r1), k);
    ok('ctan on circle 2', near(Math.hypot(t.x2 - x2, t.y2 - y2), r2), k);
    const dx = t.x2 - t.x1, dy = t.y2 - t.y1, L = Math.hypot(dx, dy);
    if (L > 1e-6) {
      ok('ctan perpendicular 1', Math.abs((t.x1 - x1) * dx + (t.y1 - y1) * dy) / (L * r1) < 1e-7, k);
      ok('ctan perpendicular 2', Math.abs((t.x2 - x2) * dx + (t.y2 - y2) * dy) / (L * r2) < 1e-7, k);
      // outer tangents keep both centres on one side, inner ones separate them
      const s1 = (x1 - t.x1) * dy - (y1 - t.y1) * dx, s2 = (x2 - t.x1) * dy - (y2 - t.y1) * dx;
      ok('ctan side', k < 2 ? s1 * s2 > 0 : s1 * s2 < 0, k);
    }
  });
  // tangents from a point
  const px = R(-8, 8), py = R(-8, 8);
  C.tangentPoints(px, py, x1, y1, r1).forEach(t => {
    ok('tangent point on circle', near(Math.hypot(t.x - x1, t.y - y1), r1));
    if (Math.hypot(px - x1, py - y1) > r1 * 1.001) ok('tangent perpendicular', Math.abs((t.x - x1) * (t.x - px) + (t.y - y1) * (t.y - py)) < 1e-7 * (1 + r1 * 20));
  });
  // intersections lie on both
  C.circleCircle(x1, y1, r1, x2, y2, r2).forEach(p => { ok('cc on 1', near(Math.hypot(p.x - x1, p.y - y1), r1, 1e-6)); ok('cc on 2', near(Math.hypot(p.x - x2, p.y - y2), r2, 1e-6)); });
  const dx = R(-1, 1), dy = R(-1, 1);
  C.lineCircle(px, py, dx, dy, x1, y1, r1).forEach(p => { ok('lc on circle', near(Math.hypot(p.x - x1, p.y - y1), r1, 1e-6)); ok('lc on line', Math.abs((p.x - px) * dy - (p.y - py) * dx) < 1e-6); });
  // incircle and excircle touch all three side lines
  const ax = R(-5, 5), ay = R(-5, 5), bx = R(-5, 5), by = R(-5, 5), cx = R(-5, 5), cy = R(-5, 5);
  const area = Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  if (area > 0.5) {
    [false, true].forEach(ex => {
      const c = C.inExCircle(ax, ay, bx, by, cx, cy, ex);
      [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]].forEach(s => {
        const L = Math.hypot(s[2] - s[0], s[3] - s[1]);
        ok(ex ? 'excircle touches' : 'incircle touches', near(Math.abs((c.x - s[0]) * (s[3] - s[1]) - (c.y - s[1]) * (s[2] - s[0])) / L, c.r, 1e-6));
      });
    });
    const o = C.circumcircle(ax, ay, bx, by, cx, cy);
    ok('circumcircle', near(Math.hypot(o.x - bx, o.y - by), o.r, 1e-6) && near(Math.hypot(o.x - cx, o.y - cy), o.r, 1e-6));
  }
  // circles tangent to three random things
  const items = [0, 1, 2].map(() => {
    const k = Math.floor(rnd() * 3);
    if (k === 0) return { k: 'p', x: R(-5, 5), y: R(-5, 5) };
    if (k === 1) { const a = R(0, 6.283); return { k: 'l', x: R(-5, 5), y: R(-5, 5), nx: Math.cos(a), ny: Math.sin(a) }; }
    return { k: 'c', x: R(-5, 5), y: R(-5, 5), r: R(0.3, 3) };
  });
  C.apollonius(items).forEach(s => {
    if (s.r > 200) return;      // huge circles lose digits; not what anyone draws
    items.forEach(q => {
      const d = Math.hypot(s.x - q.x, s.y - q.y);
      if (q.k === 'p') ok('apollonius through point', near(d, s.r, 1e-5), JSON.stringify(s));
      else if (q.k === 'l') ok('apollonius touches line', near(Math.abs((s.x - q.x) * q.nx + (s.y - q.y) * q.ny), s.r, 1e-5), JSON.stringify(s));
      else ok('apollonius touches circle', near(d, s.r + q.r, 1e-5) || near(d, Math.abs(s.r - q.r), 1e-5), JSON.stringify([s, q, d]));
    });
  });
}
console.log(checks + ' checks, ' + fails + ' failed');
process.exit(fails ? 1 : 0);

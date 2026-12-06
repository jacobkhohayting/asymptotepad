// Copying: duplicates are stand-alone, complete and leave the original alone.
const C = require('./lib.js');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || path.join(__dirname, 'out');
let fails = 0, n = 0;
function ok(name, cond, extra) { n++; if (!cond) { fails++; console.log('FAIL', name, extra === undefined ? '' : extra); } }
function count(d, t) { return d.objs.filter(o => o.t === t).length; }

// a rectangle with sides, a fill, a right-angle mark, a diagonal cut off at a circle outside it
const d = C.newDoc();
const A = C.add(d, { t: 'pt', k: 'free', x: 0, y: 0 }), B = C.add(d, { t: 'pt', k: 'free', x: 4, y: 0 }), Cc = C.add(d, { t: 'pt', k: 'free', x: 4, y: 2 }), D = C.add(d, { t: 'pt', k: 'free', x: 0, y: 2 });
const s1 = C.add(d, { t: 'seg', k: 'pp', a: A, b: B, tk: 2 }), s2 = C.add(d, { t: 'seg', k: 'pp', a: B, b: Cc, lb: '2' }), s3 = C.add(d, { t: 'seg', k: 'pp', a: Cc, b: D, tk: 2 }), s4 = C.add(d, { t: 'seg', k: 'pp', a: D, b: A });
const poly = C.add(d, { t: 'poly', pts: [A, B, Cc, D], fill: '#1f6feb', ft: 0.8 });
const ang = C.add(d, { t: 'ang', a: B, o: A, b: D });
const O = C.add(d, { t: 'pt', k: 'free', x: 8, y: 5 }), circ = C.add(d, { t: 'circ', k: 'cr', o: O, r: 1.5, ex: { r: '3/2' } });
const diag = C.add(d, { t: 'seg', k: 'pp', a: A, b: Cc, t1: 2, s1: { o: circ, i: 0 } });
const M = C.add(d, { t: 'pt', k: 'mid', a: A, b: B });
const txt = C.add(d, { t: 'txt', x: 1, y: 3, lb: 'a rectangle' });
C.evalDoc(d);
const before = C.serialize(d), nBefore = d.objs.length;

// 1. the filled shape alone brings its corners and its sides
let clip = C.copyOut(d, [poly]);
ok('copyOut leaves the drawing alone', C.serialize(d) === before);
let kinds = clip.objs.map(o => o.t).sort().join(',');
ok('fill brings 4 points, 5 lines (sides and diagonal), the mark', clip.objs.filter(o => o.t === 'pt').length === 4 && clip.objs.filter(o => o.t === 'seg').length === 5 && clip.objs.filter(o => o.t === 'ang').length === 1 && clip.objs.filter(o => o.t === 'poly').length === 1, kinds);
ok('circle outside stays behind', !clip.objs.some(o => o.t === 'circ'));
const dg = clip.objs.find(o => o.t === 'seg' && o.t1 !== undefined);
ok('a cut at something left behind becomes a plain cut', dg && !dg.s1 && Math.abs(dg.t1 - d.objs.find(o => o.id === diag)._g.t1) < 1e-12, JSON.stringify(dg));

let d2 = C.cloneDoc(d); C.evalDoc(d2);
let res = C.pasteIn(d2, clip, 1, -1); C.evalDoc(d2);
ok('paste adds exactly the copied objects', d2.objs.length === nBefore + clip.objs.length);
ok('top is the new fill', res.top.length === 1 && d2.objs.find(o => o.id === res.top[0]).t === 'poly');
const newPts = res.ids.map(id => d2.objs.find(o => o.id === id)).filter(o => o.t === 'pt');
ok('new points have fresh names', newPts.map(p => p.name).join('') === 'GHIJ', newPts.map(p => p.name).join(''));
ok('new points are moved', newPts[0].x === 1 && newPts[0].y === -1 && newPts[2].x === 5 && newPts[2].y === 1);
const oldIds = {}; d.objs.forEach(o => oldIds[o.id] = 1);
ok('copies only lean on copies', res.ids.every(id => C.refs(d2.objs.find(o => o.id === id)).every(r => !oldIds[r])));
ok('originals untouched', d2.objs.slice(0, nBefore).every((o, i) => JSON.stringify(o, (k, v) => k[0] === '_' ? undefined : v) === JSON.stringify(d.objs[i], (k, v) => k[0] === '_' ? undefined : v)));
ok('everything still evaluates', d2.objs.every(o => o._g && o._g.ok));
const names = d2.objs.filter(o => o.t === 'pt').map(o => o.name);
ok('no name used twice', new Set(names).size === names.length, names.join(' '));
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'copy_rect.asy'), C.toAsy(d2));

// 2. two chosen sides copy as two sides, not the whole shape
clip = C.copyOut(d, [s1, s2]);
ok('two sides: 2 lines and 3 points', clip.objs.length === 5 && clip.objs.filter(o => o.t === 'seg').length === 2, clip.objs.map(o => o.t).join(','));
// 3. one line
clip = C.copyOut(d, [s4]); ok('one side: 1 line and 2 points', clip.objs.length === 3);
// 4. corner points bring what joins them
clip = C.copyOut(d, [A, B, Cc, D]); ok('four corners bring sides, fill, mark', clip.objs.filter(o => o.t === 'seg').length === 5 && clip.objs.some(o => o.t === 'poly') && clip.objs.some(o => o.t === 'ang'));
// 5. a built point brings what it is built on
clip = C.copyOut(d, [M]); ok('midpoint brings its two ends', clip.objs.filter(o => o.t === 'pt').length === 3, clip.objs.map(o => o.t + (o.k || '')).join(','));
// 6. a circle with a typed radius keeps it
clip = C.copyOut(d, [circ]); d2 = C.cloneDoc(d); res = C.pasteIn(d2, clip, 2, 0); C.evalDoc(d2);
const c2 = d2.objs.find(o => o.id === res.top[0]); ok('circle copy keeps radius and its typed form', c2.r === 1.5 && c2.ex && c2.ex.r === '3/2' && c2._g.cx === 10);
// 7. text
clip = C.copyOut(d, [txt]); d2 = C.cloneDoc(d); res = C.pasteIn(d2, clip, 0.5, -0.5);
ok('text copy is moved', d2.objs.find(o => o.id === res.top[0]).x === 1.5 && d2.objs.find(o => o.id === res.top[0]).lb === 'a rectangle');
// 8. a cut that leans on something copied with it stays attached
clip = C.copyOut(d, [diag, circ]); d2 = C.cloneDoc(d); res = C.pasteIn(d2, clip, 0, -6); C.evalDoc(d2);
const dg2 = d2.objs.find(o => o.id === res.top[0]), newCirc = res.top[1];
ok('cut follows the copied circle', dg2.s1 && dg2.s1.o === newCirc && dg2._g.ok, JSON.stringify(dg2.s1));
// 9. whole shape
ok('whole shape from one side', C.connected(d, [s3]).length === 12, String(C.connected(d, [s3]).length));   // 4 pts, 4 sides, fill, mark, diagonal, midpoint
ok('text is its own shape', C.connected(d, [txt]).length === 1);

// 10. every example: copy everything, twice the objects, all defined, and it compiles
const EX = (function () { const src = fs.readFileSync(path.join(__dirname, '..', 'src', '61-examples.js'), 'utf8'); const vm = require('vm'); const c = {}; vm.createContext(c); vm.runInContext(src + '\nthis.E = EXAMPLES;', c); return c.E; })();
EX.forEach((ex, i) => {
  const e = C.loadDoc(JSON.parse(JSON.stringify(ex.doc || ex.data || ex))); C.evalDoc(e);
  const m = e.objs.length, okBefore = e.objs.filter(o => o._g && o._g.ok).length;
  const cl = C.copyOut(e, e.objs.map(o => o.id)); const r = C.pasteIn(e, cl, 3, -3); C.evalDoc(e);
  ok('example ' + (i + 1) + ' doubles', e.objs.length === 2 * m && r.ids.length === m, e.objs.length + ' vs ' + 2 * m);
  ok('example ' + (i + 1) + ' copy is defined', e.objs.filter(o => o._g && o._g.ok).length === 2 * okBefore);
  // the copy has the same shape as the original, moved
  let same = true;
  for (let k = 0; k < m; k++) { const a = e.objs[k]._g, b = e.objs[m + k]._g; if (a.ok && a.x !== undefined && (Math.abs(b.x - a.x - 3) > 1e-6 || Math.abs(b.y - a.y + 3) > 1e-6)) same = false; if (a.ok && a.r !== undefined && Math.abs(a.r - b.r) > 1e-6) same = false; }
  ok('example ' + (i + 1) + ' copy matches the original', same);
  fs.writeFileSync(path.join(OUT, 'copy_ex' + (i + 1) + '.asy'), C.toAsy(e));
});
console.log(fails ? fails + ' FAILED of ' + n : 'copying: ' + n + ' checks passed');
process.exit(fails ? 1 : 0);

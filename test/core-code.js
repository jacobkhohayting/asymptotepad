// The small Asymptote reader and the code-to-drawing edits.
// Part 1 checks its arithmetic and geometry against the real asy program when that is installed.
// (Asymptote draws circles as four spline arcs, so points on a circle may differ in the fourth decimal.)
const C = require('./lib.js');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const OUT = process.env.OUT || path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0, n = 0;
function ok(name, cond, extra) { n++; if (!cond) { fails++; console.log('FAIL', name, extra === undefined ? '' : extra); } }
function run(src, vars) { const M = C.asyMachine({ lw: 0.5, fs: 10, dot: 4, vars }); M.run(src); return M; }

/* ---- 1. the same answers as Asymptote ---- */
const pre = 'pair A=(0,0), B=(4,0), Cc=(1,3); path tri=A--B--Cc--cycle; real r=2.5; int k=7;';
const EX = ['3/2', '7%3', '7#2', '2^10', '-2^2', '2.0^-1', '1/3+1/6', 'abs(-3.5)', 'max(1,5,3)', 'min(4,2,8)', 'floor(2.7)', 'ceil(2.1)', 'round(2.5)', '2pi', '1e3', '0.5(3+1)',
  'sqrt(2)', 'Sin(30)', 'Cos(60)', 'sin(pi/6)', 'aTan(1)', 'atan2(1,1)', 'degrees((1,1))', 'degrees((0,-1))', 'angle((0,1))', 'length((3,4))', 'abs((3,4))',
  'dir(30)', 'dir((3,4))', 'unit((3,4))', '(1,2)*(3,4)', '(1,2)/(3,4)', '(1,2)+(3,4)', '2*(1,2)', '(1,2)/2', '-(1,2)', 'conj((1,2))', 'expi(pi/2)', 'B.x', 'Cc.y', 'xpart((5,6))',
  'interp(A,B,0.3)', 'midpoint(A--B)', 'midpoint(tri)', 'extension(A,B,Cc,(1,-1))', 'rotate(90)*(2,0)', 'rotate(90,(1,0))*(2,0)', 'reflect((0,0),(1,1))*(2,0)', 'scale(2)*(1,1)', 'shift(1,2)*(0,0)', 'shift((3,1))*(1,1)',
  'xscale(2)*(1,1)', 'yscale(3)*(1,1)', '(shift(1,0)*rotate(90))*(1,0)', 'scale(2,3)*(1,1)',
  'relpoint(A--B,0.25)', 'relpoint(circle((0,0),2),0.25)', 'point(unitcircle,1)', 'point(unitcircle,2.5)', 'point(tri,1.5)', 'point(A--B--Cc,0.5)', 'length(A--B--Cc)', 'length(tri)', 'length(unitcircle)',
  'arclength(A--B--Cc)', 'arclength(circle((0,0),1))', 'arclength(arc((0,0),2,0,90))', 'relpoint(arc((0,0),1,0,90),0.5)', 'relpoint(arc((0,0),1,90,0),0.5)', 'relpoint(arc((1,1),(2,1),(1,2)),0.5)', 'beginpoint(arc((0,0),1,30,90))', 'endpoint(arc((0,0),1,30,90))',
  'intersectionpoint(A--Cc,(0,1)--(4,1))', 'intersectionpoints(unitcircle,(-2,0.5)--(2,0.5))[0]', 'intersectionpoints(unitcircle,(-2,0.5)--(2,0.5))[1]', 'intersectionpoints((-2,0.5)--(2,0.5),unitcircle)[0]', 'intersectionpoints(circle((0,0),1),circle((1,0),1))[0]',
  'intersectionpoints(circle((0,0),1),circle((1,0),1)).length', 'endpoint(reverse(A--B--Cc))', 'relpoint(shift(2,1)*scale(0.5)*unitcircle,0.25)', 'relpoint(rotate(45)*box((0,0),(1,1)),0.3)', 'point(box((0,0),(2,1)),2)', 'relpoint(ellipse((0,0),2,1),0)',
  'point(polygon(5),0)', 'point(polygon(4),1)', 'dot((1,2),(3,4))', 'r*k', 'k/2', 'k#2', 'k%4', 'quotient(7,2)', 'cm', 'pt', 'mm', 'inch', 'N', 'SW', 'ENE', 'up', 'I', 'E+N',
  '3 > 2 ? 10 : 20', '(1 < 2) && (2 < 1) ? 1 : 0', 'k == 7 ? 1 : 0', 'fmod(7.5,2)', 'sgn(-3)', 'exp(1)', 'log(10)', 'cbrt(27)', 'arclength(unitsquare)', 'degrees(dir(200))', 'length(E+N)'];
const mine = EX.map(e => { const M = run(pre + ' var q = ' + e + ';'); try { return M.issues.length ? 'ERR ' + M.issues[0].msg : M.eval(C.asyParse('q;')[0].e); } catch (x) { return 'ERR ' + x.message; } });
let asyOut = null;
try {
  fs.writeFileSync(path.join(OUT, 'reader_check.asy'), pre + '\n' + EX.map(e => 'write(' + e + ');').join('\n') + '\n');
  asyOut = cp.execSync('asy -noV -nosafe reader_check.asy', { cwd: OUT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim().split('\n');
} catch (e) { console.log('(asy is not installed or failed, so the comparison with it is skipped) ' + String(e.message).split('\n')[0]); }
try { fs.unlinkSync(path.join(OUT, 'reader_check.asy')); } catch (e) { /* nothing to tidy */ }
if (asyOut) {
  ok('asy gave one answer per question', asyOut.length === EX.length, asyOut.length + ' vs ' + EX.length);
  EX.forEach((e, i) => {
    const got = mine[i], line = (asyOut[i] || '').trim(), m = /^\((-?[\d.e+-]+),(-?[\d.e+-]+)\)$/.exec(line);
    let good;
    if (m) good = got && typeof got === 'object' && Math.abs(got.x - +m[1]) < 5e-4 * Math.max(1, Math.abs(+m[1])) && Math.abs(got.y - +m[2]) < 5e-4 * Math.max(1, Math.abs(+m[2]));
    else if (line === 'true' || line === 'false') good = String(got) === line;
    else good = typeof got === 'number' && Math.abs(got - +line) < 5e-4 * Math.max(1, Math.abs(+line));
    ok('same as asy: ' + e, good, 'asy ' + line + '  here ' + JSON.stringify(got));
  });
}

/* ---- 2. programs ---- */
function kinds(M) { const c = { path: 0, dot: 0, label: 0 }; M.prims.forEach(p => c[p.k]++); return c; }
let M = run('for (int i = 0; i < 5; ++i) draw((i,0)--(i,3));'); ok('for loop', kinds(M).path === 5 && !M.issues.length);
M = run('for (int i = 0; i <= 4; ++i) {\n  for (int j = 0; j <= 4; ++j) {\n    dot((i, j), red+linewidth(3));\n  }\n}'); ok('nested loops', kinds(M).dot === 25 && M.prims[0].d === 3 && M.prims[0].col === '#ff0000');
M = run('pair[] P = {(0,0), (2,0), (1,1.5)};\nfor (int i = 0; i < P.length; ++i) { draw(P[i]--P[(i+1) % P.length]); dot("$P_" + string(i) + "$", P[i], dir(90+120*i)); }');
ok('arrays, strings', kinds(M).path === 3 && kinds(M).dot === 3 && M.prims.filter(p => p.k === 'label').map(p => p.tex).join() === '$P_0$,$P_1$,$P_2$');
M = run('int n = 6;\npath hex;\nfor (int k = 0; k < n; ++k) hex = hex--dir(60*k);\nfilldraw(hex--cycle, lightblue, black+linewidth(1));'); ok('a path built up in a loop', kinds(M).path === 1 && M.prims[0].subs[0].closed && M.prims[0].subs[0].pcs.length === 6 && M.prims[0].fill && M.prims[0].pen.w === 1, JSON.stringify(M.issues));
M = run('real f(real x) { return x^2 - 1; }\ndraw(graph(f, -2, 2), red);\nif (f(2) > 2) label("big", (0, 3)); else label("small", (0,3));'); ok('functions, graph, if', M.prims[0].subs[0].pcs.length === 100 && M.prims[1].tex === 'big');
M = run('void star(pair c, real r, int n=5) {\n  for (int i = 0; i < n; ++i) draw(c + r*dir(90 + 360*i/n)--c + r*dir(90 + 360*(i+2)/n));\n}\nstar((0,0), 1);\nstar((3,0), 0.5, 7);'); ok('own function with a default', kinds(M).path === 12 && M.prims[0].line === 3 && M.prims[11].line === 4);
M = run('int i = 0;\nwhile (i < 3) { draw((0,i)--(1,i), StickIntervalMarker(1, 2, size=5)); i += 1; }\nfor (int k = 0; k < 3; k++) dot((k,0));\ndraw((0,0)..(1,1)..(2,0));\nxaxis("$x$");\nfoo(3);\ndraw(A--B);\nwhile (true) { }', { A: { x: 0, y: 0, ref: 1 }, B: { x: 1, y: 1, ref: 2 } });
ok('while loop with tick marks', M.prims.filter(p => p.mk && p.mk.n === 2).length === 3);
ok('each problem is tied to its line', M.issues.map(q => q.line + q.kind).join() === '2syntax,3unseen,4unseen,5error,7error', M.issues.map(q => q.line + q.kind).join());
ok('a later good line still draws', M.prims.filter(p => p.line === 6).length === 1);
ok('an endless loop is stopped', /too long/.test(M.issues[4].msg));
M = run('pen thick = linewidth(2)+rgb("ff8800");\ndraw((0,0)--(1,0)--(1,1), thick+dotted, Arrows);\nfill(circle((0,0), 0.3), gray(0.8)+opacity(0.5));\ndraw("$x$", (0,0)--(2,0), N, heavygreen);\ndot("$A$", (1,1), 2*dir(30), fontsize(8pt));\nlabel("$\\sqrt{2}$", (0,1), UnFill);');
ok('pens', M.prims[0].pen.col === '#ff8800' && M.prims[0].pen.w === 2 && M.prims[0].pen.pat[0] === 0 && M.prims[0].ar.arrow === 'both' && M.prims[1].fill === '#cccccc' && M.prims[1].fo === 0.5);
ok('labels and where they sit', M.prims[3].tex === '$x$' && M.prims[3].dir === 90 && Math.round(M.prims[5].dir) === 30 && M.prims[5].dist === 2 && M.prims[5].fs === 8 && M.prims[6].unfill === true && M.prims[6].tex === '$\\sqrt{2}$');
ok('statements are split so one bad line stands alone', C.asyChunks('draw(A--B);\nfor (int i=0;i<3;++i) { dot((i,0)); }\nif (x) y = 1; else y = 2;\nreal f(real x) { return x; }\npair[] P = {A, B};\ndraw(').length === 6);

/* ---- 3. edits to the code change the drawing ---- */
function mk() {
  const d = C.newDoc();
  const A = C.add(d, { t: 'pt', k: 'free', x: 0, y: 0 }), B = C.add(d, { t: 'pt', k: 'free', x: 4, y: 0 }), Cc = C.add(d, { t: 'pt', k: 'free', x: 1, y: 3 });
  C.add(d, { t: 'seg', k: 'pp', a: A, b: B, lb: '4' }); C.add(d, { t: 'seg', k: 'pp', a: B, b: Cc }); C.add(d, { t: 'seg', k: 'pp', a: Cc, b: A });
  C.add(d, { t: 'pt', k: 'mid', a: A, b: B }); C.add(d, { t: 'circ', k: 'cr', o: A, r: 1 });
  C.evalDoc(d); return d;
}
function gen(d) { const map = []; return { text: C.toAsy(d, { map }), map }; }
function edit(d, f) { const base = gen(d), r = C.applyCode(d, base, f(base.text)); return { issues: r.issues, code: gen(d).text }; }
function P(d, name) { return d.objs.find(o => o.t === 'pt' && o.name === name); }
let d = mk(), base = gen(d);
ok('an untouched code changes nothing', C.applyCode(d, base, base.text).issues.length === 0 && gen(d).text === base.text);
let r = edit(d, t => t.replace('pair A = (0, 0);', 'pair A = (-1, sqrt(3));').replace('pair B = (4, 0);', 'pair Q = (4, 0);').replace('circle(A, 1)', 'circle(A, sqrt(2))')
  .replace('draw(B--C);', 'draw(B--C, red+dashed+linewidth(1.2), Arrow);')
  .replace('// points and names', 'pair X = (2, 5);\ndraw(C--X, blue);\ndot("$X$", X, N);\ndraw(circle(X, abs(X-C)));\nfor (int i = 0; i < 4; ++i) draw((i, -1)--(i, -2));\nreal r = 0.5; fill(circle((5,5), r), lightblue);\n\n// points and names'));
ok('edit: no complaints', r.issues.length === 0, JSON.stringify(r.issues));
ok('edit: point moved with its root kept', Math.abs(P(d, 'A').y - Math.sqrt(3)) < 1e-12 && r.code.includes('pair A = (-1, sqrt(3));'));
ok('edit: rename carries through', !!P(d, 'Q') && !P(d, 'B') || r.code.includes('draw(A--Q);'), r.code);
ok('edit: built point still follows', d.objs.find(o => o.k === 'mid')._g.x === 1.5);
ok('edit: radius', r.code.includes('draw(circle(A, sqrt(2)));'));
ok('edit: pen and arrow', r.code.includes('draw(Q--C, red+linewidth(1.2)+dashed, Arrow);'));
ok('edit: new point, line, name, circle through a point', r.code.includes('pair X = (2, 5);') && r.code.includes('draw(C--X, blue);') && r.code.includes('dot("$X$", X, dir(90));') && r.code.includes('draw(circle(X, abs(C-X)));'));
ok('edit: loop kept as written and drawn', d.settings.extra.includes('for (int i = 0; i < 4; ++i) draw((i, -1)--(i, -2));') && d._x.prims.length === 4, d.settings.extra);
ok('edit: a simple statement beside a variable is taken in, the variable is kept', r.code.includes('fill(circle(') && d.settings.extra.includes('real r = 0.5;') && !d.settings.extra.includes('fill('), d.settings.extra);
fs.writeFileSync(path.join(OUT, 'code_edit1.asy'), r.code);
r = edit(d, t => t.replace(/draw\(C--A\);\n/, '').replace(/dot\("\$C\$".*\n/, '').replace('"$4$"', '"$2\\sqrt{3}$"').replace('size(8cm)', 'size(6cm)'));
ok('edit: deleting lines, label text, size', !r.code.includes('draw(C--A)') && !r.code.includes('dot("$C$"') && r.code.includes('"$2\\sqrt{3}$"') && d.settings.sizeCm === 6 && r.issues.length === 0, JSON.stringify(r.issues));
r = edit(d, t => t.replace('i < 4', 'i < 6') + 'draw(A--\n');
ok('edit: own code can be edited; a broken line is reported on its line', d._x.prims.length === 6 && r.issues.length === 1 && r.issues[0].kind === 'syntax' && r.issues[0].line === r.code.split('\n').length - 2, JSON.stringify(r.issues));
r = edit(d, t => t.replace('draw(A--\n', '').replace('draw(A--Q);', 'draw(A--Nowhere);'));
ok('edit: an unknown name is explained and nothing breaks', r.issues.length === 1 && /Nowhere/.test(r.issues[0].msg) && r.code.includes('draw(A--Q);'));
d = mk();
r = edit(d, () => 'size(5cm);\npair O = (0,0), P = (3,0), Q = (0,4);\ndraw(O--P--Q--cycle, linewidth(1));\nfill(O--P--Q--cycle, palegreen);\ndraw(circle(O, 1), dashed);\ndot("$O$", O, SW); dot("$P$", P, SE); dot("$Q$", Q, N);\nlabel("$5$", (P+Q)/2, NE);\nfor (int k = 1; k < 3; ++k) dot((k, 0), red);\n');
ok('paste: a whole program becomes a drawing', r.issues.length === 0 && d.objs.filter(o => o.t === 'pt').length === 3 && d.objs.filter(o => o.t === 'seg').length === 3 && d.objs.filter(o => o.t === 'poly').length === 1 && d.objs.filter(o => o.t === 'circ').length === 1 && d._x.prims.length === 2, JSON.stringify(r.issues) + r.code);
fs.writeFileSync(path.join(OUT, 'code_edit2.asy'), r.code);
// every example: its own code read back in changes nothing, and each line can be dropped without a crash
const vm = require('vm'), ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', '61-examples.js'), 'utf8') + '\nthis.E = EXAMPLES;', ctx);
ctx.E.forEach((ex, i) => {
  const e = C.loadDoc(JSON.parse(JSON.stringify(ex.doc))); C.evalDoc(e);
  const b = gen(e), before = C.serialize(e);
  ok('example ' + (i + 1) + ': unchanged code is a no-op', C.applyCode(e, b, b.text).issues.length === 0 && C.serialize(e) === before);
  const lines = b.text.split('\n'); let crashed = 0;
  for (let k = 0; k < lines.length; k++) {
    const c = C.loadDoc(JSON.parse(before)); C.evalDoc(c);
    try { C.applyCode(c, gen(c), lines.filter((_, q) => q !== k).join('\n')); C.toAsy(c); C.applyCode(c, gen(c), lines.map((l, q) => q === k ? l.replace(/\d/, '7').replace('--', '-- ') : l).join('\n')); C.toAsy(c); }
    catch (x) { crashed++; if (crashed === 1) console.log('  crash on example ' + (i + 1) + ' line ' + k + ': ' + lines[k] + ' :: ' + (x.stack || x.message).split('\n').slice(0, 3).join(' | ')); }
  }
  ok('example ' + (i + 1) + ': deleting or changing any one line is safe', crashed === 0, crashed + ' crashes');
});
console.log(fails ? fails + ' FAILED of ' + n : 'code reader and editor: ' + n + ' checks passed' + (asyOut ? ', ' + EX.length + ' of them against asy itself' : ''));
process.exit(fails ? 1 : 0);

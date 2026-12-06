// The maths keys: every key's TeX must compile in plain Asymptote/LaTeX, and typed numbers and signs must be read correctly.
const C = require('./lib.js');
const fs = require('fs'), path = require('path'), vm = require('vm');
const OUT = process.env.OUT || path.join(__dirname, 'out');
let fails = 0;
function eq(name, got, want) { const ok = typeof want === 'number' ? Math.abs(got - want) < 1e-9 || (isNaN(got) && isNaN(want)) : got === want; if (!ok) { fails++; console.log('FAIL', name, 'got', got, 'want', want); } }

// numbers as people type them
const N = [['2.5', 2.5], ['-3', -3], ['3/2', 1.5], ['sqrt(3)', Math.sqrt(3)], ['2sqrt(3)', 2 * Math.sqrt(3)], ['2√3', 2 * Math.sqrt(3)], ['√3/2', Math.sqrt(3) / 2],
  ['3π/4', 3 * Math.PI / 4], ['\\sqrt{3}', Math.sqrt(3)], ['\\frac{1}{2}', 0.5], ['\\frac{\\sqrt{3}}{2}', Math.sqrt(3) / 2], ['2\\sqrt{2}', 2 * Math.SQRT2], ['\\sqrt[3]{8}', 2],
  ['√(2+2)', 2], ['2½', 2.5], ['3,5', 3.5], ['1e3', 1000], ['(1+√5)/2', (1 + Math.sqrt(5)) / 2], ['2pi', 2 * Math.PI], ['5²', 25], ['PI', Math.PI], ['Sqrt(4)', 2], ['∛27', 3],
  ['', NaN], ['x', NaN], ['sqrt(', NaN], ['abc', NaN], ['2+', NaN], ['√', NaN], ['1/0', NaN], ['2x', NaN]];
N.forEach(p => eq('number ' + JSON.stringify(p[0]), C.evalNumber(p[0]), p[1]));

// signs typed or pasted into labels
const L = [['√3', '$\\sqrt{3}$'], ['2√3', '$2\\sqrt{3}$'], ['√(a+b)', '$\\sqrt{a+b}$'], ['2πr', '$2\\pi r$'], ['90°', '$90^\\circ$'], ['θ', '$\\theta$'], ['x²', '$x^2$'], ['x¹⁰', '$x^{10}$'],
  ['½', '$\\frac{1}{2}$'], ['sqrt(3)', '$\\sqrt{3}$'], ['2sqrt(2)', '$2\\sqrt{2}$'], ['5 cm', '5 cm'], ['2√3 cm', '2$\\sqrt{3}$ cm'], ['Area is 3π', 'Area is 3$\\pi$'],
  ['AB ≅ CD', '$AB \\cong CD$'], ['∠ABC', '$\\angle ABC$'], ['A′', "$A'$"], ['length $x$ is √2', 'length $x$ is $\\sqrt{2}$'], ['\\pi  ', '$\\pi$'], ['x', '$x$'], ['hello', 'hello'],
  ['\\sqrt{3}', '$\\sqrt{3}$'], ['triangle $ABC$', 'triangle $ABC$'], ['', '']];
L.forEach(p => eq('label ' + JSON.stringify(p[0]), C.texLabel(p[0]), p[1]));
eq('name α', C.pointTex({ name: 'α' }), '$\\alpha$');
eq('name with space', C.pointTex({ name: '\\omega ' }), '$\\omega$');

// one label per key, exactly as the pad types it
const srcKeys = fs.readFileSync(path.join(__dirname, '..', 'src', '55-keys.js'), 'utf8');
const block = srcKeys.slice(srcKeys.indexOf('var KEYSETS'), srcKeys.indexOf('var KEYS_ICON'));
const ctx = {}; vm.createContext(ctx); vm.runInContext(block + '\nthis.K = KEYSETS;', ctx);
function typed(spec) {
  if (typeof spec === 'string') return 'x' + spec + (/\\[A-Za-z]+$/.test(spec) ? ' ' : '') + 'y';
  if (spec[0] === '$') return 'so $AB$ is long';
  return spec.length === 3 ? spec[0] + 'AB' + spec[1] + '2' + spec[2] : 'x' + spec[0] + 'AB' + spec[1];
}
const d = C.newDoc();
const A = C.add(d, { t: 'pt', k: 'free', x: 0, y: 0, name: '\\omega ' }), B = C.add(d, { t: 'pt', k: 'free', x: 9, y: 0, name: "A'" });
C.add(d, { t: 'seg', k: 'pp', a: A, b: B, lb: '\\frac{\\sqrt{3}}{2}' });
ctx.K.tex.keys.forEach((k, i) => C.add(d, { t: 'txt', x: (i % 9) * 1.1, y: 1 + Math.floor(i / 9) * 0.8, lb: typed(k[3]) }));
['2√3', '90°', 'θ + φ', 'x² + y²', '½', '2√3 cm', 'AB ⊥ CD', '△ABC ∼ △DEF', 'a ≤ b ≠ c', 'ℓ ∥ m', '∛x', '3π/4'].forEach((s, i) => C.add(d, { t: 'txt', x: (i % 6) * 1.7, y: -1 - Math.floor(i / 6) * 0.8, lb: s }));
C.evalDoc(d);
const code = C.toAsy(d);
if (/[^\x00-\x7f]/.test(code.replace(/^\/\/.*$/gm, ''))) { fails++; console.log('FAIL non-ASCII left in the code'); }
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'keys_all.asy'), code);
console.log(fails ? fails + ' FAILED' : 'maths keys: ' + (N.length + L.length + 2) + ' checks passed, wrote keys_all.asy with ' + ctx.K.tex.keys.length + ' key labels');
process.exit(fails ? 1 : 0);

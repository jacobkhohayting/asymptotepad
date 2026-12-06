/* ============================================================================
   AsyPad core, part 2: colours, labels, sizing, and the Asymptote writer.
   ========================================================================== */
(function (C) {
'use strict';

var hyp = C.hyp, PI = C.PI, TAU = C.TAU, TEXPT = C.TEXPT;

/* ---------- colours ----------------------------------------------------- */

// Asymptote's own named pens (friendlier synonyms first), as the hex they render to.
var ASY_COLORS = [
  ['black', '#000000'], ['white', '#ffffff'], ['gray', '#808080'],
  ['red', '#ff0000'], ['green', '#00ff00'], ['blue', '#0000ff'],
  ['cyan', '#00ffff'], ['magenta', '#ff00ff'], ['yellow', '#ffff00'],
  ['orange', '#ff8000'], ['fuchsia', '#ff0080'], ['chartreuse', '#80ff00'],
  ['springgreen', '#00ff80'], ['purple', '#8000ff'], ['royalblue', '#0080ff'],
  ['brown', '#800000'], ['olive', '#808000'], ['pink', '#ffbfff'], ['salmon', '#ff8080'],
  ['palered', '#ffbfbf'], ['palegreen', '#bfffbf'], ['paleblue', '#bfbfff'], ['palecyan', '#bfffff'],
  ['palemagenta', '#ffbfff'], ['paleyellow', '#ffffbf'], ['palegray', '#f2f2f2'],
  ['lightred', '#ff8080'], ['lightgreen', '#80ff80'], ['lightblue', '#8080ff'], ['lightcyan', '#80ffff'],
  ['lightmagenta', '#ff80ff'], ['lightyellow', '#ffff80'], ['lightgray', '#e6e6e6'],
  ['mediumred', '#ff4040'], ['mediumgreen', '#40ff40'], ['mediumblue', '#4040ff'], ['mediumcyan', '#40ffff'],
  ['mediummagenta', '#ff40ff'], ['mediumyellow', '#ffff40'], ['mediumgray', '#bfbfbf'],
  ['heavyred', '#bf0000'], ['heavygreen', '#00bf00'], ['heavyblue', '#0000bf'], ['heavycyan', '#00bfbf'],
  ['heavymagenta', '#bf00bf'], ['lightolive', '#bfbf00'], ['heavygray', '#404040'],
  ['deepred', '#800000'], ['deepgreen', '#008000'], ['deepblue', '#000080'], ['deepcyan', '#008080'],
  ['deepmagenta', '#800080'], ['deepyellow', '#808000'], ['deepgray', '#1a1a1a'],
  ['darkred', '#400000'], ['darkgreen', '#004000'], ['darkblue', '#000040'], ['darkcyan', '#004040'],
  ['darkmagenta', '#400040'], ['darkolive', '#404000'], ['darkgray', '#0d0d0d']
];
// Extra named colours; the code declares each one it uses as a pen.
var EXTRA_COLORS = [
  ['azure', '#2563eb'], ['tangerine', '#ea580c'], ['violet', '#9333ea'], ['teal', '#0e7490'],
  ['rose', '#db2777'], ['gold', '#eab308'], ['indigo', '#4338ca'], ['rust', '#92400e'],
  ['slate', '#64748b'], ['orchid', '#c026d3'], ['sky', '#38bdf8'], ['forest', '#07783a'], ['crimson', '#c2182b']
];
var NAME_BY_HEX = {}, EXTRA_BY_HEX = {}, HEX_BY_NAME = {};
(function () {
  var i;
  for (i = 0; i < ASY_COLORS.length; i++) {
    if (!NAME_BY_HEX[ASY_COLORS[i][1]]) NAME_BY_HEX[ASY_COLORS[i][1]] = ASY_COLORS[i][0];
    HEX_BY_NAME[ASY_COLORS[i][0]] = ASY_COLORS[i][1];
  }
  for (i = 0; i < EXTRA_COLORS.length; i++) { EXTRA_BY_HEX[EXTRA_COLORS[i][1]] = EXTRA_COLORS[i][0]; HEX_BY_NAME[EXTRA_COLORS[i][0]] = EXTRA_COLORS[i][1]; }
})();

function hexRgb(h) {
  h = String(h || '#000000').replace('#', '');
  if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
  return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
}
function h2(n) { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? '0' : '') + n.toString(16); }
function rgbHex(r, g, b) { return '#' + h2(r) + h2(g) + h2(b); }
// f = 1 keeps the colour, f = 0 is white
function tintHex(hex, f) {
  if (f === undefined || f === null || f >= 1) return String(hex).toLowerCase();
  var c = hexRgb(hex);
  return rgbHex(255 - f * (255 - c[0]), 255 - f * (255 - c[1]), 255 - f * (255 - c[2]));
}
function colorLabel(hex) { hex = String(hex).toLowerCase(); return NAME_BY_HEX[hex] || EXTRA_BY_HEX[hex] || hex; }

/* ---------- fonts -------------------------------------------------------- */

var T1 = 'usepackage("fontenc", "T1");';
var FONTS = [
  { id: 'default', name: 'Computer Modern', hint: 'LaTeX default', pre: [], look: 'cm' },
  { id: 'mathptmx', name: 'Times', hint: 'mathptmx', pre: ['usepackage("mathptmx");'], look: 'times' },
  { id: 'newtx', name: 'Times (newtx)', hint: 'newtxtext, newtxmath', pre: ['usepackage("newtxtext");', 'usepackage("newtxmath");'], look: 'times' },
  { id: 'stix2', name: 'STIX Two', hint: 'stix2', pre: ['usepackage("stix2");'], look: 'times' },
  { id: 'fourier', name: 'Utopia (Fourier)', hint: 'fourier', pre: ['usepackage("fourier");'], look: 'utopia' },
  { id: 'mathpazo', name: 'Palatino', hint: 'mathpazo', pre: ['usepackage("mathpazo");'], look: 'palatino' },
  { id: 'newpx', name: 'Palatino (newpx)', hint: 'newpxtext, newpxmath', pre: ['usepackage("newpxtext");', 'usepackage("newpxmath");'], look: 'palatino' },
  { id: 'kpfonts', name: 'Kp-Fonts', hint: 'kpfonts', pre: ['usepackage("kpfonts");'], look: 'palatino' },
  { id: 'libertine', name: 'Libertine', hint: 'libertine, libertinust1math', pre: [T1, 'usepackage("libertine");', 'usepackage("libertinust1math");'], look: 'libertine' },
  { id: 'charter', name: 'Charter', hint: 'XCharter, newtxmath', pre: [T1, 'usepackage("XCharter");', 'usepackage("newtxmath", "charter");'], look: 'charter' },
  { id: 'garamond', name: 'Garamond', hint: 'ebgaramond, newtxmath', pre: [T1, 'usepackage("ebgaramond");', 'usepackage("newtxmath", "ebgaramond");'], look: 'garamond' },
  { id: 'cochineal', name: 'Cochineal', hint: 'cochineal, newtxmath', pre: [T1, 'usepackage("cochineal");', 'usepackage("newtxmath", "cochineal");'], look: 'crimson' },
  { id: 'baskerville', name: 'Baskerville', hint: 'baskervillef, newtxmath', pre: [T1, 'usepackage("baskervillef");', 'usepackage("newtxmath", "baskervillef");'], look: 'baskerville' },
  { id: 'fouriernc', name: 'Century Schoolbook', hint: 'fouriernc', pre: ['usepackage("fouriernc");'], look: 'schoolbook' },
  { id: 'notomath', name: 'Noto', hint: 'notomath', pre: ['usepackage("notomath");'], look: 'noto' },
  { id: 'concrete', name: 'Concrete with Euler', hint: 'ccfonts, eulervm', pre: ['usepackage("ccfonts");', 'usepackage("eulervm");'], look: 'euler' },
  { id: 'euler', name: 'Euler math', hint: 'eulervm', pre: ['usepackage("eulervm");'], look: 'euler' },
  { id: 'cmbright', name: 'CM Bright, sans', hint: 'cmbright', pre: ['usepackage("cmbright");'], look: 'cmsans' },
  { id: 'sans', name: 'Computer Modern Sans', hint: 'sansmathfonts', pre: ['usepackage("sansmathfonts");', 'texpreamble("\\renewcommand{\\familydefault}{\\sfdefault}");'], look: 'cmsans' },
  { id: 'helvet', name: 'Helvetica', hint: 'helvet, sfmath', pre: ['usepackage("helvet");', 'usepackage("sfmath");', 'texpreamble("\\renewcommand{\\familydefault}{\\sfdefault}");'], look: 'helvetica' },
  { id: 'arev', name: 'Arev Sans', hint: 'arev', pre: ['usepackage("arev");'], look: 'verdana' },
  { id: 'iwona', name: 'Iwona', hint: 'iwona', pre: ['usepackage("iwona", "math");'], look: 'humanist' },
  { id: 'kurier', name: 'Kurier', hint: 'kurier', pre: ['usepackage("kurier", "math");'], look: 'humanist' },
  { id: 'anttor', name: 'Antykwa Torunska', hint: 'anttor', pre: ['usepackage("anttor", "math");'], look: 'schoolbook' },
  { id: 'custom', name: 'Another package...', hint: 'type its name', pre: [], look: 'cm' }
];
function fontById(id) { for (var i = 0; i < FONTS.length; i++) if (FONTS[i].id === id) return FONTS[i]; return FONTS[0]; }

function asyString(s) {
  s = String(s).replace(/"/g, '\\"');
  var m = /\\+$/.exec(s);
  if (m && m[0].length % 2 === 1) s += ' ';      // a lone backslash at the end would swallow the closing quote
  return '"' + s + '"';
}

function fontLines(S) {
  var f = fontById(S.font), out = f.pre.slice(), i;
  if (f.id === 'custom' && S.fontPkg) {
    var raw = String(S.fontPkg).trim();
    if (raw.charAt(0) === '\\') out.push('texpreamble(' + asyString(raw) + ');');
    else {
      var parts = raw.split(/[\s,;]+/);
      for (i = 0; i < parts.length; i++) if (/^[A-Za-z0-9_-]+$/.test(parts[i])) out.push('usepackage("' + parts[i] + '");');
    }
  }
  var extra = String(S.preamble || '').split('\n');
  for (i = 0; i < extra.length; i++) if (extra[i].trim()) out.push('texpreamble(' + asyString(extra[i].trim()) + ');');
  return out;
}

/* ---------- numbers and label text ---------------------------------------- */

function fmt(x, p) {
  if (!isFinite(x)) return '0';
  var s = x.toFixed(p === undefined ? 3 : p);
  if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s === '-0' ? '0' : s;
}

/* Signs typed straight from a keyboard or pasted in (√3, 2π, 90°, θ, x²) are turned into TeX,
   so the label compiles with any LaTeX and looks the same in the preview. */
var UNI_TEX = {
  'α': '\\alpha', 'β': '\\beta', 'γ': '\\gamma', 'δ': '\\delta', 'ε': '\\varepsilon', 'ϵ': '\\epsilon', 'ζ': '\\zeta', 'η': '\\eta', 'θ': '\\theta', 'ϑ': '\\vartheta',
  'ι': '\\iota', 'κ': '\\kappa', 'λ': '\\lambda', 'μ': '\\mu', 'µ': '\\mu', 'ν': '\\nu', 'ξ': '\\xi', 'π': '\\pi', 'ρ': '\\rho', 'σ': '\\sigma', 'τ': '\\tau',
  'υ': '\\upsilon', 'φ': '\\varphi', 'ϕ': '\\phi', 'χ': '\\chi', 'ψ': '\\psi', 'ω': '\\omega',
  'Γ': '\\Gamma', 'Δ': '\\Delta', '∆': '\\Delta', 'Θ': '\\Theta', 'Λ': '\\Lambda', 'Ξ': '\\Xi', 'Π': '\\Pi', 'Σ': '\\Sigma', 'Φ': '\\Phi', 'Ψ': '\\Psi', 'Ω': '\\Omega',
  '×': '\\times', '·': '\\cdot', '⋅': '\\cdot', '∙': '\\cdot', '÷': '\\div', '±': '\\pm', '∓': '\\mp', '≤': '\\le', '≥': '\\ge', '≠': '\\ne', '≈': '\\approx',
  '≅': '\\cong', '∼': '\\sim', '≡': '\\equiv', '∞': '\\infty', '∠': '\\angle', '△': '\\triangle', '⊥': '\\perp', '∥': '\\parallel', '∘': '\\circ',
  '→': '\\to', '′': "'", '″': "''", 'ℓ': '\\ell', '−': '-', '…': '\\ldots', '∈': '\\in', '∩': '\\cap', '∪': '\\cup', '°': '^\\circ'
};
var UNI_SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', 'ⁿ': 'n' };
var UNI_FRAC = { '½': [1, 2], '⅓': [1, 3], '⅔': [2, 3], '¼': [1, 4], '¾': [3, 4] };
var UNI_ANY = /[^\x00-\x7f]/, UNI_ONE = new RegExp('[' + Object.keys(UNI_TEX).join('') + ']', 'g');

// text = true: the string is ordinary words, so each sign gets its own $...$
function uniTex(s, text) {
  s = String(s);
  var plainRoot = !text && /(^|[^\\A-Za-z])(sqrt|cbrt)\s*\(/.test(s);
  if (!plainRoot && !UNI_ANY.test(s)) return s;
  function w(t) { return text ? '$' + t + '$' : t; }
  function root(r) { return r === '∛' || r === 'cbrt' ? '\\sqrt[3]' : r === '∜' ? '\\sqrt[4]' : '\\sqrt'; }
  // a root sign takes the bracket, number or letter that follows it
  s = s.replace(/([√∛∜])\s*(?:\(([^()]*)\)|\{([^{}]*)\}|(\d+(?:\.\d+)?|[A-Za-zα-ω]))?/g, function (m, r, par, br, one) {
    var a = par !== undefined ? par : br !== undefined ? br : one;
    if (a === undefined) return w(r === '√' ? '\\surd' : root(r) + '{\\ }');
    return w(root(r) + '{' + uniTex(a, false) + '}');
  });
  if (plainRoot) s = s.replace(/(^|[^\\A-Za-z])(sqrt|cbrt)\s*\(([^()]*)\)/g, function (m, pre, r, a) { return pre + root(r) + '{' + a + '}'; });
  s = s.replace(/(\d*)([½⅓⅔¼¾])/g, function (m, n, f) { return w(n + '\\frac{' + UNI_FRAC[f][0] + '}{' + UNI_FRAC[f][1] + '}'); });
  s = s.replace(/[⁰¹²³⁴-⁹ⁿ]+/g, function (m) {
    var d = '', i; for (i = 0; i < m.length; i++) d += UNI_SUP[m.charAt(i)];
    return w('^' + (d.length > 1 ? '{' + d + '}' : d));
  });
  return s.replace(UNI_ONE, function (ch, off, str) {
    var t = UNI_TEX[ch];
    if (text) return '$' + t + '$';
    return t + (/[A-Za-z]$/.test(t) && /[A-Za-z]/.test(str.charAt(off + 1)) ? ' ' : '');   // \pi r, not \pir
  });
}
function mixedTex(s) {
  if (!UNI_ANY.test(s)) return s;
  var parts = s.split('$');
  for (var i = 0; i < parts.length; i++) parts[i] = uniTex(parts[i], i % 2 === 0);
  return parts.join('$');
}

// What the user types becomes TeX: text with $ is taken as written, plain words stay text,
// anything else (x, 5, \sqrt{3}, 60^\circ) is treated as maths.
function texLabel(s) {
  s = String(s === undefined || s === null ? '' : s).replace(/\s+$/, '');
  if (!s.trim()) return '';
  if (s.indexOf('$') >= 0) return mixedTex(s);
  var mathy = /[\\^_=<>+*/{}|×·⋅∙÷±∓≤≥≠≈≅∼≡∠△⊥∥∘→∈∩∪]/.test(s);
  if (!mathy && ((/\s/.test(s) && /[A-Za-z\u00c0-\u024f]{2,}/.test(s)) || /^[A-Za-z\u00c0-\u024f]{4,}$/.test(s))) return uniTex(s, true);
  return '$' + uniTex(s, false) + '$';
}

function pointTex(o) {
  if (o.lab) return texLabel(o.lab);
  var n = String(o.name || '').replace(/\s+$/, '');
  if (!n.trim()) return '';
  return n.indexOf('$') >= 0 ? mixedTex(n) : '$' + uniTex(n, false) + '$';
}

var RESERVED = {};
('if else for while do break continue return new struct typedef import from access include unravel static public private restricted ' +
 'operator explicit void bool int real pair triple string pen path guide picture frame transform Label object true false null cycle and controls tension atleast curl ' +
 'draw fill filldraw clip dot label size unitsize defaultpen linewidth fontsize linetype circle arc dir interp abs unit length shift scale rotate reflect ' +
 'add graph markangle rightangle invisible dashed dotted solid Arrow Arrows MidArrow BeginArrow SimpleHead HookHead TeXHead Fill UnFill NoFill ' +
 'pi sqrt sin cos tan exp log min max degrees radians rgb opacity usepackage texpreamble currentpen currentpicture xaxis yaxis Ticks NoZero ' +
 'cm mm inch pt bp x y z i').split(' ').forEach(function (w) { RESERVED[w] = 1; });
(function () { for (var i = 0; i < ASY_COLORS.length; i++) RESERVED[ASY_COLORS[i][0]] = 1; for (i = 0; i < EXTRA_COLORS.length; i++) RESERVED[EXTRA_COLORS[i][0]] = 1; })();

function varFromName(name) {
  var s = uniTex(String(name || ''), false).replace(/\\([a-zA-Z]+)/g, '$1').replace(/'/g, 'p').replace(/[^A-Za-z0-9]/g, '');
  if (!s || /^[0-9]/.test(s)) s = 'P' + s;
  if (RESERVED[s]) s += '_';
  return s;
}

// id -> Asymptote variable name, unique for every point
function varNames(doc) {
  var map = new Map(), used = {};
  for (var i = 0; i < doc.objs.length; i++) {
    var o = doc.objs[i]; if (o.t !== 'pt') continue;
    var base = varFromName(o.name), v = base, n = 2;
    while (used[v]) v = base + '_' + (n++);
    used[v] = 1; map.set(o.id, v);
  }
  return map;
}

/* ---------- dashes --------------------------------------------------------- */

var DASH_BASE = { dashed: [8, 8], dotted: [0, 4], dashdot: [8, 8, 0, 8], longdash: [24, 8] };
var DASH_ASY = { dashed: 'dashed', dotted: 'dotted', dashdot: 'dashdotted', longdash: 'longdashed' };

// the on/off pattern in multiples of the line width, or null for a solid line
function dashPattern(o) {
  var base = DASH_BASE[o.ds]; if (!base) return null;
  var a = o.da == null ? base[0] : o.da, b = o.db == null ? base[1] : o.db;
  if (o.ds === 'dotted') return [0, b];
  if (o.ds === 'dashdot') return [a, b, 0, b];
  return [a, b];
}
function dashIsDefault(o) { return o.da == null && o.db == null; }

// Asymptote stretches a dash pattern so a whole number of periods fits the path (drawpath.cc).
function adjustDash(pat, lw, arclen, cyclic) {
  var sum = 0, i;
  for (i = 0; i < pat.length; i++) sum += pat[i] * lw;
  var factor = lw;
  if (sum > 0 && arclen > 0) {
    if (pat.length % 2 === 1) sum *= 2;
    if (!cyclic && pat[0] === 0) sum += 1e-3 * lw;
    var term = (cyclic && arclen >= 0.5 * sum) ? 0 : pat[0] * lw;
    var ncycle = Math.trunc((arclen - term) / sum + 0.5);
    var denom = (ncycle >= 1 || term >= 0.75 * arclen) ? ncycle * sum + term : 0;
    if (denom !== 0) factor *= arclen / denom;
  }
  factor = Math.max(factor, 0.1);
  return pat.map(function (p) { return p * factor; });
}

/* ---------- automatic label directions -------------------------------------- */

function normDeg(d) { d = ((d + 180) % 360 + 360) % 360 - 180; return d === -180 ? 180 : d; }
function round5(deg) { return normDeg(Math.round(deg / 5) * 5); }

function autoDir(doc, pt) {
  var g = pt._g, dirs = [], i, o, s, cx = 0, cy = 0, n = 0, span = 1e-9;
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i];
    if (o.t === 'pt' && o._g && o._g.ok && !o.hide) { cx += o._g.x; cy += o._g.y; n++; span = Math.max(span, Math.abs(o._g.x - g.x), Math.abs(o._g.y - g.y)); }
  }
  if (n) { cx /= n; cy /= n; }
  var tol = 1e-6 * span;
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i]; s = o._g;
    if (!s || !s.ok || o.hide) continue;
    if (o.t === 'seg') {
      if (hyp(s.x1 - s.x0, s.y1 - s.y0) < tol || C.distToSeg(s, g.x, g.y) > tol) continue;
      var an = Math.atan2(s.y1 - s.y0, s.x1 - s.x0);
      if (hyp(g.x - s.x0, g.y - s.y0) > tol) dirs.push(an + PI);
      if (hyp(g.x - s.x1, g.y - s.y1) > tol) dirs.push(an);
    } else if (o.t === 'circ' || o.t === 'arc') {
      if (Math.abs(hyp(g.x - s.cx, g.y - s.cy) - s.r) > tol) continue;
      var th = Math.atan2(g.y - s.cy, g.x - s.cx);
      if (o.t === 'arc' && !C.angleInArc(s, th)) continue;
      dirs.push(th + PI / 2, th - PI / 2, th + PI);
    } else if (o.t === 'ang' && o.o === pt.id) {
      dirs.push(s.st + s.sw / 2);
    } else if (o.t === 'poly') {
      for (var j = 0; j < o.pts.length; j++) {
        if (o.pts[j] !== pt.id) continue;
        var pa = s.pts[(j + s.pts.length - 1) % s.pts.length], pb = s.pts[(j + 1) % s.pts.length];
        dirs.push(Math.atan2(pa.y - g.y, pa.x - g.x), Math.atan2(pb.y - g.y, pb.x - g.x));
      }
    }
  }
  var away = n > 1 && hyp(g.x - cx, g.y - cy) > tol ? Math.atan2(g.y - cy, g.x - cx) : PI / 4;
  if (!dirs.length) return round5(away * 180 / PI);
  for (i = 0; i < dirs.length; i++) dirs[i] = C.norm2pi(dirs[i]);
  dirs.sort(function (a, b) { return a - b; });
  var best = away, bestGap = -1, bestDot = -2;
  for (i = 0; i < dirs.length; i++) {
    var a0 = dirs[i], a1 = i + 1 < dirs.length ? dirs[i + 1] : dirs[0] + TAU, gap = a1 - a0, mid = a0 + gap / 2;
    var dt = Math.cos(mid - away);
    if (gap > bestGap + 1e-6 || (Math.abs(gap - bestGap) <= 1e-6 && dt > bestDot)) { bestGap = gap; best = mid; bestDot = dt; }
  }
  return round5(best * 180 / PI);
}

/* ---------- labels: one list drives the preview, the sizing and the code ---- */

function segLabelText(o, g, isPP) {
  if (o.lbm === 'len') {
    var L = isPP ? hyp(g.bx - g.ax, g.by - g.ay) : hyp(g.x1 - g.x0, g.y1 - g.y0);
    return '$' + fmt(L, 2) + '$';
  }
  return texLabel(o.lb);
}
function angLabelText(o, g) {
  if (o.lbm === 'deg') return '$' + fmt(g.deg, Math.abs(g.deg - Math.round(g.deg)) < 0.05 ? 0 : 1) + '^\\circ$';
  return texLabel(o.lb);
}
// a point's dot and its name share one statement (and one pen) unless their colours differ
function pointCombined(o) { return o.ps !== 'none' && (!o.lcol || o.lcol === (o.col || '#000000')); }

function angleMetrics(o, S) {
  var w = o.w == null ? S.lw : o.w, n = Math.max(1, o.n | 0 || 1);
  var r = o.r == null ? S.angR : o.r, space = 4 * Math.sqrt(w);
  return { w: w, n: n, r: r, space: space, outer: r + (n - 1) * space, side: 0.6 * r };
}

function labelItems(doc) {
  var S = doc.settings, out = [], i, o, g, tex;
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i]; g = o._g;
    if (!g || !g.ok || o.hide) continue;
    if (o.t === 'pt') {
      if (!o.sl) continue;
      tex = pointTex(o); if (!tex) continue;
      out.push({ id: o.id, kind: 'pt', tex: tex, x: g.x, y: g.y, ox: 0, oy: 0,
        dir: o.ld == null ? autoDir(doc, o) : o.ld, auto: o.ld == null, dist: o.ldist || 1,
        col: o.lcol || o.col || '#000000', fs: S.fs, lw: pointCombined(o) && o.sz != null && o.ps !== 'open' ? o.sz : S.lw });
    } else if (o.t === 'seg' || o.t === 'arc') {
      if (!o.lb && o.lbm !== 'len') continue;
      var isPP = o.t === 'seg' && o.k === 'pp', p, ang, tau = o.lbp == null ? 0.5 : o.lbp;
      if (o.t === 'seg') {
        tex = segLabelText(o, g, isPP); p = C.segPoint(g, tau, isPP);
        ang = Math.atan2(g.by - g.ay, g.bx - g.ax) + PI / 2;
      } else {
        tex = o.lbm === 'len' ? '$' + fmt(g.r * g.sw, 2) + '$' : texLabel(o.lb);
        ang = g.a0 + tau * g.sw; p = { x: g.cx + g.r * Math.cos(ang), y: g.cy + g.r * Math.sin(ang) };
      }
      if (!tex) continue;
      var side = o.lbs == null ? 1 : o.lbs;
      out.push({ id: o.id, kind: 'seg', tex: tex, x: p.x, y: p.y, ox: 0, oy: 0,
        dir: side === 0 ? null : normDeg(Math.round((side < 0 ? ang + PI : ang) * 180 / PI)), dist: o.lbd || 1,
        col: o.lbc === 'line' ? (o.col || '#000000') : (o.lbc || '#000000'), fs: S.fs, lw: S.lw, unfill: side === 0 });
    } else if (o.t === 'ang') {
      tex = angLabelText(o, g); if (!tex) continue;
      var m = angleMetrics(o, S), mid = g.st + g.sw / 2, sq = o.rt === 'on' || (o.rt !== 'off' && g.right);
      var rad = sq ? m.side * Math.SQRT2 : m.outer, md = normDeg(Math.round(mid * 180 / PI));
      out.push({ id: o.id, kind: 'ang', tex: tex, x: g.ox, y: g.oy, ox: rad * Math.cos(mid), oy: rad * Math.sin(mid),
        dir: sq ? md : mid * 180 / PI, dist: sq ? (o.lbd || 1) : 1, col: o.lbc || o.col || '#000000', fs: S.fs, lw: sq ? S.lw : m.w, square: sq });
    } else if (o.t === 'txt') {
      tex = texLabel(o.lb); if (!tex) continue;
      out.push({ id: o.id, kind: 'txt', tex: tex, x: g.x, y: g.y, ox: 0, oy: 0, dir: o.ld == null ? null : o.ld, dist: 1,
        col: o.col || '#000000', fs: o.fsz || S.fs, lw: S.lw, unfill: !!o.bg });
    }
  }
  var xp = doc._x ? doc._x.prims : [];
  for (i = 0; i < xp.length; i++) {
    if (xp[i].k !== 'label') continue;
    out.push({ id: 'x' + i, kind: 'x', tex: xp[i].tex, x: xp[i].x, y: xp[i].y, ox: 0, oy: 0, dir: xp[i].dir, dist: xp[i].dist, col: xp[i].col, fs: xp[i].fs, lw: xp[i].lw, unfill: xp[i].unfill });
  }
  return out;
}

// where a label's box sits relative to its anchor, in bp (Asymptote's alignment rule)
function labelBox(it, w, h) {
  var fsbp = it.fs * TEXPT, x = it.ox, y = it.oy;
  if (it.dir != null) {
    var a = it.dir * PI / 180, dx = Math.cos(a), dy = Math.sin(a), m = Math.max(Math.abs(dx), Math.abs(dy));
    var margin = (0.28 * fsbp + 0.5 * it.lw) * it.dist;
    x += margin * dx + (dx / m) * w / 2;
    y += margin * dy + (dy / m) * h / 2;
  }
  return { cx: x, cy: y, w: w, h: h };
}

// rough label size when no browser is there to measure it
function estimateLabel(tex, fs) {
  var t = String(tex).replace(/\$/g, '').replace(/\\(frac|sqrt|overline|text|mathrm|mathbf)/g, '')
    .replace(/\\[a-zA-Z]+/g, 'x').replace(/[{}^_]/g, '');
  var fsbp = fs * TEXPT;
  return { w: Math.max(1, t.length) * 0.56 * fsbp, h: 0.7 * fsbp };
}

/* ---------- figure scale ------------------------------------------------------ */

function arcBox(g) {
  var xs = [g.cx + g.r * Math.cos(g.a0), g.cx + g.r * Math.cos(g.a0 + g.sw)];
  var ys = [g.cy + g.r * Math.sin(g.a0), g.cy + g.r * Math.sin(g.a0 + g.sw)];
  for (var k = 0; k < 4; k++) {
    var th = k * PI / 2;
    if (C.angleInArc(g, th)) { xs.push(g.cx + g.r * Math.cos(th)); ys.push(g.cy + g.r * Math.sin(th)); }
  }
  return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
}

// Every drawn thing as a user-space point plus a fixed-size margin in bp.
function extentItems(doc, measure) {
  var S = doc.settings, items = [], i, o, g, w;
  function box(x0, y0, x1, y1, pad) {
    items.push({ x: x0, y: y0, l: -pad, r: pad, b: -pad, t: pad });
    items.push({ x: x1, y: y1, l: -pad, r: pad, b: -pad, t: pad });
  }
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i]; g = o._g;
    if (!g || !g.ok || o.hide) continue;
    w = (o.w == null ? S.lw : o.w) / 2;
    if (o.t === 'seg') {
      box(Math.min(g.x0, g.x1), Math.min(g.y0, g.y1), Math.max(g.x0, g.x1), Math.max(g.y0, g.y1), w);
      if (o.tk) { var tp = C.segPoint(g, o.tkp == null ? 0.5 : o.tkp, o.k === 'pp'); box(tp.x, tp.y, tp.x, tp.y, S.tick / 2 + w * 2); }
    } else if (o.t === 'circ') {
      if (o.nostroke && !o.fill) continue;
      box(g.cx - g.r, g.cy - g.r, g.cx + g.r, g.cy + g.r, o.nostroke ? 0 : w);
    } else if (o.t === 'arc') {
      var b = arcBox(g); box(b[0], b[1], b[2], b[3], w);
    } else if (o.t === 'poly') {
      if (!o.fill) continue;
      for (var j = 0; j < g.pts.length; j++) items.push({ x: g.pts[j].x, y: g.pts[j].y, l: 0, r: 0, b: 0, t: 0 });
    } else if (o.t === 'ang') {
      var m = angleMetrics(o, S), R = m.outer + m.w;
      items.push({ x: g.ox, y: g.oy, l: -R, r: R, b: -R, t: R });
    } else if (o.t === 'pt') {
      if (o.ps === 'none') continue;
      var d = (o.sz == null ? S.dot : o.sz) / 2;
      items.push({ x: g.x, y: g.y, l: -d, r: d, b: -d, t: d });
    } else if (o.t === 'fn') {
      var runs = C.sampleFn(g, 120);
      for (var a = 0; a < runs.length; a++) for (var q = 0; q < runs[a].length; q++) items.push({ x: runs[a][q][0], y: runs[a][q][1], l: -w, r: w, b: -w, t: w });
    }
  }
  if (S.axes) {
    var ax = axesRange(doc);
    box(ax[0], 0, ax[1], 0, 4); box(0, ax[2], 0, ax[3], 4);
  }
  var xp = doc._x ? doc._x.prims : [];
  for (i = 0; i < xp.length; i++) {
    var pm = xp[i];
    if (pm.k === 'dot') items.push({ x: pm.x, y: pm.y, l: -pm.d / 2, r: pm.d / 2, b: -pm.d / 2, t: pm.d / 2 });
    else if (pm.k === 'path') {
      var pad = pm.stroke ? pm.pen.w / 2 : 0;
      for (var si = 0; si < pm.subs.length; si++) for (var ci = 0; ci < pm.subs[si].pcs.length; ci++) {
        var pc = pm.subs[si].pcs[ci];
        if (pc.L) box(Math.min(pc.x0, pc.x1), Math.min(pc.y0, pc.y1), Math.max(pc.x0, pc.x1), Math.max(pc.y0, pc.y1), pad);
        else { var ab = arcBox(pc.sw >= 0 ? pc : { cx: pc.cx, cy: pc.cy, r: pc.r, a0: pc.a0 + pc.sw, sw: -pc.sw }); box(ab[0], ab[1], ab[2], ab[3], pad); }
      }
    }
  }
  var labs = labelItems(doc);
  for (i = 0; i < labs.length; i++) {
    var it = labs[i], sz = (measure || estimateLabel)(it.tex, it.fs);
    var bx = labelBox(it, sz.w, sz.h), fuzz = 0.1 * it.fs * TEXPT + 0.3;
    items.push({ x: it.x, y: it.y, l: bx.cx - bx.w / 2 - fuzz, r: bx.cx + bx.w / 2 + fuzz, b: bx.cy - bx.h / 2 - fuzz, t: bx.cy + bx.h / 2 + fuzz });
  }
  return items;
}

function axesRange(doc) {
  var r = doc.settings.axr;
  if (r && r.length === 4 && r[1] > r[0] && r[3] > r[2]) return r;
  return [-5, 5, -5, 5];
}

// largest scale (bp per unit) at which the items fit a length L along one axis
function fit1(items, key, lo, hi, L) {
  var umin = Infinity, umax = -Infinity, i;
  for (i = 0; i < items.length; i++) { umin = Math.min(umin, items[i][key]); umax = Math.max(umax, items[i][key]); }
  if (!(umax - umin > 1e-9)) return Infinity;
  function over(a) {
    var mx = -Infinity, mn = Infinity;
    for (var j = 0; j < items.length; j++) { mx = Math.max(mx, a * items[j][key] + items[j][hi]); mn = Math.min(mn, a * items[j][key] + items[j][lo]); }
    return mx - mn - L;
  }
  var a0 = 0, a1 = L / (umax - umin);
  if (over(0) >= 0) return 1e-3;
  for (i = 0; i < 48; i++) { var mid = (a0 + a1) / 2; if (over(mid) > 0) a1 = mid; else a0 = mid; }
  return a0;
}

// bp per user unit in the compiled figure, plus its final size
function figureScale(doc, measure) {
  var S = doc.settings, items = extentItems(doc, measure), a;
  if (S.sizeMode === 'unit') a = Math.max(0.01, S.unitCm) * C.BP_PER_CM;
  else {
    var L = Math.max(0.5, S.sizeCm) * C.BP_PER_CM;
    a = Math.min(fit1(items, 'x', 'l', 'r', L), fit1(items, 'y', 'b', 't', L));
    if (!isFinite(a)) a = C.BP_PER_CM;
  }
  var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, ux0 = Infinity, ux1 = -Infinity, uy0 = Infinity, uy1 = -Infinity;
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    x0 = Math.min(x0, a * it.x + it.l); x1 = Math.max(x1, a * it.x + it.r);
    y0 = Math.min(y0, a * it.y + it.b); y1 = Math.max(y1, a * it.y + it.t);
    ux0 = Math.min(ux0, it.x); ux1 = Math.max(ux1, it.x); uy0 = Math.min(uy0, it.y); uy1 = Math.max(uy1, it.y);
  }
  var empty = !items.length;
  return { a: a, wBp: empty ? 0 : x1 - x0, hBp: empty ? 0 : y1 - y0, empty: empty,
    box: empty ? null : [ux0, uy0, ux1, uy1] };
}

/* ---------- plain-language descriptions ---------------------------------------- */

function lowerFirst(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
function nm(doc, id) { var o = C.getObj(doc, id); return o ? (o.name || '?') : '?'; }

function describe(doc, o) {
  var n = function (id) { return nm(doc, id); };
  switch (o.t) {
    case 'pt':
      switch (o.k) {
        case 'free': return 'Point ' + o.name;
        case 'on': return 'Point ' + o.name + ' on ' + lowerFirst(describe(doc, C.getObj(doc, o.h) || {}));
        case 'mid': return 'Point ' + o.name + ', midpoint of ' + n(o.a) + n(o.b);
        case 'int': return 'Point ' + o.name + ', an intersection';
        case 'foot': return 'Point ' + o.name + ', foot of the perpendicular from ' + n(o.p);
        case 'tan': case 'ctan': return 'Point ' + o.name + ', a point of tangency';
        case 'center': return 'Point ' + o.name + ', centre of a circle';
        case 'dist': return 'Point ' + o.name + ', ' + fmt(o.len, 3) + ' from ' + n(o.a);
        case 'refl': case 'reflp': return 'Point ' + o.name + ', reflection of ' + n(o.p);
        case 'rot': return 'Point ' + o.name + ', ' + n(o.p) + ' turned ' + fmt(o.deg, 2) + ' degrees about ' + n(o.q);
        case 'tri': return 'Point ' + o.name + ', ' + ({ I: 'incentre', O: 'circumcentre', G: 'centroid', H: 'orthocentre' })[o.wh] + ' of ' + n(o.a) + n(o.b) + n(o.c);
        case 'bisf': return 'Point ' + o.name + ', where the bisector from ' + n(o.o) + ' meets ' + n(o.a) + n(o.b);
      }
      return 'Point ' + o.name;
    case 'seg':
      switch (o.k) {
        case 'pp': return ((o.t0 || 0) === 0 && (o.t1 === undefined ? 1 : o.t1) === 1 && !o.s0 && !o.s1 ? 'Segment ' : 'Line ') + n(o.a) + n(o.b);
        case 'perp': return 'Perpendicular through ' + n(o.p);
        case 'para': return 'Parallel through ' + n(o.p);
        case 'bis': return 'Bisector of angle ' + n(o.a) + n(o.o) + n(o.b);
        case 'pbis': return 'Perpendicular bisector of ' + n(o.a) + n(o.b);
        case 'tan': return 'Tangent at ' + n(o.p);
      }
      return 'Line';
    case 'circ':
      switch (o.k) {
        case 'cp': return 'Circle, centre ' + n(o.o) + ' through ' + n(o.p);
        case 'cr': return 'Circle, centre ' + n(o.o) + ', radius ' + fmt(o.r, 3);
        case '3p': return 'Circle through ' + n(o.a) + ', ' + n(o.b) + ', ' + n(o.c);
        case 'diam': return 'Circle on diameter ' + n(o.a) + n(o.b);
        case 'comp': return 'Circle, centre ' + n(o.o) + ', radius ' + n(o.a) + n(o.b);
        case 'in': return 'Incircle of ' + n(o.a) + n(o.b) + n(o.c);
        case 'ex': return 'Excircle of ' + n(o.a) + n(o.b) + n(o.c) + ' opposite ' + n(o.a);
        case 'ct': return 'Circle, centre ' + n(o.o) + ', tangent to another object';
        case 'tan3': return 'Circle tangent to three objects';
      }
      return 'Circle';
    case 'arc': return 'Arc from ' + n(o.a) + ' to ' + n(o.b) + ', centre ' + n(o.o);
    case 'poly': return 'Filled region ' + o.pts.map(n).join('');
    case 'ang': return 'Angle ' + n(o.a) + n(o.o) + n(o.b);
    case 'txt': return 'Text';
    case 'fn': return 'Graph of y = ' + o.expr;
  }
  return 'Object';
}

// where the tips of n grouped arrowheads sit along a path of the given length (bp), as fractions
function midArrowTips(o, S, lenBp) {
  var n = Math.max(1, o.arn | 0), w = o.w == null ? S.lw : o.w, out = [];
  if (!(lenBp > 0)) return [0.5];
  var s = Math.min(o.ars || 15 * w, 0.5 * lenBp) / lenBp, gap = 1.1 * s, total = (n - 1) * gap + s;
  if (total > 0.96 && n > 1) { gap = (0.96 - s) / (n - 1); total = 0.96; }      // keep them all on the path
  for (var j = 0; j < n; j++) out.push(0.5 - total / 2 + s + j * gap);
  out.head = s;
  return out;
}

/* ---------- the Asymptote writer -------------------------------------------------- */

function toAsy(doc, opt) {
  opt = opt || {};
  C.evalDoc(doc);
  var S = doc.settings, by = doc._by, prec = S.prec === undefined ? 3 : S.prec;
  var f = function (x) { return fmt(x, prec); };
  var f2 = function (x) { return fmt(x, 2); };
  var names = varNames(doc), usedPts = {}, pens = {}, need = { markers: false, graph: false, right: false };
  var scale = opt.scale || figureScale(doc, opt.measure).a;
  var comments = S.comments !== false;

  function P(id) { usedPts[id] = 1; return names.get(id); }
  function xy(x, y) { return '(' + f(x) + ', ' + f(y) + ')'; }
  // a value typed as sqrt(3), 3/2 or pi/3 goes into the code as typed, for as long as it still holds
  function exact(o, key, v) { var a = o && o.ex && o.ex[key] ? C.numberAsy(o.ex[key], v) : ''; return a || f(v); }
  function xyOf(o, x, y) { return '(' + exact(o, 'x', x) + ', ' + exact(o, 'y', y) + ')'; }

  function colorExpr(hex) {
    hex = String(hex || '#000000').toLowerCase();
    if (NAME_BY_HEX[hex]) return NAME_BY_HEX[hex];
    if (EXTRA_BY_HEX[hex]) { pens[EXTRA_BY_HEX[hex]] = hex; return EXTRA_BY_HEX[hex]; }
    return 'rgb("' + hex.slice(1) + '")';
  }
  function isBlack(hex) { return !hex || String(hex).toLowerCase() === '#000000'; }
  function widthExpr(w) { return w == null || Math.abs(w - S.lw) < 1e-9 ? '' : 'linewidth(' + f2(w) + ')'; }
  function dashExpr(o) {
    if (!o.ds || o.dn > 0) return '';
    var pat = dashPattern(o); if (!pat) return '';
    if (dashIsDefault(o)) return DASH_ASY[o.ds];
    return 'linetype(new real[] {' + pat.map(f2).join(', ') + '})';
  }
  function join(parts) { return parts.filter(function (s) { return s; }).join('+'); }
  function strokePen(o) { return join([isBlack(o.col) ? '' : colorExpr(o.col), widthExpr(o.w), dashExpr(o)]); }
  function markPen(o) { return join([isBlack(o.col) ? '' : colorExpr(o.col), widthExpr(o.w)]); }
  function fillPen(o) {
    var c = colorExpr(tintHex(o.fill, o.ft));
    return o.fo != null && o.fo < 1 ? c + '+opacity(' + f2(o.fo) + ')' : c;
  }
  function labelPen(col, fs) { return join([isBlack(col) ? '' : colorExpr(col), fs && fs !== S.fs ? 'fontsize(' + f2(fs) + 'pt)' : '']); }
  function dirExpr(deg, dist) {
    var d = 'dir(' + fmt(deg, 0) + ')';
    return dist && Math.abs(dist - 1) > 1e-9 ? f2(dist) + '*' + d : d;
  }
  function call(name, args) { return name + '(' + args.filter(function (s) { return s !== '' && s != null; }).join(', ') + ');'; }

  function markerExpr(o) {
    var n = o.tk | 0; if (!n) return '';
    need.markers = true;
    var p = markPen(o), pa = p ? ', p=' + p : '', kind = o.tkt || 'stick';
    if (kind === 'cross') return 'CrossIntervalMarker(1, 4, size=' + f2(S.tick * 0.5) + pa + ')';
    if (kind === 'circle') return 'CircleBarIntervalMarker(1, 0, radius=' + f2(S.tick * 0.4) + pa + ')';
    if (kind === 'tilde') return 'TildeIntervalMarker(1, ' + n + ', size=' + f2(S.tick * 0.35) + pa + ')';
    return 'StickIntervalMarker(1, ' + n + ', size=' + f2(S.tick) + (n > 1 ? ', space=' + f2(S.tickGap) : '') + pa + ')';
  }
  function headArgs(o, extra) {
    var a = [];
    if (o.arh === 'simple') a.push('SimpleHead'); else if (o.arh === 'hook') a.push('HookHead'); else if (o.arh === 'tex') a.push('TeXHead');
    if (o.ars) a.push(f2(o.ars));
    if (extra) a.push(extra);
    return a;
  }
  function arrowExpr(o) {
    if (!o.ar || (o.ar === 'mid' && (o.arn | 0) > 1)) return '';
    var base = { end: 'Arrow', start: 'BeginArrow', both: 'Arrows', mid: 'MidArrow' }[o.ar]; if (!base) return '';
    var a = headArgs(o);
    return a.length ? base + '(' + a.join(', ') + ')' : base;
  }

  // every statement remembers which object wrote it, so the editor can link code and drawing
  var curId = null;
  function bucket() { return { items: [], push: function (s) { this.items.push({ s: s, id: curId }); } }; }
  var fills = bucket(), angles = bucket(), strokes = bucket(), dots = bucket(), texts = bucket(), fnDefs = [], fnCount = 0;

  function circlePath(o, g) {
    if (o.k === 'cp') return 'circle(' + P(o.o) + ', abs(' + P(o.p) + '-' + P(o.o) + '))';
    if (o.k === 'cr') return 'circle(' + P(o.o) + ', ' + exact(o, 'r', g.r) + ')';
    if (o.k === 'ct') return 'circle(' + P(o.o) + ', ' + f(g.r) + ')';
    if (o.k === 'comp') return 'circle(' + P(o.o) + ', abs(' + P(o.a) + '-' + P(o.b) + '))';
    var ctr = null;
    for (var i = 0; i < doc.objs.length; i++) { var q = doc.objs[i]; if (q.t === 'pt' && q.k === 'center' && q.c === o.id) { ctr = P(q.id); break; } }
    return 'circle(' + (ctr || xy(g.cx, g.cy)) + ', ' + f(g.r) + ')';
  }
  function circleCentre(o, g) {
    if (o.k === 'cp' || o.k === 'cr' || o.k === 'ct' || o.k === 'comp') return P(o.o);
    for (var i = 0; i < doc.objs.length; i++) { var q = doc.objs[i]; if (q.t === 'pt' && q.k === 'center' && q.c === o.id) return P(q.id); }
    return xy(g.cx, g.cy);
  }
  function note(text) { return comments && text ? '  // ' + text : ''; }

  function emitSeg(o, g) {
    var isPP = o.k === 'pp', A, B, e0, e1, path;
    if (isPP) {
      A = P(o.a); B = P(o.b);
      e0 = Math.abs(g.t0) < 1e-9 ? A : 'interp(' + A + ', ' + B + ', ' + f(g.t0) + ')';
      e1 = Math.abs(g.t1 - 1) < 1e-9 ? B : 'interp(' + A + ', ' + B + ', ' + f(g.t1) + ')';
    } else { e0 = xy(g.x0, g.y0); e1 = xy(g.x1, g.y1); }
    path = e0 + '--' + e1;
    var pen = strokePen(o), mk = markerExpr(o), tau = o.tkp == null ? 0.5 : o.tkp;
    var plain = isPP ? (e0 === A && e1 === B) : true;
    var inlineMark = mk && plain && Math.abs(tau - 0.5) < 1e-9 && !(o.dn > 0);
    var lenBp = hyp(g.x1 - g.x0, g.y1 - g.y0) * scale;
    var cm = note(isPP ? '' : lowerFirst(describe(doc, o)));
    if (o.dn > 0 && o.ds) {
      // an exact number of dashes or dots: written out as a loop, so it holds at any figure size
      var n = o.dn | 0, mp = markPen(o), U = e0, Vv = e1, pre = '';
      if (e0.length > 3 || e1.length > 3) { pre = 'pair u_ = ' + e0 + ', v_ = ' + e1 + '; '; U = 'u_'; Vv = 'v_'; }
      var body = [], ends = U + ', ' + Vv;
      if (o.ds === 'dotted') {
        body.push('for (int i = 0; i < ' + n + '; ++i) dot(interp(' + ends + ', i/' + Math.max(1, n - 1) + '), ' +
          join([isBlack(o.col) ? '' : colorExpr(o.col), 'linewidth(' + f2(o.w == null ? S.lw : o.w) + ')']) + ');');
      } else {
        var duty = dashDuty(o), K = f(n - 1 + duty);
        body.push('for (int i = 0; i < ' + n + '; ++i) ' + call('draw', ['interp(' + ends + ', i/' + K + ')--interp(' + ends + ', (i+' + f(duty) + ')/' + K + ')', mp]));
      }
      var hd = headArgs(o), hds = hd.length ? '(' + hd.join(', ') + ')' : '';
      if (o.ar === 'end' || o.ar === 'both') body.push(call('draw', ['interp(' + ends + ', 0.97)--' + Vv, mp, 'Arrow' + hds]));
      if (o.ar === 'start' || o.ar === 'both') body.push(call('draw', [U + '--interp(' + ends + ', 0.03)', mp, 'BeginArrow' + hds]));
      if (o.ar === 'mid' && (o.arn | 0) <= 1) body.push(call('draw', ['interp(' + ends + ', 0.47)--interp(' + ends + ', 0.53)', mp, 'MidArrow' + hds]));
      if (pre) strokes.push('{ ' + pre + body.join(' ') + ' }' + cm);
      else { body[0] += cm; for (var bi = 0; bi < body.length; bi++) strokes.push(body[bi]); }
    } else {
      strokes.push(call('draw', [path, pen, arrowExpr(o), inlineMark ? mk : '']) + cm);
    }
    if (o.ar === 'mid' && (o.arn | 0) > 1) {
      var tips = midArrowTips(o, S, lenBp), hx = headArgs(o), hxs = hx.length ? '(' + hx.join(', ') + ')' : '';
      for (var j = 0; j < tips.length; j++) {
        // on a dashed line each head rides on its own short stub, so the dashes are not painted over
        if (o.ds) strokes.push(call('draw', ['interp(' + e0 + ', ' + e1 + ', ' + f(Math.max(0, tips[j] - 2 * tips.head)) + ')--interp(' + e0 + ', ' + e1 + ', ' + f(tips[j]) + ')', markPen(o), 'Arrow' + hxs]));
        else strokes.push(call('draw', [path, markPen(o), 'Arrow(' + headArgs(o, 'Relative(' + f(tips[j]) + ')').join(', ') + ')']));
      }
    }
    if (mk && !inlineMark) {
      var base = isPP ? [A, B] : [e0, e1], mpath;
      if (Math.abs(tau - 0.5) < 1e-9) mpath = base[0] + '--' + base[1];
      else mpath = 'interp(' + base[0] + ', ' + base[1] + ', ' + f(tau - 0.02) + ')--interp(' + base[0] + ', ' + base[1] + ', ' + f(tau + 0.02) + ')';
      strokes.push(call('draw', [mpath, 'invisible', mk]));
    }
  }
  function dashDuty(o) {
    var pat = dashPattern(o) || [8, 8];
    var on = pat[0], off = pat[1];
    return on + off > 0 ? Math.max(0.05, Math.min(0.95, on / (on + off))) : 0.5;
  }

  function emitCirc(o, g) {
    if (o.fill) fills.push(call('fill', [circlePath(o, g), fillPen(o)]));
    if (o.nostroke) return;
    var cm = note(o.k === 'cp' || o.k === 'cr' || o.k === 'comp' ? '' : lowerFirst(describe(doc, o)));
    if (o.dn > 0 && o.ds) {
      var n = o.dn | 0, c = circleCentre(o, g), r = o.k === 'cp' ? 'abs(' + P(o.p) + '-' + P(o.o) + ')' : o.k === 'comp' ? 'abs(' + P(o.a) + '-' + P(o.b) + ')' : o.k === 'cr' ? exact(o, 'r', g.r) : f(g.r);
      if (o.ds === 'dotted') {
        strokes.push('for (int i = 0; i < ' + n + '; ++i) dot(' + c + ' + ' + r + '*dir(360*i/' + n + '), ' +
          join([isBlack(o.col) ? '' : colorExpr(o.col), 'linewidth(' + f2(o.w == null ? S.lw : o.w) + ')']) + ');' + cm);
      } else {
        strokes.push('for (int i = 0; i < ' + n + '; ++i) ' + call('draw', ['arc(' + c + ', ' + r + ', 360*i/' + n + ', 360*(i+' + f(dashDuty(o)) + ')/' + n + ')', markPen(o)]) + cm);
      }
    } else strokes.push(call('draw', [circlePath(o, g), strokePen(o)]) + cm);
  }

  function emitArc(o, g) {
    var path = 'arc(' + P(o.o) + ', ' + P(o.a) + ', ' + P(o.b) + ')', mk = markerExpr(o);
    if (o.dn > 0 && o.ds) {
      var n = o.dn | 0, a0 = g.a0 * 180 / PI, sw = g.sw * 180 / PI, r = 'abs(' + P(o.a) + '-' + P(o.o) + ')';
      if (o.ds === 'dotted') {
        strokes.push('for (int i = 0; i < ' + n + '; ++i) dot(' + P(o.o) + ' + ' + r + '*dir(' + f(a0) + ' + ' + f(sw) + '*i/' + Math.max(1, n - 1) + '), ' +
          join([isBlack(o.col) ? '' : colorExpr(o.col), 'linewidth(' + f2(o.w == null ? S.lw : o.w) + ')']) + ');');
      } else {
        var duty = dashDuty(o), K = f(n - 1 + duty);
        strokes.push('for (int i = 0; i < ' + n + '; ++i) ' + call('draw', ['arc(' + P(o.o) + ', ' + r + ', ' + f(a0) + ' + ' + f(sw) + '*i/' + K + ', ' + f(a0) + ' + ' + f(sw) + '*(i+' + f(duty) + ')/' + K + ')', markPen(o)]));
      }
      if (mk) strokes.push(call('draw', [path, 'invisible', mk]));
    } else strokes.push(call('draw', [path, strokePen(o), arrowExpr(o), mk]));
  }

  function emitAng(o, g) {
    var m = angleMetrics(o, S), pen = markPen(o), A = P(g.first), O = P(o.o), B = P(g.second);
    var square = o.rt === 'on' || (o.rt !== 'off' && g.right);
    if (square) {
      need.right = true;
      var a = [A, O, B, f2(m.side)];
      if (pen || o.fill) a.push(pen || 'currentpen');
      if (o.fill) a.push(fillPen(o));
      angles.push(call('rightangle', a));
      return;   // a label on a right angle is written with the other labels
    }
    need.markers = true;
    var args = [], tex = angLabelText(o, g);
    if (tex) args.push(asyString(tex));
    if (m.n > 1) args.push('n=' + m.n);
    args.push('radius=' + f2(m.r), A, O, B);
    if (pen) args.push(pen);
    if (o.fill) args.push('filltype=Fill(' + fillPen(o) + ')');
    if (o.tk) args.push('marker=StickIntervalMarker(1, ' + (o.tk | 0) + ', size=' + f2(S.tick * 0.75) + ((o.tk | 0) > 1 ? ', space=' + f2(S.tickGap) : '') + (pen ? ', p=' + pen : '') + ')');
    angles.push(call('markangle', args));
  }

  function emitPoint(o, g) {
    var showDot = o.ps !== 'none', lab = o.sl ? pointTex(o) : '';
    if (!showDot && !lab) return;
    var v = P(o.id), col = isBlack(o.col) ? '' : colorExpr(o.col);
    var open = o.ps === 'open' ? 'UnFill' : '';
    // a hollow dot takes its size from dotfactor, so a custom size is set around the call
    var wrap = open && o.sz != null ? ['dotfactor = ' + fmt(o.sz / S.lw, 3) + '; ', ' dotfactor = ' + fmt(S.dot / S.lw, 3) + ';'] : ['', ''];
    var dpen = join([col, o.sz != null && !open ? 'linewidth(' + f2(o.sz) + ')' : '']);
    var dirx = lab ? dirExpr(o.ld == null ? autoDir(doc, o) : o.ld, o.ldist || 1) : '';
    if (showDot && lab && pointCombined(o)) dots.push(wrap[0] + call('dot', [asyString(lab), v, dirx, dpen, open]) + wrap[1]);
    else {
      if (showDot) dots.push(wrap[0] + call('dot', [v, dpen, open]) + wrap[1]);
      if (lab) dots.push(call('label', [asyString(lab), v, dirx, labelPen(o.lcol || o.col)]));
    }
  }

  function pointNote(o) {
    switch (o.k) {
      case 'mid': return 'midpoint of ' + nm(doc, o.a) + nm(doc, o.b);
      case 'int': return 'intersection';
      case 'foot': return 'foot of the perpendicular from ' + nm(doc, o.p);
      case 'tan': case 'ctan': return 'point of tangency';
      case 'center': return 'centre';
      case 'tri': return ({ I: 'incentre', O: 'circumcentre', G: 'centroid', H: 'orthocentre' })[o.wh] + ' of ' + nm(doc, o.a) + nm(doc, o.b) + nm(doc, o.c);
      case 'refl': case 'reflp': return 'reflection of ' + nm(doc, o.p);
      case 'rot': return nm(doc, o.p) + ' turned ' + fmt(o.deg, 2) + ' degrees about ' + nm(doc, o.q);
      case 'bisf': return 'foot of the bisector from ' + nm(doc, o.o);
      case 'dist': return fmt(o.len, 3) + ' from ' + nm(doc, o.a);
    }
    return '';
  }

  var i, o, g, ordered = doc.objs.slice().sort(function (p, q) { return (p.z || 0) - (q.z || 0); });
  for (i = 0; i < ordered.length; i++) {
    o = ordered[i]; g = o._g;
    if (!g || !g.ok || o.hide) continue;
    curId = o.id;
    switch (o.t) {
      case 'poly': if (o.fill) fills.push(call('fill', [o.pts.map(P).join('--') + '--cycle', fillPen(o)])); break;
      case 'circ': emitCirc(o, g); break;
      case 'seg': emitSeg(o, g); break;
      case 'arc': emitArc(o, g); break;
      case 'ang': emitAng(o, g); break;
      case 'fn':
        need.graph = true; fnCount++;
        fnDefs.push('real f' + fnCount + '(real x) { return ' + C.treeToAsy(g.tree, 0) + '; }');
        strokes.push(call('draw', ['graph(f' + fnCount + ', ' + (o.x0 <= o.x1 ? exact(o, 'x0', g.x0) : f(g.x0)) + ', ' + (o.x0 <= o.x1 ? exact(o, 'x1', g.x1) : f(g.x1)) + ')', strokePen(o)]));
        break;
    }
  }
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i]; g = o._g;
    if (!g || !g.ok || o.hide) continue;
    curId = o.id;
    if (o.t === 'pt') emitPoint(o, g);
  }
  var labs = labelItems(doc);
  for (i = 0; i < labs.length; i++) {
    var it = labs[i];
    curId = it.id;
    if (it.kind === 'seg') {
      o = by.get(it.id);
      var pos;
      if (o.t === 'seg' && o.k === 'pp') {
        var tau = o.lbp == null ? 0.5 : o.lbp;
        pos = Math.abs(tau - 0.5) < 1e-9 ? '(' + P(o.a) + '+' + P(o.b) + ')/2' : 'interp(' + P(o.a) + ', ' + P(o.b) + ', ' + f(tau) + ')';
      } else pos = xy(it.x, it.y);
      texts.push(call('label', [asyString(it.tex), pos, it.dir == null ? '' : dirExpr(it.dir, it.dist), labelPen(it.col), it.unfill ? 'UnFill' : '']));
    } else if (it.kind === 'txt') {
      texts.push(call('label', [asyString(it.tex), xyOf(by.get(it.id), it.x, it.y), it.dir == null ? '' : dirExpr(it.dir, 1), labelPen(it.col, it.fs), it.unfill ? 'UnFill' : '']));
    } else if (it.kind === 'ang' && it.square) {
      // push the label past the corner of the square mark
      var margin = 0.28 * it.fs * TEXPT + 0.5 * it.lw;
      texts.push(call('label', [asyString(it.tex), P(by.get(it.id).o), dirExpr(it.dir, it.dist + hyp(it.ox, it.oy) / margin), labelPen(it.col)]));
    }
  }

  // ---- assemble
  var L = [], Lid = [], k;
  curId = null;
  if (need.markers) L.push('import markers;');
  if (need.graph || S.axes) L.push('import graph;');
  var fl = fontLines(S);
  for (i = 0; i < fl.length; i++) L.push(fl[i]);
  if (S.sizeMode === 'unit') L.push('unitsize(' + f2(S.unitCm) + 'cm);'); else L.push('size(' + f2(S.sizeCm) + 'cm);');
  var dp = join([Math.abs(S.lw - 0.5) > 1e-9 ? 'linewidth(' + f2(S.lw) + ')' : '', Math.abs(S.fs - 12) > 1e-9 ? 'fontsize(' + f2(S.fs) + 'pt)' : '']);
  if (dp) L.push('defaultpen(' + dp + ');');
  var df = S.dot / S.lw;
  if (Math.abs(df - 6) > 1e-6) L.push('dotfactor = ' + fmt(df, 3) + ';');
  for (k in pens) L.push('pen ' + k + ' = rgb("' + pens[k].slice(1) + '");');
  if (need.right) {
    L.push('');
    if (comments) L.push('// right-angle mark at O with side s (in bp)');
    L.push('void rightangle(pair A, pair O, pair B, real s=' + f2(0.6 * S.angR) + ', pen p=currentpen, pen fillpen=nullpen) {');
    L.push('  pair u = s*unit(A-O), v = s*unit(B-O);');
    L.push('  frame f;');
    L.push('  if (fillpen != nullpen) fill(f, (0,0)--u--u+v--v--cycle, fillpen);');
    L.push('  draw(f, u--u+v--v, p);');
    L.push('  add(f, O);');
    L.push('}');
  }
  for (i = 0; i < fnDefs.length; i++) L.push(fnDefs[i]);

  var decl = [], exLen = {};
  // a point set at an exact length from another is written from that point, which must then be declared too
  for (i = doc.objs.length - 1; i >= 0; i--) {
    o = doc.objs[i];
    if (o.t !== 'pt' || o.k !== 'dist' || !usedPts[o.id] || !o._g || !o._g.ok || !o.ex || !o.ex.len) continue;
    var la = C.numberAsy(o.ex.len, o.len), base = by.get(o.a);
    if (la && base && base._g && base._g.ok) { exLen[o.id] = la; usedPts[o.a] = 1; }
  }
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i];
    if (o.t !== 'pt' || !usedPts[o.id] || !o._g || !o._g.ok) continue;
    var where = o.k === 'free' ? xyOf(o, o._g.x, o._g.y)
      : exLen[o.id] ? names.get(o.a) + ' + ' + (/[-+ ]/.test(exLen[o.id]) ? '(' + exLen[o.id] + ')' : exLen[o.id]) + '*dir(' + f(o.ang * 180 / PI) + ')'
      : xy(o._g.x, o._g.y);
    decl.push({ s: 'pair ' + names.get(o.id) + ' = ' + where + ';' + note(pointNote(o)), id: o.id });
  }
  function section(title, lines) {
    if (lines.items) lines = lines.items;
    if (!lines.length) return;
    L.push('');
    if (comments) L.push('// ' + title);
    for (var j = 0; j < lines.length; j++) {
      var ln = lines[j];
      if (typeof ln === 'string') L.push(ln);
      else { Lid[L.length] = ln.id; L.push(ln.s); }
    }
  }
  section('points', decl);
  if (S.axes) {
    var ar = axesRange(doc);
    section('axes', [
      'xaxis("$x$", ' + f(ar[0]) + ', ' + f(ar[1]) + ', Ticks(NoZero, Step=1, Size=2), Arrow(5));',
      'yaxis("$y$", ' + f(ar[2]) + ', ' + f(ar[3]) + ', Ticks(NoZero, Step=1, Size=2), Arrow(5));'
    ]);
  }
  section('fills', fills);
  section('angle marks', angles);
  section('lines and circles', strokes);
  section('points and names', dots);
  section('labels', texts);
  var extra = String(S.extra || '').replace(/\s+$/, ''), extraAt = -1, extraLen = 0;
  if (extra) { section('your own code (kept as written)', []); L.push(''); if (comments) L.push('// your own code (kept as written)'); extraAt = L.length; extraLen = extra.split('\n').length; L = L.concat(extra.split('\n')); }

  var head = S.format === 'latex' ? ['\\begin{center}', '\\begin{asy}'] : S.format === 'aops' ? ['[asy]'] : [];
  var tail = S.format === 'latex' ? ['\\end{asy}', '\\end{center}'] : S.format === 'aops' ? ['[/asy]'] : [];
  if (opt.map) {
    opt.map.length = 0;
    for (i = 0; i < L.length; i++) opt.map[i + head.length] = Lid[i] === undefined ? null : Lid[i];
    // extra: [first line, number of lines] of the hand-written part; wrap: lines of the LaTeX or forum wrapper
    opt.map.extra = extraAt < 0 ? null : [extraAt + head.length, extraLen];
    opt.map.head = head.length; opt.map.tail = tail.length;
  }
  return head.concat(L, tail).join('\n') + '\n';
}

C.ASY_COLORS = ASY_COLORS; C.EXTRA_COLORS = EXTRA_COLORS; C.HEX_BY_NAME = HEX_BY_NAME;
C.hexRgb = hexRgb; C.rgbHex = rgbHex; C.tintHex = tintHex; C.colorLabel = colorLabel;
C.FONTS = FONTS; C.fontById = fontById; C.fmt = fmt; C.texLabel = texLabel; C.pointTex = pointTex; C.uniTex = uniTex;
C.varNames = varNames; C.varFromName = varFromName; C.dashPattern = dashPattern; C.adjustDash = adjustDash; C.autoDir = autoDir;
C.labelItems = labelItems; C.labelBox = labelBox; C.estimateLabel = estimateLabel; C.angleMetrics = angleMetrics;
C.pointCombined = pointCombined; C.midArrowTips = midArrowTips; C.figureScale = figureScale; C.axesRange = axesRange; C.describe = describe; C.toAsy = toAsy;
})(AsyCore);

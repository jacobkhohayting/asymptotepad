/* ============================================================================
   AsyPad interface, part 3b: the maths keys.
   A small pad of roots, fractions, powers, Greek letters and geometry signs. It opens
   under whichever label or number box has the cursor and types into that box.
   ========================================================================== */

// Each key: [how it looks (TeX), plain stand-in, its name, what it types].
// What it types is a string, or [before, after] / [before, between, after] put round the selection.
var KEYSETS = {
  tex: { cols: 9, keys: [
    ['\\sqrt{\\square}', '√', 'Square root', ['\\sqrt{', '}']],
    ['\\sqrt[3]{\\square}', '∛', 'Cube root', ['\\sqrt[3]{', '}']],
    ['\\frac{\\square}{\\square}', 'a/b', 'Fraction', ['\\frac{', '}{', '}']],
    ['\\square^2', 'x²', 'Squared', '^2'],
    ['\\square^{\\square}', 'xⁿ', 'Power', ['^{', '}']],
    ['\\square_{\\square}', 'xₙ', 'Subscript, as in P₁', ['_{', '}']],
    ['\\square^\\circ', '°', 'Degrees', '^\\circ'],
    ["\\square'", '′', 'Prime, as in A′', "'"],
    ['|\\square|', '|x|', 'Bars, for a length or absolute value', ['|', '|']],

    ['\\cdot', '·', 'Times dot', '\\cdot'],
    ['\\times', '×', 'Times', '\\times'],
    ['\\div', '÷', 'Divided by', '\\div'],
    ['\\pm', '±', 'Plus or minus', '\\pm'],
    ['\\le', '≤', 'Less than or equal', '\\le'],
    ['\\ge', '≥', 'Greater than or equal', '\\ge'],
    ['\\ne', '≠', 'Not equal', '\\ne'],
    ['\\approx', '≈', 'About equal', '\\approx'],
    ['\\infty', '∞', 'Infinity', '\\infty'],

    ['\\angle', '∠', 'Angle', '\\angle'],
    ['\\triangle', '△', 'Triangle', '\\triangle'],
    ['\\parallel', '∥', 'Parallel', '\\parallel'],
    ['\\perp', '⊥', 'Perpendicular', '\\perp'],
    ['\\cong', '≅', 'Congruent', '\\cong'],
    ['\\sim', '∼', 'Similar', '\\sim'],
    ['\\overline{AB}', 'bar', 'Bar over, for a segment', ['\\overline{', '}']],
    ['\\widehat{AB}', 'hat', 'Hat over, for an arc or angle', ['\\widehat{', '}']],
    ['\\overrightarrow{AB}', 'vec', 'Arrow over, for a ray or vector', ['\\overrightarrow{', '}']],

    ['\\alpha', 'α', 'alpha', '\\alpha'], ['\\beta', 'β', 'beta', '\\beta'], ['\\gamma', 'γ', 'gamma', '\\gamma'],
    ['\\delta', 'δ', 'delta', '\\delta'], ['\\theta', 'θ', 'theta', '\\theta'], ['\\lambda', 'λ', 'lambda', '\\lambda'],
    ['\\mu', 'μ', 'mu', '\\mu'], ['\\pi', 'π', 'pi', '\\pi'], ['\\phi', 'ϕ', 'phi', '\\phi'],

    ['\\omega', 'ω', 'omega', '\\omega'], ['\\rho', 'ρ', 'rho', '\\rho'], ['\\sigma', 'σ', 'sigma', '\\sigma'],
    ['\\tau', 'τ', 'tau', '\\tau'], ['\\varepsilon', 'ε', 'epsilon', '\\varepsilon'], ['\\Delta', 'Δ', 'Capital delta', '\\Delta'],
    ['\\Omega', 'Ω', 'Capital omega', '\\Omega'], ['\\ell', 'ℓ', 'Script l', '\\ell'],
    ['\\$\\square\\$', '$ $', 'Maths inside a sentence: puts $ signs round the selected part', ['$', '$']]
  ] },
  num: { cols: 9, keys: [
    ['\\sqrt{\\square}', '√', 'Square root', ['sqrt(', ')']],
    ['\\pi', 'π', 'Pi', 'pi'],
    ['\\square^2', 'x²', 'Squared', '^2'],
    ['(', '(', 'Open bracket', '('], [')', ')', 'Close bracket', ')'],
    ['+', '+', 'Plus', '+'], ['-', '−', 'Minus', '-'], ['\\times', '×', 'Times', '*'], ['\\div', '÷', 'Divided by', '/']
  ] },
  fn: { cols: 9, keys: [
    ['x', 'x', 'x', 'x'],
    ['\\square^2', 'x²', 'Squared', '^2'],
    ['\\square^{\\square}', 'xⁿ', 'Power', ['^(', ')']],
    ['\\sqrt{\\square}', '√', 'Square root', ['sqrt(', ')']],
    ['|\\square|', '|x|', 'Absolute value', ['abs(', ')']],
    ['\\pi', 'π', 'Pi', 'pi'],
    ['e', 'e', 'The number e', 'e'],
    ['(', '(', 'Open bracket', '('], [')', ')', 'Close bracket', ')'],
    ['\\sin', 'sin', 'Sine', ['sin(', ')']], ['\\cos', 'cos', 'Cosine', ['cos(', ')']], ['\\tan', 'tan', 'Tangent', ['tan(', ')']],
    ['\\ln', 'ln', 'Natural logarithm', ['ln(', ')']], ['e^{\\square}', 'eˣ', 'e to a power', ['exp(', ')']],
    ['+', '+', 'Plus', '+'], ['-', '−', 'Minus', '-'], ['\\times', '×', 'Times', '*'], ['\\div', '÷', 'Divided by', '/']
  ] }
};

var KEYS_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M2.5 13.5l2.4-1.4L8.4 19 12 5h9.5"/><path d="M14.5 11.5l5 6m0-6l-5 6"/></svg>';

var pad = { el: null, keys: null, target: null, mode: '', built: '', timer: 0 };

function initPad() {
  pad.keys = h('div', { class: 'mathpad-keys' });
  pad.el = h('div', { class: 'mathpad', id: 'mathPad', hidden: true, role: 'group', 'aria-label': 'Maths keys' }, [
    pad.keys,
    h('div', { class: 'mathpad-foot' }, [
      h('button', { type: 'button', class: 'mk step', tabindex: '-1', title: 'Move the cursor left', 'aria-label': 'Move the cursor left', text: '←', onclick: function () { stepCaret(-1); } }),
      h('button', { type: 'button', class: 'mk step', tabindex: '-1', title: 'Move the cursor right, out of the brackets', 'aria-label': 'Move the cursor right', text: '→', onclick: function () { stepCaret(1); } }),
      h('span', { class: 'mathpad-tip', title: 'Select part of what you typed, then press a root, fraction or bar key to put it inside.', text: 'Wraps selected text' }),
      h('button', { type: 'button', class: 'mathpad-hide', tabindex: '-1', text: 'Hide keys', onclick: function () { setPadPref(false); } })
    ])
  ]);
  // pressing a key must not take the cursor out of the box being typed in
  pad.el.addEventListener('mousedown', function (e) { e.preventDefault(); });
  document.body.appendChild(pad.el);

  document.addEventListener('focusin', function (e) {
    var t = e.target, mode = t && t.getAttribute ? t.getAttribute('data-keys') : null;
    clearTimeout(pad.timer);
    if (mode && prefs.mathKeys) openPad(t, mode);
    else if (pad.target && !pad.el.contains(t)) closePad();
  });
  document.addEventListener('focusout', function (e) {
    if (e.target !== pad.target) return;
    clearTimeout(pad.timer);
    pad.timer = setTimeout(function () { if (!pad.target || document.activeElement !== pad.target || !pad.target.isConnected) closePad(); }, 180);
  });
  window.addEventListener('resize', placePad);
  document.addEventListener('scroll', placePad, true);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', placePad);
    window.visualViewport.addEventListener('scroll', placePad);
  }
}

function buildPad(mode) {
  var set = KEYSETS[mode] || KEYSETS.tex, k = !!window.katex, key = mode + (k ? '|k' : '|p');
  if (pad.built === key) return;
  pad.built = key;
  pad.keys.textContent = '';
  pad.keys.style.setProperty('--cols', set.cols);
  set.keys.forEach(function (K) {
    var b = h('button', { type: 'button', class: 'mk', tabindex: '-1', title: K[2], 'aria-label': K[2], onclick: function () { typeKey(K[3]); } });
    var face = '';
    if (k) { try { face = window.katex.renderToString(K[0], { throwOnError: true, output: 'html', strict: false }); } catch (e) { face = ''; } }
    if (face) b.innerHTML = face; else b.textContent = K[1];
    pad.keys.appendChild(b);
  });
  pad.el.querySelector('.mathpad-tip').hidden = mode === 'num';
}

function openPad(t, mode) {
  if (!pad.el) return;
  buildPad(mode);
  pad.target = t; pad.mode = mode;
  pad.el.hidden = false;
  placePad();
}
function closePad() {
  clearTimeout(pad.timer);
  if (pad.el) pad.el.hidden = true;
  pad.target = null;
}
// after the panel is rebuilt, or once KaTeX arrives
function refreshPad() {
  if (!pad.target) return;
  if (!pad.target.isConnected) { closePad(); return; }
  buildPad(pad.mode); placePad();
}

// under the box when there is room, otherwise above it; never off the visible screen
function placePad() {
  var t = pad.target, p = pad.el;
  if (!t || !p || p.hidden) return;
  if (!t.isConnected) { closePad(); return; }
  var vv = window.visualViewport;
  var vx = vv ? vv.offsetLeft : 0, vy = vv ? vv.offsetTop : 0, vw = vv ? vv.width : window.innerWidth, vh = vv ? vv.height : window.innerHeight;
  var r = t.getBoundingClientRect(), gap = 5, edge = 6;
  p.style.maxHeight = '';
  var pw = p.offsetWidth, ph = p.offsetHeight;
  var below = vy + vh - edge - (r.bottom + gap), above = (r.top - gap) - (vy + edge);
  var under = below >= ph || below >= above;
  var room = Math.max(under ? below : above, 96);
  if (ph > room) { p.style.maxHeight = room + 'px'; ph = room; }
  var x = Math.max(vx + edge, Math.min(r.left, vx + vw - pw - edge));
  var y = under ? r.bottom + gap : r.top - gap - ph;
  y = Math.max(vy + edge, Math.min(y, vy + vh - ph - edge));
  p.style.left = Math.round(x) + 'px'; p.style.top = Math.round(y) + 'px';
}

function padField() {
  var inp = pad.target;
  if (!inp) return null;
  if (!inp.isConnected) { closePad(); return null; }
  clearTimeout(pad.timer);
  if (document.activeElement !== inp) inp.focus({ preventScroll: true });
  return inp;
}

function typeKey(spec) {
  var inp = padField(); if (!inp) return;
  var v = inp.value, a = inp.selectionStart, b = inp.selectionEnd, txt, caret;
  if (typeof a !== 'number' || typeof b !== 'number') a = b = v.length;
  var sel = v.slice(a, b);
  if (typeof spec === 'string') {
    txt = spec;
    if (/\\[A-Za-z]+$/.test(txt)) txt += ' ';              // so a letter typed next is not read as part of the command
    caret = a + txt.length;
  } else {
    var pre = spec[0], post = spec[spec.length - 1], mid = spec.length === 3 ? spec[1] : '';
    txt = pre + sel + mid + post;
    if (mid) caret = a + pre.length + (sel ? sel.length + mid.length : 0);   // with a top already there, go to the bottom
    else caret = a + (sel ? txt.length : pre.length);
  }
  inp.setRangeText(txt, a, b, 'end');
  inp.setSelectionRange(caret, caret);
  inp.dispatchEvent(new Event('input', { bubbles: true }));
}

function stepCaret(d) {
  var inp = padField(); if (!inp) return;
  var a = inp.selectionStart, b = inp.selectionEnd, n = inp.value.length;
  if (typeof a !== 'number') return;
  var c = a !== b ? (d < 0 ? a : b) : Math.max(0, Math.min(n, a + d));
  inp.setSelectionRange(c, c);
}

function setPadPref(on) {
  prefs.mathKeys = !!on; savePrefs();
  var b = document.querySelectorAll('.keys-btn');
  for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-pressed', on ? 'true' : 'false');
  if (!on) closePad();
}

// the small button beside a box: shows the keys for that box, or puts them away
function keysBtn(inp) {
  return h('button', { type: 'button', class: 'keys-btn', title: 'Maths keys: roots, fractions, powers, Greek letters', 'aria-label': 'Maths keys', 'aria-pressed': prefs.mathKeys ? 'true' : 'false',
    html: KEYS_ICON,
    onmousedown: function (e) { e.preventDefault(); },
    onclick: function () {
      var showing = prefs.mathKeys && pad.target === inp && !pad.el.hidden;
      setPadPref(!showing);
      if (!showing) { inp.focus(); openPad(inp, inp.getAttribute('data-keys') || 'tex'); }
    } });
}

/* ---------- number boxes that take sqrt(3), 2√3, 3/2, pi/3 ------------------------------ */

// what to show: the text that was typed, for as long as it still gives the stored number
function shownNumber(v, src) {
  if (v === '' || v === undefined || v === null) return '';
  if (src && Math.abs(C.evalNumber(src) - v) < 1e-9) return src;
  return C.fmt(+v, 6);
}

// get() -> [number, remembered text]; set(number, text or null) is called on every valid keystroke
function exprInput(id, get, set, opts, done) {
  opts = opts || {};
  var g0 = get();
  var inp = h('input', { type: 'text', id: id, class: 'num', inputmode: 'decimal', 'data-keys': 'num', 'data-key': opts.key || null, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
    value: shownNumber(g0[0], g0[1]), title: 'A number, or something like sqrt(3), 2√3, 3/2, pi/3',
    oninput: function () {
      var t = inp.value.trim(), v = C.evalNumber(t);
      var ok = isFinite(v) && (opts.min === undefined || v >= opts.min) && (opts.max === undefined || v <= opts.max);
      inp.classList.toggle('bad', !ok && t !== '');
      if (ok) set(v, /^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) ? null : t);
    },
    onchange: function () {
      if (inp.classList.contains('bad') || inp.value.trim() === '') { var g = get(); inp.classList.remove('bad'); inp.value = shownNumber(g[0], g[1]); }
      if (done) done();
    },
    onkeydown: function (e) {
      if (e.key === 'Enter') { inp.blur(); return; }
      if ((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || !opts.step) return;
      var v = +get()[0]; if (!isFinite(v)) return;
      v = Math.round((v + (e.key === 'ArrowUp' ? 1 : -1) * opts.step) * 1e6) / 1e6;
      if ((opts.min !== undefined && v < opts.min) || (opts.max !== undefined && v > opts.max)) return;
      e.preventDefault();
      set(v, null); inp.value = C.fmt(v, 6); inp.classList.remove('bad');
    } });
  return inp;
}

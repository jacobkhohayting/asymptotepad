/* ============================================================================
   AsyPad interface, part 5: start-up, saving, menus, keyboard, guide and help.
   ========================================================================== */

var STORE = 'asypad.drawing.v1', PREFS = 'asypad.prefs.v1';
var prefs = { theme: null, grid: true, snap: true, paper: 'theme', tall: false, noteDone: false, mathKeys: true };
var caps = { downloads: null, sample: null, inClaude: false };
var KATEX_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/';

/* ---------- saving in this browser ------------------------------------------ */

var saveTimer = 0;
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 350); }
function stateForSave() { return { doc: JSON.parse(C.serialize(doc)), view: { cx: view.cx, cy: view.cy, z: view.z } }; }
function saveNow() { try { localStorage.setItem(STORE, JSON.stringify(stateForSave())); } catch (e) { /* storage may be unavailable */ } }
function savePrefs() { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* fine */ } }
function loadPrefs() {
  try { var p = JSON.parse(localStorage.getItem(PREFS) || 'null'); if (p) for (var k in prefs) if (k in p) prefs[k] = p[k]; } catch (e) { /* fine */ }
}
function loadState(data) {
  if (!data || !data.doc) return false;
  try {
    doc = C.loadDoc(data.doc);
    if (data.view && isFinite(data.view.z) && data.view.z > 0) { view.cx = +data.view.cx || 0; view.cy = +data.view.cy || 0; view.z = +data.view.z; }
    return true;
  } catch (e) { return false; }
}

/* ---------- files ------------------------------------------------------------- */

function textDialog(title, intro, text) {
  var ta = h('textarea', { class: 'codeish', readonly: true, value: text, 'aria-label': title });
  openDialog(title, [h('p', { text: intro }), ta], [
    h('button', { type: 'button', class: 'btn primary', text: 'Copy', onclick: function () { copyText(text, function (ok) { toast(ok ? 'Copied' : 'Select the text and copy it by hand'); if (!ok) ta.select(); }); } }),
    h('button', { type: 'button', class: 'btn', text: 'Close', onclick: closeDialog })
  ]);
  setTimeout(function () { ta.focus(); ta.select(); }, 30);
}

// Save a text file: a normal download on the open web, the viewer's save prompt inside Claude.
function saveFile(name, text, what) {
  if (caps.downloads) {
    var safe = /\.(txt|json|md)$/.test(name) ? name : name + '.txt';
    caps.downloads.save({ filename: safe, data: text }).then(function () { toast('Saved ' + safe); }, function (err) {
      if (err && err.code === 'declined') return;
      textDialog(what, 'This view cannot save files, so here is the text to copy.', text);
    });
    return;
  }
  if (caps.inClaude) { textDialog(what, 'Copy this text and paste it into a file named ' + name + '.', text); return; }
  try {
    var url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    var a = h('a', { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('Saved ' + name);
  } catch (e) { textDialog(what, 'Copy this text and paste it into a file named ' + name + '.', text); }
}

function openDrawingText(text) {
  try {
    var data = JSON.parse(text), snap = snapshot();
    var next = C.loadDoc(data.doc ? data.doc : data);
    cancelOp(); pushUndo(snap);
    doc = next; ui.sel = [];
    changed(); fitView(); closeDialog();
    toast('Drawing opened', 'Undo', undo);
  } catch (e) { toast('That is not a saved AsyPad drawing.'); }
}

function openDialogForFile() {
  var ta = h('textarea', { class: 'codeish', placeholder: 'or paste the saved text here', 'aria-label': 'Saved drawing text' });
  openDialog('Open a drawing', [
    h('p', { text: 'Choose a file you saved from AsyPad, or paste its text.' }),
    h('div', { class: 'actions' }, [h('button', { type: 'button', class: 'btn', text: 'Choose a file', onclick: function () { el.fileInput.value = ''; el.fileInput.click(); } })]),
    h('div', { class: 'row block' }, [ta])
  ], [
    h('button', { type: 'button', class: 'btn primary', text: 'Open pasted text', onclick: function () { if (ta.value.trim()) openDrawingText(ta.value); } }),
    h('button', { type: 'button', class: 'btn', text: 'Cancel', onclick: closeDialog })
  ]);
}

function newDrawing() {
  cancelOp();
  var snap = snapshot(), settings = doc.settings;
  pushUndo(snap);
  doc = C.newDoc(); doc.settings = settings; ui.sel = [];
  view.cx = 0; view.cy = 0; view.z = 60;
  hideNote();
  setTool('point');
  changed();
  toast('Blank drawing', 'Undo', undo);
}

function loadExample(i) {
  var ex = EXAMPLES[i]; if (!ex) return;
  cancelOp(); pushUndo();
  doc = C.loadDoc(JSON.parse(JSON.stringify(ex.doc))); ui.sel = [];
  setTool('move'); changed(); fitView();
}

/* ---------- dialogs, menus --------------------------------------------------- */

function openDialog(title, body, actions) {
  $('dialogTitle').textContent = title;
  var b = $('dialogBody'), a = $('dialogActions');
  b.textContent = ''; a.textContent = '';
  body.forEach(function (n) { b.appendChild(n); });
  actions.forEach(function (n) { a.appendChild(n); });
  $('dialogOverlay').hidden = false;
}
function closeDialog() { $('dialogOverlay').hidden = true; }

function toggleExamples(force) {
  var m = $('examplesMenu'), btn = $('navExamples'), open = force === undefined ? m.hidden : force;
  if (!open) { m.hidden = true; btn.setAttribute('aria-expanded', 'false'); return; }
  m.textContent = '';
  EXAMPLES.forEach(function (ex, i) {
    m.appendChild(h('button', { type: 'button', onclick: function () { toggleExamples(false); hideNote(); loadExample(i); } }, [h('b', { text: ex.name }), h('span', { text: ex.about })]));
  });
  var r = btn.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 290)) + 'px';
  m.style.top = (r.bottom + 4) + 'px';
  m.hidden = false; btn.setAttribute('aria-expanded', 'true');
}

function showNote() {
  var n = $('canvasNote');
  n.textContent = '';
  n.appendChild(h('span', { text: 'This is an example. Drag any point and watch the code below follow.' }));
  n.appendChild(h('button', { type: 'button', class: 'btn small primary', text: 'Start blank', onclick: newDrawing }));
  n.appendChild(h('button', { type: 'button', class: 'btn small', text: 'Hide', onclick: hideNote }));
  n.hidden = false;
}
function hideNote() { $('canvasNote').hidden = true; if (!prefs.noteDone) { prefs.noteDone = true; savePrefs(); } }

/* ---------- theme and paper ---------------------------------------------------- */

function isDark() {
  var t = document.documentElement.getAttribute('data-theme');
  if (t === 'dark') return true;
  if (t === 'light') return false;
  return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}
function applyPaper() {
  var dark = isDark(), white = ui.paper === 'white';
  el.canvas.classList.toggle('on-white', dark && white);
  el.canvas.classList.toggle('inverted', dark && !white);
  el.btnPaper.hidden = !dark;
  el.btnPaper.textContent = white ? 'Dark paper' : 'White paper';
  el.btnPaper.title = white ? 'Preview on dark paper again' : 'Preview on white paper, exactly as the figure will print';
}
function toggleTheme() {
  var next = isDark() ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  prefs.theme = next; savePrefs(); applyPaper();
}

/* ---------- guide ----------------------------------------------------------------- */

var guideBuilt = false;
function openGuide(section) {
  if (!guideBuilt) {
    var toc = $('guideToc'), body = $('guideContent');
    GUIDE.forEach(function (g) {
      toc.appendChild(h('a', { href: '#guide-' + g.id, text: g.title, onclick: function (e) { e.preventDefault(); var t = $('guide-' + g.id); if (t) body.scrollTop = t.offsetTop - 12; } }));
      body.appendChild(h('section', { id: 'guide-' + g.id, html: '<h2>' + g.title + '</h2>' + g.html }));
    });
    guideBuilt = true;
  }
  $('guideOverlay').hidden = false;
  $('navGuide').setAttribute('aria-current', 'page'); $('navDraw').removeAttribute('aria-current');
  if (section) { var t = $('guide-' + section); if (t) $('guideContent').scrollTop = t.offsetTop - 12; }
  $('guideClose').focus();
}
function closeGuide() { $('guideOverlay').hidden = true; $('navDraw').setAttribute('aria-current', 'page'); $('navGuide').removeAttribute('aria-current'); }

/* ---------- ask how: built-in answers, and Claude when the page runs inside Claude ---- */

var SYN = { colour: 'color', colours: 'color', colors: 'color', coloured: 'color', thicker: 'thick', thickness: 'thick', width: 'thick', linewidth: 'thick', bold: 'thick',
  dashes: 'dash', dashed: 'dash', dotted: 'dot', dots: 'dot', circles: 'circle', lines: 'line', segments: 'segment', points: 'point', labels: 'label', names: 'name',
  naming: 'name', rename: 'name', marks: 'mark', ticks: 'tick', hash: 'tick', equal: 'tick', congruent: 'tick', angles: 'angle', tangents: 'tangent', tangency: 'tangent',
  touching: 'tangent', touch: 'tangent', touches: 'tangent', perpendicular: 'perp', heights: 'altitude', height: 'altitude', altitudes: 'altitude', vertices: 'vertex', vertexes: 'vertex', corners: 'vertex', corner: 'vertex', fonts: 'font', typeface: 'font', bigger: 'size', smaller: 'size',
  larger: 'size', scale: 'size', resize: 'size', shade: 'fill', shaded: 'fill', filled: 'fill', shading: 'fill', region: 'fill', extend: 'cut', extended: 'cut', trim: 'cut',
  shorten: 'cut', longer: 'cut', shorter: 'cut', cutoff: 'cut', arrows: 'arrow', parallel: 'parallel', copy: 'code', export: 'code', latex: 'code', asymptote: 'code', asy: 'code',
  download: 'save', github: 'github', deploy: 'github', host: 'github', pages: 'github', remove: 'delete', erase: 'delete', undo: 'undo', hide: 'hidden', hidden: 'hidden',
  intersection: 'intersect', meet: 'intersect', cross: 'intersect', midpoint: 'mid', middle: 'mid', centre: 'center', incircle: 'incircle', inscribed: 'incircle',
  circumcircle: 'circumcircle', circumscribed: 'circumcircle', radius: 'radius', length: 'length', distance: 'length', measure: 'length', graph: 'graph', function: 'graph',
  plot: 'graph', axes: 'axes', axis: 'axes', grid: 'grid', snap: 'grid', zoom: 'zoom', pan: 'zoom', move: 'move', drag: 'move', select: 'select', polygon: 'polygon',
  triangle: 'polygon', rectangle: 'polygon', square: 'polygon', quadrilateral: 'polygon', text: 'text', write: 'text', rotate: 'rotate', reflect: 'reflect', mirror: 'reflect',
  bisector: 'bisect', bisect: 'bisect', arc: 'arc', semicircle: 'arc', right: 'right', '90': 'right', degrees: 'angle', phone: 'touchscreen', finger: 'touchscreen',
  ipad: 'touchscreen', tablet: 'touchscreen', mobile: 'touchscreen', opacity: 'fill', transparent: 'fill', order: 'layer', front: 'layer', behind: 'layer', back: 'layer' };
var STOP = { a: 1, an: 1, the: 1, i: 1, to: 1, do: 1, how: 1, can: 1, is: 1, it: 1, of: 1, on: 1, in: 1, my: 1, me: 1, if: 1, want: 1, get: 1, make: 1, with: 1, and: 1, or: 1,
  for: 1, that: 1, this: 1, what: 1, there: 1, be: 1, so: 1, then: 1, add: 1, put: 1, draw: 1, have: 1, way: 1, would: 1, like: 1, need: 1, should: 1, you: 1, some: 1, am: 1, x: 1,
  something: 1, anything: 1, thing: 1, things: 1, stuff: 1, about: 1, its: 1, their: 1, them: 1, are: 1, does: 1, by: 1, as: 1, just: 1, please: 1, when: 1, which: 1, one: 1, into: 1, out: 1, up: 1, using: 1, use: 1, exactly: 1, also: 1, show: 1, tell: 1, give: 1, create: 1 };
function words(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(function (w) { return w && !STOP[w]; }).map(function (w) {
    if (SYN[w]) return SYN[w];
    if (w.length > 3 && w.charAt(w.length - 1) === 's' && SYN[w.slice(0, -1)]) return SYN[w.slice(0, -1)];
    return w.length > 4 && w.charAt(w.length - 1) === 's' ? w.slice(0, -1) : w;
  });
}
var kbIndex = null, kbDf = {};
function adjacent(list, a, b) { for (var i = 0; i + 1 < list.length; i++) if (list[i] === a && list[i + 1] === b) return true; return false; }
// Rank the built-in answers: rare words count for more, words in the heading count most, word pairs add a bonus.
function searchHelp(q) {
  if (!kbIndex) {
    kbIndex = HELP.map(function (e) { return { e: e, t: words(e.q), k: words(e.k) }; });
    kbIndex.forEach(function (it) { var seen = {}; it.t.concat(it.k).forEach(function (w) { if (!seen[w]) { seen[w] = 1; kbDf[w] = (kbDf[w] || 0) + 1; } }); });
  }
  function weight(w) { return Math.log(1 + HELP.length / (1 + (kbDf[w] || 0))); }
  var qs = words(q), out = [], total = 0;
  qs.forEach(function (w) { total += weight(w); });
  if (!qs.length) return out;
  kbIndex.forEach(function (it) {
    var score = 0, got = 0;
    qs.forEach(function (w, i) {
      var wt = weight(w), m = it.t.indexOf(w) >= 0 ? 3 : it.k.indexOf(w) >= 0 ? 2 : 0;
      if (!m && w.length >= 5 && it.t.concat(it.k).some(function (x) { return x.length >= 5 && (x.indexOf(w) === 0 || w.indexOf(x) === 0); })) m = 1;
      if (m) { score += m * wt; got += wt; }
      if (i && m) { if (adjacent(it.t, qs[i - 1], w)) score += 3 * wt; else if (adjacent(it.k, qs[i - 1], w)) score += 1.5 * wt; }
    });
    if (score > 0) out.push({ e: it.e, score: score / (1 + 0.06 * it.t.length), cover: got / total });
  });
  out.sort(function (x, y) { return y.score - x.score; });
  return out;
}

function addMsg(cls, nodes) {
  var m = h('div', { class: 'msg ' + cls }, nodes);
  $('chat').appendChild(m);
  $('chat').scrollTop = $('chat').scrollHeight;
  return m;
}
function helpEntryNodes(e) {
  var n = [h('h3', { text: e.q }), h('div', { html: e.a })];
  if (e.tool && TOOLS[e.tool]) n.push(h('button', { type: 'button', class: 'btn small primary', text: 'Pick the ' + TOOLS[e.tool].label + ' tool for me', onclick: function () { closeAsk(); setTool(e.tool); flashTool(e.tool); } }));
  if (e.go === 'figure') n.push(h('button', { type: 'button', class: 'btn small primary', text: 'Show me those settings', onclick: function () { closeAsk(); setTool('move'); setSel([]); showSheet('style'); el.side.classList.remove('flash'); void el.side.offsetWidth; el.side.classList.add('flash'); } }));
  if (e.go === 'guide') n.push(h('button', { type: 'button', class: 'btn small', text: 'Open the guide', onclick: function () { closeAsk(); openGuide(e.sec); } }));
  return n;
}
function flashTool(id) {
  var b = el.rail.querySelector('[data-tool="' + id + '"]');
  if (b) { b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
function alsoLinks(hits, from) {
  var rest = hits.slice(from, from + 3);
  if (!rest.length) return null;
  var box = h('div', { class: 'also' }, ['See also: ']);
  rest.forEach(function (r, i) {
    if (i) box.appendChild(document.createTextNode(', '));
    box.appendChild(h('button', { type: 'button', class: 'plain', text: r.e.q, onclick: function () { addMsg('bot', helpEntryNodes(r.e)); } }));
  });
  return box;
}
function answerLocally(q) {
  var hits = searchHelp(q);
  if (!hits.length || hits[0].cover < 0.4) {
    addMsg('bot', [h('p', { text: 'I do not have a ready answer for that one. These are the things people ask most:' }),
      h('div', { class: 'also' }, HELP.slice(0, 6).map(function (e) { return h('button', { type: 'button', class: 'plain', text: e.q, style: 'display:block;margin:0.15rem 0', onclick: function () { addMsg('bot', helpEntryNodes(e)); } }); })),
      h('button', { type: 'button', class: 'btn small', text: 'Open the guide', onclick: function () { closeAsk(); openGuide(); } })]);
    return;
  }
  addMsg('bot', helpEntryNodes(hits[0].e).concat([alsoLinks(hits, 1)]));
}

var askTurns = [], askBusy = null;
function helpDigest() {
  return HELP.map(function (e) { return '- ' + e.q + ': ' + e.a.replace(/<li>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); }).join('\n');
}
function askClaude(q) {
  var bubble = addMsg('bot', [h('p', { text: 'Thinking…' })]), p = bubble.firstChild;
  var rules = 'You are the built-in helper of AsyPad, a point-and-click geometry sketchpad that writes Asymptote code as the user draws. ' +
    'Answer the question in plain text, in at most six short numbered steps, naming the exact tools and panel controls from the reference below. ' +
    'Tools are in the rail on the left; settings for the selected thing are in the Style panel on the right; settings for the whole figure show there when nothing is selected. ' +
    'If the question is about Asymptote or LaTeX itself, answer it directly and include a short code example. Do not use Markdown formatting.\n\nReference:\n' + helpDigest();
  askTurns.push({ role: 'user', content: q });
  if (askTurns.length > 8) askTurns = askTurns.slice(-8);
  while (askTurns.length && askTurns[0].role !== 'user') askTurns.shift();
  var ctl = new AbortController(); askBusy = ctl;
  caps.sample([{ role: 'user', content: rules }].concat(askTurns), { cache: false, modelTier: 'quick', signal: ctl.signal,
    onText: function (u) { p.textContent = u.text; p.style.whiteSpace = 'pre-wrap'; $('chat').scrollTop = $('chat').scrollHeight; } })
    .then(function (res) {
      p.textContent = res.text; p.style.whiteSpace = 'pre-wrap';
      askTurns.push({ role: 'assistant', content: res.text });
      var hits = searchHelp(q), links = alsoLinks(hits, 0);
      if (links) bubble.appendChild(links);
    }, function (err) {
      askTurns.pop();
      bubble.remove();
      if (err && (err.code === 'not_granted' || err.code === 'sampling_disabled' || err.code === 'not_declared' || err.code === 'capability_disabled')) { caps.sample = null; updateAskMode(); }
      answerLocally(q);
    }).then(function () { askBusy = null; });
}
function ask(q) {
  q = String(q || '').trim(); if (!q) return;
  addMsg('me', [q]);
  if (caps.sample && !askBusy) askClaude(q); else answerLocally(q);
}
function updateAskMode() {
  var p = $('askMode');
  p.textContent = caps.sample ? 'Claude answers' : 'built-in help';
  p.className = 'pill' + (caps.sample ? ' ai' : '');
}
function openAsk() {
  var d = $('askDrawer');
  d.hidden = false;
  if (!$('chat').children.length) {
    addMsg('bot', [h('p', { text: 'Ask how to do something, in your own words. For example: how do I mark two segments as equal?' })]);
    var chips = $('askChips');
    ['dashed circle with 20 dashes', 'tangent to two circles', 'cut a line at a circle', 'change the font', 'put it on GitHub'].forEach(function (c) {
      chips.appendChild(h('button', { type: 'button', text: c, onclick: function () { ask(c); } }));
    });
  }
  $('askInput').focus();
}
function closeAsk() { $('askDrawer').hidden = true; }

/* ---------- keyboard ------------------------------------------------------------------ */

function nudge(dx, dy) {
  var movers = C.freeAncestors(doc, ui.sel); if (!movers.length) return;
  edit(function () { movers.forEach(function (o) { o.x = tidy(o.x + dx); o.y = tidy(o.y + dy); }); });
}
function onKey(e) {
  var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  var mod = e.ctrlKey || e.metaKey, key = e.key;
  if (key === 'Escape') {
    if (!$('dialogOverlay').hidden) closeDialog();
    else if (!$('examplesMenu').hidden) toggleExamples(false);
    else if (!$('guideOverlay').hidden) closeGuide();
    else if (!$('askDrawer').hidden) closeAsk();
    else if (typing) t.blur();
    else if (ui.chooser || ui.picks.length || ui.opSnap) { cancelOp(); updateToolUi(); invalidate(); }
    else if (ui.tool !== 'move') setTool('move');
    else setSel([]);
    return;
  }
  if (typing || !$('dialogOverlay').hidden || !$('guideOverlay').hidden) return;
  if (mod) {
    var k = key.toLowerCase();
    if (k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    else if (k === 'y') { e.preventDefault(); redo(); }
    else if (k === 'a') { e.preventDefault(); setTool('move'); setSel(doc.objs.map(function (o) { return o.id; })); }
    else if (k === 's') { e.preventDefault(); saveDrawing(); }
    else if (k === 'd') { e.preventDefault(); duplicateSelection(); }
    else if (k === 'c' || k === 'x') {                       // leave text the person has highlighted (the code, say) to the browser
      var picked = window.getSelection ? String(window.getSelection()) : '';
      if (ui.sel.length && !picked) { if (k === 'x') e.preventDefault(); copySelection(k === 'x'); }
    }
    else if (k === 'v') { if (ui.clip) { e.preventDefault(); pasteSelection(); } }
    return;
  }
  if (e.altKey) return;
  var step = ui.minor * (e.shiftKey ? 5 : 1);
  switch (key) {
    case 'Delete': case 'Backspace': if (ui.sel.length) { e.preventDefault(); deleteSelection(); } return;
    case 'Enter': if (finishOpen()) e.preventDefault(); return;
    case ' ': if (t === el.canvas || t === document.body) { ui.space = true; e.preventDefault(); } return;
    case 'ArrowLeft': if (ui.sel.length) { e.preventDefault(); nudge(-step, 0); } return;
    case 'ArrowRight': if (ui.sel.length) { e.preventDefault(); nudge(step, 0); } return;
    case 'ArrowUp': if (ui.sel.length) { e.preventDefault(); nudge(0, step); } return;
    case 'ArrowDown': if (ui.sel.length) { e.preventDefault(); nudge(0, -step); } return;
    case '+': case '=': zoomAt(ui.W / 2, ui.H / 2, 1.25); return;
    case '-': case '_': zoomAt(ui.W / 2, ui.H / 2, 0.8); return;
    case '0': fitView(); return;
    case '?': openGuide('keys'); return;
  }
  if (key.length === 1) {
    var lk = key.toLowerCase();
    for (var id in TOOLS) if (TOOLS[id].key === lk) { setTool(id); return; }
  }
}

function saveDrawing() { saveFile('drawing.asypad.json', JSON.stringify(stateForSave()), 'Your drawing'); }

/* ---------- start ----------------------------------------------------------------------- */

function loadKatex() {
  var css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = KATEX_BASE + 'katex.min.css';
  document.head.appendChild(css);
  var js = document.createElement('script');
  js.src = KATEX_BASE + 'katex.min.js'; js.async = true;
  js.onload = function () { forgetMeasures(); invalidate(); refreshPad(); };
  document.head.appendChild(js);
}

function start(hot) {
  ['canvas', 'rail', 'side', 'code', 'codeEdit', 'codeMsg', 'toast', 'toolName', 'toolHint', 'toolOpts', 'btnUndo', 'btnRedo', 'btnPaper', 'tabbar', 'fileInput'].forEach(function (id) { el[id] = $(id); });
  el.grid = $('gridSvg'); el.draw = $('drawSvg'); el.over = $('overSvg'); el.labels = $('labels'); el.readout = $('sizeReadout');

  loadPrefs();
  if (prefs.theme === 'dark' || prefs.theme === 'light') document.documentElement.setAttribute('data-theme', prefs.theme);
  ui.grid = prefs.grid; ui.snap = prefs.snap; ui.paper = prefs.paper;

  buildRail();
  initPad();

  // canvas input
  el.canvas.addEventListener('pointerdown', onDown);
  el.canvas.addEventListener('pointermove', onMove);
  el.canvas.addEventListener('pointerup', onUp);
  el.canvas.addEventListener('pointercancel', onCancel);
  el.canvas.addEventListener('pointerleave', onLeave);
  el.canvas.addEventListener('wheel', onWheel, { passive: false });
  el.canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  el.canvas.addEventListener('dblclick', function (e) {
    if (ui.tool !== 'move') { finishOpen(); return; }
    var p = local(e), hit = hitTest(p.x, p.y); if (!hit) return;
    var o = byId(hit.id); if (!o) return;
    setSel([o.id]); showSheet('style');
    focusField(o.t === 'pt' ? 'name' : o.t === 'fn' ? 'expr' : 'lb');
  });
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', function (e) { if (e.key === ' ') ui.space = false; });
  window.addEventListener('blur', function () { ui.space = false; });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(el.canvas); else window.addEventListener('resize', resize);

  // bars
  $('btnUndo').addEventListener('click', undo);
  $('btnRedo').addEventListener('click', redo);
  $('btnNew').addEventListener('click', newDrawing);
  $('btnOpen').addEventListener('click', openDialogForFile);
  $('btnSave').addEventListener('click', saveDrawing);
  $('btnTheme').addEventListener('click', toggleTheme);
  $('navDraw').addEventListener('click', function () { closeGuide(); closeAsk(); toggleExamples(false); });
  $('navGuide').addEventListener('click', function () { toggleExamples(false); openGuide(); });
  $('navAsk').addEventListener('click', function () { toggleExamples(false); if ($('askDrawer').hidden) openAsk(); else closeAsk(); });
  $('navExamples').addEventListener('click', function (e) { e.stopPropagation(); toggleExamples(); });
  document.addEventListener('click', function (e) { if (!$('examplesMenu').hidden && !e.target.closest('#examplesMenu')) toggleExamples(false); });
  $('guideClose').addEventListener('click', closeGuide);
  $('guideOverlay').addEventListener('click', function (e) { if (e.target === $('guideOverlay')) closeGuide(); });
  $('dialogOverlay').addEventListener('click', function (e) { if (e.target === $('dialogOverlay')) closeDialog(); });
  $('askClose').addEventListener('click', closeAsk);
  $('askForm').addEventListener('submit', function (e) { e.preventDefault(); var i = $('askInput'); ask(i.value); i.value = ''; });
  el.fileInput.addEventListener('change', function () {
    var f = el.fileInput.files && el.fileInput.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () { openDrawingText(String(r.result)); };
    r.readAsText(f);
  });

  // canvas chips
  function chip(id, get, set) {
    var b = $(id);
    b.setAttribute('aria-pressed', get() ? 'true' : 'false');
    b.addEventListener('click', function () { set(!get()); b.setAttribute('aria-pressed', get() ? 'true' : 'false'); savePrefs(); ui.gridKey = ''; invalidate(); });
  }
  chip('btnGrid', function () { return ui.grid; }, function (v) { ui.grid = prefs.grid = v; });
  chip('btnSnap', function () { return ui.snap; }, function (v) { ui.snap = prefs.snap = v; });
  el.btnPaper.addEventListener('click', function () { ui.paper = prefs.paper = ui.paper === 'white' ? 'theme' : 'white'; savePrefs(); applyPaper(); });
  $('btnZoomIn').addEventListener('click', function () { ui.autoFit = false; zoomAt(ui.W / 2, ui.H / 2, 1.3); });
  $('btnZoomOut').addEventListener('click', function () { ui.autoFit = false; zoomAt(ui.W / 2, ui.H / 2, 1 / 1.3); });
  $('btnFit').addEventListener('click', fitView);

  // code panel
  $('btnCopy').addEventListener('click', function () {
    copyText(currentCode(), function (ok) {
      if (ok) { toast('Code copied'); var p = $('livePill'); p.textContent = 'copied'; setTimeout(function () { p.textContent = 'live'; }, 1400); }
      else textDialog('Asymptote code', 'Copying is blocked here. Select the text and copy it by hand.', currentCode());
    });
  });
  $('btnDownload').addEventListener('click', function () { saveFile(doc.settings.format === 'latex' ? 'figure.tex' : doc.settings.format === 'aops' ? 'figure.txt' : 'figure.asy', currentCode(), 'Asymptote code'); });
  $('btnCodeSize').addEventListener('click', function () {
    prefs.tall = !prefs.tall; savePrefs();
    $('codepane').style.removeProperty('--code-h'); prefs.codeH = 0;
    $('codepane').classList.toggle('tall', prefs.tall); $('btnCodeSize').textContent = prefs.tall ? 'Shorter' : 'Taller';
    resize();
  });
  if (prefs.tall) { $('codepane').classList.add('tall'); $('btnCodeSize').textContent = 'Shorter'; }
  // drag the top edge of the code box to resize it
  (function () {
    var grip = $('codeGrip'), pane = $('codepane'), start = null;
    function setH(px) {
      var max = pane.parentNode.clientHeight * 0.85;
      px = Math.round(Math.max(64, Math.min(max, px)));
      pane.classList.remove('tall'); $('btnCodeSize').textContent = 'Taller'; prefs.tall = false;
      pane.style.setProperty('--code-h', px + 'px'); prefs.codeH = px;
      resize();
    }
    if (prefs.codeH > 0 && !prefs.tall) pane.style.setProperty('--code-h', prefs.codeH + 'px');
    grip.addEventListener('pointerdown', function (e) { start = { y: e.clientY, h: pane.offsetHeight }; grip.classList.add('on'); try { grip.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } e.preventDefault(); });
    grip.addEventListener('pointermove', function (e) { if (start) setH(start.h + (start.y - e.clientY)); });
    function end() { if (start) { start = null; grip.classList.remove('on'); savePrefs(); } }
    grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
    grip.addEventListener('dblclick', function () { pane.style.removeProperty('--code-h'); prefs.codeH = 0; savePrefs(); resize(); });
    grip.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setH(pane.offsetHeight + (e.key === 'ArrowUp' ? 24 : -24)); savePrefs(); }
    });
  })();
  var fb = $('formatSeg').querySelectorAll('button');
  function syncFormat() {
    for (var i = 0; i < fb.length; i++) fb[i].setAttribute('aria-pressed', fb[i].getAttribute('data-v') === doc.settings.format ? 'true' : 'false');
    $('btnDownload').textContent = doc.settings.format === 'latex' ? 'Download .tex' : doc.settings.format === 'aops' ? 'Download .txt' : 'Download .asy';
  }
  for (var i = 0; i < fb.length; i++) fb[i].addEventListener('click', function (e) { var v = e.currentTarget.getAttribute('data-v'); edit(function () { doc.settings.format = v; }); syncFormat(); });
  ui.syncFormat = syncFormat;
  wireCodeEditor();

  // phone layout
  el.tabbar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) showSheet(b.getAttribute('data-sheet')); });

  // theme follows the system or the host page unless the button was used
  if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', applyPaper); }
  if (window.MutationObserver) new MutationObserver(applyPaper).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  applyPaper();

  // the drawing: a hot reload, then this browser's last drawing, then an example
  var fresh = false;
  if (!loadState(hot)) {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { saved = null; }
    if (!loadState(saved)) { doc = C.loadDoc(JSON.parse(JSON.stringify(EXAMPLES[0].doc))); fresh = true; }
  }
  C.evalDoc(doc);
  resize();
  setTool('move');
  refreshInspector();
  syncFormat();
  if (fresh) { ui.autoFit = true; fitView(); if (!prefs.noteDone) showNote(); }

  // inside Claude the page can save files and ask Claude; elsewhere these stay off
  if (window.claude && typeof window.claude.use === 'function') {
    caps.inClaude = true;
    try {
      window.claude.use('downloads').then(function (d) { caps.downloads = d || null; }, function () { /* absent */ });
      window.claude.use('sample').then(function (s) { caps.sample = s || null; updateAskMode(); }, function () { /* absent */ });
      if (window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(stateForSave);
    } catch (e) { /* not available in this view */ }
  }

  loadKatex();
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { forgetMeasures(); invalidate(); });
  window.addEventListener('beforeunload', saveNow);
  invalidate();
}

// a small handle for the browser console and for automated tests
window.AsyPad = {
  core: C,
  state: function () { return { doc: doc, view: view, ui: ui }; },
  code: function () { return currentCode(); },
  codeIssues: function () { return codeEdit ? codeEdit.issues : (doc._x ? doc._x.issues : []); },
  open: function (data) { openDrawingText(typeof data === 'string' ? data : JSON.stringify(data)); },
  tool: setTool, select: setSel, fit: fitView
};

(function boot() {
  var hot = window.claude && window.claude.hot;
  function go(data) { try { start(data || {}); } catch (e) { if (window.console) console.error(e); } }
  if (hot && typeof hot.ready === 'function') hot.ready(go); else go(hot && hot.data ? hot.data : {});
})();

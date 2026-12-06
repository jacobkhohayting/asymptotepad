/* ============================================================================
   AsyPad interface, part 3: tool rail, tool options, the style panel, the code.
   ========================================================================== */

function h(tag, props, kids) {
  var e = document.createElement(tag), k;
  if (props) for (k in props) {
    var v = props[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;          // fixed strings from this file only
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = true;
    else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  if (kids !== undefined && kids !== null) (Array.isArray(kids) ? kids : [kids]).forEach(function (c) {
    if (c !== null && c !== undefined && c !== false) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  });
  return e;
}
var uid = 0;
function nextId(p) { return p + (++uid); }

/* ---------- toast, mobile sheets ------------------------------------------- */

var toastTimer = 0;
function toast(msg, actionLabel, action) {
  var t = el.toast;
  t.textContent = '';
  t.appendChild(document.createTextNode(msg));
  if (actionLabel) t.appendChild(h('button', { type: 'button', text: actionLabel, onclick: function () { t.hidden = true; action(); } }));
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.hidden = true; }, actionLabel ? 6000 : 2600);
}

function showSheet(name) {
  if (document.body.getAttribute('data-sheet') === name) return;
  document.body.setAttribute('data-sheet', name || '');
  var b = el.tabbar.querySelectorAll('button');
  for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-pressed', b[i].getAttribute('data-sheet') === (name || '') ? 'true' : 'false');
  setTimeout(resize, 0);
}
function showSheetHint() {
  var b = el.tabbar.querySelector('[data-sheet="style"]');
  if (!b || !b.offsetParent) return;
  b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
}
function focusField(key) {
  setTimeout(function () {
    var f = el.side.querySelector('[data-key="' + key + '"]');
    if (f) { f.focus(); if (f.select) f.select(); }
  }, 30);
}

/* ---------- tool rail and the strip under the bar --------------------------------- */

function buildRail() {
  el.rail.textContent = '';
  RAIL.forEach(function (grp) {
    el.rail.appendChild(h('h2', { text: grp[0] }));
    el.rail.appendChild(h('div', { class: 'tools' }, grp[1].map(function (id) {
      var T = TOOLS[id];
      return h('button', { type: 'button', class: 'tool', 'data-tool': id, title: T.name + (T.key ? '  (' + T.key.toUpperCase() + ')' : ''), 'aria-pressed': 'false',
        html: '<svg viewBox="0 0 24 24" aria-hidden="true">' + T.icon + '</svg><span>' + T.label + '</span>',
        onclick: function () { setTool(id); el.canvas.focus({ preventScroll: true }); } });
    })));
  });
}

var toolOptsKey = '';
var optSrc = {};
function optNum(label, key, step, unit, expr) {
  var id = nextId('opt');
  if (expr) {   // a value that may be typed as sqrt(3), 3/2, pi/3
    var inp = exprInput(id, function () { return [ui.opts[key], optSrc[key]]; }, function (v, src) { ui.opts[key] = v; optSrc[key] = src; }, { step: step, min: expr.min, key: 'opt-' + key });
    return h('span', { class: 'opt' }, [h('label', { for: id, text: label }), inp, keysBtn(inp), unit ? h('span', { text: unit }) : null]);
  }
  return h('label', { for: id }, [label, h('input', { type: 'number', id: id, step: step || 'any', value: ui.opts[key],
    oninput: function (e) { var v = parseFloat(e.target.value); if (isFinite(v)) ui.opts[key] = v; } }), unit || null]);
}
function optSeg(key, options) {
  return h('div', { class: 'seg' }, options.map(function (o) {
    return h('button', { type: 'button', text: o[1], 'aria-pressed': String(ui.opts[key]) === String(o[0]) ? 'true' : 'false',
      onclick: function () { ui.opts[key] = o[0]; toolOptsKey = ''; updateToolUi(); } });
  }));
}
function optCheck(label, key) {
  var id = nextId('opt');
  return h('label', { for: id }, [h('input', { type: 'checkbox', id: id, checked: !!ui.opts[key], onchange: function (e) { ui.opts[key] = e.target.checked; } }), label]);
}

function buildToolOpts() {
  var box = el.toolOpts, T = ui.tool, n = [];
  if (ui.chooser) {
    if (ui.chooser.cands.length && ui.chooser.cands[0].kind === 'line') n.push(h('button', { type: 'button', class: 'btn small', text: 'Keep all', onclick: chooseAll }));
    n.push(h('button', { type: 'button', class: 'btn small primary', text: ui.chooser.made.length ? 'Done' : 'Cancel', onclick: endChooser }));
  } else {
    if (T === 'move') n.push(optCheck('Select several', 'multi'));
    if (T === 'polygon') n.push(optCheck('Fill it', 'polyFill'));
    if (T === 'circle') n.push(optSeg('circMode', [['point', 'Through a point'], ['tangent', 'Touching a line or circle']]));
    if (T === 'circleR') n.push(optNum('Radius', 'radius', 0.5, null, { min: 1e-6 }));
    if (T === 'incircle') { n.push(optSeg('inMode', [['in', 'Incircle'], ['ex', 'Excircle']])); n.push(optCheck('Mark its centre', 'withCentre')); }
    if (T === 'fixedlen') n.push(optNum('Length', 'length', 0.5, null, { min: 1e-6 }));
    if (T === 'rotate') n.push(optNum('Angle', 'angle', 5, '°', {}));
    if (T === 'tricenter') n.push(optSeg('center', [['I', 'Incentre'], ['O', 'Circumcentre'], ['G', 'Centroid'], ['H', 'Orthocentre']]));
    if (T === 'ticks') {
      n.push(optSeg('tickN', [[1, '|'], [2, '||'], [3, '|||']]));
      n.push(optSeg('tickT', [['stick', 'Ticks'], ['cross', 'Cross'], ['circle', 'Ring'], ['tilde', 'Wave']]));
    }
    if (T === 'graph') {
      var fid = nextId('opt'), aid = nextId('opt');
      n.push(h('label', { for: aid, title: 'Draw the x and y axes with number marks' }, [h('input', { type: 'checkbox', id: aid, checked: !!doc.settings.axes,
        onchange: function (e) { edit(function () { doc.settings.axes = e.target.checked; }); } }), 'Axes']));
      var finp = h('input', { type: 'text', id: fid, class: 'tex', 'data-keys': 'fn', 'data-key': 'opt-fn', value: ui.opts.fn, size: 16, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
        oninput: function (e) { ui.opts.fn = e.target.value; }, onkeydown: function (e) { if (e.key === 'Enter') addGraph(); } });
      n.push(h('span', { class: 'opt' }, [h('label', { for: fid, text: 'y =' }), finp, keysBtn(finp)]));
      n.push(optNum('from x =', 'fx0', 1, null, {})); n.push(optNum('to', 'fx1', 1, null, {}));
      n.push(h('button', { type: 'button', class: 'btn small primary', text: 'Add graph', onclick: addGraph }));
    }
    if (ui.picks.length) {
      if (TOOLS[T].open && ui.picks.length >= 3) n.push(h('button', { type: 'button', class: 'btn small primary', text: 'Close shape', onclick: finishOpen }));
      n.push(h('button', { type: 'button', class: 'btn small', text: 'Cancel', onclick: function () { cancelOp(); updateToolUi(); invalidate(); } }));
    }
  }
  box.textContent = '';
  n.forEach(function (x) { box.appendChild(x); });
}

function addGraph() {
  try { C.parseExpr(ui.opts.fn); } catch (e) { toast(e.message); return; }
  if (!(ui.opts.fx1 > ui.opts.fx0)) { toast('The range must go from a smaller x to a larger x.'); return; }
  var id;
  edit(function () { id = C.add(doc, { t: 'fn', expr: ui.opts.fn, x0: +ui.opts.fx0, x1: +ui.opts.fx1 }); });
  setSel([id]);
}

function updateToolUi() {
  var T = TOOLS[ui.tool], b = el.rail.querySelectorAll('.tool'), i;
  for (i = 0; i < b.length; i++) b[i].setAttribute('aria-pressed', b[i].getAttribute('data-tool') === ui.tool ? 'true' : 'false');
  el.toolName.textContent = T.name;
  var alt = (ui.tool === 'circle' && ui.opts.circMode === 'tangent') || (ui.tool === 'incircle' && ui.opts.inMode === 'ex');
  var hints = alt && T.hintsAlt ? T.hintsAlt : T.hints;
  el.toolHint.textContent = ui.chooser ? ui.chooser.note : hints[Math.min(ui.picks.length, hints.length - 1)];
  var key = ui.tool + '|' + (ui.chooser ? 'c' + ui.chooser.cands.length + '/' + ui.chooser.made.length : '') + '|' + Math.min(ui.picks.length, 3);
  if (key !== toolOptsKey) { toolOptsKey = key; buildToolOpts(); }
  el.canvas.classList.toggle('tool-draw', ui.tool !== 'move');
  el.btnUndo.disabled = !undoStack.length && !ui.opSnap;
  el.btnRedo.disabled = !redoStack.length;
}

/* ---------- style panel: small builders ------------------------------------------------ */

function getv(objs, key, dflt) { var v = objs[0][key]; return v === undefined || v === null ? dflt : v; }
function apply(objs, key, value) {
  objs.forEach(function (o) { if (value === undefined || value === null) delete o[key]; else o[key] = value; });
}
// changes while a slider moves or text is typed: one undo step for the whole gesture
function liveSet(fn) {
  if (!ui.liveSnap) ui.liveSnap = snapshot();
  fn();
  C.evalDoc(doc); scheduleSave(); invalidate();
}
function liveEnd() { if (ui.liveSnap) { pushUndo(ui.liveSnap); ui.liveSnap = null; updateToolUi(); } }

function row(label, ctl, forId) {
  return h('div', { class: 'row' }, [h(forId ? 'label' : 'span', { class: 'lab', for: forId || null, text: label }), h('div', { class: 'ctl' }, ctl)]);
}

function slider(label, objs, key, min, max, step, dflt, unit, after) {
  var id = nextId('f'), cur = getv(objs, key, dflt), val = h('span', { class: 'val', text: C.fmt(cur, 2) + (unit || '') });
  var inp = h('input', { type: 'range', id: id, min: min, max: max, step: step, value: cur,
    oninput: function () {
      var v = parseFloat(inp.value);
      liveSet(function () { apply(objs, key, Math.abs(v - dflt) < 1e-9 ? undefined : v); });   // the default is stored as "not set"
      val.textContent = C.fmt(v, 2) + (unit || '');
      if (after) after(v);
    },
    onchange: liveEnd });
  return row(label, [h('div', { class: 'slide' }, [inp, val])], id);
}

function segRow(label, objs, key, options, dflt, after) {
  var cur = getv(objs, key, dflt);
  return row(label, [h('div', { class: 'seg wrap', role: 'group', 'aria-label': label }, options.map(function (o) {
    var b = h('button', { type: 'button', title: o[2] || null, 'aria-label': o[2] || null, 'aria-pressed': String(cur) === String(o[0]) ? 'true' : 'false',
      onclick: function () { edit(function () { apply(objs, key, o[0] === dflt ? undefined : o[0]); if (after) after(o[0]); }); } });
    if (o[1].charAt(0) === '<') b.innerHTML = o[1]; else b.textContent = o[1];
    return b;
  }))]);
}

function textRow(label, objs, key, placeholder, extra) {
  var id = nextId('f'), mode = extra && extra.keys !== undefined ? extra.keys : 'tex';
  var inp = h('input', { type: 'text', id: id, class: 'tex', 'data-key': key, 'data-keys': mode || null, autocapitalize: 'off', value: getv(objs, key, ''), placeholder: placeholder || null, autocomplete: 'off', spellcheck: 'false',
    oninput: function () { var v = inp.value; liveSet(function () { apply(objs, key, v === '' ? undefined : v); if (extra && extra.onset) extra.onset(v); }); },
    onchange: function () {
      var v = inp.value.replace(/\s+$/, '');          // the maths keys leave a space after \pi and the like
      if (v !== inp.value && ui.liveSnap) { inp.value = v; apply(objs, key, v === '' ? undefined : v); if (extra && extra.onset) extra.onset(v); C.evalDoc(doc); scheduleSave(); invalidate(); }
      liveEnd(); if (extra && extra.rebuild) refreshInspector();
    },
    onkeydown: function (e) { if (e.key === 'Enter') inp.blur(); } });
  return row(label, [inp, mode ? keysBtn(inp) : null].concat(extra && extra.after ? extra.after : []), id);
}

function numRow(label, objs, key, dflt, opts) {
  var id = nextId('f'); opts = opts || {};
  if (opts.expr) {   // lengths, radii and coordinates also take sqrt(3), 2√3, 3/2, pi/3
    var ex = exprInput(id, function () { var o = objs[0]; return [getv(objs, key, dflt), o.ex ? o.ex[key] : null]; },
      function (v, src) {
        liveSet(function () {
          objs.forEach(function (o) {
            o[key] = v;
            if (src) { if (!o.ex) o.ex = {}; o.ex[key] = src; }
            else if (o.ex) { delete o.ex[key]; if (!Object.keys(o.ex).length) delete o.ex; }
          });
        });
      }, { step: opts.step, min: opts.min, max: opts.max, key: key }, function () { liveEnd(); if (opts.rebuild) refreshInspector(); });
    return row(label, [ex, keysBtn(ex), opts.unit ? h('span', { class: 'muted small', text: opts.unit }) : null], id);
  }
  var inp = h('input', { type: 'number', id: id, step: opts.step || 'any', min: opts.min, max: opts.max, value: getv(objs, key, dflt), placeholder: opts.placeholder || null,
    oninput: function () {
      var v = parseFloat(inp.value);
      if (opts.clear && (inp.value === '' || v <= 0)) { liveSet(function () { apply(objs, key, undefined); }); return; }
      if (!isFinite(v) || (opts.min !== undefined && v < opts.min)) return;
      liveSet(function () { apply(objs, key, opts.unset && v === dflt ? undefined : v); });
    },
    onchange: function () { liveEnd(); if (opts.rebuild) refreshInspector(); } });
  return row(label, [inp, opts.unit ? h('span', { class: 'muted small', text: opts.unit }) : null], id);
}

function checkRow(label, objs, key, invert) {
  var id = nextId('f'), on = !!getv(objs, key, false);
  if (invert) on = !on;
  return h('label', { class: 'check', for: id }, [h('input', { type: 'checkbox', id: id, checked: on,
    onchange: function (e) { var v = invert ? !e.target.checked : e.target.checked; edit(function () { apply(objs, key, v ? 1 : undefined); }); } }), label]);
}

/* ---------- the balloon palette ------------------------------------------------------------- */

var PAL_MAIN = ['#000000', '#808080', '#ff0000', '#ff8000', '#00bf00', '#008000', '#0000ff', '#0080ff', '#8000ff', '#ff00ff', '#800000', '#008080'];
var PAL_BALLOON = C.EXTRA_COLORS.map(function (c) { return c[1]; });
function balloon(hex, current, pick) {
  return h('button', { type: 'button', class: 'balloon', style: '--b:' + hex, title: C.colorLabel(hex), 'aria-label': C.colorLabel(hex),
    'aria-pressed': current && current.toLowerCase() === hex ? 'true' : 'false', onclick: function () { pick(hex); } });
}
function palette(current, pick, allowNone) {
  var wrap = h('div', null), a = h('div', { class: 'balloons' }), i, noneLabel = typeof allowNone === 'string' ? allowNone : 'none';
  if (allowNone) a.appendChild(h('button', { type: 'button', class: 'balloon none', title: noneLabel, 'aria-label': noneLabel, 'aria-pressed': current ? 'false' : 'true', onclick: function () { pick(null); } }));
  PAL_MAIN.concat(PAL_BALLOON).forEach(function (c) { a.appendChild(balloon(c, current, pick)); });
  ui.recent.forEach(function (c) { if (PAL_MAIN.indexOf(c) < 0 && PAL_BALLOON.indexOf(c) < 0) a.appendChild(balloon(c, current, pick)); });
  wrap.appendChild(a);
  var more = h('div', { class: 'balloons' }), seen = {};
  PAL_MAIN.forEach(function (c) { seen[c] = 1; });
  C.ASY_COLORS.forEach(function (c) { if (!seen[c[1]] && c[1] !== '#ffffff') { seen[c[1]] = 1; more.appendChild(balloon(c[1], current, pick)); } });
  var cid = nextId('f'), known = current && (seen[current.toLowerCase()] || PAL_BALLOON.indexOf(current.toLowerCase()) >= 0);
  var custom = h('input', { type: 'color', id: cid, value: current || '#1d4ed8', 'aria-label': 'Any colour',
    onchange: function () { var c = custom.value.toLowerCase(); if (ui.recent.indexOf(c) < 0) { ui.recent.unshift(c); ui.recent.length = Math.min(ui.recent.length, 8); } pick(c); } });
  wrap.appendChild(h('details', { class: 'palette-more', open: ui.paletteOpen ? true : null, ontoggle: function (e) { ui.paletteOpen = e.target.open; } }, [
    h('summary', { text: 'More colours' }), more,
    h('div', { class: 'row' }, [h('label', { class: 'lab', for: cid, text: 'Any colour' }), h('div', { class: 'ctl' }, [custom, h('span', { class: 'swatch-name', text: current ? C.colorLabel(current) : '' })])])
  ]));
  if (current && !known) wrap.querySelector('.swatch-name').textContent = current;
  return wrap;
}
function colourRow(label, objs, key, allowNone, after) {
  var cur = getv(objs, key, allowNone ? null : '#000000');
  return h('div', { class: 'row block' }, [h('span', { class: 'lab', text: label + (cur ? '  ' : '') }), palette(cur, function (c) {
    edit(function () { apply(objs, key, c === null || (!allowNone && c === '#000000') ? undefined : c); if (after) after(c); });
  }, allowNone)]);
}

/* ---------- style panel: sections ------------------------------------------------------------- */

var DASH_ICONS = {
  '': '<svg width="22" height="10" viewBox="4 0 22 10"><path d="M2 5h26" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
  dashed: '<svg width="22" height="10" viewBox="4 0 22 10"><path d="M2 5h26" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 4" fill="none"/></svg>',
  dotted: '<svg width="22" height="10" viewBox="4 0 22 10"><path d="M3 5h25" stroke="currentColor" stroke-width="2" stroke-dasharray="0 4" stroke-linecap="round" fill="none"/></svg>',
  dashdot: '<svg width="22" height="10" viewBox="4 0 22 10"><path d="M2 5h26" stroke="currentColor" stroke-width="1.6" stroke-dasharray="6 3.5 0.1 3.5" stroke-linecap="round" fill="none"/></svg>',
  longdash: '<svg width="22" height="10" viewBox="4 0 22 10"><path d="M2 5h26" stroke="currentColor" stroke-width="1.6" stroke-dasharray="11 4" fill="none"/></svg>'
};

function sec(title, kids) { return h('section', { class: 'sec' }, [title ? h('h2', { text: title }) : null].concat(kids)); }

function strokeControls(objs, withColour) {
  var S = doc.settings, o = objs[0], out = [];
  if (withColour !== false) out.push(colourRow('Colour', objs, 'col', false));
  out.push(slider('Thickness', objs, 'w', 0.2, 4, 0.1, S.lw, ' bp'));
  out.push(segRow('Style', objs, 'ds', [['', DASH_ICONS[''], 'Solid'], ['dashed', DASH_ICONS.dashed, 'Dashed'], ['dotted', DASH_ICONS.dotted, 'Dotted'],
    ['dashdot', DASH_ICONS.dashdot, 'Dash and dot'], ['longdash', DASH_ICONS.longdash, 'Long dashes']], '',
    function (v) { if (!v) apply(objs, 'dn', undefined); apply(objs, 'da', undefined); apply(objs, 'db', undefined); }));
  if (o.ds) {
    var base = C.dashPattern({ ds: o.ds }), what = o.ds === 'dotted' ? 'dots' : 'dashes';
    out.push(numRow('How many', objs, 'dn', '', { min: 0, step: 1, clear: true, rebuild: true, placeholder: 'auto', unit: what + ' (empty = automatic)' }));
    if (o.ds !== 'dotted') out.push(numRow('Dash length', objs, 'da', base[0], { min: 0.5, step: 1, unset: true, unit: '× thickness' }));
    if (!(o.dn > 0) || o.ds !== 'dotted') out.push(numRow('Gap', objs, 'db', base[1], { min: 0.5, step: 1, unset: true, unit: '× thickness' }));
  }
  return out;
}

function markControls(objs) {
  var o = objs[0], out = [];
  out.push(segRow('Ticks', objs, 'tk', [[0, 'none'], [1, '|'], [2, '||'], [3, '|||'], [4, '||||']], 0));
  if (o.tk) {
    out.push(segRow('Mark', objs, 'tkt', [['stick', '|', 'Tick'], ['cross', '×', 'Cross'], ['circle', '○', 'Ring'], ['tilde', '~', 'Wave']], 'stick'));
    out.push(slider('Where', objs, 'tkp', 0.1, 0.9, 0.05, 0.5));
  }
  out.push(segRow('Arrow', objs, 'ar', [['', 'none'], ['end', '→', 'At the end'], ['start', '←', 'At the start'], ['both', '↔', 'Both ends'], ['mid', '-›-', 'In the middle']], ''));
  if (o.ar) {
    if (o.ar === 'mid') out.push(segRow('How many', objs, 'arn', [[1, '›'], [2, '››'], [3, '›››']], 1));
    out.push(segRow('Head', objs, 'arh', [['', 'Solid'], ['simple', 'Open']], ''));
    out.push(slider('Head size', objs, 'ars', 2, 16, 0.5, 15 * penW(o), ' bp'));
  }
  return out;
}

function labelControls(objs, isAngle) {
  var o = objs[0], out = [], quick;
  if (isAngle) quick = ['\\alpha', '\\beta', '\\gamma', '\\theta'].map(function (t) {
    return h('button', { type: 'button', class: 'btn small', text: { '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\theta': 'θ' }[t], onclick: function () { edit(function () { apply(objs, 'lb', t); apply(objs, 'lbm', undefined); }); } });
  }); else quick = [];
  quick.push(h('button', { type: 'button', class: 'btn small', 'aria-pressed': o.lbm ? 'true' : 'false', text: isAngle ? 'Measure' : 'Length',
    title: isAngle ? 'Show the size of the angle' : 'Show the measured length', onclick: function () { edit(function () { apply(objs, 'lbm', o.lbm ? undefined : (isAngle ? 'deg' : 'len')); apply(objs, 'lb', undefined); }); } }));
  out.push(textRow('Label', objs, 'lb', isAngle ? '\\alpha or 60^\\circ' : 'x or 5 or \\sqrt{3}', { rebuild: true, onset: function () { apply(objs, 'lbm', undefined); } }));
  out.push(h('div', { class: 'actions' }, quick));
  if ((o.lb || o.lbm) && !isAngle) {
    out.push(segRow('Side', objs, 'lbs', [[1, 'One side'], [0, 'On the line'], [-1, 'Other side']], 1));
    out.push(slider('Along', objs, 'lbp', 0.05, 0.95, 0.05, 0.5));
    out.push(slider('Distance', objs, 'lbd', 0.4, 8, 0.1, 1));
  }
  if (o.lb || o.lbm) {
    // the label is black on a line and takes the mark's colour on an angle, unless a colour is chosen here
    var cur = o.lbc && o.lbc !== 'line' ? o.lbc : null;
    out.push(h('details', { class: 'palette-more', open: ui.labelColOpen ? true : null, ontoggle: function (e) { ui.labelColOpen = e.target.open; } }, [
      h('summary', { text: 'Label colour' }),
      isAngle ? null : h('label', { class: 'check' }, [h('input', { type: 'checkbox', checked: o.lbc === 'line' ? true : null,
        onchange: function (e) { edit(function () { apply(objs, 'lbc', e.target.checked ? 'line' : undefined); }); } }), 'Same colour as the line']),
      palette(cur, function (c) { edit(function () { apply(objs, 'lbc', c === null ? undefined : c); }); }, isAngle ? 'same as the mark' : 'black')
    ]));
  }
  return out;
}

function fillControls(objs) {
  var o = objs[0], out = [];
  out.push(colourRow('Fill', objs, 'fill', 'no fill', function (c) {
    if (c) { ui.opts.fillCol = c; if (objs[0].ft === undefined) apply(objs, 'ft', ui.opts.fillTint); }
    else { apply(objs, 'ft', undefined); apply(objs, 'fo', undefined); }
  }));
  if (o.fill) {
    out.push(slider('Strength', objs, 'ft', 0.05, 1, 0.05, 1, '', function (v) { ui.opts.fillTint = v; }));
    out.push(slider('Opacity', objs, 'fo', 0.1, 1, 0.05, 1));
  }
  return out;
}

function orderButtons(objs) {
  function zs() { return doc.objs.map(function (q) { return q.z || 0; }); }
  return [
    h('button', { type: 'button', class: 'btn small', text: 'Bring to front', onclick: function () { edit(function () { var m = Math.max.apply(null, zs()); apply(objs, 'z', m + 1); }); } }),
    h('button', { type: 'button', class: 'btn small', text: 'Send to back', onclick: function () { edit(function () { var m = Math.min.apply(null, zs()); apply(objs, 'z', m - 1); }); } })
  ];
}
function commonActions(objs, extra) {
  var hidden = !!objs[0].hide, more = C.connected(doc, ui.sel).length > ui.sel.length;
  return sec(null, [h('div', { class: 'actions' }, (extra || []).concat([
    h('button', { type: 'button', class: 'btn small', text: 'Duplicate', title: 'Make a copy next to this, ready to drag away (Ctrl+D)', onclick: duplicateSelection }),
    more ? h('button', { type: 'button', class: 'btn small', text: 'Select whole shape', title: 'Select everything joined to this, to move, restyle or duplicate it in one go', onclick: selectWholeShape }) : null,
    h('button', { type: 'button', class: 'btn small', text: hidden ? 'Show in figure' : 'Hide from figure', title: 'Hidden things stay in the editor as dotted helpers but are left out of the code',
      onclick: function () { edit(function () { apply(objs, 'hide', hidden ? undefined : 1); }); } }),
    h('button', { type: 'button', class: 'btn small danger', text: 'Delete', onclick: deleteSelection })
  ]))]);
}

function deleteSelection() {
  if (!ui.sel.length) return;
  edit(function () { C.remove(doc, ui.sel.slice()); ui.sel = []; });
}

function infoLine(o) {
  var g = o._g; if (!g || !g.ok) return 'Not defined in this position';
  var f = function (v) { return C.fmt(v, 3); };
  if (o.t === 'pt') return '(' + f(g.x) + ', ' + f(g.y) + ')';
  if (o.t === 'seg') return 'length ' + f(C.hyp(g.x1 - g.x0, g.y1 - g.y0)) + (o.k === 'pp' && (g.t0 !== 0 || g.t1 !== 1) ? ', ' + f(C.hyp(g.bx - g.ax, g.by - g.ay)) + ' between the points' : '');
  if (o.t === 'circ') return 'radius ' + f(g.r);
  if (o.t === 'arc') return 'radius ' + f(g.r) + ', ' + C.fmt(g.sw * 180 / PI, 1) + '°';
  if (o.t === 'ang') return C.fmt(g.deg, 2) + '°';
  return '';
}

function buildSingle(o) {
  var side = el.side, S = doc.settings, objs = [o], g = o._g || {};
  side.appendChild(h('section', { class: 'sec' }, [h('p', { class: 'what', text: C.describe(doc, o) }), h('p', { class: 'sub', text: infoLine(o) })]));

  if (o.t === 'pt') {
    var dirBtns = h('div', { class: 'seg wrap' }, [['Auto', null], ['↑', 90], ['↗', 45], ['→', 0], ['↘', -45], ['↓', -90], ['↙', -135], ['←', 180], ['↖', 135]].map(function (d) {
      return h('button', { type: 'button', text: d[0], 'aria-pressed': (o.ld == null ? null : o.ld) === d[1] ? 'true' : 'false', title: d[1] === null ? 'Let AsyPad keep the name clear of lines' : 'dir(' + d[1] + ')',
        onclick: function () { edit(function () { apply(objs, 'ld', d[1] === null ? undefined : d[1]); }); } });
    }));
    side.appendChild(sec('Name', [
      textRow('Name', objs, 'name', 'A', { rebuild: true, onset: function (v) { if (!String(v).trim()) o.name = C.nextName(doc); } }),
      checkRow('Show the name', objs, 'sl'),
      o.sl ? row('Position', [dirBtns]) : null,
      o.sl ? h('p', { class: 'help', text: 'Or drag the name on the canvas.' }) : null,
      o.sl ? slider('Distance', objs, 'ldist', 0.4, 8, 0.1, 1) : null,
      o.sl ? textRow('Other text', objs, 'lab', 'instead of the name') : null
    ]));
    side.appendChild(sec('Dot', [
      segRow('Shape', objs, 'ps', [['', '●', 'Solid dot'], ['open', '○', 'Hollow dot'], ['none', 'none', 'No dot, name only']], ''),
      o.ps === 'none' ? null : slider('Size', objs, 'sz', 1, 12, 0.5, S.dot, ' bp'),
      colourRow('Colour', objs, 'col', false),
      o.sl && o.col && o.col !== '#000000' ? h('label', { class: 'check' }, [h('input', { type: 'checkbox', checked: o.lcol === '#000000' ? true : null,
        onchange: function (e) { edit(function () { if (e.target.checked) o.lcol = '#000000'; else delete o.lcol; }); } }), 'Keep the name black']) : null
    ]));
    var pos = [];
    if (o.k === 'free') { pos.push(numRow('x', objs, 'x', 0, { step: 0.1, expr: true })); pos.push(numRow('y', objs, 'y', 0, { step: 0.1, expr: true })); }
    if (o.k === 'dist') pos.push(numRow('Length', objs, 'len', 1, { step: 0.1, min: 0.000001, expr: true }));
    if (o.k === 'rot') pos.push(numRow('Angle', objs, 'deg', 0, { step: 5, unit: '°', expr: true }));
    if (o.k !== 'free') pos.push(h('div', { class: 'actions' }, [h('button', { type: 'button', class: 'btn small', text: 'Detach', title: 'Turn this into an ordinary point you can drag anywhere',
      onclick: function () { edit(function () { var x = g.x, y = g.y; REFKEYS.forEach(function (k) { delete o[k]; }); ['u', 'i', 'wh', 'len', 'ang', 'deg', 'au', 'ex'].forEach(function (k) { delete o[k]; }); o.k = 'free'; o.x = tidy(x); o.y = tidy(y); }); } })]));
    if (pos.length) side.appendChild(sec('Position', pos));
    side.appendChild(commonActions(objs));
    return;
  }

  if (o.t === 'seg') {
    side.appendChild(sec('Line', strokeControls(objs)));
    side.appendChild(sec('Marks', markControls(objs)));
    var isPP = o.k === 'pp', span = viewSpan(), ends = [];
    if (isPP) {
      ends.push(h('div', { class: 'actions' }, [
        ['Segment', 0, 1], ['Longer both ways', -0.3, 1.3], ['Past ' + nmOf(o.b), 0, 1.5], ['Past ' + nmOf(o.a), -0.5, 1]
      ].map(function (p) { return h('button', { type: 'button', class: 'btn small', text: p[0], onclick: function () { edit(function () { o.t0 = p[1]; o.t1 = p[2]; delete o.s0; delete o.s1; if (p[1] === 0) delete o.t0; if (p[2] === 1) delete o.t1; }); } }); })
        .concat([h('button', { type: 'button', class: 'btn small', text: 'To the edges', title: 'Run the line across the whole view', onclick: function () { edit(function () { toEdges(o); }); } })])));
      ends.push(endSlider('Start', o, 't0', -3, 0.9, 0));
      ends.push(endSlider('End', o, 't1', 0.1, 4, 1));
    } else {
      ends.push(endSlider('Start', o, 't0', -3 * span, 0, -1));
      ends.push(endSlider('End', o, 't1', 0, 3 * span, 1));
    }
    ends.push(h('p', { class: 'help', text: 'Or drag the two diamonds on the canvas. They catch on crossings and stay attached there.' }));
    side.appendChild(sec('Where it starts and stops', ends));
    side.appendChild(sec('Label', labelControls(objs, false)));
    side.appendChild(commonActions(objs, isPP ? [h('button', { type: 'button', class: 'btn small', text: 'Add midpoint', onclick: function () { var id; edit(function () { id = C.add(doc, { t: 'pt', k: 'mid', a: o.a, b: o.b, _prefer: ['M', 'N'] }); }); setSel([id]); } })] : []));
    return;
  }

  if (o.t === 'circ') {
    var c = [checkRow('Draw the outline', objs, 'nostroke', true)];
    if (!o.nostroke) c = c.concat(strokeControls(objs));
    if (o.k === 'cr') c.push(numRow('Radius', objs, 'r', 1, { min: 0.000001, step: 0.1, expr: true }));
    if (o.k === 'ct' && byId(o.h) && byId(o.h).t !== 'seg') c.push(segRow('Touches', objs, 'i', [[0, 'From outside'], [1, 'Around it']], 0));
    if (o.k === 'tan3') c.push(h('div', { class: 'actions' }, [h('button', { type: 'button', class: 'btn small', text: 'Try the next answer', title: 'Several circles touch the same three things', onclick: function () { edit(function () { nextSolution(o); }); } })]));
    side.appendChild(sec('Circle', c));
    side.appendChild(sec('Inside', fillControls(objs)));
    side.appendChild(commonActions(objs, [h('button', { type: 'button', class: 'btn small', text: 'Mark the centre', onclick: function () {
      var id = null;
      doc.objs.forEach(function (q) { if (q.t === 'pt' && q.k === 'center' && q.c === o.id) id = q.id; });
      if (id === null && (o.k === 'cp' || o.k === 'cr' || o.k === 'ct' || o.k === 'comp')) id = o.o;
      if (id === null) edit(function () { id = C.add(doc, { t: 'pt', k: 'center', c: o.id, _prefer: ['O', 'I'] }); });
      setSel([id]);
    } })].concat(o.fill ? orderButtons(objs) : [])));
    return;
  }

  if (o.t === 'arc') {
    side.appendChild(sec('Arc', strokeControls(objs)));
    side.appendChild(sec('Marks', markControls(objs)));
    side.appendChild(sec('Label', labelControls(objs, false)));
    side.appendChild(commonActions(objs));
    return;
  }

  if (o.t === 'poly') {
    side.appendChild(sec('Fill', fillControls(objs)));
    side.appendChild(commonActions(objs, orderButtons(objs).concat([h('button', { type: 'button', class: 'btn small', text: 'Draw its edges', onclick: function () {
      edit(function () { for (var i = 0; i < o.pts.length; i++) { var a = o.pts[i], b = o.pts[(i + 1) % o.pts.length]; if (!segBetween(doc, a, b)) C.add(doc, { t: 'seg', k: 'pp', a: a, b: b }); } });
    } })])));
    return;
  }

  if (o.t === 'ang') {
    side.appendChild(sec('Angle mark', [
      segRow('Arcs', objs, 'n', [[1, '1'], [2, '2'], [3, '3']], 1),
      segRow('Ticks', objs, 'tk', [[0, 'none'], [1, '|'], [2, '||'], [3, '|||']], 0),
      slider('Radius', objs, 'r', 4, 40, 1, S.angR, ' bp'),
      segRow('Right angle', objs, 'rt', [['', 'Square if 90°'], ['on', 'Square'], ['off', 'Arc']], ''),
      checkRow('Mark the outside (reflex) angle instead', objs, 'flip'),
      colourRow('Colour', objs, 'col', false),
      slider('Thickness', objs, 'w', 0.2, 3, 0.1, S.lw, ' bp')
    ]));
    side.appendChild(sec('Label', labelControls(objs, true)));
    side.appendChild(sec('Inside', fillControls(objs)));
    side.appendChild(commonActions(objs));
    return;
  }

  if (o.t === 'txt') {
    side.appendChild(sec('Text', [
      textRow('Text', objs, 'lb', 'words, or maths like x^2'),
      h('p', { class: 'help', text: 'Plain words stay as text. Anything else is set as maths. Use $…$ to mix both.' }),
      slider('Size', objs, 'fsz', 5, 24, 0.5, S.fs, ' pt'),
      colourRow('Colour', objs, 'col', false),
      checkRow('White box behind it', objs, 'bg'),
      numRow('x', objs, 'x', 0, { step: 0.1, expr: true }), numRow('y', objs, 'y', 0, { step: 0.1, expr: true })
    ]));
    side.appendChild(commonActions(objs));
    return;
  }

  if (o.t === 'fn') {
    side.appendChild(sec('Graph', [
      textRow('y =', objs, 'expr', 'x^2 - 1', { rebuild: true, keys: 'fn' }),
      g.ok ? null : h('p', { class: 'help', style: 'color:var(--bad)', text: g.err || 'This formula cannot be drawn.' }),
      numRow('From x =', objs, 'x0', -3, { step: 0.5, expr: true }), numRow('To x =', objs, 'x1', 3, { step: 0.5, expr: true })
    ].concat(strokeControls(objs))));
    side.appendChild(commonActions(objs));
  }
}

var REFKEYS = ['a', 'b', 'c', 'o', 'p', 'l', 'h', 'o1', 'o2', 'c1', 'c2', 'q'];
function nmOf(id) { var q = byId(id); return q ? q.name : '?'; }

function endSlider(label, o, key, min, max, dflt) {
  var id = nextId('f'), g = o._g, cur = g && g.ok ? g[key] : (o[key] === undefined ? dflt : o[key]);
  var val = h('span', { class: 'val', text: C.fmt(cur, 2) });
  var inp = h('input', { type: 'range', id: id, min: min, max: max, step: (max - min) / 400, value: C.clamp(cur, min, max),
    oninput: function () {
      var v = parseFloat(inp.value);
      liveSet(function () { o[key] = Math.round(v * 1000) / 1000; delete o[key === 't0' ? 's0' : 's1']; });
      val.textContent = C.fmt(v, 2);
    }, onchange: liveEnd });
  return row(label, [h('div', { class: 'slide' }, [inp, val])], id);
}

function toEdges(o) {
  var g = o._g, dx = g.bx - g.ax, dy = g.by - g.ay, ts = [], m = 0;
  var x0 = ux(m), x1 = ux(ui.W - m), y0 = uy(ui.H - m), y1 = uy(m);
  function add(t) { var x = g.ax + t * dx, y = g.ay + t * dy; if (x >= x0 - 1e-9 && x <= x1 + 1e-9 && y >= y0 - 1e-9 && y <= y1 + 1e-9) ts.push(t); }
  if (Math.abs(dx) > 1e-12) { add((x0 - g.ax) / dx); add((x1 - g.ax) / dx); }
  if (Math.abs(dy) > 1e-12) { add((y0 - g.ay) / dy); add((y1 - g.ay) / dy); }
  if (ts.length < 2) return;
  o.t0 = Math.round(Math.min.apply(null, ts) * 1000) / 1000; o.t1 = Math.round(Math.max.apply(null, ts) * 1000) / 1000;
  delete o.s0; delete o.s1;
}

function nextSolution(o) {
  var sols = C.tangentCircleSolutions(doc, o.items); if (sols.length < 2) { toast('There is only one such circle here.'); return; }
  var cur = 0, bd = Infinity;
  sols.forEach(function (s, i) { var d = Math.abs(s.x - o.hx) + Math.abs(s.y - o.hy) + Math.abs(s.r - o.hr); if (d < bd) { bd = d; cur = i; } });
  var s = sols[(cur + 1) % sols.length];
  o.hx = s.x; o.hy = s.y; o.hr = s.r; o.sig = s.sig;
}

function buildMulti(objs) {
  var side = el.side, types = {}, i;
  objs.forEach(function (o) { types[o.t] = (types[o.t] || 0) + 1; });
  var names = { pt: 'point', seg: 'line', circ: 'circle', arc: 'arc', poly: 'filled region', ang: 'angle mark', txt: 'text', fn: 'graph' }, parts = [];
  for (i in types) parts.push(types[i] + ' ' + names[i] + (types[i] > 1 ? 's' : ''));
  side.appendChild(h('section', { class: 'sec' }, [h('p', { class: 'what', text: objs.length + ' things selected' }), h('p', { class: 'sub', text: parts.join(', ') })]));
  var strokes = objs.filter(function (o) { return o.t === 'seg' || o.t === 'circ' || o.t === 'arc' || o.t === 'fn'; });
  var coloured = objs.filter(function (o) { return o.t !== 'poly'; });
  var segs = objs.filter(function (o) { return o.t === 'seg' || o.t === 'arc'; });
  var fillable = objs.filter(function (o) { return o.t === 'poly' || o.t === 'circ' || o.t === 'ang'; });
  var points = objs.filter(function (o) { return o.t === 'pt'; });
  if (coloured.length) side.appendChild(sec('Colour', [colourRow('Colour', coloured, 'col', false)]));
  if (strokes.length) side.appendChild(sec('Lines', strokeControls(strokes, false)));
  if (segs.length) side.appendChild(sec('Marks', markControls(segs)));
  if (points.length) side.appendChild(sec('Points', [
    segRow('Shape', points, 'ps', [['', '●', 'Solid dot'], ['open', '○', 'Hollow dot'], ['none', 'none', 'No dot']], ''),
    slider('Size', points, 'sz', 1, 12, 0.5, doc.settings.dot, ' bp'), checkRow('Show the names', points, 'sl')
  ]));
  if (fillable.length) side.appendChild(sec('Inside', fillControls(fillable)));
  side.appendChild(commonActions(objs));
}

function setting(key, value) { doc.settings[key] = value; }
function setSlider(label, key, min, max, step, unit) {
  var id = nextId('f'), S = doc.settings, val = h('span', { class: 'val', text: C.fmt(S[key], 2) + (unit || '') });
  var inp = h('input', { type: 'range', id: id, min: min, max: max, step: step, value: S[key],
    oninput: function () { var v = parseFloat(inp.value); liveSet(function () { setting(key, v); }); val.textContent = C.fmt(v, 2) + (unit || ''); }, onchange: liveEnd });
  return row(label, [h('div', { class: 'slide' }, [inp, val])], id);
}

function buildFigure() {
  var side = el.side, S = doc.settings, f = C.fontById(S.font);
  side.appendChild(h('section', { class: 'sec' }, [h('p', { class: 'what', text: 'The whole figure' }),
    h('p', { class: 'sub', text: 'Click anything in the drawing to restyle just that. These settings apply to everything.' })]));

  var sizeId = nextId('f'), unit = S.sizeMode === 'unit';
  var sizeInp = h('input', { type: 'number', id: sizeId, min: 0.5, step: 0.5, value: unit ? S.unitCm : S.sizeCm,
    oninput: function () { var v = parseFloat(sizeInp.value); if (v > 0) liveSet(function () { setting(unit ? 'unitCm' : 'sizeCm', v); }); }, onchange: liveEnd });
  side.appendChild(sec('Size', [
    row('Figure', [h('div', { class: 'seg' }, [['size', 'Fit inside'], ['unit', 'Fixed scale']].map(function (o) {
      return h('button', { type: 'button', text: o[1], 'aria-pressed': S.sizeMode === o[0] ? 'true' : 'false', onclick: function () { edit(function () { setting('sizeMode', o[0]); }); } });
    }))]),
    row(unit ? 'One unit is' : 'A square of', [sizeInp, h('span', { class: 'muted small', text: 'cm' })], sizeId),
    h('p', { class: 'help', text: unit ? 'Writes unitsize(' + C.fmt(S.unitCm, 2) + 'cm). Lines and text keep their real size, so the preview is exact.' : 'Writes size(' + C.fmt(S.sizeCm, 2) + 'cm). Asymptote scales the drawing to fit, while lines and text keep their real size.' }),
    setSlider('Line thickness', 'lw', 0.2, 3, 0.1, ' bp'),
    setSlider('Point size', 'dot', 1, 10, 0.5, ' bp'),
    setSlider('Tick length', 'tick', 2, 14, 0.5, ' bp'),
    setSlider('Tick spacing', 'tickGap', 1, 6, 0.25, ' bp'),
    setSlider('Angle radius', 'angR', 5, 40, 1, ' bp')
  ]));

  var fontId = nextId('f'), pkgId = nextId('f'), preId = nextId('f');
  var sel = h('select', { id: fontId, onchange: function () { edit(function () { setting('font', sel.value); }); forgetMeasures(); } },
    C.FONTS.map(function (x) { return h('option', { value: x.id, selected: x.id === S.font ? true : null, text: x.name + (x.id === 'default' || x.id === 'custom' ? '' : '  (' + x.hint + ')') }); }));
  var pre = h('textarea', { id: preId, class: 'codeish', rows: 2, placeholder: '\\usepackage{amssymb}', value: S.preamble || '',
    oninput: function () { liveSet(function () { setting('preamble', pre.value); }); }, onchange: liveEnd });
  var pkg = h('input', { type: 'text', id: pkgId, class: 'tex', placeholder: 'tgbonum  or  \\usepackage[sc]{mathpazo}', value: S.fontPkg || '',
    oninput: function () { liveSet(function () { setting('fontPkg', pkg.value); }); }, onchange: liveEnd });
  side.appendChild(sec('Text', [
    setSlider('Text size', 'fs', 6, 20, 0.5, ' pt'),
    row('Font', [sel], fontId),
    S.font === 'custom' ? row('Package', [pkg], pkgId) : null,
    h('p', { class: 'help', text: S.font === 'default' ? 'The preview uses the same Computer Modern shapes LaTeX does.' : S.font === 'custom' ? 'Type a package name, or a whole \\usepackage line. The preview keeps the default look.' : 'The code loads ' + f.hint + '. The preview shows a close stand-in for this font.' }),
    h('details', { class: 'palette-more' }, [h('summary', { text: 'Extra LaTeX preamble' }), h('div', { class: 'row block' }, [h('label', { class: 'lab', for: preId, text: 'One line each, passed to texpreamble' }), pre])]),
    checkRowSetting('Name new points A, B, C… as I draw', 'labelNew')
  ]));

  var decId = nextId('f'), extraId = nextId('f');
  var dec = h('select', { id: decId, onchange: function () { edit(function () { setting('prec', +dec.value); }); } }, [1, 2, 3, 4, 5, 6].map(function (n) { return h('option', { value: n, selected: n === S.prec ? true : null, text: n + (n === 1 ? ' decimal' : ' decimals') }); }));
  var extra = h('textarea', { id: extraId, class: 'codeish', rows: 3, placeholder: 'label("Figure 1", (0,-1));', value: S.extra || '',
    oninput: function () { liveSet(function () { setting('extra', extra.value); }); }, onchange: liveEnd });
  var ar = C.axesRange(doc);
  function axNum(i, lab) {
    var id = nextId('f'), inp = h('input', { type: 'number', id: id, step: 1, value: ar[i], 'aria-label': lab,
      oninput: function () { var v = parseFloat(inp.value); if (!isFinite(v)) return; liveSet(function () { var r = C.axesRange(doc).slice(); r[i] = v; setting('axr', r); }); }, onchange: liveEnd });
    return inp;
  }
  side.appendChild(sec('Code', [
    row('Numbers', [dec], decId),
    checkRowSetting('Write comments in the code', 'comments'),
    checkRowSetting('Draw x and y axes', 'axes', true),
    S.axes ? row('x from, to', [axNum(0, 'x from'), axNum(1, 'x to')]) : null,
    S.axes ? row('y from, to', [axNum(2, 'y from'), axNum(3, 'y to')]) : null,
    h('details', { class: 'palette-more', open: S.extra ? true : null }, [h('summary', { text: 'Your own Asymptote lines' }), h('div', { class: 'row block' }, [h('label', { class: 'lab', for: extraId, text: 'Kept at the end of the code and drawn. You can also type straight into the code box.' }), extra])])
  ]));

  side.appendChild(sec('Drawing', [h('div', { class: 'actions' }, [
    h('button', { type: 'button', class: 'btn small', text: 'Select everything', onclick: function () { setTool('move'); setSel(doc.objs.map(function (o) { return o.id; })); } }),
    h('button', { type: 'button', class: 'btn small', text: 'Fit in view', onclick: fitView }),
    h('button', { type: 'button', class: 'btn small danger', text: 'Clear the drawing', onclick: newDrawing })
  ])]));
}
function checkRowSetting(label, key, rebuild) {
  var id = nextId('f');
  return h('label', { class: 'check', for: id }, [h('input', { type: 'checkbox', id: id, checked: doc.settings[key] !== false && !!doc.settings[key],
    onchange: function (e) { edit(function () { setting(key, e.target.checked); }); } }), label]);
}

function refreshInspector() {
  var side = el.side, objs = selObjs(), keep = side.scrollTop;
  var key = objs.map(function (o) { return o.id; }).join(',');
  side.textContent = '';
  if (!objs.length) buildFigure();
  else if (objs.length === 1) buildSingle(objs[0]);
  else buildMulti(objs);
  side.scrollTop = key === ui.inspKey ? keep : 0;
  ui.inspKey = key;
  refreshPad();
}

/* ---------- the code panel ------------------------------------------------------------------- */

var codeState = { key: '', text: '', map: [] };
var TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|(\b\d+\.?\d*(?:cm|mm|pt|bp)?\b|\.\d+\b)|\b(import|for|if|else|return|new|struct)\b|\b(void|int|real|pair|pen|path|frame|picture|marker|string|bool)\b|([A-Za-z_]\w*)(?=\()/g;
function highlight(line) {
  var out = '', last = 0, m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(line))) {
    out += escHtml(line.slice(last, m.index));
    var cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : m[4] ? 'k' : m[5] ? 't' : 'f';
    out += '<span class="tok-' + cls + '">' + escHtml(m[0]) + '</span>';
    last = m.index + m[0].length;
    if (m[0].length === 0) TOKEN.lastIndex++;
  }
  return out + escHtml(line.slice(last));
}

function currentCode() {
  try { return C.toAsy(doc, { scale: ui.a, measure: measureBp }); } catch (e) { return '// ' + e.message + '\n'; }
}

// While the person types in the code box: { snap, base, issues, own, pending }.
var codeEdit = null;

function paintCode(lines, flags) {
  var html = '', i;
  for (i = 0; i < lines.length; i++) html += '<span class="ln' + (flags[i] ? ' ' + flags[i] : '') + '">' + (highlight(lines[i]) || ' ') + '</span>';
  el.code.innerHTML = html;
  el.code.scrollTop = el.codeEdit.scrollTop; el.code.scrollLeft = el.codeEdit.scrollLeft;
}
function showCodeIssues(list, caretLine) {
  var m = el.codeMsg, bad = list.filter(function (q) { return q.kind !== 'unseen'; }), pick = null, i;
  if (!list.length) { m.hidden = true; return; }
  for (i = 0; i < list.length; i++) if (list[i].line === caretLine) pick = list[i];
  pick = pick || bad[0] || list[0];
  m.textContent = '';
  m.appendChild(h('b', { text: pick.line >= 0 ? 'Line ' + (pick.line + 1) + ': ' : '' }));
  m.appendChild(document.createTextNode(pick.msg + (/[.?!]$/.test(pick.msg) ? '' : '.') + (list.length > 1 ? ' (' + (list.length - 1) + ' more)' : '')));
  m.className = 'code-msg' + (pick.kind === 'unseen' ? ' note' : '');
  m.hidden = false;
}
function caretLine() { var t = el.codeEdit; return t.value.slice(0, t.selectionStart || 0).split('\n').length - 1; }

function updateCode() {
  var lines, flags = [], i;
  if (codeEdit) {                                   // the box shows what is being typed, not what would be written
    lines = el.codeEdit.value.split('\n');
    codeEdit.issues.forEach(function (q) { if (q.line >= 0) flags[q.line] = q.kind === 'unseen' ? 'note' : 'bad'; });
    paintCode(lines, flags);
    showCodeIssues(codeEdit.issues, caretLine());
    return;
  }
  var map = [], text;
  try { text = C.toAsy(doc, { scale: ui.a, measure: measureBp, map: map }); } catch (e) { text = '// Could not write the code: ' + e.message + '\n'; }
  var own = doc._x ? doc._x.issues : [], key = text + '|' + ui.sel.join(',') + '|' + own.length;
  if (key === codeState.key) return;
  codeState.key = key; codeState.text = text; codeState.map = map;
  lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  var firstOn = -1, at0 = map.extra ? map.extra[0] : 0, shown = [];
  for (i = 0; i < lines.length; i++) {
    var id = map[i], on = id !== null && id !== undefined && ui.sel.indexOf(id) >= 0;
    if (on && firstOn < 0) firstOn = i;
    flags[i] = on ? 'on' : '';
  }
  own.forEach(function (q) { var ln = at0 + q.line; shown.push({ line: ln, msg: q.msg, kind: q.kind }); flags[ln] = (flags[ln] ? flags[ln] + ' ' : '') + (q.kind === 'unseen' ? 'note' : 'bad'); });
  var ta = el.codeEdit, shownText = lines.join('\n');
  if (ta.value !== shownText) { var st = ta.scrollTop, sl = ta.scrollLeft, a = ta.selectionStart, focused = document.activeElement === ta; ta.value = shownText; ta.scrollTop = st; ta.scrollLeft = sl; if (focused) { try { ta.setSelectionRange(Math.min(a, shownText.length), Math.min(a, shownText.length)); } catch (e2) { /* fine */ } } }
  paintCode(lines, flags);
  showCodeIssues(shown, -1);
  var selKey = ui.sel.join(',');
  if (firstOn >= 0 && selKey !== codeState.selKey && !ui.drag && document.activeElement !== ta) {
    var node = el.code.children[firstOn];
    if (node && (node.offsetTop < ta.scrollTop || node.offsetTop > ta.scrollTop + ta.clientHeight - 30)) { ta.scrollTop = Math.max(0, node.offsetTop - 40); el.code.scrollTop = ta.scrollTop; }
  }
  codeState.selKey = selKey;
}

// read what was typed back into the drawing, always starting again from how things were before typing began
function runCodeEdit() {
  var ce = codeEdit, res; if (!ce) return;
  ce.pending = false;
  restore(ce.snap);
  try { res = C.applyCode(doc, ce.base, el.codeEdit.value.replace(/\r/g, '')); }
  catch (e) { restore(ce.snap); res = { issues: [{ line: -1, msg: 'I could not follow that edit', kind: 'error' }], own: [] }; }
  ce.issues = res.issues; ce.own = res.own;
  ui.sel = ui.sel.filter(function (id) { return !!byId(id); });
  refreshInspector(); updateToolUi(); invalidate();
}
function beginCodeEdit() {
  if (codeEdit) return;
  cancelOp(); closeInlineEdit();
  codeEdit = { snap: snapshot(), base: { text: codeState.text, map: codeState.map }, issues: [], own: [], pending: false };
  $('livePill').textContent = 'typing';
}
function endCodeEdit() {
  var ce = codeEdit; if (!ce) return;
  if (ce.pending) runCodeEdit();
  codeEdit = null;
  $('livePill').textContent = 'live';
  var lost = ce.issues.filter(function (q) { return q.kind !== 'unseen' && ce.own.indexOf(q.line) < 0; }).length;
  if (snapshot() !== ce.snap) pushUndo(ce.snap);
  codeState.key = '';
  changed();
  if (lost) toast(lost === 1 ? 'One changed line could not be read, so it was put back.' : lost + ' changed lines could not be read, so they were put back.');
}
function wireCodeEditor() {
  var ta = el.codeEdit;
  ta.addEventListener('input', function () {
    beginCodeEdit();
    if (!codeEdit.pending) { codeEdit.pending = true; requestAnimationFrame(runCodeEdit); }
    updateCode();
  });
  ta.addEventListener('blur', endCodeEdit);
  ta.addEventListener('scroll', function () { el.code.scrollTop = ta.scrollTop; el.code.scrollLeft = ta.scrollLeft; });
  ta.addEventListener('keydown', function (e) {
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ta.blur(); }
  });
  // putting the cursor on a line picks out the thing that line draws
  function pick() {
    if (codeEdit) { showCodeIssues(codeEdit.issues, caretLine()); return; }
    if (ta.selectionStart !== ta.selectionEnd) return;
    var id = codeState.map[caretLine()];
    if (id !== null && id !== undefined && byId(id) && !(ui.sel.length === 1 && ui.sel[0] === id)) { if (ui.tool !== 'move') setTool('move'); setSel([id]); }
  }
  ta.addEventListener('click', pick);
  ta.addEventListener('keyup', function (e) { if (/^(Arrow|Home|End|Page)/.test(e.key)) pick(); });
}

function copyText(text, done) {
  function fallback() {
    var ta = h('textarea', { style: 'position:fixed;left:-999px;top:0', value: text });
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    done(ok);
  }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    else fallback();
  } catch (e) { fallback(); }
}

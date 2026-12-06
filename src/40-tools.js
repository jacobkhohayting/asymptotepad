/* ============================================================================
   AsyPad interface, part 2: tools, picking, dragging, undo.
   ========================================================================== */

/* ---------- undo ---------------------------------------------------------- */

var undoStack = [], redoStack = [];
function snapshot() { return C.serialize(doc); }
function pushUndo(snap) {
  undoStack.push(snap || snapshot());
  if (undoStack.length > 200) undoStack.shift();
  redoStack.length = 0;
}
function restore(json) {
  var s = doc.settings;
  doc = C.loadDoc(json);
  if (!doc.settings) doc.settings = s;
  C.evalDoc(doc);
  ui.sel = ui.sel.filter(function (id) { return !!byId(id); });
}
function undo() {
  cancelOp();
  if (!undoStack.length) { toast('Nothing to undo'); return; }
  redoStack.push(snapshot()); restore(undoStack.pop()); changed();
}
function redo() {
  cancelOp();
  if (!redoStack.length) { toast('Nothing to redo'); return; }
  undoStack.push(snapshot()); restore(redoStack.pop()); changed();
}
// run a change as one undo step
function edit(fn) { pushUndo(); fn(); changed(); }

function changed() {
  C.evalDoc(doc);
  scheduleSave();
  refreshInspector();
  updateToolUi();
  if (ui.syncFormat) ui.syncFormat();
  invalidate();
}
function setSel(ids) { ui.sel = ids; refreshInspector(); invalidate(); }
function selObjs() { return ui.sel.map(byId).filter(function (o) { return !!o; }); }

/* ---------- hit testing ----------------------------------------------------- */

function lineTol() { return ui.touch ? 18 : 9; }
function pointTol() { return ui.touch ? 24 : 11; }
function visible(o) { return o._g && o._g.ok; }

function nearestPoint(px, py, skip) {
  var best = null, bd = pointTol();
  for (var i = 0; i < doc.objs.length; i++) {
    var o = doc.objs[i];
    if (o.t !== 'pt' || !visible(o) || (skip && skip[o.id])) continue;
    var d = C.hyp(sx(o._g.x) - px, sy(o._g.y) - py);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

function curveDist(o, X, Y) {
  var g = o._g;
  if (o.t === 'seg') return C.distToSeg(g, X, Y);
  if (o.t === 'circ') return Math.abs(C.hyp(X - g.cx, Y - g.cy) - g.r);
  if (o.t === 'arc') return C.distToArc(g, X, Y);
  if (o.t === 'fn') {
    if (X < g.x0 || X > g.x1) return Infinity;
    var best = Infinity, w = 12 / view.z;
    for (var j = -6; j <= 6; j++) { var xx = X + j * w / 6, yy = g.f(xx); if (isFinite(yy)) best = Math.min(best, C.hyp(xx - X, yy - Y)); }
    return best;
  }
  return Infinity;
}

// nearest line-like or circle-like object; types is a string of L (lines), C (circles, arcs), F (graphs)
function nearestCurve(px, py, types, skip) {
  var X = ux(px), Y = uy(py), best = null, bd = lineTol() / view.z;
  for (var i = 0; i < doc.objs.length; i++) {
    var o = doc.objs[i];
    if (!visible(o) || (skip && skip[o.id])) continue;
    var ty = o.t === 'seg' ? 'L' : (o.t === 'circ' || o.t === 'arc') ? 'C' : o.t === 'fn' ? 'F' : '';
    if (!ty || types.indexOf(ty) < 0) continue;
    var d = curveDist(o, X, Y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

// The two handles of a selected line sit just past its ends, so they never hide under an end point.
function handlePos(g, end) {
  var X0 = sx(g.x0), Y0 = sy(g.y0), X1 = sx(g.x1), Y1 = sy(g.y1), L = C.hyp(X1 - X0, Y1 - Y0) || 1, off = ui.touch ? 22 : 15;
  var dx = (X1 - X0) / L, dy = (Y1 - Y0) / L;
  return end ? { x: X1 + off * dx, y: Y1 + off * dy, ex: X1, ey: Y1 } : { x: X0 - off * dx, y: Y0 - off * dy, ex: X0, ey: Y0 };
}

// what is under the pointer, for selecting and dragging
function hitTest(px, py) {
  var X = ux(px), Y = uy(py), i, o, g, L;
  if (ui.sel.length === 1) {
    o = byId(ui.sel[0]);
    if (o && o.t === 'seg' && visible(o)) {
      g = o._g;
      var lim = ui.touch ? 20 : 10, h0 = handlePos(g, 0), h1 = handlePos(g, 1);
      if (C.hyp(h0.x - px, h0.y - py) < lim) return { id: o.id, part: 'h0' };
      if (C.hyp(h1.x - px, h1.y - py) < lim) return { id: o.id, part: 'h1' };
    }
  }
  o = nearestPoint(px, py);
  if (o) return { id: o.id, part: 'pt' };
  var pad = ui.touch ? 8 : 3;
  for (i = ui.layout.length - 1; i >= 0; i--) {
    L = ui.layout[i];
    if (L.it.kind !== 'x' && px >= L.x0 - pad && px <= L.x1 + pad && py >= L.y0 - pad && py <= L.y1 + pad) return { id: L.it.id, part: 'lab', kind: L.it.kind };
  }
  o = nearestCurve(px, py, 'LCF');
  if (o) return { id: o.id, part: 'curve' };
  var S = doc.settings;
  for (i = doc.objs.length - 1; i >= 0; i--) {
    o = doc.objs[i];
    if (o.t !== 'ang' || !visible(o)) continue;
    g = o._g;
    var m = C.angleMetrics(o, S), d = C.hyp(sx(g.ox) - px, sy(g.oy) - py), th = Math.atan2(Y - g.oy, X - g.ox);
    if (d < (m.outer + 4) * ui.k && C.norm2pi(th - g.st) <= g.sw) return { id: o.id, part: 'ang' };
  }
  var ordered = doc.objs.slice().sort(function (p, q) { return (p.z || 0) - (q.z || 0); });
  for (i = ordered.length - 1; i >= 0; i--) {     // topmost fill first
    o = ordered[i];
    if (!visible(o) || !o.fill) continue;
    if (o.t === 'poly' && C.insidePoly(o._g.pts, X, Y)) return { id: o.id, part: 'fill' };
    if (o.t === 'circ' && C.hyp(X - o._g.cx, Y - o._g.cy) < o._g.r) return { id: o.id, part: 'fill' };
  }
  return null;
}

/* ---------- snapping and picking for the construction tools --------------------- */

function gridSnap(v) { return ui.snap ? Math.round(v / ui.minor) * ui.minor : v; }
function tidy(v) { return Math.round(v * 1e6) / 1e6; }

// a new point for this position: an intersection, a point on something, or a free point
function snapSpec(px, py) {
  var X = ux(px), Y = uy(py), near = [], i, j, o, lim = pointTol() / view.z;
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i];
    if (!visible(o) || o.hide) continue;
    if (o.t !== 'seg' && o.t !== 'circ' && o.t !== 'arc' && o.t !== 'fn') continue;
    var d = curveDist(o, X, Y);
    if (d < lim * 1.3) near.push({ o: o, d: d });
  }
  var best = null, bd = lim;
  for (i = 0; i < near.length; i++) for (j = i + 1; j < near.length; j++) {
    if (near[i].o.t === 'fn' || near[j].o.t === 'fn') continue;
    var hits = C.intersectObjs(near[i].o, near[j].o);
    for (var h = 0; h < hits.length; h++) {
      var dd = C.hyp(hits[h].x - X, hits[h].y - Y);
      if (dd < bd) { bd = dd; best = { kind: 'int', o1: near[i].o.id, o2: near[j].o.id, i: h, x: hits[h].x, y: hits[h].y }; }
    }
  }
  if (best) return best;
  near.sort(function (a, b) { return a.d - b.d; });
  if (near.length && near[0].d < lineTol() / view.z) {
    var pr = C.projectOn(near[0].o, X, Y);
    if (pr) return { kind: 'on', h: near[0].o.id, u: pr.u, x: pr.x, y: pr.y };
  }
  return { kind: 'free', x: tidy(gridSnap(X)), y: tidy(gridSnap(Y)) };
}

function coincidentPoint(d, x, y) {
  for (var i = 0; i < d.objs.length; i++) {
    var o = d.objs[i];
    if (o.t === 'pt' && o._g && o._g.ok && C.hyp(o._g.x - x, o._g.y - y) < 1e-7) return o.id;
  }
  return null;
}

// turn a pick into a real point in document d
function materialize(d, pk) {
  if (pk.id != null) return pk.id;
  var s = pk.spec, id;
  if (s.kind === 'int') {
    id = coincidentPoint(d, s.x, s.y);
    if (id != null) return id;
    return C.add(d, { t: 'pt', k: 'int', o1: s.o1, o2: s.o2, i: s.i });
  }
  if (s.kind === 'on') return C.add(d, { t: 'pt', k: 'on', h: s.h, u: s.u });
  return C.add(d, { t: 'pt', k: 'free', x: s.x, y: s.y });
}

// kinds: P point, L line, C circle or arc, c circle by its inside, T anything that can carry ticks, D a bare position
function pickAt(px, py, kinds) {
  var o;
  if (kinds.indexOf('P') >= 0) { o = nearestPoint(px, py); if (o) return { k: 'P', id: o.id, x: o._g.x, y: o._g.y }; }
  var types = (kinds.indexOf('L') >= 0 || kinds.indexOf('T') >= 0 ? 'L' : '') + (kinds.indexOf('C') >= 0 || kinds.indexOf('c') >= 0 || kinds.indexOf('T') >= 0 ? 'C' : '');
  if (types) {
    o = nearestCurve(px, py, types);
    if (o && kinds.indexOf('T') >= 0 && o.t === 'circ') o = null;
    if (o) return { k: o.t === 'seg' ? 'L' : 'C', id: o.id };
  }
  if (kinds.indexOf('c') >= 0) {
    var X = ux(px), Y = uy(py), best = null;
    for (var i = 0; i < doc.objs.length; i++) {
      var q = doc.objs[i];
      if (q.t === 'circ' && visible(q) && C.hyp(X - q._g.cx, Y - q._g.cy) < q._g.r && (!best || q._g.r < best._g.r)) best = q;
    }
    if (best) return { k: 'C', id: best.id };
  }
  if (kinds.indexOf('P') >= 0) { var sp = snapSpec(px, py); return { k: 'P', id: null, spec: sp, x: sp.x, y: sp.y }; }
  if (kinds.indexOf('D') >= 0) return { k: 'D', x: ux(px), y: uy(py) };
  return null;
}

/* ---------- the tools ------------------------------------------------------------- */

var TOOLS = {};
function defTool(id, def) { def.id = id; TOOLS[id] = def; }
function pts(n) { return function (p) { return p.length < n ? 'P' : null; }; }
function segBetween(d, a, b) {
  for (var i = 0; i < d.objs.length; i++) { var o = d.objs[i]; if (o.t === 'seg' && o.k === 'pp' && ((o.a === a && o.b === b) || (o.a === b && o.b === a))) return o; }
  return null;
}
function primeName(d, id) {
  var o = C.getObj(d, id), base = o ? o.name : 'P', n = base + "'";
  for (var i = 0; i < 4; i++) { var used = false; for (var j = 0; j < d.objs.length; j++) if (d.objs[j].name === n) used = true; if (!used) return n; n += "'"; }
  return null;
}
function viewSpan() { return Math.min(ui.W, ui.H) / view.z; }

defTool('move', { name: 'Move', label: 'Move', key: 'v',
  hints: ['Drag points, names or whole shapes. Drag empty space to move the view. Click anything to restyle it.'],
  icon: '<path class="d" d="M6 3.5l12.5 7.6-5.5 1.3-2.7 5.1z"/>' });

defTool('point', { name: 'Point', label: 'Point', key: 'p',
  hints: ['Click to place a point. On a line or circle it stays on it. Where two things cross it marks the intersection.'],
  icon: '<circle class="d" cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7.6" stroke-dasharray="2.4 3"/>',
  next: pts(1), make: function (d, p) { return { sel: [p[0].id] }; } });

defTool('segment', { name: 'Segment', label: 'Segment', key: 's',
  hints: ['Click one end, or press and drag.', 'Click the other end.'],
  icon: '<path d="M5.5 18L18.5 6"/><circle class="d" cx="5.5" cy="18" r="2.1"/><circle class="d" cx="18.5" cy="6" r="2.1"/>',
  next: pts(2), make: function (d, p) { return { sel: [C.add(d, { t: 'seg', k: 'pp', a: p[0].id, b: p[1].id })] }; } });

defTool('line', { name: 'Line', label: 'Line', key: 'l',
  hints: ['Click a point the line passes through.', 'Click a second point. Then drag either end of the line to cut it where you want.'],
  icon: '<path d="M2.5 20L21.5 4"/><circle class="d" cx="8.4" cy="15" r="2.1"/><circle class="d" cx="15.6" cy="9" r="2.1"/>',
  next: pts(2), make: function (d, p) { return { sel: [C.add(d, { t: 'seg', k: 'pp', a: p[0].id, b: p[1].id, t0: -0.3, t1: 1.3 })] }; } });

function closedPicks(p) { return p.length >= 4 && p[p.length - 1].id === p[0].id; }
function makePolygon(d, p, edges) {
  var ids = p.map(function (x) { return x.id; }), out = [], i;
  if (ids[ids.length - 1] === ids[0]) ids.pop();
  if (ids.length < 3) return { sel: [] };
  if (!edges || ui.opts.polyFill) out.push(C.add(d, { t: 'poly', pts: ids, fill: ui.opts.fillCol, ft: ui.opts.fillTint }));
  if (edges) for (i = 0; i < ids.length; i++) {
    var a = ids[i], b = ids[(i + 1) % ids.length];
    if (!segBetween(d, a, b)) out.push(C.add(d, { t: 'seg', k: 'pp', a: a, b: b }));
  }
  return { sel: out.slice(0, 1) };
}
defTool('polygon', { name: 'Polygon', label: 'Polygon', key: 'g', open: true,
  hints: ['Click each corner in turn.', 'Click the next corner.', 'Click the next corner.', 'Keep going, then click the first corner again (or press Enter) to close the shape.'],
  icon: '<path class="t" d="M4.5 19h15L9.5 5z"/><circle class="d" cx="4.5" cy="19" r="1.8"/><circle class="d" cx="19.5" cy="19" r="1.8"/><circle class="d" cx="9.5" cy="5" r="1.8"/>',
  next: function (p) { return closedPicks(p) ? null : 'P'; }, make: function (d, p) { return makePolygon(d, p, true); } });

defTool('text', { name: 'Text', label: 'Text', key: 't',
  hints: ['Click where the text goes, then type it in the panel. Put maths between $ signs.'],
  icon: '<path d="M5.5 7V5h13v2M12 5v14M9 19h6"/>',
  next: function (p) { return p.length ? null : 'D'; },
  make: function (d, p, preview) {
    if (preview) return {};
    return { sel: [C.add(d, { t: 'txt', x: tidy(p[0].x), y: tidy(p[0].y), lb: 'text' })], focus: 'lb' };
  } });

defTool('circle', { name: 'Circle', label: 'Circle', key: 'c',
  hints: ['Click the centre, or press and drag.', 'Click a point the circle passes through.'],
  hintsAlt: ['Click the centre.', 'Click the line or circle it should touch.'],
  icon: '<circle cx="12" cy="12" r="8"/><circle class="d" cx="12" cy="12" r="1.9"/><circle class="d" cx="17.7" cy="6.4" r="1.9"/>',
  next: function (p) { return p.length === 0 ? 'P' : p.length === 1 ? (ui.opts.circMode === 'tangent' ? 'LC' : 'P') : null; },
  make: function (d, p) {
    if (p[1].k === 'P') return { sel: [C.add(d, { t: 'circ', k: 'cp', o: p[0].id, p: p[1].id })] };
    return { sel: [C.add(d, { t: 'circ', k: 'ct', o: p[0].id, h: p[1].id, i: 0 })] };
  } });

defTool('circleR', { name: 'Circle with a set radius', label: 'Radius', key: 'r',
  hints: ['Type the radius above, then click where the centre goes.'],
  icon: '<circle cx="12" cy="12" r="8"/><path d="M12 12h8"/><circle class="d" cx="12" cy="12" r="1.9"/>',
  next: pts(1), make: function (d, p) { return { sel: [C.add(d, typedAs({ t: 'circ', k: 'cr', o: p[0].id, r: Math.max(1e-6, +ui.opts.radius || 1) }, 'r', 'radius'))] }; } });

defTool('circle3', { name: 'Circle through three points', label: '3 points', key: '3',
  hints: ['Click the first point on the circle.', 'Click the second point.', 'Click the third point.'],
  icon: '<circle cx="12" cy="12" r="8"/><circle class="d" cx="5.1" cy="16" r="1.9"/><circle class="d" cx="18.9" cy="16" r="1.9"/><circle class="d" cx="10" cy="4.3" r="1.9"/>',
  next: pts(3), make: function (d, p) { return { sel: [C.add(d, { t: 'circ', k: '3p', a: p[0].id, b: p[1].id, c: p[2].id })] }; } });

defTool('diam', { name: 'Circle on a diameter', label: 'Diameter',
  hints: ['Click one end of the diameter.', 'Click the other end.'],
  icon: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16"/><circle class="d" cx="4" cy="12" r="1.9"/><circle class="d" cx="20" cy="12" r="1.9"/>',
  next: pts(2), make: function (d, p) { return { sel: [C.add(d, { t: 'circ', k: 'diam', a: p[0].id, b: p[1].id })] }; } });

defTool('compass', { name: 'Compass: copy a length as the radius', label: 'Compass',
  hints: ['Click the two points whose distance is the radius.', 'Click the second of those points.', 'Click where the centre goes.'],
  icon: '<path d="M12 4L6.5 19M12 4l5.5 15"/><path d="M8.2 14.5h7.6"/><circle class="d" cx="12" cy="4" r="1.8"/>',
  next: pts(3), make: function (d, p) { return { sel: [C.add(d, { t: 'circ', k: 'comp', a: p[0].id, b: p[1].id, o: p[2].id })] }; } });

defTool('arc', { name: 'Arc', label: 'Arc',
  hints: ['Click the centre of the arc.', 'Click where the arc starts.', 'Click the direction where it ends. Arcs run anticlockwise.'],
  icon: '<path d="M20 15A8.5 8.5 0 0 0 6.6 8.2"/><circle class="d" cx="11.8" cy="15" r="1.9"/><circle class="d" cx="20" cy="15" r="1.7"/><circle class="d" cx="6.6" cy="8.2" r="1.7"/>',
  next: pts(3), make: function (d, p) { return { sel: [C.add(d, { t: 'arc', o: p[0].id, a: p[1].id, b: p[2].id })] }; } });

defTool('incircle', { name: 'Incircle or excircle', label: 'Incircle',
  hints: ['Click the three corners of the triangle.', 'Click the second corner.', 'Click the third corner.'],
  hintsAlt: ['Click the corner opposite the excircle.', 'Click the second corner.', 'Click the third corner.'],
  icon: '<path d="M3 20h18L9 4z"/><circle cx="10.5" cy="14.8" r="5.2"/>',
  next: pts(3),
  make: function (d, p) {
    var ex = ui.opts.inMode === 'ex', id = C.add(d, { t: 'circ', k: ex ? 'ex' : 'in', a: p[0].id, b: p[1].id, c: p[2].id });
    if (ui.opts.withCentre) C.add(d, { t: 'pt', k: 'center', c: id, _prefer: ex ? ['J', 'I'] : ['I', 'J'] });
    return { sel: [id] };
  } });

defTool('tancircle', { name: 'Circle tangent to three things', label: 'Tangent circle',
  hints: ['Click three things for the circle to touch: lines, circles or points.', 'Click the second thing.', 'Click the third thing.'],
  icon: '<path d="M3 20h18M3 20L13 3"/><circle cx="11.7" cy="15" r="5"/>',
  next: function (p) { return p.length < 3 ? 'PLC' : null; },
  make: function (d, p, preview) {
    var ids = p.map(function (x) { return x.id; });
    C.evalDoc(d);
    var sols = C.tangentCircleSolutions(d, ids);
    function addSol(dd, s) { return C.add(dd, { t: 'circ', k: 'tan3', items: ids.slice(), hx: s.x, hy: s.y, hr: s.r, sig: s.sig }); }
    if (preview) { sols.forEach(function (s) { addSol(d, s); }); return {}; }
    if (!sols.length) return { fail: 'No circle touches all three of those.' };
    if (sols.length === 1) return { sel: [addSol(d, sols[0])] };
    return { chooser: sols.map(function (s) { return { kind: 'circ', x: s.x, y: s.y, r: s.r, make: function () { return addSol(doc, s); } }; }),
      note: 'There are ' + sols.length + ' such circles. Click the one you want.' };
  } });

defTool('midpoint', { name: 'Midpoint', label: 'Midpoint', key: 'm',
  hints: ['Click a segment, or the first of two points.', 'Click the second point.'],
  icon: '<path d="M4.5 18L19.5 6"/><circle class="d" cx="12" cy="12" r="2.7"/><circle cx="4.5" cy="18" r="1.5"/><circle cx="19.5" cy="6" r="1.5"/>',
  next: function (p) { return p.length === 0 ? 'PL' : (p[0].k === 'L' || p.length === 2) ? null : 'P'; },
  make: function (d, p) {
    var a, b;
    if (p[0].k === 'L') { var s = C.getObj(d, p[0].id); if (s.k !== 'pp' && s.k !== 'pbis') return { fail: 'Click a segment that joins two points.' }; a = s.a; b = s.b; }
    else { a = p[0].id; b = p[1].id; }
    return { sel: [C.add(d, { t: 'pt', k: 'mid', a: a, b: b, _prefer: ['M', 'N'] })] };
  } });

defTool('intersect', { name: 'Intersection', label: 'Meet', key: 'i',
  hints: ['Click the first line or circle.', 'Click the second. Every point where they meet is marked.'],
  icon: '<path d="M4 6.5l16 11M4 17.5l16-11"/><circle class="d" cx="12" cy="12" r="2.7"/>',
  next: function (p) { return p.length < 2 ? 'LC' : null; },
  make: function (d, p) {
    C.evalDoc(d);
    var hits = C.intersectObjs(C.getObj(d, p[0].id), C.getObj(d, p[1].id)), out = [];
    if (!hits.length) return { fail: 'Those two do not meet.' };
    for (var i = 0; i < hits.length; i++) {
      var ex = coincidentPoint(d, hits[i].x, hits[i].y);
      out.push(ex != null ? ex : C.add(d, { t: 'pt', k: 'int', o1: p[0].id, o2: p[1].id, i: i }));
    }
    return { sel: out };
  } });

function pointAndLine(p) { return p.length === 0 ? 'PL' : p.length === 1 ? (p[0].k === 'L' ? 'P' : 'L') : null; }
function splitPL(p) { return p[0].k === 'L' ? { l: p[0].id, p: p[1].id } : { l: p[1].id, p: p[0].id }; }

defTool('perp', { name: 'Perpendicular', label: 'Perpen\u00addicular',
  hints: ['Click a point and a line, in either order.', 'Now click the other one.'],
  icon: '<path d="M3 19h18M12 19V4.5M12 15h4v4"/>',
  next: pointAndLine,
  make: function (d, p) {
    var q = splitPL(p); C.evalDoc(d);
    var P = C.getObj(d, q.p)._g, L = C.getObj(d, q.l)._g, len = C.hyp(L.bx - L.ax, L.by - L.ay) || 1;
    var dist = Math.abs((P.x - L.ax) * (L.by - L.ay) - (P.y - L.ay) * (L.bx - L.ax)) / len;
    if (dist < 1e-7 * Math.max(1, len)) { var h = tidy(Math.max(0.5, viewSpan() / 6)); return { sel: [C.add(d, { t: 'seg', k: 'perp', p: q.p, l: q.l, t0: -h, t1: h })] }; }
    var f = C.add(d, { t: 'pt', k: 'foot', p: q.p, l: q.l, au: 1, _prefer: ['D', 'E', 'F', 'H'] });
    return { sel: [C.add(d, { t: 'seg', k: 'pp', a: q.p, b: f })] };
  } });

defTool('parallel', { name: 'Parallel line', label: 'Parallel',
  hints: ['Click a point and a line, in either order.', 'Now click the other one.'],
  icon: '<path d="M3 16.5L14.5 4.5M9.5 19.5L21 7.5"/>',
  next: pointAndLine,
  make: function (d, p) {
    var q = splitPL(p); C.evalDoc(d);
    var L = C.getObj(d, q.l)._g, h = tidy(Math.max(0.25, C.hyp(L.x1 - L.x0, L.y1 - L.y0) / 2));
    return { sel: [C.add(d, { t: 'seg', k: 'para', p: q.p, l: q.l, t0: -h, t1: h })] };
  } });

defTool('bisector', { name: 'Angle bisector', label: 'Bisector',
  hints: ['Click a point on one arm of the angle.', 'Click the corner.', 'Click a point on the other arm.'],
  icon: '<path d="M4 20h17M4 20L15 4.5"/><path d="M4 20l15.5-8.6" stroke-dasharray="2.6 2.6"/>',
  next: pts(3),
  make: function (d, p) {
    C.evalDoc(d);
    var A = C.getObj(d, p[0].id)._g, O = C.getObj(d, p[1].id)._g, B = C.getObj(d, p[2].id)._g;
    var la = C.hyp(A.x - O.x, A.y - O.y), lb = C.hyp(B.x - O.x, B.y - O.y);
    var fx = (lb * A.x + la * B.x) / (la + lb), fy = (lb * A.y + la * B.y) / (la + lb), len = C.hyp(fx - O.x, fy - O.y);
    var o = { t: 'seg', k: 'bis', a: p[0].id, o: p[1].id, b: p[2].id, t0: 0, t1: tidy(len > 1e-6 ? len : Math.max(la, lb)) };
    var opp = segBetween(d, p[0].id, p[2].id);
    if (opp) o.s1 = { o: opp.id, i: 0 };
    return { sel: [C.add(d, o)] };
  } });

defTool('pbis', { name: 'Perpendicular bisector', label: 'Perp. bisector',
  hints: ['Click a segment, or the first of two points.', 'Click the second point.'],
  icon: '<path d="M4 15.5h16M12 4v16"/><path d="M7.2 13.6v3.8M16.8 13.6v3.8"/>',
  next: function (p) { return p.length === 0 ? 'PL' : (p[0].k === 'L' || p.length === 2) ? null : 'P'; },
  make: function (d, p) {
    var a, b;
    if (p[0].k === 'L') { var s = C.getObj(d, p[0].id); if (s.k !== 'pp') return { fail: 'Click a segment that joins two points.' }; a = s.a; b = s.b; }
    else { a = p[0].id; b = p[1].id; }
    C.evalDoc(d);
    var A = C.getObj(d, a)._g, B = C.getObj(d, b)._g, h = tidy(Math.max(0.25, C.hyp(B.x - A.x, B.y - A.y) / 2));
    return { sel: [C.add(d, { t: 'seg', k: 'pbis', a: a, b: b, t0: -h, t1: h })] };
  } });

defTool('tangent', { name: 'Tangent lines', label: 'Tangents',
  hints: ['Click a point and a circle for the tangents through that point, or click two circles for their common tangents.', 'Click the circle, or the second circle.'],
  icon: '<circle cx="10.5" cy="14.5" r="6"/><path d="M2.5 8.5h19"/><circle class="d" cx="10.5" cy="8.5" r="1.8"/>',
  next: function (p) { return p.length === 0 ? 'PC' : p.length === 1 ? (p[0].k === 'P' ? 'C' : 'PC') : null; },
  make: function (d, p, preview) {
    C.evalDoc(d);
    var circles = p.filter(function (x) { return x.k === 'C'; }), point = p.filter(function (x) { return x.k === 'P'; })[0];
    if (point) {
      var Pg = C.getObj(d, point.id)._g, cg = C.getObj(d, circles[0].id)._g, tp = C.tangentPoints(Pg.x, Pg.y, cg.cx, cg.cy, cg.r), out = [];
      if (!tp.length) return { fail: 'That point is inside the circle, so no tangent passes through it.' };
      if (tp.length === 1) return { sel: [C.add(d, { t: 'seg', k: 'tan', p: point.id, c: circles[0].id, t0: tidy(-cg.r), t1: tidy(cg.r) })] };
      for (var i = 0; i < 2; i++) {
        var t = C.add(d, { t: 'pt', k: 'tan', p: point.id, c: circles[0].id, i: i, au: 1 });
        out.push(C.add(d, { t: 'seg', k: 'pp', a: point.id, b: t, t1: 1.25 }));
      }
      return { sel: out };
    }
    if (circles[0].id === circles[1].id) return { fail: 'Click two different circles.' };
    var g1 = C.getObj(d, circles[0].id)._g, g2 = C.getObj(d, circles[1].id)._g;
    var ct = C.commonTangents(g1.cx, g1.cy, g1.r, g2.cx, g2.cy, g2.r), cands = [];
    function addLine(dd, k) {
      var t1 = C.add(dd, { t: 'pt', k: 'ctan', c1: circles[0].id, c2: circles[1].id, i: k, wh: 1, au: 1 });
      var t2 = C.add(dd, { t: 'pt', k: 'ctan', c1: circles[0].id, c2: circles[1].id, i: k, wh: 2, au: 1 });
      return C.add(dd, { t: 'seg', k: 'pp', a: t1, b: t2, t0: -0.2, t1: 1.2 });
    }
    ct.forEach(function (c, k) {
      if (!c || C.hyp(c.x1 - c.x2, c.y1 - c.y2) < 1e-7) return;
      if (preview) addLine(d, k);
      else cands.push({ kind: 'line', x1: c.x1, y1: c.y1, x2: c.x2, y2: c.y2, make: function () { return addLine(doc, k); } });
    });
    if (preview) return {};
    if (!cands.length) return { fail: 'These circles have no common tangent line (one lies inside the other).' };
    return { chooser: cands, note: 'Click each tangent you want to keep.' };
  } });

defTool('fixedlen', { name: 'Segment of a set length', label: 'Set length',
  hints: ['Type the length above, then click where the segment starts.', 'Click in the direction it should go. You can swing it round afterwards.'],
  icon: '<path d="M3 15.5h18M3 12v7M21 12v7M9 13.6v3.8M15 13.6v3.8"/>',
  next: function (p) { return p.length === 0 ? 'P' : p.length === 1 ? 'D' : null; },
  make: function (d, p) {
    C.evalDoc(d);
    var A = C.getObj(d, p[0].id)._g, ang = Math.atan2(p[1].y - A.y, p[1].x - A.x);
    if (ui.snap) ang = Math.round(ang / (PI / 36)) * (PI / 36);
    var q = C.add(d, typedAs({ t: 'pt', k: 'dist', a: p[0].id, len: Math.max(1e-6, +ui.opts.length || 1), ang: ang }, 'len', 'length'));
    return { sel: [C.add(d, { t: 'seg', k: 'pp', a: p[0].id, b: q })] };
  } });

defTool('reflect', { name: 'Reflect a point', label: 'Reflect',
  hints: ['Click the point to reflect.', 'Click the mirror: a line, or a point to reflect through.'],
  icon: '<path d="M12 3v18" stroke-dasharray="2.4 2.6"/><circle class="d" cx="5.5" cy="12" r="2.2"/><circle cx="18.5" cy="12" r="2.2"/>',
  next: function (p) { return p.length === 0 ? 'P' : p.length === 1 ? 'PL' : null; },
  make: function (d, p) {
    var o = p[1].k === 'L' ? { t: 'pt', k: 'refl', p: p[0].id, l: p[1].id } : { t: 'pt', k: 'reflp', p: p[0].id, q: p[1].id };
    var nm = primeName(d, p[0].id); if (nm) o.name = nm;
    return { sel: [C.add(d, o)] };
  } });

defTool('rotate', { name: 'Rotate a point', label: 'Rotate',
  hints: ['Type the angle above, then click the point to turn.', 'Click the centre to turn it about. Positive angles turn anticlockwise.'],
  icon: '<path d="M19 12.5a7 7 0 1 1-2.4-5.3"/><path d="M17.4 3.2v4.3h-4.3"/><circle class="d" cx="12" cy="12.5" r="1.7"/>',
  next: pts(2),
  make: function (d, p) {
    var o = { t: 'pt', k: 'rot', p: p[0].id, q: p[1].id, deg: +ui.opts.angle || 0 }, nm = primeName(d, p[0].id);
    if (nm) o.name = nm;
    return { sel: [C.add(d, o)] };
  } });

defTool('tricenter', { name: 'Centre of a triangle', label: 'Centre',
  hints: ['Pick which centre above, then click the three corners.', 'Click the second corner.', 'Click the third corner.'],
  icon: '<path d="M3.5 19.5h17L9.5 4.5z"/><circle class="d" cx="10.8" cy="14.2" r="2.2"/>',
  next: pts(3),
  make: function (d, p) {
    var wh = ui.opts.center;
    return { sel: [C.add(d, { t: 'pt', k: 'tri', a: p[0].id, b: p[1].id, c: p[2].id, wh: wh, _prefer: [wh] })] };
  } });

defTool('angle', { name: 'Angle mark', label: 'Angle', key: 'a',
  hints: ['Click a point on one arm of the angle.', 'Click the corner.', 'Click a point on the other arm. A right angle gets a square.'],
  icon: '<path d="M4 19h17M4 19L16 5"/><path d="M12.6 19a8.6 8.6 0 0 0-3-6.5"/>',
  next: pts(3), make: function (d, p) { return { sel: [C.add(d, { t: 'ang', a: p[0].id, o: p[1].id, b: p[2].id })] }; } });

defTool('ticks', { name: 'Tick marks', label: 'Ticks', key: 'k', instant: true,
  hints: ['Pick how many ticks above, then click each segment that should carry them. Click a marked segment again to clear it.'],
  icon: '<path d="M3 17.5L21 7"/><path d="M9.3 10.5l2.2 3.8M12.3 8.8l2.2 3.8"/>',
  next: function () { return 'T'; },
  apply: function (pk) {
    var o = byId(pk.id), n = +ui.opts.tickN || 1, kind = ui.opts.tickT || 'stick';
    if (o.tk === n && (o.tkt || 'stick') === kind) { delete o.tk; delete o.tkt; }
    else { o.tk = n; if (kind === 'stick') delete o.tkt; else o.tkt = kind; }
  } });

defTool('fill', { name: 'Fill', label: 'Fill', key: 'f', open: true,
  hints: ['Click inside a circle to fill it, or click the corners of a region one by one.', 'Click the next corner.', 'Click the next corner.', 'Keep going, then click the first corner again (or press Enter).'],
  icon: '<path class="t" d="M4.5 19h15L9.5 5z"/><path d="M4.5 19h15L9.5 5z" stroke-dasharray="2.4 2.8"/>',
  next: function (p) { return p.length === 0 ? 'Pc' : (p[0].k === 'C' || closedPicks(p)) ? null : 'P'; },
  make: function (d, p, preview) {
    if (p[0].k === 'C') {
      if (preview) return {};
      var o = C.getObj(d, p[0].id);
      if (o.fill) { delete o.fill; delete o.ft; delete o.fo; } else { o.fill = ui.opts.fillCol; o.ft = ui.opts.fillTint; }
      return { sel: [o.id] };
    }
    return makePolygon(d, p, false);
  } });

defTool('graph', { name: 'Graph of a function', label: 'Graph',
  hints: ['Type a formula in x above and press Add. Points placed on the curve stay on it.'],
  icon: '<path d="M4.5 4v15.5H20"/><path d="M5.5 16.5c4 0 3.6-9.5 7.2-9.5s3.2 6 6.8 6"/>' });

var RAIL = [
  ['Basics', ['move', 'point', 'segment', 'line', 'polygon', 'text']],
  ['Circles', ['circle', 'circleR', 'circle3', 'diam', 'compass', 'arc', 'incircle', 'tancircle']],
  ['Construct', ['midpoint', 'intersect', 'perp', 'parallel', 'bisector', 'pbis', 'tangent', 'fixedlen', 'reflect', 'rotate', 'tricenter']],
  ['Mark', ['angle', 'ticks', 'fill', 'graph']]
];

/* ---------- running a tool ------------------------------------------------------------ */

function setTool(name) {
  if (!TOOLS[name]) return;
  cancelOp();
  ui.tool = name; ui.cand = null;
  updateToolUi();
  invalidate();
}

// drop a half-finished construction and anything it created
function cancelOp() {
  if (ui.chooser) { endChooser(); return; }
  if (ui.opSnap) { restore(ui.opSnap); ui.opSnap = null; changed(); }
  ui.picks = []; ui.cand = null;
}

function samePick(a, b) { return a && b && a.k === b.k && a.id != null && a.id === b.id; }

function doPick(px, py) {
  var T = TOOLS[ui.tool]; if (!T || !T.next) return;
  var kinds = T.next(ui.picks); if (!kinds) return;
  var pk = pickAt(px, py, kinds); if (!pk) return;
  if (T.instant) { edit(function () { T.apply(pk); }); return; }
  var n = ui.picks.length;
  if (n && samePick(pk, ui.picks[n - 1])) return;
  if (pk.id != null && !(T.open && n >= 3 && pk.id === ui.picks[0].id)) {
    for (var i = 0; i < n; i++) if (samePick(pk, ui.picks[i])) { toast('You already clicked that one.'); return; }
  }
  if (!ui.opSnap) ui.opSnap = snapshot();
  if (pk.k === 'P' && pk.id == null) pk.id = materialize(doc, pk);
  ui.picks.push(pk);
  C.evalDoc(doc);
  if (!T.next(ui.picks)) completeOp(); else { updateToolUi(); invalidate(); }
}

function completeOp() {
  var T = TOOLS[ui.tool], res = T.make(doc, ui.picks, false) || {};
  if (res.fail) { restore(ui.opSnap); ui.opSnap = null; ui.picks = []; toast(res.fail); changed(); return; }
  if (res.chooser) {
    C.evalDoc(doc);
    ui.chooser = { cands: res.chooser, made: [], note: res.note };
    ui.picks = []; ui.cand = null;
    updateToolUi(); invalidate();
    return;
  }
  pushUndo(ui.opSnap); ui.opSnap = null; ui.picks = []; ui.cand = null;
  ui.sel = res.sel || [];
  changed();
  if (res.focus) { showSheet('style'); focusField(res.focus); }
}

// finish a polygon or fill region without clicking the first corner again
function finishOpen() {
  var T = TOOLS[ui.tool];
  if (!T || !T.open || ui.picks.length < 3 || ui.picks[0].k !== 'P') return false;
  ui.picks.push(ui.picks[0]);
  completeOp();
  return true;
}

function chooseAt(px, py) {
  var ch = ui.chooser, X = ux(px), Y = uy(py), best = -1, bd = (ui.touch ? 26 : 14) / view.z;
  for (var i = 0; i < ch.cands.length; i++) {
    var c = ch.cands[i], d;
    if (c.kind === 'circ') d = Math.abs(C.hyp(X - c.x, Y - c.y) - c.r);
    else d = C.distToSeg({ x0: c.x1, y0: c.y1, x1: c.x2, y1: c.y2 }, X, Y);
    if (d < bd) { bd = d; best = i; }
  }
  if (best < 0) return;
  var one = ch.cands[best].kind === 'circ';      // tangent circles: one answer is what people want
  ch.made.push(ch.cands[best].make());
  ch.cands.splice(best, 1);
  C.evalDoc(doc);
  if (!ch.cands.length || one) endChooser(); else { updateToolUi(); invalidate(); }
}
function chooseAll() {
  var ch = ui.chooser; if (!ch) return;
  ch.cands.forEach(function (c) { ch.made.push(c.make()); });
  ch.cands = [];
  endChooser();
}
function endChooser() {
  var ch = ui.chooser; if (!ch) return;
  ui.chooser = null;
  if (ch.made.length) { pushUndo(ui.opSnap); ui.sel = ch.made; }
  else if (ui.opSnap) restore(ui.opSnap);
  ui.opSnap = null; ui.picks = [];
  changed();
}

// what the pending pick would produce, built on a scratch copy of the drawing
function previewObjs() {
  var T = TOOLS[ui.tool];
  if (!T || !T.next || T.instant || ui.chooser || !ui.cand) return [];
  var kinds = T.next(ui.picks); if (!kinds) return [];
  var d = C.cloneDoc(doc), first = doc.nextId, picks = ui.picks.slice(), pk = {}, key;
  for (key in ui.cand) pk[key] = ui.cand[key];
  C.evalDoc(d);
  if (pk.k === 'P' && pk.id == null) pk.id = materialize(d, pk);
  var n = picks.length;
  if (n && samePick(pk, picks[n - 1])) return [];
  picks.push(pk);
  C.evalDoc(d);
  if (!T.next(picks)) { try { T.make(d, picks, true); } catch (e) { /* preview only */ } }
  C.evalDoc(d);
  var out = d.objs.filter(function (o) { return o.id >= first && o._g && o._g.ok; });
  out.trail = picks.filter(function (x) { return x.k === 'P'; }).map(function (x) { var q = C.getObj(d, x.id); return q && q._g && q._g.ok ? q._g : null; }).filter(Boolean);
  if (pk.k === 'D') out.trail.push({ x: pk.x, y: pk.y });
  out.pending = !!T.next(picks);
  return out;
}

/* ---------- pointer input --------------------------------------------------------------- */

var ptrs = new Map();
function local(e) { var r = el.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function threshold() { return ui.touch ? 9 : 4; }

function zoomAt(px, py, f) {
  var X = ux(px), Y = uy(py);
  view.z = C.clamp(view.z * f, 2, 20000);
  view.cx = X - (px - ui.W / 2) / view.z; view.cy = Y + (py - ui.H / 2) / view.z;
  invalidate();
}

function onDown(e) {
  if (e.target.closest && e.target.closest('.canvas-tools, .canvas-note, .inline-edit')) return;
  ui.autoFit = false;
  ui.touch = e.pointerType === 'touch' || e.pointerType === 'pen';
  if (document.activeElement && document.activeElement !== el.canvas && document.activeElement.blur) document.activeElement.blur();
  try { el.canvas.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
  var p = local(e);
  ptrs.set(e.pointerId, p);
  e.preventDefault();
  if (ptrs.size === 2) { startPinch(); return; }
  if (ptrs.size > 2) return;
  var pr = ui.press = { id: e.pointerId, x: p.x, y: p.y, moved: false, shift: e.shiftKey, alt: e.altKey };
  if (e.button === 1 || e.button === 2 || ui.space) pr.mode = 'pan';
  else if (ui.chooser) pr.mode = 'choose';
  else if (ui.tool === 'move') {
    pr.hit = hitTest(p.x, p.y);
    pr.mode = pr.hit ? 'grab' : (e.shiftKey || ui.opts.multi ? 'marquee' : 'pan');   // Shift, or Select several: drag a box
  } else pr.mode = 'tool';
  if (pr.mode === 'pan') { pr.cx = view.cx; pr.cy = view.cy; }
}

function onMove(e) {
  var p = local(e);
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
  if (ui.pinch) { if (ptrs.size >= 2) movePinch(); return; }
  var pr = ui.press;
  if (!pr || pr.id !== e.pointerId) { hoverAt(p, e); return; }
  if (!pr.moved && C.hyp(p.x - pr.x, p.y - pr.y) < threshold()) return;
  var first = !pr.moved;
  pr.moved = true;
  switch (pr.mode) {
    case 'pan':
      view.cx = pr.cx - (p.x - pr.x) / view.z; view.cy = pr.cy + (p.y - pr.y) / view.z;
      el.canvas.classList.add('panning'); invalidate(); break;
    case 'grab':
      if (first) startDrag(pr, e);
      if (ui.drag) { moveDrag(p, e); invalidate(); }
      break;
    case 'marquee': pr.mx = p.x; pr.my = p.y; invalidate(); break;
    case 'tool':
      if (first) {
        // press and drag: the press is the first click, the release is the second
        var T = TOOLS[ui.tool], k0 = T.next ? T.next(ui.picks) : null;
        if (k0 && k0.indexOf('P') >= 0 && !T.instant && !ui.picks.length) { doPick(pr.x, pr.y); pr.dragPick = ui.picks.length > 0; }
      }
      hoverAt(p, e);
      break;
  }
}

function onUp(e) {
  var p = local(e), pr = ui.press;
  ptrs.delete(e.pointerId);
  try { el.canvas.releasePointerCapture(e.pointerId); } catch (err) { /* fine */ }
  if (ui.pinch) { if (ptrs.size < 2) { ui.pinch = null; ui.press = null; } return; }
  if (!pr || pr.id !== e.pointerId) return;
  ui.press = null;
  el.canvas.classList.remove('panning', 'dragging');
  switch (pr.mode) {
    case 'choose': if (!pr.moved) chooseAt(p.x, p.y); break;
    case 'tool':
      if (!pr.moved) doPick(p.x, p.y);
      else if (pr.dragPick && ui.picks.length) doPick(p.x, p.y);
      break;
    case 'grab':
      if (ui.drag) endDrag();
      else if (!pr.moved) {
        var now = Date.now(), lc = ui.lastClick;
        var twice = lc && now - lc.t < 450 && lc.id === pr.hit.id && Math.abs(lc.x - p.x) < 14 && Math.abs(lc.y - p.y) < 14 && !pr.shift && !ui.opts.multi;
        ui.lastClick = twice ? null : { t: now, id: pr.hit.id, x: p.x, y: p.y };
        if (twice) doubleClick(pr.hit); else clickSelect(pr.hit, pr.shift || ui.opts.multi);
      }
      break;
    case 'pan':
      if (!pr.moved && ui.tool === 'move' && !pr.shift && !ui.opts.multi && ui.sel.length) setSel([]);
      break;
    case 'marquee':
      if (pr.moved) marqueeSelect(pr.x, pr.y, p.x, p.y);
      break;
  }
  invalidate();
}

function onCancel(e) {
  ptrs.delete(e.pointerId);
  if (ui.drag) { restore(ui.drag.snap); ui.drag = null; changed(); }
  ui.press = null; ui.pinch = ptrs.size >= 2 ? ui.pinch : null;
  el.canvas.classList.remove('panning', 'dragging');
}

function startPinch() {
  if (ui.drag) { restore(ui.drag.snap); ui.drag = null; changed(); }
  var pr = ui.press;
  if (pr && pr.dragPick) cancelOp();
  ui.press = null;
  var a = [], it = ptrs.values(), v;
  while (!(v = it.next()).done) a.push(v.value);
  var mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2;
  ui.pinch = { d: Math.max(10, C.hyp(a[0].x - a[1].x, a[0].y - a[1].y)), z: view.z, X: ux(mx), Y: uy(my) };
}
function movePinch() {
  var a = [], it = ptrs.values(), v;
  while (!(v = it.next()).done) a.push(v.value);
  var mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2, d = Math.max(10, C.hyp(a[0].x - a[1].x, a[0].y - a[1].y));
  view.z = C.clamp(ui.pinch.z * d / ui.pinch.d, 2, 20000);
  view.cx = ui.pinch.X - (mx - ui.W / 2) / view.z; view.cy = ui.pinch.Y + (my - ui.H / 2) / view.z;
  invalidate();
}

function onWheel(e) {
  e.preventDefault();
  ui.autoFit = false;
  var p = local(e), dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
  zoomAt(p.x, p.y, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0016)));
}

function hoverAt(p, e) {
  var T = TOOLS[ui.tool];
  if (ui.chooser) { ui.cand = null; ui.hover = null; return; }
  if (ui.tool === 'move') {
    var h = hitTest(p.x, p.y), id = h ? h.id + ':' + h.part : null;
    el.canvas.classList.toggle('over-item', !!h);
    if (id !== ui.hoverKey) { ui.hoverKey = id; ui.hover = h; invalidate(); }
    return;
  }
  if (!T.next) return;
  var kinds = T.next(ui.picks);
  ui.cand = kinds ? pickAt(p.x, p.y, kinds) : null;
  if (ui.cand) { ui.cand.px = p.x; ui.cand.py = p.y; }
  invalidate();
}
function onLeave() { if (!ui.press) { ui.cand = null; ui.hover = null; ui.hoverKey = null; invalidate(); } }

/* ---------- selecting -------------------------------------------------------------------- */

function clickSelect(hit, additive) {
  if (!hit) { if (!additive) setSel([]); return; }
  var id = hit.id, i = ui.sel.indexOf(id);
  if (additive) { if (i >= 0) ui.sel.splice(i, 1); else ui.sel.push(id); setSel(ui.sel.slice()); }
  else setSel([id]);
  showSheetHint();
}

function marqueeSelect(x0, y0, x1, y1) {
  var a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(y0, y1), d = Math.max(y0, y1), out = [];
  function inside(x, y) { var X = sx(x), Y = sy(y); return X >= a && X <= b && Y >= c && Y <= d; }
  doc.objs.forEach(function (o) {
    var g = o._g; if (!g || !g.ok) return;
    if (o.t === 'pt' || o.t === 'txt') { if (inside(g.x, g.y)) out.push(o.id); }
    else if (o.t === 'seg') { if (inside(g.x0, g.y0) && inside(g.x1, g.y1)) out.push(o.id); }
    else if (o.t === 'circ' || o.t === 'arc') { if (inside(g.cx - g.r, g.cy - g.r) && inside(g.cx + g.r, g.cy + g.r)) out.push(o.id); }
    else if (o.t === 'ang') { if (inside(g.ox, g.oy)) out.push(o.id); }
    else if (o.t === 'poly') { if (g.pts.every(function (p) { return inside(p.x, p.y); })) out.push(o.id); }
  });
  setSel(out);
}

// a value typed in the tool strip as sqrt(3) or 3/2 is remembered on the new object, so the code can say it exactly
function typedAs(o, field, opt) {
  var src = optSrc[opt];
  if (src && Math.abs(C.evalNumber(src) - o[field]) < 1e-9) { o.ex = {}; o.ex[field] = src; }
  return o;
}

/* ---------- double click: edit text in place, or take the whole shape ------------------------- */

function doubleClick(hit) {
  var o = byId(hit.id); if (!o) return;
  if (o.t === 'txt' || o.t === 'pt' || hit.part === 'lab') { editText(o); return; }
  var all = C.connected(doc, [o.id]);
  if (all.length > 1) { setSel(all); toast('Whole shape selected. Drag it, restyle it or duplicate it.'); }
  else if (o.t === 'seg' || o.t === 'arc' || o.t === 'ang') editText(o);
}

// a small box on the drawing, right where the text is
function editText(o) {
  closeInlineEdit();
  var key = o.t === 'pt' ? (o.lab ? 'lab' : 'name') : 'lb', g = o._g || {}, L = null, i;
  for (i = 0; i < ui.layout.length; i++) if (ui.layout[i].it.id === o.id) L = ui.layout[i];
  var ax = g.x !== undefined ? g.x : g.ox !== undefined ? g.ox : g.cx !== undefined ? g.cx : (g.x0 + g.x1) / 2;
  var ay = g.y !== undefined ? g.y : g.oy !== undefined ? g.oy : g.cy !== undefined ? g.cy : (g.y0 + g.y1) / 2;
  var X = L ? L.x0 - 6 : sx(ax) + 8, Y = L ? L.y0 - 5 : sy(ay) - 30;
  if (ui.sel.length !== 1 || ui.sel[0] !== o.id) setSel([o.id]);
  var inp = h('input', { type: 'text', class: 'tex inline-edit', 'data-keys': 'tex', 'data-key': 'inline', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false',
    'aria-label': key === 'name' ? 'Name of the point' : 'Text', placeholder: key === 'name' ? 'name' : 'label', value: o[key] === undefined ? '' : o[key],
    oninput: function () { liveSet(function () { var v = inp.value; if (v === '') delete o[key]; else o[key] = v; if (key === 'lb' && o.lbm) delete o.lbm; }); },
    onkeydown: function (e) { if (e.key === 'Enter' || e.key === 'Escape') { e.stopPropagation(); inp.blur(); } },
    onblur: function () {
      if (ui.inline !== inp) return;
      ui.inline = null;
      var v = inp.value.replace(/\s+$/, '');
      if (ui.liveSnap) { if (v === '') delete o[key]; else o[key] = v; if (key === 'name' && !o.name) o.name = C.nextName(doc); }
      inp.remove();
      liveEnd(); changed();
    } });
  inp.style.left = Math.round(Math.max(4, Math.min(ui.W - 190, X))) + 'px';
  inp.style.top = Math.round(Math.max(4, Math.min(ui.H - 40, Y))) + 'px';
  el.canvas.appendChild(inp);
  ui.inline = inp;
  inp.focus(); inp.select();
}
function closeInlineEdit() { if (ui.inline) ui.inline.blur(); }

/* ---------- copying ------------------------------------------------------------------------ */

// one grid step, or a few when zoomed far out, so the copy sits clear of the original
function copyStep() { return ui.minor * Math.max(1, Math.round(26 / (view.z * ui.minor))); }

function onScreen(ids) {
  for (var i = 0; i < ids.length; i++) {
    var o = byId(ids[i]), g = o && o._g;
    if (!g || !g.ok) continue;
    var x = g.x !== undefined ? g.x : g.cx !== undefined ? g.cx : g.x0, y = g.y !== undefined ? g.y : g.cy !== undefined ? g.cy : g.y0;
    if (x === undefined) continue;
    var X = sx(x), Y = sy(y);
    if (X >= 0 && X <= ui.W && Y >= 0 && Y <= ui.H) return true;
  }
  return false;
}

// add a copy n steps down and to the right, and leave it selected so it can be dragged straight away
function placeCopy(clip, n) {
  if (!clip || !clip.objs.length) return false;
  if (ui.tool !== 'move') setTool('move');
  var d = copyStep() * n, res;
  edit(function () { res = C.pasteIn(doc, clip, d, -d); ui.sel = res.top.length ? res.top : res.ids; });
  if (!onScreen(res.ids)) fitView();
  return true;
}

function duplicateSelection() {
  if (!ui.sel.length) { toast('Select something first, then duplicate it.'); return; }
  if (placeCopy(C.copyOut(doc, ui.sel), 1)) toast('Copy made. Drag it where you want it.', 'Undo', undo);
}

function copySelection(cut) {
  if (!ui.sel.length) return false;
  ui.clip = C.copyOut(doc, ui.sel);
  ui.clipN = cut ? -1 : 0;                                   // after a cut the first paste goes back where it was
  if (cut) deleteSelection();
  toast((cut ? 'Cut. ' : 'Copied. ') + 'Paste with Ctrl+V.');
  return true;
}

function pasteSelection() {
  if (!ui.clip) return false;
  ui.clipN = (ui.clipN || 0) + 1;
  return placeCopy(ui.clip, ui.clipN);
}

function selectWholeShape() {
  if (!ui.sel.length) return;
  if (ui.tool !== 'move') setTool('move');
  setSel(C.connected(doc, ui.sel));
}

/* ---------- dragging ----------------------------------------------------------------------- */

function startDrag(pr, e) {
  var hit = pr.hit, o = byId(hit.id); if (!o) return;
  var d = ui.drag = { snap: snapshot(), X0: ux(pr.x), Y0: uy(pr.y), changed: false };
  el.canvas.classList.add('dragging');
  if (hit.part === 'h0' || hit.part === 'h1') {
    d.kind = 'end'; d.id = o.id; d.end = hit.part === 'h1' ? 1 : 0;
    var hp = handlePos(o._g, d.end);
    d.gx = hp.ex - pr.x; d.gy = hp.ey - pr.y;       // from the grab point to the actual end
    return;
  }
  if (hit.part === 'lab') {
    if (hit.kind === 'pt') { d.kind = 'ptlab'; d.id = o.id; }
    else if (hit.kind === 'seg') { d.kind = 'seglab'; d.id = o.id; }
    else if (hit.kind === 'txt') { d.kind = 'group'; d.movers = [{ o: o, x: o.x, y: o.y }]; }
    else { d.kind = 'none'; }
    if (ui.sel.indexOf(o.id) < 0) setSel([o.id]);
    return;
  }
  if (ui.sel.indexOf(o.id) < 0) setSel(pr.shift || ui.opts.multi ? ui.sel.concat([o.id]) : [o.id]);
  if (o.t === 'ang') { d.kind = 'none'; return; }
  if (ui.sel.length === 1 && o.t === 'pt' && (o.k === 'on' || o.k === 'dist' || o.k === 'free')) { d.kind = o.k; d.id = o.id; d.ox = o.x; d.oy = o.y; return; }
  d.kind = 'group';
  d.movers = C.freeAncestors(doc, ui.sel).map(function (q) { return { o: q, x: q.x, y: q.y }; });
  if (!d.movers.length) toast('This shape is built from other things, so it moves when they move.');
}

function moveDrag(p, e) {
  var d = ui.drag, X = ux(p.x), Y = uy(p.y), o = d.id != null ? byId(d.id) : null, g, i;
  var free = e.altKey;
  d.changed = true;
  switch (d.kind) {
    case 'free':
      o.x = tidy(free ? X : gridSnap(X)); o.y = tidy(free ? Y : gridSnap(Y)); break;
    case 'on':
      var pr = C.projectOn(byId(o.h), X, Y); if (pr) o.u = pr.u; break;
    case 'dist':
      g = byId(o.a)._g; o.ang = Math.atan2(Y - g.y, X - g.x);
      if (ui.snap && !free) o.ang = Math.round(o.ang / (PI / 36)) * (PI / 36);
      break;
    case 'group':
      var dx = X - d.X0, dy = Y - d.Y0;
      if (ui.snap && !free) { dx = Math.round(dx / ui.minor) * ui.minor; dy = Math.round(dy / ui.minor) * ui.minor; }
      for (i = 0; i < d.movers.length; i++) { d.movers[i].o.x = tidy(d.movers[i].x + dx); d.movers[i].o.y = tidy(d.movers[i].y + dy); }
      break;
    case 'end': dragEnd(o, d.end, p.x + d.gx, p.y + d.gy, free); break;
    case 'ptlab': dragPointLabel(o, p.x, p.y); break;
    case 'seglab': dragSegLabel(o, X, Y, p.x, p.y); break;
  }
  C.evalDoc(doc);
}

function endDrag() {
  var d = ui.drag; ui.drag = null;
  if (d.changed) { pushUndo(d.snap); changed(); }
}

// drag one end of a line along itself; it catches on crossings and on its own defining points
function dragEnd(o, end, px, py, free) {
  var g = o._g, dx = g.bx - g.ax, dy = g.by - g.ay, L2 = dx * dx + dy * dy; if (L2 < 1e-24) return;
  var t = ((ux(px) - g.ax) * dx + (uy(py) - g.ay) * dy) / L2;
  var pxPerT = Math.sqrt(L2) * view.z, lim = (ui.touch ? 16 : 9) / pxPerT, best = null, bd = lim, i, j;
  if (!free) {
    if (o.k === 'pp') { [0, 1].forEach(function (v) { if (Math.abs(t - v) < bd) { bd = Math.abs(t - v); best = { t: v }; } }); }
    for (i = 0; i < doc.objs.length; i++) {
      var q = doc.objs[i];
      if (q.id === o.id || !visible(q) || q.hide || (q.t !== 'seg' && q.t !== 'circ' && q.t !== 'arc')) continue;
      var ts = C.intersectWithCarrier(g, q);
      for (j = 0; j < ts.length; j++) if (Math.abs(t - ts[j]) < bd) { bd = Math.abs(t - ts[j]); best = { t: ts[j], o: q.id, i: j }; }
    }
  }
  var other = end ? g.t0 : g.t1, val = best ? best.t : t, gap = 4 / pxPerT;
  if (end ? val < other + gap : val > other - gap) return;
  var key = end ? 't1' : 't0', sk = end ? 's1' : 's0';
  o[key] = Math.round(val * 1e5) / 1e5;
  if (best && best.o != null) o[sk] = { o: best.o, i: best.i }; else delete o[sk];
}

function dragPointLabel(o, px, py) {
  var it = null, L = null, i;
  for (i = 0; i < ui.layout.length; i++) if (ui.layout[i].it.id === o.id && ui.layout[i].it.kind === 'pt') { L = ui.layout[i]; it = L.it; }
  if (!it) return;
  var k = ui.k, vx = (px - sx(it.x)) / k, vy = -(py - sy(it.y)) / k, F = it.fs * C.TEXPT, w = L.m.w * F, h = L.m.h * F;
  var margin = 0.28 * F + 0.5 * it.lw, best = null, be = Infinity;
  for (var deg = -180; deg < 180; deg += 5) {
    var a = deg * PI / 180, dx = Math.cos(a), dy = Math.sin(a), m = Math.max(Math.abs(dx), Math.abs(dy));
    var bx = (dx / m) * w / 2, by = (dy / m) * h / 2;
    var dist = C.clamp(((vx - bx) * dx + (vy - by) * dy) / margin, 0.4, 14);
    var err = C.hyp(vx - bx - dist * margin * dx, vy - by - dist * margin * dy);
    if (err < be) { be = err; best = { deg: deg === -180 ? 180 : deg, dist: dist }; }
  }
  o.ld = best.deg;
  var dd = Math.round(best.dist * 10) / 10;
  if (Math.abs(dd - 1) < 0.35) delete o.ldist; else o.ldist = dd;
}

function dragSegLabel(o, X, Y, px, py) {
  var g = o._g, isPP = o.k === 'pp';
  if (o.t === 'arc') { o.lbp = C.clamp(C.norm2pi(Math.atan2(Y - g.cy, X - g.cx) - g.a0) / g.sw, 0.05, 0.95); o.lbs = C.hyp(X - g.cx, Y - g.cy) > g.r ? 1 : -1; return; }
  var ax = isPP ? g.ax : g.x0, ay = isPP ? g.ay : g.y0, bx = isPP ? g.bx : g.x1, by = isPP ? g.by : g.y1;
  var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy; if (L2 < 1e-24) return;
  var t = C.clamp(((X - ax) * dx + (Y - ay) * dy) / L2, 0.06, 0.94);
  if (Math.abs(t - 0.5) < 0.04) t = 0.5;
  var cross = (dx * (Y - ay) - dy * (X - ax)) / Math.sqrt(L2), offPx = Math.abs(cross) * view.z;
  if (t === 0.5) delete o.lbp; else o.lbp = Math.round(t * 100) / 100;
  o.lbs = offPx < 5 ? 0 : cross > 0 ? 1 : -1;
  if (o.lbs !== 0) {
    var margin = (0.28 * doc.settings.fs * C.TEXPT + 0.5 * doc.settings.lw) * ui.k;
    var dd = Math.round(C.clamp((offPx - 6) / margin, 0.4, 12) * 10) / 10;
    if (dd < 1.6) delete o.lbd; else o.lbd = dd;
  }
}

/* ---------- overlay: selection, handles, previews ------------------------------------------ */

function outline(o, g, attrs) {
  var s = '';
  switch (o.t) {
    case 'pt': return '<circle cx="' + n2(sx(g.x)) + '" cy="' + n2(sy(g.y)) + '" r="7.5"' + attrs + '/>';
    case 'seg': return '<path d="M' + n2(sx(g.x0)) + ' ' + n2(sy(g.y0)) + 'L' + n2(sx(g.x1)) + ' ' + n2(sy(g.y1)) + '"' + attrs + '/>';
    case 'circ': return '<path d="' + circleD(g.cx, g.cy, g.r) + '"' + attrs + '/>';
    case 'arc': return '<path d="' + arcD(sx(g.cx), sy(g.cy), g.r * view.z, g.a0, g.sw) + '"' + attrs + '/>';
    case 'poly': return '<polygon points="' + g.pts.map(function (p) { return n2(sx(p.x)) + ',' + n2(sy(p.y)); }).join(' ') + '"' + attrs + '/>';
    case 'ang':
      var m = C.angleMetrics(o, doc.settings), X = sx(g.ox), Y = sy(g.oy);
      return '<path d="M' + n2(X) + ' ' + n2(Y) + 'L' + arcD(X, Y, (m.outer + 2) * ui.k, g.st, g.sw).slice(1) + 'Z"' + attrs + '/>';
    case 'fn':
      var runs = C.sampleFn(g, 160);
      runs.forEach(function (r) { r.forEach(function (p, i) { s += (i ? 'L' : 'M') + n2(sx(p[0])) + ' ' + n2(C.clamp(sy(p[1]), -4000, 4000)); }); });
      return s ? '<path d="' + s + '"' + attrs + '/>' : '';
    case 'txt':
      for (var i = 0; i < ui.layout.length; i++) { var L = ui.layout[i]; if (L.it.id === o.id && L.it.kind === 'txt') return '<rect x="' + n2(L.x0 - 4) + '" y="' + n2(L.y0 - 4) + '" width="' + n2(L.x1 - L.x0 + 8) + '" height="' + n2(L.y1 - L.y0 + 8) + '" rx="3"' + attrs + '/>'; }
      return '';
  }
  return '';
}

function drawOverlay() {
  var s = '', i, o, g, F = 'var(--focus)';
  var halo = ' fill="none" stroke="' + F + '" stroke-opacity="0.3" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"';
  // hidden helpers stay visible to the editor only
  for (i = 0; i < doc.objs.length; i++) {
    o = doc.objs[i]; g = o._g;
    if (o.hide && g && g.ok) s += outline(o, g, ' fill="none" stroke="var(--graphite)" stroke-width="1" stroke-dasharray="1 4" stroke-linecap="round"');
  }
  for (i = 0; i < ui.sel.length; i++) {
    o = byId(ui.sel[i]); if (!o || !o._g || !o._g.ok) continue;
    s += outline(o, o._g, o.t === 'pt' ? ' fill="none" stroke="' + F + '" stroke-width="2"' : o.t === 'txt' ? ' fill="none" stroke="' + F + '" stroke-width="1.5" stroke-dasharray="4 3"' : halo);
  }
  if (ui.hover && ui.tool === 'move' && !ui.drag && ui.sel.indexOf(ui.hover.id) < 0) {
    o = byId(ui.hover.id);
    if (o && o._g && o._g.ok && ui.hover.part !== 'lab') s += outline(o, o._g, o.t === 'pt' ? ' fill="none" stroke="' + F + '" stroke-opacity="0.6" stroke-width="1.5"' : ' fill="none" stroke="' + F + '" stroke-opacity="0.16" stroke-width="9" stroke-linecap="round"');
  }
  if (ui.sel.length === 1) {
    o = byId(ui.sel[0]);
    if (o && o.t === 'seg' && o._g && o._g.ok) {
      g = o._g;
      [[handlePos(g, 0), o.s0], [handlePos(g, 1), o.s1]].forEach(function (e) {
        var X = e[0].x, Y = e[0].y;
        s += '<path d="M' + n2(e[0].ex) + ' ' + n2(e[0].ey) + 'L' + n2(X) + ' ' + n2(Y) + '" stroke="' + F + '" stroke-width="1.2" fill="none"/>';
        s += '<rect x="' + n2(X - 5) + '" y="' + n2(Y - 5) + '" width="10" height="10" transform="rotate(45 ' + n2(X) + ' ' + n2(Y) + ')" fill="' + (e[1] ? F : 'var(--paper)') + '" stroke="' + F + '" stroke-width="1.6"/>';
      });
    }
  }
  var pr = ui.press;
  if (pr && pr.mode === 'marquee' && pr.moved) {
    s += '<rect x="' + n2(Math.min(pr.x, pr.mx)) + '" y="' + n2(Math.min(pr.y, pr.my)) + '" width="' + n2(Math.abs(pr.mx - pr.x)) + '" height="' + n2(Math.abs(pr.my - pr.y)) + '" fill="' + F + '" fill-opacity="0.08" stroke="' + F + '" stroke-dasharray="4 3"/>';
  }
  var ghost = ' fill="none" stroke="' + F + '" stroke-width="1.6" stroke-dasharray="6 4" stroke-linecap="round"';
  if (ui.chooser) {
    ui.chooser.cands.forEach(function (c) {
      if (c.kind === 'circ') s += '<path d="' + circleD(c.x, c.y, c.r) + '"' + ghost + '/><path d="' + circleD(c.x, c.y, c.r) + '" fill="' + F + '" fill-opacity="0.05" stroke="none"/>';
      else {
        var ex = (c.x2 - c.x1) * 0.2, ey = (c.y2 - c.y1) * 0.2;
        s += '<path d="M' + n2(sx(c.x1 - ex)) + ' ' + n2(sy(c.y1 - ey)) + 'L' + n2(sx(c.x2 + ex)) + ' ' + n2(sy(c.y2 + ey)) + '"' + ghost + '/>';
      }
    });
  }
  // picks made so far
  for (i = 0; i < ui.picks.length; i++) {
    o = byId(ui.picks[i].id);
    if (o && o._g && o._g.ok) s += outline(o, o._g, o.t === 'pt' ? ' fill="' + F + '" fill-opacity="0.25" stroke="' + F + '" stroke-width="1.5"' : halo);
  }
  var T = TOOLS[ui.tool];
  if (T && T.next && ui.cand && !ui.chooser) {
    var pv = previewObjs();
    if (pv.trail && pv.trail.length > 1 && (pv.pending || T.open)) {
      var dpath = '';
      pv.trail.forEach(function (p, j) { dpath += (j ? 'L' : 'M') + n2(sx(p.x)) + ' ' + n2(sy(p.y)); });
      s += '<path d="' + dpath + '" fill="none" stroke="' + F + '" stroke-width="1.2" stroke-dasharray="3 4"/>';
    }
    for (i = 0; i < pv.length; i++) {
      o = pv[i];
      if (o.t === 'pt') s += '<circle cx="' + n2(sx(o._g.x)) + '" cy="' + n2(sy(o._g.y)) + '" r="4" fill="var(--paper)" stroke="' + F + '" stroke-width="1.6"/>';
      else if (o.t === 'poly') s += outline(o, o._g, ' fill="' + F + '" fill-opacity="0.08" stroke="none"');
      else s += outline(o, o._g, ghost);
    }
    var c = ui.cand;
    if (c.k === 'P' && c.id != null) { o = byId(c.id); if (o && o._g.ok) s += '<circle cx="' + n2(sx(o._g.x)) + '" cy="' + n2(sy(o._g.y)) + '" r="9" fill="none" stroke="' + F + '" stroke-width="2"/>'; }
    else if (c.k === 'P' && c.spec && c.spec.kind !== 'free') {
      var X = sx(c.spec.x), Y = sy(c.spec.y);
      s += c.spec.kind === 'int' ? '<path d="M' + n2(X - 6) + ' ' + n2(Y - 6) + 'l12 12M' + n2(X + 6) + ' ' + n2(Y - 6) + 'l-12 12" stroke="' + F + '" stroke-width="2" fill="none"/>' : '<circle cx="' + n2(X) + '" cy="' + n2(Y) + '" r="7" fill="none" stroke="' + F + '" stroke-width="1.6" stroke-dasharray="3 2.5"/>';
    } else if ((c.k === 'L' || c.k === 'C') && c.id != null) { o = byId(c.id); if (o && o._g.ok) s += outline(o, o._g, halo); }
  }
  el.over.innerHTML = s;
}

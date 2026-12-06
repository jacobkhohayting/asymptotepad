// Dragging, handles, style controls, undo: checks with PASS/FAIL lines.
const { open } = require('./drive.js');
const OUT = process.env.OUT || require('path').join(__dirname, 'out');
let fails = 0;
function check(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '   ' + extra : '')); if (!cond) fails++; }
(async () => {
  const t = await open();
  const objs = async () => (await t.state()).objs;
  const find = async (pred) => (await objs()).filter(pred);
  await t.blank();
  await t.tool('segment'); await t.click(-3, 0); await t.click(3, 0);
  let o = await objs();
  check('segment made', o.length === 3 && o[2].t === 'seg');
  await t.tool('move');
  await t.drag(-3, 0, -3, 2);
  o = await objs(); check('drag free point', Math.abs(o[0].x + 3) < 1e-6 && Math.abs(o[0].y - 2) < 1e-6, JSON.stringify([o[0].x, o[0].y]));
  // drag the name of A (auto direction puts it away from the segment: up-left)
  const lab = await t.page.evaluate(() => { const L = AsyPad.state().ui.layout.find(l => l.it.kind === 'pt'); const r = document.getElementById('canvas').getBoundingClientRect(); return [r.left + L.cx, r.top + L.cy]; });
  await t.page.mouse.move(lab[0], lab[1]); await t.page.mouse.down(); await t.page.mouse.move(lab[0] + 30, lab[1] - 28, { steps: 6 }); await t.page.mouse.up(); await t.page.waitForTimeout(60);
  o = await objs(); check('drag point name sets a direction', typeof o[0].ld === 'number', 'ld=' + o[0].ld + ' ldist=' + o[0].ldist);
  // select the segment, restyle through the panel
  await t.click(0, 1);
  let s = await t.state(); check('click selects segment', s.sel.length === 1 && s.sel[0] === o[2].id, JSON.stringify(s.sel));
  await t.page.click('#side button[aria-label="Dashed"]');
  await t.page.click('#side .seg[aria-label="Ticks"] button:has-text("||") >> nth=0');
  await t.page.click('#side button[aria-label="In the middle"]');
  await t.page.click('#side .balloon[aria-label="red"]');
  await t.page.fill('#side input[data-key="lb"]', 'x'); await t.page.keyboard.press('Enter'); await t.page.waitForTimeout(80);
  let code = await t.code();
  check('code has dashed red segment with ticks, arrow', /draw\(A--B, red\+dashed, MidArrow, StickIntervalMarker\(1, 2, size=6, space=2\.5, p=red\)\);/.test(code), code.split('\n').filter(l => /draw\(/.test(l)).join(' | '));
  check('code has the label', /label\("\$x\$", \(A\+B\)\/2, dir\(/.test(code));
  // exact dash count
  await t.page.fill('#side input[placeholder="auto"]', '9'); await t.page.keyboard.press('Tab'); await t.page.waitForTimeout(80);
  code = await t.code();
  check('exact dash count writes a loop', /for \(int i = 0; i < 9; \+\+i\) draw\(interp\(A, B, i\/8\.5\)--interp\(A, B, \(i\+0\.5\)\/8\.5\), red\);/.test(code), code.split('\n').filter(l => /for \(/.test(l)).join(' | '));
  // drag the end handle (drawn just past B) further out
  const hpos = async (end) => t.page.evaluate((end) => { const s = AsyPad.state(), g = s.doc.objs[2]._g, z = s.view.z;
    const L = Math.hypot(g.x1 - g.x0, g.y1 - g.y0), dx = (g.x1 - g.x0) / L, dy = (g.y1 - g.y0) / L, off = 15 / z;
    return end ? [g.x1 + off * dx, g.y1 + off * dy] : [g.x0 - off * dx, g.y0 - off * dy]; }, end);
  let hp = await hpos(1);
  await t.drag(hp[0], hp[1], 4.5, -0.5);
  o = await objs(); check('end handle extends the line', o[2].t1 > 1.1, 't1=' + o[2].t1);
  code = await t.code(); check('extended line uses interp', /interp\(A, B, 1\.\d+\)/.test(code));
  // handle catches on a circle
  await t.tool('circle'); await t.click(6, -1); await t.click(7, -1);
  await t.tool('move'); await t.click(0, 1);
  const seg = (await objs())[2];
  hp = await hpos(1);
  await t.drag(hp[0], hp[1], 5.32, -0.78);
  o = await objs(); check('end handle snaps to the circle', !!o[2].s1, JSON.stringify(o[2].s1) + ' t1=' + o[2].t1);
  // moving the circle keeps the cut attached
  const before = await t.page.evaluate(() => AsyPad.state().doc.objs[2]._g.t1);
  await t.drag(6, -1, 6.4, -1.2);
  const after = await t.page.evaluate(() => AsyPad.state().doc.objs[2]._g.t1);
  check('cut follows when the circle moves', Math.abs(before - after) > 1e-3, before + ' -> ' + after);
  // undo / redo
  const n1 = (await objs()).length;
  await t.page.keyboard.press('Control+z'); await t.page.waitForTimeout(60);
  await t.page.keyboard.press('Control+z'); await t.page.waitForTimeout(60);
  o = await objs(); check('undo twice removes the snap', !o[2].s1);
  await t.page.keyboard.press('Control+Shift+z'); await t.page.keyboard.press('Control+Shift+z'); await t.page.waitForTimeout(60);
  o = await objs(); check('redo brings it back', !!o[2].s1 && o.length === n1);
  // fixed length
  await t.tool('fixedlen'); await t.page.fill('#toolOpts input.num', '2.5'); await t.click(-6, -3); await t.click(-4, -2.2);
  o = await objs(); const dp = o.find(q => q.k === 'dist');
  check('fixed-length point', !!dp && dp.len === 2.5, dp ? 'ang=' + (dp.ang * 180 / Math.PI).toFixed(1) : '');
  await t.tool('move');
  const dg = await t.page.evaluate(() => { const q = AsyPad.state().doc.objs.find(q => q.k === 'dist'); return [q._g.x, q._g.y]; });
  await t.drag(dg[0], dg[1], -6, -0.4);
  const dl = await t.page.evaluate(() => { const s = AsyPad.state().doc, q = s.objs.find(q => q.k === 'dist'), a = s.objs.find(o => o.id === q.a); return Math.hypot(q._g.x - a._g.x, q._g.y - a._g.y); });
  check('dragging it keeps the length', Math.abs(dl - 2.5) < 1e-9, 'len=' + dl);
  // text
  await t.tool('text'); await t.click(0, 3); await t.page.waitForTimeout(120);
  await t.page.keyboard.type('Figure $1$'); await t.page.keyboard.press('Enter'); await t.page.waitForTimeout(80);
  code = await t.code(); check('text label in code', /label\("Figure \$1\$", \(0, 3\)\);/.test(code), code.split('\n').filter(l => /Figure/.test(l)).join('|'));
  // multi-select and colour
  await t.tool('move'); await t.click(-3, 2); await t.page.keyboard.down('Shift'); await t.click(3, 0); await t.page.keyboard.up('Shift');
  s = await t.state(); check('shift-click selects two', s.sel.length === 2);
  await t.page.click('#side .balloon[aria-label="blue"]');
  code = await t.code(); check('both points blue', (code.match(/dot\("\$[AB]\$", [AB], [^;]*blue\);/g) || []).length === 2, code.split('\n').filter(l => /dot\(/.test(l)).join(' | '));
  // delete
  const n2 = (await objs()).length;
  await t.page.keyboard.press('Delete'); await t.page.waitForTimeout(60);
  o = await objs(); check('delete removes points and what hangs on them', o.length < n2 - 2, n2 + ' -> ' + o.length);
  await t.page.keyboard.press('Control+z'); await t.page.waitForTimeout(60);
  // wheel zoom and pan
  const z0 = await t.page.evaluate(() => AsyPad.state().view.z);
  const p = await t.px(0, 0); await t.page.mouse.move(p[0], p[1]); await t.page.mouse.wheel(0, -300); await t.page.waitForTimeout(80);
  const z1 = await t.page.evaluate(() => AsyPad.state().view.z); check('wheel zooms in', z1 > z0 * 1.2, z0 + ' -> ' + z1);
  const c0 = await t.page.evaluate(() => AsyPad.state().view.cx);
  await t.page.keyboard.press('Escape');
  await t.drag(1, -2.2, 2, -2.2);
  const c1 = await t.page.evaluate(() => AsyPad.state().view.cx); check('dragging empty space pans', Math.abs(c1 - c0 + 1) < 0.2, c0 + ' -> ' + c1);
  await t.shot(OUT + '/s3.png');
  console.log(t.errors.length ? t.errors.join('\n') : 'no page errors');
  console.log(fails ? fails + ' FAILED' : 'all passed');
  await t.close();
})();

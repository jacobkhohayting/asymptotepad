// Duplicate, copy and paste, whole-shape selection, editing text in place, resizing the code box.
const { open } = require('./drive.js');
const OUT = process.env.OUT || require('path').join(__dirname, 'out');
let fails = 0;
function check(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '   ' + extra : '')); if (!cond) fails++; }
(async () => {
  const t = await open();
  const P = t.page;
  const cnt = async () => { const s = await t.state(); const c = {}; s.objs.forEach(o => c[o.t] = (c[o.t] || 0) + 1); return c; };
  await t.blank();
  // a rectangle with the polygon tool
  await t.tool('polygon'); await t.click(-4, 1); await t.click(-1, 1); await t.click(-1, 3); await t.click(-4, 3); await t.click(-4, 1);
  await t.tool('move');
  let c = await cnt(); check('rectangle drawn', c.pt === 4 && c.seg === 4, JSON.stringify(c)); const N = (await t.state()).n;

  // double click a side: the whole shape
  const p = await t.px(-2.5, 1); await P.mouse.click(p[0], p[1]); await P.waitForTimeout(60); await P.mouse.click(p[0], p[1]); await P.waitForTimeout(120);
  let s = await t.state(); check('double click selects the whole rectangle', s.sel.length === N, String(s.sel.length));
  await P.click('#side button:has-text("Duplicate")'); await P.waitForTimeout(120);
  c = await cnt(); s = await t.state();
  check('Duplicate makes a second rectangle', c.pt === 8 && c.seg === 8, JSON.stringify(c));
  check('the copy is selected', s.sel.length === N && s.sel.every(id => id > N), JSON.stringify(s.sel));
  const names = s.objs.filter(o => o.t === 'pt').map(o => o.name).join('');
  check('new corners get new names', names === 'ABCDEFGH', names);
  const E = s.objs.find(o => o.name === 'E'), A = s.objs.find(o => o.name === 'A');
  check('copy sits beside the original', E.x > A.x && E.y < A.y, JSON.stringify([A.x, A.y, E.x, E.y]));
  // drag the copy by one of its sides: all of it moves, the original stays
  await t.drag((E.x + s.objs.find(o => o.name === 'F').x) / 2, E.y, (E.x + s.objs.find(o => o.name === 'F').x) / 2 + 3, E.y - 2, 6);
  s = await t.state(); const E2 = s.objs.find(o => o.name === 'E'), G2 = s.objs.find(o => o.name === 'G'), A2 = s.objs.find(o => o.name === 'A');
  check('dragging moves the whole copy', Math.abs(E2.x - E.x - 3) < 1e-6 && Math.abs(E2.y - E.y + 2) < 1e-6 && Math.abs(G2.x - E2.x - 3) < 1e-6, JSON.stringify([E2.x, E2.y, G2.x]));
  check('the original stays put', A2.x === -4 && A2.y === 1);
  let code = await t.code(); check('code has both rectangles', /draw\(A--B\)/.test(code) && /draw\(E--F\)/.test(code));
  await t.shot(OUT + '/copy1.png');

  // keyboard: Ctrl+D, then undo
  await P.keyboard.press('Control+d'); await P.waitForTimeout(120); c = await cnt(); check('Ctrl+D duplicates again', c.pt === 12 && c.seg === 12, JSON.stringify(c));
  await P.keyboard.press('Control+z'); await P.waitForTimeout(100); c = await cnt(); check('one undo removes that copy', c.pt === 8 && c.seg === 8);

  // copy and paste one side
  await P.keyboard.press('Escape'); await t.click(-2.5, 3); await P.keyboard.press('Control+c'); await P.waitForTimeout(60);
  await P.keyboard.press('Control+v'); await P.waitForTimeout(100); await P.keyboard.press('Control+v'); await P.waitForTimeout(100);
  c = await cnt(); check('copy then paste twice adds two sides', c.seg === 10 && c.pt === 12, JSON.stringify(c));
  s = await t.state(); const last = s.objs.filter(o => o.t === 'pt').slice(-4);
  check('each paste lands further along', last[2].x > last[0].x && last[2].y < last[0].y, JSON.stringify(last.map(q => [q.x, q.y])));

  // box select with Select several
  await P.keyboard.press('Escape');
  await P.check('#toolOpts input[type=checkbox]');
  await t.drag(-4.6, 0.4, -0.4, 3.6, 5);
  s = await t.state(); check('dragging a box with Select several picks the rectangle', s.sel.length >= 8 && [1, 2, 3, 4].every(id => s.sel.includes(id)), JSON.stringify(s.sel));
  await P.uncheck('#toolOpts input[type=checkbox]');
  await P.keyboard.press('Escape');

  // edit a name in place
  let q = await t.px(-4, 1); await P.mouse.click(q[0], q[1]); await P.waitForTimeout(60); await P.mouse.click(q[0], q[1]); await P.waitForTimeout(150);
  check('double click on a point opens a text box on the drawing', await P.evaluate(() => !!document.querySelector('.inline-edit') && document.activeElement.classList.contains('inline-edit')));
  check('maths keys come with it', await P.evaluate(() => !document.getElementById('mathPad').hidden));
  await P.keyboard.type('P'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
  code = await t.code(); check('point renamed from the drawing', /pair P = \(-4, 1\)/.test(code) && code.includes('"$P$"'), (code.match(/pair .*/) || [''])[0]);
  check('text box goes away', await P.evaluate(() => !document.querySelector('.inline-edit')));
  // text: double click to edit
  await t.tool('text'); await t.click(2, 4); await P.waitForTimeout(150); await P.keyboard.press('Control+a'); await P.keyboard.type('hello there'); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
  await t.tool('move'); await P.keyboard.press('Escape');
  const tl = await P.evaluate(() => { const l = AsyPad.state().ui.layout.find(L => L.it.kind === 'txt'); return [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2]; });
  const cb = await P.evaluate(() => { const r = document.getElementById('canvas').getBoundingClientRect(); return [r.left, r.top]; });
  await P.mouse.click(cb[0] + tl[0], cb[1] + tl[1]); await P.waitForTimeout(60); await P.mouse.click(cb[0] + tl[0], cb[1] + tl[1]); await P.waitForTimeout(150);
  check('double click on text opens it for editing', await P.evaluate(() => { const i = document.querySelector('.inline-edit'); return !!i && i.value === 'hello there'; }));
  await P.keyboard.type('area '); await P.click('#mathPad [aria-label="Square root"]'); await P.keyboard.type('3'); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
  code = await t.code(); check('text changed in place', code.includes('"$area \\sqrt{3}$"') || code.includes('area \\sqrt{3}'), (code.match(/label\(.*/) || [''])[0]);

  // radicals typed for coordinates go into the code
  await t.click(-1, 3); await P.fill('#side [data-key="x"]', '-sqrt(2)'); await P.fill('#side [data-key="y"]', '2√3'); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
  code = await t.code(); check('code uses the radicals', /pair C = \(-sqrt\(2\), 2\*sqrt\(3\)\);/.test(code), (code.match(/pair C.*/) || [''])[0]);
  await t.drag(-Math.SQRT2, 2 * Math.sqrt(3), 0, 3, 4);
  code = await t.code(); check('after a drag the code goes back to plain numbers', /pair C = \(0, 3\);/.test(code), (code.match(/pair C.*/) || [''])[0]);

  // graph tool: axes switch
  await t.tool('graph'); await P.check('#toolOpts input[type=checkbox]'); await P.waitForTimeout(100);
  code = await t.code(); check('axes switched on from the graph tool', /xaxis\(/.test(code));
  await P.uncheck('#toolOpts input[type=checkbox]'); await t.tool('move');

  // code box: drag its top edge
  const h0 = await P.evaluate(() => document.getElementById('codepane').offsetHeight);
  const gb = await P.evaluate(() => { const r = document.getElementById('codeGrip').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await P.mouse.move(gb[0], gb[1]); await P.mouse.down(); await P.mouse.move(gb[0], gb[1] - 80, { steps: 4 }); await P.mouse.move(gb[0], gb[1] - 160, { steps: 4 }); await P.mouse.up(); await P.waitForTimeout(150);
  const h1 = await P.evaluate(() => document.getElementById('codepane').offsetHeight);
  check('dragging the edge makes the code box taller', Math.abs(h1 - h0 - 160) <= 3, h0 + ' -> ' + h1);
  const saved = await P.evaluate(() => JSON.parse(localStorage.getItem('asypad.prefs.v1')).codeH); check('height is remembered', Math.abs(saved - h1) <= 2, String(saved));
  await t.shot(OUT + '/copy2.png');
  await P.dblclick('#codeGrip'); await P.waitForTimeout(100);
  check('double click puts it back', (await P.evaluate(() => document.getElementById('codepane').offsetHeight)) === h0);
  require('fs').writeFileSync(OUT + '/copy_ui.asy', await t.code());
  console.log(t.errors.length ? t.errors.join('\n') : 'no page errors'); if (t.errors.length) fails++;
  await t.close();

  // phone: duplicate from the Style sheet
  const m = await open({ w: 390, h: 800, touch: true, mobile: true, dpr: 2 });
  const M = m.page;
  const tap = async (x, y) => { const z = await m.px(x, y); await M.touchscreen.tap(z[0], z[1]); await M.waitForTimeout(90); };
  await M.tap('#canvasNote button:has-text("Start blank")'); await M.waitForTimeout(100);
  await M.tap('[data-tool="segment"]'); await tap(-2, 1); await tap(1, 1);
  await M.tap('[data-tool="move"]'); await tap(-0.5, 1);
  await M.tap('#tabbar button[data-sheet="style"]'); await M.waitForTimeout(200);
  await M.evaluate(() => [].slice.call(document.querySelectorAll('#side button')).find(b => b.textContent === 'Duplicate').scrollIntoView({ block: 'center' })); await M.waitForTimeout(80);
  await M.tap('#side button:has-text("Duplicate")'); await M.waitForTimeout(150);
  const ms = await M.evaluate(() => AsyPad.state().doc.objs.filter(o => o.t === 'seg').length); check('phone: Duplicate from the Style sheet', ms === 2, String(ms));
  if (m.errors.length) { console.log(m.errors.join('\n')); fails++; }
  await m.close();
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();

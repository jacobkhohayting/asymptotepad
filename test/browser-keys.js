// The maths keys: roots, fractions, Greek letters typed into label and number boxes.
const { open } = require('./drive.js');
const fs = require('fs');
const OUT = process.env.OUT || require('path').join(__dirname, 'out');
let fails = 0;
function check(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '   ' + extra : '')); if (!cond) fails++; }
(async () => {
  const t = await open();
  const P = t.page;
  const val = sel => P.evaluate(s => document.querySelector(s).value, sel);
  const padShown = () => P.evaluate(() => { const p = document.getElementById('mathPad'); return !!p && !p.hidden; });
  const key = name => P.click('#mathPad [aria-label="' + name + '"]');
  const active = () => P.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-key'));
  const LB = '#side [data-key="lb"]';

  await t.blank();
  await t.tool('segment'); await t.click(-3, 0); await t.click(3, 0);
  await t.tool('move'); await t.click(0, 0);
  let s = await t.state(); check('segment selected', s.sel.length === 1);
  check('pad is closed until a label box is used', !(await padShown()));
  await P.click(LB); await P.waitForTimeout(60);
  check('pad opens when the label box gets the cursor', await padShown());
  const keyCount = await P.evaluate(() => document.querySelectorAll('#mathPad .mathpad-keys .mk').length);
  check('label pad has 45 keys', keyCount === 45, String(keyCount));
  const faces = await P.evaluate(() => document.querySelectorAll('#mathPad .mk .katex').length);
  check('key faces are typeset', faces >= 45, String(faces));
  await t.shot(OUT + '/keys1.png');

  await key('Square root');
  check('root key types \\sqrt{}', (await val(LB)) === '\\sqrt{}', await val(LB));
  check('cursor stays in the label box', (await active()) === 'lb');
  await P.keyboard.type('3');
  check('typing lands inside the root', (await val(LB)) === '\\sqrt{3}', await val(LB));
  let code = await t.code(); check('code has the root', code.includes('"$\\sqrt{3}$"'), (code.match(/label\(.*/) || [''])[0]);
  check('pad still open after a key', await padShown());

  // select what is there and put it over 2
  await P.keyboard.press('Control+a'); await key('Fraction'); await P.keyboard.type('2');
  check('selection becomes the top of a fraction', (await val(LB)) === '\\frac{\\sqrt{3}}{2}', await val(LB));
  code = await t.code(); check('code has the fraction', code.includes('"$\\frac{\\sqrt{3}}{2}$"'));
  await t.shot(OUT + '/keys2.png');

  await P.fill(LB, ''); await P.keyboard.type('2'); await key('pi'); await P.keyboard.type('r');
  check('a letter after pi stays separate', (await val(LB)) === '2\\pi r', await val(LB));
  code = await t.code(); check('code has 2 pi r', code.includes('"$2\\pi r$"'));

  await P.fill(LB, ''); await P.keyboard.type('60'); await key('Degrees');
  code = await t.code(); check('degrees', code.includes('"$60^\\circ$"'), await val(LB));

  await P.fill(LB, ''); await key('Power'); await P.keyboard.type('10'); await key('Move the cursor right'); await P.keyboard.type('+1');
  check('arrow key steps out of the brackets', (await val(LB)) === '^{10}+1', await val(LB));

  // typed straight from the keyboard
  await P.fill(LB, '2√3'); code = await t.code(); check('typed √ sign', code.includes('"$2\\sqrt{3}$"'));
  await P.fill(LB, 'sqrt(5)'); code = await t.code(); check('typed sqrt(5)', code.includes('"$\\sqrt{5}$"'));
  await P.fill(LB, '90°'); code = await t.code(); check('typed degree sign', code.includes('"$90^\\circ$"'));

  // one undo step for the whole typing run
  await P.fill(LB, ''); await key('Square root'); await P.keyboard.type('7'); await P.keyboard.press('Enter'); await P.waitForTimeout(260);
  check('pad closes when the box is left', !(await padShown()));
  code = await t.code(); check('label kept after leaving', code.includes('"$\\sqrt{7}$"'));

  // hide and show
  await P.click(LB); await P.waitForTimeout(60);
  await P.click('#mathPad .mathpad-hide'); await P.waitForTimeout(40);
  check('Hide keys closes the pad', !(await padShown()));
  await P.click('#canvas', { position: { x: 30, y: 300 } }); await P.waitForTimeout(250); await t.click(0, 0);
  await P.click(LB); await P.waitForTimeout(60);
  check('pad stays away once hidden', !(await padShown()));
  await P.click('#side .keys-btn'); await P.waitForTimeout(60);
  check('the button beside the box brings it back', await padShown());
  const pref = await P.evaluate(() => JSON.parse(localStorage.getItem('asypad.prefs.v1')).mathKeys);
  check('choice is remembered', pref === true);

  // a point name
  await P.keyboard.press('Escape'); await P.waitForTimeout(250);
  await t.click(-3, 0); await P.click('#side [data-key="name"]'); await P.keyboard.press('Control+a');
  await key('omega'); await P.keyboard.press('Enter'); await P.waitForTimeout(260);
  code = await t.code(); check('Greek point name', /pair omega = /.test(code) && code.includes('"$\\omega$"'), (code.match(/pair .*/) || [''])[0]);

  // numbers: a radius typed as a root
  await t.tool('circleR');
  await P.click('#toolOpts input.num'); await P.waitForTimeout(60);
  check('number pad opens in the tool strip', await padShown());
  const nk = await P.evaluate(() => document.querySelectorAll('#mathPad .mathpad-keys .mk').length); check('number pad has 9 keys', nk === 9, String(nk));
  await t.shot(OUT + '/keys3.png');
  await P.fill('#toolOpts input.num', ''); await key('Square root'); await P.keyboard.type('3');
  check('number box holds sqrt(3)', (await val('#toolOpts input.num')) === 'sqrt(3)');
  await t.click(0, 3);
  s = await t.state(); let c = s.objs.find(o => o.t === 'circ');
  check('circle of radius root 3', c && Math.abs(c.r - Math.sqrt(3)) < 1e-9, c && String(c.r));
  await t.tool('move'); await t.click(Math.sqrt(3), 3);
  const R = '#side [data-key="r"]';
  await P.fill(R, '2√2'); await P.keyboard.press('Enter'); await P.waitForTimeout(260);
  s = await t.state(); c = s.objs.find(o => o.t === 'circ');
  check('radius 2 root 2 from the panel', c && Math.abs(c.r - 2 * Math.SQRT2) < 1e-9, c && String(c.r));
  await t.click(0, 0); await t.click(2 * Math.SQRT2, 3); await P.waitForTimeout(60);
  check('the box still shows what was typed', (await val(R)) === '2√2', await val(R));
  await P.fill(R, 'sqrt('); check('unfinished text is flagged', await P.evaluate(s => document.querySelector(s).classList.contains('bad'), R));
  await P.keyboard.press('Enter'); await P.waitForTimeout(260);
  s = await t.state(); c = s.objs.find(o => o.t === 'circ'); check('unfinished text changes nothing', Math.abs(c.r - 2 * Math.SQRT2) < 1e-9);
  check('and the box goes back', (await val(R)) === '2√2', await val(R));
  await P.click(R); await P.keyboard.press('ArrowUp'); s = await t.state(); c = s.objs.find(o => o.t === 'circ');
  check('arrow up steps the number', Math.abs(c.r - (Math.round((2 * Math.SQRT2 + 0.1) * 1e6) / 1e6)) < 1e-9, String(c.r));
  await P.keyboard.press('Enter'); await P.waitForTimeout(260);

  // a free point at (sqrt 3, 1)
  await t.click(3, 0); const X = '#side [data-key="x"]';
  await P.fill(X, ''); await P.click(X); await key('Square root'); await P.keyboard.type('3'); await P.keyboard.press('Enter'); await P.waitForTimeout(260);
  s = await t.state(); const pB = s.objs.find(o => o.t === 'pt' && o.name === 'B');
  check('x coordinate root 3', pB && Math.abs(pB.x - Math.sqrt(3)) < 1e-9, pB && String(pB.x));

  // graph formula keys
  await t.tool('graph'); await P.fill('#toolOpts [data-key="opt-fn"]', ''); await P.click('#toolOpts [data-key="opt-fn"]'); await P.waitForTimeout(60);
  await key('Sine'); await P.keyboard.type('x');
  check('formula pad types sin(x)', (await val('#toolOpts [data-key="opt-fn"]')) === 'sin(x)');
  await P.fill('#toolOpts [data-key="opt-fx1"]', '2pi'); await P.click('#toolOpts .btn.primary'); await P.waitForTimeout(100);
  s = await t.state(); const f = s.objs.find(o => o.t === 'fn');
  check('graph to 2 pi', f && f.expr === 'sin(x)' && Math.abs(f.x1 - 2 * Math.PI) < 1e-9, f && JSON.stringify([f.expr, f.x1]));

  // text tool: the box takes the cursor by itself, so the pad is there at once
  await t.tool('text'); await t.click(-4, 4); await P.waitForTimeout(160);
  check('pad opens for new text', await padShown());
  await P.keyboard.press('Control+a'); await P.keyboard.type('AB '); await key('Parallel'); await P.keyboard.type('CD'); await P.keyboard.press('Enter'); await P.waitForTimeout(260);
  code = await t.code(); check('text with a geometry sign', code.includes('$AB \\parallel CD$'), (code.match(/label\(.*parallel.*/) || [''])[0]);
  fs.writeFileSync(OUT + '/keys.asy', code);
  await t.shot(OUT + '/keys4.png');
  console.log(t.errors.length ? t.errors.join('\n') : 'no page errors'); if (t.errors.length) fails++;
  await t.close();

  // dark theme look
  const d = await open({ scheme: 'dark' });
  await d.blank(); await d.tool('segment'); await d.click(-3, 0); await d.click(3, 0); await d.tool('move'); await d.click(0, 0);
  await d.page.click(LB); await d.page.waitForTimeout(80); await d.shot(OUT + '/keys_dark.png');
  if (d.errors.length) { console.log(d.errors.join('\n')); fails++; }
  await d.close();

  // phone
  const m = await open({ w: 390, h: 800, touch: true, mobile: true, dpr: 2 });
  const M = m.page;
  const tap = async (x, y) => { const p = await m.px(x, y); await M.touchscreen.tap(p[0], p[1]); await M.waitForTimeout(80); };
  await M.tap('#canvasNote button:has-text("Start blank")'); await M.waitForTimeout(100);
  await M.tap('[data-tool="segment"]'); await tap(-2, 1); await tap(2, 1);
  await M.tap('[data-tool="move"]'); await tap(0, 1);
  await M.tap('#tabbar button[data-sheet="style"]'); await M.waitForTimeout(200);
  await M.evaluate(() => document.querySelector('#side [data-key="lb"]').scrollIntoView({ block: 'center' })); await M.waitForTimeout(80);
  await M.tap(LB); await M.waitForTimeout(120);
  const box = await M.evaluate(() => { const p = document.getElementById('mathPad'), r = p.getBoundingClientRect(), i = document.querySelector('#side [data-key="lb"]').getBoundingClientRect();
    return { shown: !p.hidden, l: r.left, t: r.top, r: r.right, b: r.bottom, w: innerWidth, h: innerHeight, it: i.top, ib: i.bottom }; });
  check('phone: pad opens', box.shown);
  check('phone: pad is on screen', box.l >= 0 && box.t >= 0 && box.r <= box.w && box.b <= box.h, JSON.stringify(box));
  check('phone: pad does not cover the box', box.b <= box.it + 1 || box.t >= box.ib - 1, JSON.stringify(box));
  await M.tap('#mathPad [aria-label="Square root"]'); await M.waitForTimeout(80);
  await M.keyboard.type('2');
  const mv = await M.evaluate(() => [document.querySelector('#side [data-key="lb"]').value, document.activeElement && document.activeElement.getAttribute('data-key')]);
  check('phone: key types into the box and keeps the cursor there', mv[0] === '\\sqrt{2}' && mv[1] === 'lb', JSON.stringify(mv));
  await m.shot(OUT + '/keys_phone.png');
  if (m.errors.length) { console.log(m.errors.join('\n')); fails++; }
  await m.close();

  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();

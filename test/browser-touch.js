// Phone layout and touch input.
const { open } = require('./drive.js');
const OUT = process.env.OUT || require('path').join(__dirname, 'out');
let fails = 0;
function check(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '   ' + extra : '')); if (!cond) fails++; }
(async () => {
  const t = await open({ w: 390, h: 800, touch: true, mobile: true, dpr: 2 });
  await t.shot(OUT + '/m1.png');
  const tap = async (x, y) => { const p = await t.px(x, y); await t.page.touchscreen.tap(p[0], p[1]); await t.page.waitForTimeout(80); };
  await t.page.tap('#canvasNote button:has-text("Start blank")'); await t.page.waitForTimeout(100);
  await t.page.tap('[data-tool="segment"]');
  await tap(-2, 1); await tap(2, 2);
  let s = await t.state(); check('tap-tap makes a segment', s.objs.length === 3 && s.objs[2].t === 'seg', 'objs=' + s.objs.length);
  await t.page.tap('[data-tool="circle"]'); await tap(0, -2); await tap(1.5, -2);
  s = await t.state(); check('circle by taps', s.objs.some(o => o.t === 'circ'));
  await t.page.tap('[data-tool="move"]'); await tap(0, 1.5);
  s = await t.state(); check('tap selects the segment', s.sel.length === 1, JSON.stringify(s.sel));
  await t.page.tap('#tabbar button[data-sheet="style"]'); await t.page.waitForTimeout(200);
  await t.shot(OUT + '/m2.png');
  await t.page.tap('#side .balloon[aria-label="red"]'); await t.page.waitForTimeout(100);
  await t.page.tap('#tabbar button[data-sheet="code"]'); await t.page.waitForTimeout(200);
  const code = await t.code(); check('colour applied by touch', /draw\(A--B, red\);/.test(code));
  await t.shot(OUT + '/m3.png');
  await t.page.tap('#tabbar button[data-sheet=""]'); await t.page.waitForTimeout(150);
  // one-finger drag of a point, via raw touch events
  const cdp = await t.page.context().newCDPSession(t.page);
  const a = await t.px(-2, 1), b = await t.px(-2.5, 2.5);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a[0], y: a[1], id: 1 }] });
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a[0] + (b[0] - a[0]) * i / 6, y: a[1] + (b[1] - a[1]) * i / 6, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await t.page.waitForTimeout(100);
  s = await t.state(); check('finger drags a point', Math.abs(s.objs[0].x + 2.5) < 0.11 && Math.abs(s.objs[0].y - 2.5) < 0.11, JSON.stringify([s.objs[0].x, s.objs[0].y]));
  // pinch zoom
  const z0 = await t.page.evaluate(() => AsyPad.state().view.z), c = await t.px(0, 0);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c[0] - 40, y: c[1], id: 1 }, { x: c[0] + 40, y: c[1], id: 2 }] });
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c[0] - 40 - 10 * i, y: c[1], id: 1 }, { x: c[0] + 40 + 10 * i, y: c[1], id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await t.page.waitForTimeout(100);
  const z1 = await t.page.evaluate(() => AsyPad.state().view.z); check('pinch zooms', z1 > z0 * 1.8, z0.toFixed(1) + ' -> ' + z1.toFixed(1));
  s = await t.state(); check('pinch did not disturb the drawing', s.objs.length === 6, 'objs=' + s.objs.length);
  await t.shot(OUT + '/m4.png');
  console.log(t.errors.length ? t.errors.join('\n') : 'no page errors');
  console.log(fails ? fails + ' FAILED' : 'all passed');
  await t.close();
})();

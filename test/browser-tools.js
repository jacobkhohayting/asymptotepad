// Every tool once, then a compile of the result.
const { open } = require('./drive.js');
const fs = require('fs');
const OUT = process.env.OUT || require('path').join(__dirname, 'out');
(async () => {
  const t = await open();
  const log = async (label) => { const s = await t.state(); console.log(label.padEnd(26), 'objs', String(s.n).padStart(3), ' last:', s.objs.slice(-3).map(o => o.t + (o.k ? ':' + o.k : '')).join(' '), t.errors.length ? ' ERRORS ' + t.errors.length : ''); };
  await t.blank();
  // triangle from three segments
  await t.tool('segment'); await t.click(-4, -2); await t.click(4, -2);
  await t.tool('segment'); await t.click(4, -2); await t.click(-1, 4);
  await t.tool('segment'); await t.click(-1, 4); await t.click(-4, -2);
  await log('segments');
  // press-and-drag segment
  await t.tool('segment'); await t.drag(-6, 3, -4.6, 4.4); await log('drag segment');
  await t.tool('line'); await t.click(-6, -4); await t.click(-3, -3.4); await log('line');
  await t.tool('circle'); await t.click(6, 3); await t.click(7, 3); await log('circle');
  await t.tool('circleR'); await t.page.fill('#toolOpts input.num', '1.5'); await t.click(6.4, -1); await log('circle radius');
  await t.tool('circle3'); await t.click(-4, -2); await t.click(4, -2); await t.click(-1, 4); await log('circle 3 points');
  await t.tool('diam'); await t.click(-7, 0); await t.click(-5.6, 0.4); await log('diameter');
  await t.tool('arc'); await t.click(-6.4, -1.8); await t.click(-5.4, -1.8); await t.click(-6.4, -0.8); await log('arc');
  await t.tool('incircle'); await t.click(-4, -2); await t.click(4, -2); await t.click(-1, 4); await log('incircle');
  // tangent circle: touching side AB (click on it away from points), side BC and the circumcircle
  await t.tool('tancircle'); await t.click(1.6, -2); await t.click(2, 0.4); await t.click(-4.2, 1.6);
  let st = await t.page.evaluate(() => { const c = AsyPad.state().ui.chooser; return c ? c.cands.length : -1; }); console.log('  tangent circle candidates:', st);
  if (st > 0) { const c = await t.page.evaluate(() => { const c = AsyPad.state().ui.chooser.cands[0]; return [c.x + c.r, c.y]; }); await t.click(c[0], c[1]); }
  await log('tangent circle');
  await t.tool('midpoint'); await t.click(0.5, -2); await log('midpoint (segment)');
  await t.tool('intersect'); await t.click(-5, -3.73); await t.click(-2.5, 1); await log('intersect');
  await t.tool('perp'); await t.click(-1, 4); await t.click(2, -2); await log('perpendicular');
  await t.tool('parallel'); await t.click(1.5, 1); await t.click(-2, -2); await log('parallel');
  await t.tool('bisector'); await t.click(4, -2); await t.click(-4, -2); await t.click(-1, 4); await log('bisector');
  await t.tool('pbis'); await t.click(-4, -2); await t.click(4, -2); await log('perp bisector');
  // tangents from a point to the small circle, then common tangents of two circles
  await t.tool('tangent'); await t.click(3.4, 4.6); await t.click(7, 3); await log('tangents from point');
  await t.tool('tangent'); await t.click(6, 4); await t.click(6.4, 0.5);
  st = await t.page.evaluate(() => { const c = AsyPad.state().ui.chooser; return c ? c.cands.length : -1; }); console.log('  common tangent candidates:', st);
  await t.page.click('#toolOpts button:has-text("Keep all")').catch(e => console.log('  no keep-all button'));
  await log('common tangents');
  await t.tool('fixedlen'); await t.page.fill('#toolOpts input.num', '2'); await t.click(-7, 4.6); await t.click(-5, 5.4); await log('fixed length');
  await t.tool('reflect'); await t.click(-1, 4); await t.click(0, -2 + 0.0); await log('reflect');
  await t.tool('rotate'); await t.click(4, -2); await t.click(-4, -2); await log('rotate');
  await t.tool('tricenter'); await t.click(-4, -2); await t.click(4, -2); await t.click(-1, 4); await log('triangle centre');
  await t.tool('angle'); await t.click(4, -2); await t.click(-4, -2); await t.click(-1, 4); await log('angle');
  await t.tool('ticks'); await t.click(2.5, 1); await log('ticks');
  await t.tool('fill'); await t.click(6.2, 3.2); await log('fill circle');
  await t.tool('fill'); await t.click(-4, -2); await t.click(4, -2); await t.click(-1, 4); await t.click(-4, -2); await log('fill region');
  await t.tool('text'); await t.click(0, 5.2); await t.page.waitForTimeout(100); await t.page.keyboard.type('Figure $1$'); await t.page.keyboard.press('Enter'); await log('text');
  await t.tool('graph'); await t.page.click('#toolOpts button:has-text("Add graph")'); await log('graph');
  await t.tool('point'); await t.click(7.5, 5); await log('point');
  await t.tool('move');
  const code = await t.code();
  fs.writeFileSync(OUT + '/s2.asy', code);
  await t.page.evaluate(() => AsyPad.fit());
  await t.shot(OUT + '/s2.png');
  console.log(t.errors.length ? t.errors.join('\n') : 'no page errors');
  await t.close();
})();

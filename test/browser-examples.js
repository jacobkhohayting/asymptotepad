// Loads each example in the browser, saves the canvas area and the code the page shows.
const { open } = require('./drive.js');
const fs = require('fs');
const OUT = process.env.OUT || require('path').join(__dirname, 'out');
(async () => {
  const t = await open({ w: 1500, h: 1000, dpr: 1 });
  const n = await t.page.evaluate(() => document.querySelectorAll('#examplesMenu button').length);
  for (let i = 0; i < 7; i++) {
    await t.page.click('#navExamples'); await t.page.waitForTimeout(80);
    await t.page.click('#examplesMenu button >> nth=' + i); await t.page.waitForTimeout(500);
    const code = await t.code();
    fs.writeFileSync(OUT + '/ui' + (i + 1) + '.asy', code);
    const box = await t.page.evaluate(() => { const r = document.getElementById('canvas').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    await t.page.evaluate(() => { document.getElementById('canvasNote').hidden = true; });
    await t.page.screenshot({ path: OUT + '/ui' + (i + 1) + '.png', clip: box });
    const info = await t.page.evaluate(() => { const s = AsyPad.state(); return { a: s.ui.a, k: s.ui.k, z: s.view.z }; });
    console.log('example', i + 1, 'scale a=' + info.a.toFixed(3), 'k=' + info.k.toFixed(2), 'zoom=' + info.z.toFixed(1));
  }
  console.log(t.errors.length ? t.errors.join('\n') : 'no page errors');
  await t.close();
})();

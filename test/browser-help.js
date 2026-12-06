// Guide, Ask how, Examples menu, dialogs: open each and screenshot.
const { open } = require('./drive.js');
const OUT = process.env.OUT || require('path').join(__dirname, 'out');
(async () => {
  const t = await open();
  await t.page.click('#navGuide'); await t.shot(OUT + '/ui_guide.png');
  await t.page.keyboard.press('Escape');
  await t.page.click('#navAsk'); await t.page.waitForTimeout(100);
  await t.page.fill('#askInput', 'if i want a dashed circle with exactly 20 dashes, how do i get it?'); await t.page.keyboard.press('Enter'); await t.page.waitForTimeout(150);
  await t.page.fill('#askInput', 'how to cut off a line at the top and bottom'); await t.page.keyboard.press('Enter'); await t.page.waitForTimeout(150);
  await t.shot(OUT + '/ui_ask.png');
  // quality of the built-in answers: print the top hit for a batch of questions
  const qs = ['make equal length tick marks', 'tangent line to two circles', 'circle with radius 3', 'how do I change the font to times', 'label the vertices', 'make lines thicker',
    'colour a segment red', 'draw angle marks with ticks', 'segment of length 5', 'circle tangent to two lines and a circle', 'dotted circle', 'put on github', 'get latex code',
    'fill triangle light blue', 'tangent at a point', 'altitude from A', 'incircle', 'zoom out', 'something unrelated about pizza'];
  for (const q of qs) {
    await t.page.fill('#askInput', q); await t.page.keyboard.press('Enter'); await t.page.waitForTimeout(40);
    const top = await t.page.evaluate(() => { const m = document.querySelectorAll('#chat .msg.bot'); const last = m[m.length - 1]; const h = last.querySelector('h3'); return h ? h.textContent : '(no match) ' + last.textContent.slice(0, 50); });
    console.log(q.padEnd(44), '->', top);
  }
  await t.page.click('#askClose');
  await t.page.click('#navExamples'); await t.shot(OUT + '/ui_examples.png');
  await t.page.keyboard.press('Escape');
  await t.page.click('#btnOpen'); await t.shot(OUT + '/ui_open.png');
  await t.page.keyboard.press('Escape');
  console.log(t.errors.length ? t.errors.join('\n') : 'no page errors');
  await t.close();
})();

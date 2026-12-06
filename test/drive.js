// Test driver: opens the offline build and gives helpers to act like a user.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path');
async function open(opts) {
  opts = opts || {};
  const browser = await chromium.launch(Object.assign({ headless: true }, process.env.CHROME ? { executablePath: process.env.CHROME } : {}));
  const ctx = await browser.newContext({ viewport: { width: opts.w || 1440, height: opts.h || 900 }, colorScheme: opts.scheme || 'light', hasTouch: !!opts.touch, isMobile: !!opts.mobile, deviceScaleFactor: opts.dpr || 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
  await page.goto('file://' + (process.env.PAGE || path.join(__dirname, 'out', 'test.html')));
  await page.waitForTimeout(900);
  const api = {
    page, browser, errors,
    // user coordinates -> page pixels
    async px(x, y) {
      return page.evaluate(([x, y]) => { const s = AsyPad.state(), r = document.getElementById('canvas').getBoundingClientRect();
        return [r.left + s.ui.W / 2 + (x - s.view.cx) * s.view.z, r.top + s.ui.H / 2 - (y - s.view.cy) * s.view.z]; }, [x, y]);
    },
    async click(x, y, o) { const p = await api.px(x, y); await page.mouse.click(p[0], p[1], o || {}); await page.waitForTimeout(40); },
    async move(x, y) { const p = await api.px(x, y); await page.mouse.move(p[0], p[1]); await page.waitForTimeout(30); },
    async drag(x0, y0, x1, y1, steps) {
      const a = await api.px(x0, y0), b = await api.px(x1, y1);
      await page.mouse.move(a[0], a[1]); await page.mouse.down();
      const n = steps || 8;
      for (let i = 1; i <= n; i++) { await page.mouse.move(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); await page.waitForTimeout(12); }
      await page.mouse.up(); await page.waitForTimeout(60);
    },
    async tool(id) { await page.click('[data-tool="' + id + '"]'); await page.waitForTimeout(40); },
    async code() { return page.evaluate(() => AsyPad.code()); },
    async state() { return page.evaluate(() => { const s = AsyPad.state(); return { n: s.doc.objs.length, sel: s.ui.sel, tool: s.ui.tool, picks: s.ui.picks.length, objs: JSON.parse(AsyPad.core.serialize(s.doc)).objs }; }); },
    async blank() { await page.evaluate(() => { document.getElementById('btnNew').click(); }); await page.waitForTimeout(80); },
    async shot(file) { await page.waitForTimeout(250); await page.screenshot({ path: file }); },
    async close() { await browser.close(); }
  };
  return api;
}
module.exports = { open };

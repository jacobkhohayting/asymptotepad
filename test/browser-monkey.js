// Monkey test: select every object in a busy drawing and work every control in its panel.
const { open } = require('./drive.js');
const fs = require('fs');
const OUT = process.env.OUT || require('path').join(__dirname, 'out');
(async () => {
  const t = await open();
  const json = fs.readFileSync(OUT + '/matrix.json', 'utf8');
  await t.page.evaluate((j) => AsyPad.open(j), json);
  await t.page.waitForTimeout(300);
  const res = await t.page.evaluate(async () => {
    const SEL = '#side button, #side input, #side select, #side summary';
    const frame = () => new Promise(r => requestAnimationFrame(() => r()));
    const ids = AsyPad.state().doc.objs.map(o => o.id);
    let count = 0, log = [];
    function fire(e, type) { e.dispatchEvent(new Event(type, { bubbles: true })); }
    async function act(e) {
      const tag = e.tagName, type = e.type, text = (e.textContent || '').trim();
      if (tag === 'BUTTON') {
        e.click();
        if (/^(Delete|Detach|Clear the drawing)$/.test(text)) { await frame(); document.getElementById('btnUndo').click(); }
      } else if (tag === 'SUMMARY') e.click();
      else if (tag === 'SELECT') { e.selectedIndex = (e.selectedIndex + 1) % e.options.length; fire(e, 'change'); }
      else if (type === 'range') { const lo = +e.min, hi = +e.max; for (const f of [0, 1, 0.37]) { e.value = lo + (hi - lo) * f; fire(e, 'input'); await frame(); } fire(e, 'change'); }
      else if (type === 'checkbox') { e.click(); }
      else if (type === 'number') { const v = e.value === '' ? 5 : (+e.value || 0) + 1; e.value = v; fire(e, 'input'); fire(e, 'change'); }
      else if (type === 'text') { e.value = e.getAttribute('data-key') === 'expr' ? 'x^2/9' : e.getAttribute('data-key') === 'name' ? 'Z_' + count : 'a_{' + (count % 9) + '}^2'; fire(e, 'input'); fire(e, 'change'); }
      else if (type === 'color') { e.value = '#12ab' + (10 + count % 80); fire(e, 'change'); }
    }
    for (const sel of [[]].concat(ids.map(i => [i]), [ids.slice(0, 12)])) {
      AsyPad.select(sel);
      const n = document.querySelectorAll(SEL).length;
      for (let i = 0; i < n + 6; i++) {
        if (sel.length && !sel.every(id => AsyPad.state().doc.objs.some(o => o.id === id))) break;
        AsyPad.select(sel);
        const e = document.querySelectorAll(SEL)[i]; if (!e) break;
        try { await act(e); } catch (err) { log.push('act error: ' + err.message); }
        count++;
        await frame();
      }
    }
    return { count, log, objs: AsyPad.state().doc.objs.length };
  });
  console.log('actions:', res.count, 'objects now:', res.objs, res.log.join(' | '));
  const code = await t.code();
  fs.writeFileSync(OUT + '/monkey.asy', code);
  await t.page.evaluate(() => { AsyPad.select([]); AsyPad.fit(); });
  await t.shot(OUT + '/monkey.png');
  console.log(t.errors.length ? t.errors.slice(0, 12).join('\n') : 'no page errors');
  await t.close();
})();

// Typing in the code box: the drawing follows, loops are drawn, and nothing typed is lost.
const { open } = require('./drive.js');
const fs = require('fs');
const OUT = process.env.OUT || require('path').join(__dirname, 'out');
let fails = 0;
function check(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '   ' + extra : '')); if (!cond) fails++; }
(async () => {
  const t = await open();
  const P = t.page, TA = '#codeEdit';
  const val = () => P.evaluate(() => document.getElementById('codeEdit').value);
  const pick = async (find, len) => P.evaluate(([f, n]) => { const ta = document.getElementById('codeEdit'); const i = ta.value.indexOf(f); ta.focus(); ta.setSelectionRange(i, i + (n === undefined ? f.length : n)); return i; }, [find, len]);
  const atEnd = () => P.evaluate(() => { const ta = document.getElementById('codeEdit'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); });
  const wait = () => P.waitForTimeout(120);
  const pts = async () => { const s = await t.state(); const o = {}; s.objs.filter(q => q.t === 'pt').forEach(q => o[q.name] = q); return o; };
  const own = () => P.evaluate(() => { const d = AsyPad.state().doc; return d._x ? { n: d._x.prims.length, issues: d._x.issues.length } : null; });
  const msg = () => P.evaluate(() => { const m = document.getElementById('codeMsg'); return m.hidden ? '' : m.textContent; });

  await t.blank();
  await t.tool('segment'); await t.click(-2, 0); await t.click(2, 0); await t.tool('move'); await P.keyboard.press('Escape');
  check('code box shows the code as text', (await val()).includes('pair A = (-2, 0);') && (await val()).includes('draw(A--B);'));
  // the coloured copy underneath lines up with the text being typed
  const align = await P.evaluate(() => { const ta = document.getElementById('codeEdit'), pre = document.getElementById('code'); const a = getComputedStyle(ta), b = getComputedStyle(pre.querySelector('.ln'));
    return { font: a.fontSize === b.fontSize && a.lineHeight === getComputedStyle(pre).lineHeight && a.fontFamily === b.fontFamily && a.fontVariationSettings === b.fontVariationSettings, lines: pre.children.length === ta.value.split('\n').length, h: pre.scrollHeight - ta.scrollHeight }; });
  check('typed text and its colouring share one font and line count', align.font && align.lines && Math.abs(align.h) <= 2, JSON.stringify(align));

  // change a coordinate
  await pick('(2, 0)'); await P.keyboard.type('(2, 3)'); await wait();
  let p = await pts(); check('retyping a coordinate moves the point', p.B.x === 2 && p.B.y === 3, JSON.stringify([p.B.x, p.B.y]));
  check('the box keeps what was typed while typing', (await val()).includes('pair B = (2, 3);') && (await P.evaluate(() => document.activeElement.id)) === 'codeEdit');
  check('pill says typing', (await P.textContent('#livePill')) === 'typing');
  // half-typed number: nothing breaks, the line is flagged, the point waits
  await pick('(2, 3)'); await P.keyboard.type('(2, '); await wait();
  p = await pts(); check('a half-typed line leaves the point where it was', p.B.x === 2 && p.B.y === 0, JSON.stringify([p.B.x, p.B.y]));
  check('and says which line', /^Line \d+:/.test(await msg()), await msg());
  await P.keyboard.type('sqrt(5));'); await wait();
  // the line now reads pair B = (2, sqrt(5));;  -> fix the doubled ending
  await pick('sqrt(5));;', 10); await P.keyboard.type('sqrt(5));'); await wait();
  p = await pts(); check('a root typed in the code', Math.abs(p.B.y - Math.sqrt(5)) < 1e-9 && (await msg()) === '', String(p.B.y) + ' ' + (await msg()));

  // new lines: a point, two lines, a name
  await pick('\n\n// lines and circles', 0); await P.keyboard.type('\npair C = (0, 4);'); await wait();
  await pick('draw(A--B);', 0); await P.keyboard.type('draw(A--C, red+linewidth(1.5));\ndraw(B--C, dashed, Arrow);\n'); await wait();
  await atEnd(); await P.keyboard.type('\ndot("$C$", C, N);'); await wait();
  let s = await t.state(); p = await pts();
  const segs = s.objs.filter(o => o.t === 'seg');
  check('typed lines become real lines', segs.length === 3 && !!p.C && p.C.y === 4, JSON.stringify(segs.map(o => [o.a, o.b, o.col, o.ds, o.ar])));
  check('with their colour, width, dashes and arrow', segs.some(o => o.col === '#ff0000' && o.w === 1.5) && segs.some(o => o.ds === 'dashed' && o.ar === 'end'));
  check('the point shows its name', p.C.sl === 1 && p.C.ps !== 'none' && p.C.ld === 90, JSON.stringify(p.C));

  // a loop
  await atEnd(); await P.keyboard.type('\nfor (int i = 0; i < 5; ++i) {\n  dot((i - 2, -1), blue);\n  draw((i - 2, -1)--(i - 2, -1.5));\n}'); await wait();
  let x = await own(); check('a for loop is drawn', x && x.n === 10 && x.issues === 0, JSON.stringify(x));
  await t.shot(OUT + '/code1.png');
  // change the loop count while it is still being typed
  await pick('i < 5'); await P.keyboard.type('i < 8'); await wait();
  x = await own(); check('changing the loop redraws it', x && x.n === 16, JSON.stringify(x));

  // leave the box: the code is written out again, with the loop kept
  await P.keyboard.press('Control+Enter'); await wait(); await wait();
  let v = await val();
  check('after leaving, the loop is kept word for word', v.includes('for (int i = 0; i < 8; ++i) {\n  dot((i - 2, -1), blue);') && v.includes('// your own code'), v.slice(-260));
  check('and the typed lines are now part of the drawing code', v.includes('draw(A--C, red+linewidth(1.5));') && /draw\(B--C, dashed, Arrow\);/.test(v) && v.includes('pair B = (2, sqrt(5));'));
  check('pill back to live', (await P.textContent('#livePill')) === 'live');
  fs.writeFileSync(OUT + '/code_typed.asy', await t.code());
  // the typed line is a real object: click it on the drawing
  await t.click(-1, 2); s = await t.state(); check('a typed line can be clicked on the drawing', s.sel.length === 1 && s.objs.find(o => o.id === s.sel[0]).t === 'seg', JSON.stringify(s.sel));
  // dragging a point keeps the loop
  await t.drag(0, 4, 1, 5, 4); x = await own(); check('the loop survives dragging', x && x.n === 16);

  // one undo takes the whole typing session back
  const n1 = (await t.state()).n;
  await P.keyboard.press('Escape'); await P.keyboard.press('Control+z'); await wait();   // the drag
  await P.keyboard.press('Control+z'); await wait();                                    // the typing
  s = await t.state(); check('undo takes back everything that was typed', s.n === 3 && (await own()) === null, s.n + ' was ' + n1);
  await P.keyboard.press('Control+y'); await wait(); await P.keyboard.press('Control+y'); await wait();

  // something the preview cannot draw is kept and explained, not lost
  await atEnd(); await P.keyboard.type('\ndraw(A..B..C);'); await wait();
  check('a curved path is flagged as kept but not drawn', /kept in your code/.test(await msg()), await msg());
  await P.keyboard.press('Control+Enter'); await wait(); await wait();
  v = await val(); check('and it stays in the code', v.includes('draw(A..B..C);'));
  // a mistake in a line the drawing wrote is put back
  await pick('draw(A--B);'); await P.keyboard.type('draw(A--Zebra);'); await wait();
  check('a wrong name is explained', /Zebra/.test(await msg()), await msg());
  await P.keyboard.press('Control+Enter'); await wait(); await wait();
  v = await val(); check('and the line is put back on leaving', v.includes('draw(A--B);') && !v.includes('Zebra'));

  // deleting a line deletes the thing
  const before = (await t.state()).objs.filter(o => o.t === 'seg').length;
  await pick('draw(B--C, dashed, Arrow);\n'); await P.keyboard.press('Backspace'); await wait(); await P.keyboard.press('Control+Enter'); await wait(); await wait();
  check('deleting a draw line removes the line', (await t.state()).objs.filter(o => o.t === 'seg').length === before - 1);

  // putting the cursor on a line selects what it draws
  await pick('pair A', 0); await P.click(TA, { position: { x: 60, y: 8 } }); await wait();
  const line0 = await P.evaluate(() => { const ta = document.getElementById('codeEdit'); return ta.value.slice(0, ta.selectionStart).split('\n').length - 1; });
  await pick('draw(A--C', 0); await P.keyboard.press('ArrowRight'); await wait();
  s = await t.state(); check('cursor on a line selects its object', s.sel.length === 1 && s.objs.find(o => o.id === s.sel[0]).t === 'seg', JSON.stringify(s.sel) + ' line ' + line0);
  await t.shot(OUT + '/code2.png');

  // paste a whole small program
  await P.evaluate(() => { const ta = document.getElementById('codeEdit'); ta.focus(); ta.select(); });
  await P.keyboard.insertText('size(6cm);\npair O = (0,0), P = (3,0), Q = (0,4);\ndraw(O--P--Q--cycle, linewidth(1));\nfill(O--P--Q--cycle, palegreen);\ndraw(circle(O, 1), dashed);\ndot("$O$", O, SW); dot("$P$", P, SE); dot("$Q$", Q, N);\nlabel("$5$", (P+Q)/2, NE);\nfor (int k = 1; k < 3; ++k) dot((k, 0), red);\n');
  await wait();
  const pi = await P.evaluate(() => JSON.stringify(AsyPad.codeIssues())); check('pasting raises no complaint', pi === '[]', pi);
  await P.keyboard.press('Control+Enter'); await wait(); await wait();
  s = await t.state(); p = await pts();
  check('a pasted program becomes a drawing', !!p.O && !!p.P && !!p.Q && s.objs.filter(o => o.t === 'seg').length === 3 && s.objs.some(o => o.t === 'poly') && s.objs.some(o => o.t === 'circ' && o.ds === 'dashed'), JSON.stringify(s.objs.map(o => o.t)));
  x = await own(); check('with its loop', x && x.n === 2 && x.issues === 0, JSON.stringify(x));
  check('and its label', s.objs.some(o => o.t === 'txt' && o.lb === '5'));
  fs.writeFileSync(OUT + '/code_pasted.asy', await t.code());
  await t.shot(OUT + '/code3.png');
  console.log(t.errors.length ? t.errors.join('\n') : 'no page errors'); if (t.errors.length) fails++;
  await t.close();
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();

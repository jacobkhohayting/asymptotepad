// Builds index.html: one self-contained page with the styles and scripts inlined.
//   node build.js            -> index.html (what you publish)
//   node build.js --local    -> test/out/test.html, which loads KaTeX and the interface font from
//                               local copies in test/out/ so the browser tests can run offline
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const core = ['10-geom.js', '20-asy.js', '25-asyrun.js', '26-asyedit.js'].map(src).join('\n');
const app = ['30-render.js', '40-tools.js', '50-panels.js', '55-keys.js', '60-content.js', '61-examples.js', '70-app.js'].map(src).join('\n');
let js = core.replace("if (typeof module !== 'undefined' && module.exports) module.exports = AsyCore;", '') +
  "\n(function () {\n'use strict';\n" + app + '\n})();\n';
js = js.replace(/<\/script/gi, '<\\/script');
let html = src('index.html').replace('/*__CSS__*/', () => src('00-style.css')).replace('/*__JS__*/', () => js);
const local = process.argv.includes('--local');
if (local) {
  html = html.replace(/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/KaTeX\/0\.16\.9\//g, './katex/');
  html = html.replace(/<link rel="preconnect"[^>]*>\n/g, '').replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/,
    '<style>@font-face{font-family:"Recursive";src:url(./recursive.woff2) format("woff2");font-weight:300 1000;font-style:oblique 0deg 15deg}</style>');
}
const out = local ? path.join(__dirname, 'test', 'out', 'test.html') : path.join(__dirname, 'index.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('wrote', path.relative(__dirname, out), (html.length / 1024).toFixed(0) + ' KB');

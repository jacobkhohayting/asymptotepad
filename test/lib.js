// Loads the core source files the same way the page does (as plain scripts) and returns AsyCore.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = ['10-geom.js', '20-asy.js', '25-asyrun.js', '26-asyedit.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8')).join('\n');
const ctx = { module: {}, console, Map, Set, Math, JSON, Object, Array, String, Number, parseFloat, parseInt, isFinite, Infinity, NaN };
vm.createContext(ctx);
vm.runInContext(src + '\nthis.__core = AsyCore;', ctx);
module.exports = ctx.__core;

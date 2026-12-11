'use strict';
// Papkadagi hamma fayldan (server.js, src/*, public/*) bitta fayl yig'adi: dist/yol_avto.js
//   node build.js
const fs = require('fs');
const path = require('path');

const root = __dirname;
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r/g, '');

// Modullar tartibi (bog'liqliklar bo'yicha) va kirish nuqtasi
const MODULES = ['src/config.js', 'src/util.js', 'src/seed.json', 'src/store.js', 'src/text.js', 'src/telegram.js',
  'src/bot.js', 'src/validate.js', 'src/assets.js', 'src/api.js', 'server.js'];
const STATIC = ['index.html', 'style.css', 'app.js', 'favicon.svg'];

const out = [];
out.push('#!/usr/bin/env node', "'use strict';", rd('docs/bundle-header.txt').trimEnd(), '');
out.push(`// ======================================================================
//  MODUL YUKLOVCHI (papkadagi require() tuzilmasini bitta fayl ichida saqlaydi)
// ======================================================================
const __path = require('path');
const __fs = require('fs');
const __mods = Object.create(null);
const __cache = Object.create(null);

// Sayt fayllarini shu fayl oxiridan o'qiydi ("//#file nom" va "//|" qatorlari)
(function () {
  const st = {}; let cur = null;
  for (const line of __fs.readFileSync(__filename, 'utf8').split('\\n')) {
    if (line.startsWith('//#file ')) { cur = line.slice(8).trim(); st[cur] = []; }
    else if (cur && line.startsWith('//|')) st[cur].push(line.slice(3).replace(/\\r$/, ''));
  }
  const files = {};
  for (const k of Object.keys(st)) files[k] = st[k].join('\\n');
  globalThis.__YOL_STATIC__ = files;
})();

function __load(id) {
  if (__cache[id]) return __cache[id].exports;
  const module = { exports: {} };
  __cache[id] = module;
  const dir = __path.posix.dirname(id);
  const req = (name) => {
    if (!name.startsWith('.')) return require(name);
    const base = __path.posix.normalize(__path.posix.join(dir, name));
    for (const c of [base, base + '.js', base + '.json']) if (__mods[c]) return __load(c);
    throw new Error('modul topilmadi: ' + name);
  };
  __mods[id].call(module.exports, module, module.exports, req, __path.join(__dirname, dir), __path.join(__dirname, id));
  return module.exports;
}
`);
for (const f of MODULES) {
  out.push(`// ---------------------------------------------------------------------- ${f}`);
  if (f.endsWith('.json')) {
    JSON.parse(rd(f));
    out.push(`__mods['${f}'] = function (module) {\nmodule.exports = ${rd(f).trim()};\n};\n`);
  } else {
    out.push(`__mods['${f}'] = function (module, exports, require, __dirname, __filename) {\n${rd(f).trimEnd()}\n};\n`);
  }
}
out.push('__load(\'server.js\');', '');
out.push(`// ======================================================================
//  SAYT FAYLLARI (public/ papkasi). "//|" belgisini o'chirmang.
// ======================================================================`);
for (const f of STATIC) {
  out.push(`//#file ${f}`);
  out.push(...rd('public/' + f).replace(/\n$/, '').split('\n').map((l) => '//|' + l));
}
out.push('');

const dest = path.join(root, 'dist', 'yol_avto.js');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, out.join('\n'));
fs.chmodSync(dest, 0o755);
console.log('yozildi:', dest, fs.statSync(dest).size, 'bayt');

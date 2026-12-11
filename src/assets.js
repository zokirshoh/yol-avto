'use strict';
// Sayt fayllari (public/ papkasi). Yagona faylga yig'ilganda ular fayl ichidan o'qiladi.
const fs = require('fs');
const path = require('path');

const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'application/javascript; charset=utf-8'],
  '/favicon.svg': ['favicon.svg', 'image/svg+xml'],
};

function read(name) {
  const embedded = globalThis.__YOL_STATIC__;
  if (embedded && Object.prototype.hasOwnProperty.call(embedded, name)) return embedded[name];
  return fs.readFileSync(path.join(__dirname, '..', 'public', name), 'utf8');
}

// URL yo'lidan [matn, content-type] ni qaytaradi yoki null
function lookup(urlPath) {
  const f = FILES[urlPath];
  return f ? [read(f[0]), f[1]] : null;
}

module.exports = { lookup };

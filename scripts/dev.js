'use strict';
// npm run dev: serverni ishga tushiradi va server.js yoki src/ ichidagi fayl o'zgarganda o'zi qayta ishga tushiradi.
// Hech qanday paket kerak emas, Node.js 18+ bo'lsa yetadi.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

if (parseInt(process.versions.node.split('.')[0], 10) < 18) {
  console.error(`Xato: Node.js ${process.versions.node} juda eski. Node.js 18 yoki yangiroq o'rnating: https://nodejs.org`);
  process.exit(1);
}

const root = path.join(__dirname, '..');
let child = null;
let timer = null;
let restarting = false;

function start() {
  child = spawn(process.execPath, [path.join(root, 'server.js')], { stdio: 'inherit', cwd: root });
  child.on('exit', (code) => {
    child = null;
    if (restarting) { restarting = false; start(); return; }
    console.error(`\n[dev] Server to'xtadi (kod ${code}). Xatoni tuzatib faylni saqlang: server o'zi qayta ishga tushadi. Chiqish: Ctrl+C`);
  });
}

function restart() {
  console.log("\n[dev] O'zgarish topildi, server qayta ishga tushmoqda...\n");
  if (child) { restarting = true; child.kill(); } else start();
}

function onChange(_event, name) {
  if (!name || !/\.(js|json)$|^\.env$/.test(String(name))) return;
  clearTimeout(timer);
  timer = setTimeout(restart, 250);
}

// server.js va .env ildizda, qolgan kod src/ da (public/ fayllari har so'rovda diskdan o'qiladi, qayta ishga tushirish shart emas)
for (const dir of [root, path.join(root, 'src')]) {
  try {
    fs.watch(dir, { persistent: true }, (e, name) => {
      if (dir === root && name !== 'server.js' && name !== '.env') return;
      onChange(e, name);
    });
  } catch (e) { console.error("[dev] Kuzatib bo'lmadi:", dir, e.message); }
}

function stop() {
  if (child) child.kill();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

console.log("[dev] Fayllar o'zgarsa server o'zi qayta ishga tushadi. Chiqish: Ctrl+C");
start();

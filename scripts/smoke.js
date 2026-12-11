'use strict';
// npm test: serverni vaqtincha ishga tushirib, sayt va API ishlayotganini tekshiradi (Telegramga ulanmaydi).
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..');
const port = 18000 + Math.floor(Math.random() * 1000);
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yol-avto-'));
const base = `http://127.0.0.1:${port}`;

const child = spawn(process.execPath, [path.join(root, 'server.js')], {
  cwd: root, stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dataDir, BOT_TOKEN: '', ADMIN_CHAT_IDS: '' },
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
function check(name, ok, extra) {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : ' ' + (extra || '')}`);
  if (!ok) failed += 1;
}

(async () => {
  let up = false;
  for (let i = 0; i < 50 && !up; i++) {
    try { up = (await fetch(base + '/healthz')).ok; } catch (e) { await sleep(200); }
  }
  check('server ishga tushdi', up);
  if (up) {
    const page = await fetch(base + '/');
    const html = await page.text();
    check('bosh sahifa (/)', page.status === 200 && html.includes("Yo'l"), page.status);
    const css = await fetch(base + '/style.css');
    check('style.css', css.status === 200 && (await css.text()).includes('.card'));
    const js = await fetch(base + '/app.js');
    check('app.js', js.status === 200 && (await js.text()).includes('/api/listings'));
    const list = await (await fetch(base + '/api/listings')).json();
    check("13 ta namunaviy e'lon", Array.isArray(list.listings) && list.listings.length === 13, list.listings && list.listings.length);
    const lead = await fetch(base + '/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listing_id: 1, name: 'Test', phone: '+998901234567' }) });
    check('ariza yuborish API', lead.status === 201, lead.status);
    const bad = await fetch(base + '/api/listings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    check("noto'g'ri e'lon rad etiladi", bad.status === 400, bad.status);
  }
  child.kill();
  await sleep(300);
  try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (e) { /* vaqtinchalik papka */ }
  console.log(failed ? `\n${failed} ta tekshiruv o'tmadi` : "\nHammasi joyida. Loyiha ishlashga tayyor: npm run dev");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); child.kill(); process.exit(1); });

'use strict';
// Veb-server: sayt fayllari va API (e'lonlar, rasmlar, arizalar).
const http = require('http');
const {
  TOKEN, ADMINS, HOST, PORT, DATA_DIR, CREDIT_RATE, USD_UZS, TRUST_PROXY, MAX_BODY, state,
} = require('./config');
const { esc, digits, normalizePhone } = require('./util');
const store = require('./store');
const { listingText, leadMessage } = require('./text');
const { kb, btn, notifyAdmins } = require('./telegram');
const { ApiError, textField, cleanListing } = require('./validate');
const assets = require('./assets');

// ---- tezlik cheklovi: bir IP dan soatiga ko'pi bilan N ta so'rov ----
const RATE = new Map();
function rateOk(key, limit, windowSec) {
  const t = Date.now() / 1000;
  const q = (RATE.get(key) || []).filter((x) => x > t - windowSec);
  if (q.length >= limit) { RATE.set(key, q); return false; }
  q.push(t); RATE.set(key, q);
  return true;
}
setInterval(() => {
  const t = Date.now() / 1000;
  for (const [k, q] of RATE) if (!q.length || q[q.length - 1] < t - 3600) RATE.delete(k);
}, 600000).unref();

function clientIp(req) {
  if (TRUST_PROXY) {
    const xf = req.headers['x-forwarded-for'];
    if (xf) return String(xf).split(',')[0].trim();
  }
  return req.socket.remoteAddress || '?';
}

function sendBytes(res, code, body, ctype, extra) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
  res.writeHead(code, {
    'Content-Type': ctype, 'Content-Length': buf.length, 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin', ...(extra || {}),
  });
  res.end(buf);
}
const sendJson = (res, code, obj) => sendBytes(res, code, JSON.stringify(obj), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store' });

function readJson(req) {
  return new Promise((resolve, reject) => {
    const n = parseInt(req.headers['content-length'] || '0', 10);
    if (!(n > 0)) return reject(new ApiError(400, "Bo'sh so'rov."));
    if (n > MAX_BODY) return reject(new ApiError(413, "So'rov hajmi juda katta. Rasmlar sonini yoki hajmini kamaytiring."));
    const chunks = []; let got = 0;
    req.on('data', (c) => {
      got += c.length;
      if (got > MAX_BODY) { req.destroy(); return reject(new ApiError(413, "So'rov hajmi juda katta.")); }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        const obj = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('x');
        resolve(obj);
      } catch (e) { reject(new ApiError(400, "So'rov formati noto'g'ri.")); }
    });
    req.on('error', () => reject(new ApiError(400, "So'rov o'qilmadi.")));
  });
}

async function notifyNewListing(lid) {
  const c = store.getListing(lid);
  if (!c) return;
  let text = `📢 <b>Saytda yangi e'lon #${lid}</b>\n\n${listingText(c)}\n\nTelefon: <code>${esc(c.phone)}</code>`;
  if (c.tg) text += `\nTelegram: @${esc(c.tg)}`;
  await notifyAdmins(text, kb([[btn("🗑 O'chirish", `del:${lid}`)]]), store.firstPhoto(lid));
}

async function route(req, res) {
  const method = req.method;
  const p = new URL(req.url, 'http://x').pathname;
  let m;
  if (method === 'GET' || method === 'HEAD') {
    const file = assets.lookup(p);
    if (file) return sendBytes(res, 200, file[0], file[1], { 'Cache-Control': p === '/favicon.svg' ? 'public, max-age=86400' : 'no-cache' });
    if (p === '/healthz') return sendBytes(res, 200, 'ok', 'text/plain');
    if (p === '/api/config') {
      return sendJson(res, 200, { bot: state.botUsername, usd_uzs: USD_UZS, credit_rate: CREDIT_RATE, telegram: !!(TOKEN && ADMINS.length) });
    }
    if (p === '/api/listings') return sendJson(res, 200, { listings: store.allListings() });
    if ((m = /^\/photo\/(\d{1,12})$/.exec(p))) {
      const ph = store.photoById(parseInt(m[1], 10));
      if (!ph) throw new ApiError(404, 'Rasm topilmadi.');
      return sendBytes(res, 200, ph[1], ph[0], { 'Cache-Control': 'public, max-age=31536000, immutable' });
    }
    throw new ApiError(404, 'Topilmadi.');
  }
  if (method === 'POST') {
    if ((m = /^\/api\/view\/(\d{1,12})$/.exec(p))) { store.addView(parseInt(m[1], 10)); return sendJson(res, 200, { ok: true }); }
    if (p === '/api/listings') {
      const ip = clientIp(req);
      if (!rateOk('Lx' + ip, 60, 3600)) throw new ApiError(429, "Juda ko'p so'rov yuborildi. Birozdan keyin urinib ko'ring.");
      const [data, photos] = cleanListing(await readJson(req));
      if (!rateOk('L' + ip, 8, 3600)) throw new ApiError(429, "Juda ko'p e'lon qo'shildi. Birozdan keyin urinib ko'ring.");
      const [lid, token] = store.createListing(data, photos);
      notifyNewListing(lid).catch((e) => console.error(e));
      return sendJson(res, 201, { ok: true, id: lid, token });
    }
    if (p === '/api/leads') {
      const ip = clientIp(req);
      if (!rateOk('Ax' + ip, 60, 3600)) throw new ApiError(429, "Juda ko'p so'rov yuborildi. Birozdan keyin urinib ko'ring.");
      const b = await readJson(req);
      const name = textField(b.name, 2, 80, 'Ism');
      let phone = textField(b.phone, 5, 30, 'Telefon');
      if (digits(phone).length < 9) throw new ApiError(400, "Telefon raqami noto'g'ri.");
      const car = Number.isInteger(b.listing_id) ? store.getListing(b.listing_id) : null;
      if (!car) throw new ApiError(404, "E'lon topilmadi. Sahifani yangilang.");
      const tp = typeof b.time === 'string' ? b.time.slice(0, 60) : '';
      const note = typeof b.note === 'string' ? b.note.trim().slice(0, 500) : '';
      if (!rateOk('A' + ip, 12, 3600)) throw new ApiError(429, "Juda ko'p ariza yuborildi. Birozdan keyin urinib ko'ring.");
      phone = normalizePhone(phone);
      const leadId = store.addLead(car, name, phone, tp, note, 'sayt');
      const sent = await notifyAdmins(
        leadMessage(leadId, name, phone, tp, note, 'Sayt', car),
        kb([[btn("✅ Bog'lanildi", `done:${leadId}`)]]), store.firstPhoto(car.id));
      return sendJson(res, 201, { ok: true, id: leadId, telegram: sent > 0 });
    }
    throw new ApiError(404, 'Topilmadi.');
  }
  if (method === 'DELETE') {
    if ((m = /^\/api\/listings\/(\d{1,12})$/.exec(p))) {
      const r = store.deleteListing(parseInt(m[1], 10), req.headers['x-token'] || '', false);
      if (r === null) throw new ApiError(403, "Bu e'lonni faqat uni qo'shgan brauzer o'chira oladi.");
      if (r === false) throw new ApiError(404, "E'lon topilmadi.");
      return sendJson(res, 200, { ok: true });
    }
    throw new ApiError(404, 'Topilmadi.');
  }
  throw new ApiError(405, "Metod qo'llab-quvvatlanmaydi.");
}

function startServer() {
  const server = http.createServer(async (req, res) => {
    try { await route(req, res); } catch (e) {
      if (e instanceof ApiError) { if (!res.headersSent) sendJson(res, e.code, { error: e.msg }); }
      else { console.error(e); if (!res.headersSent) sendJson(res, 500, { error: 'Serverda ichki xatolik.' }); }
    }
  });
  server.requestTimeout = 60000;
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
      console.error(`Xato: ${PORT}-port band (boshqa dastur yoki oldingi server ishlab turibdi). ` +
        "Boshqa port bering: .env fayliga PORT=8001 yozing yoki 'PORT=8001 npm run dev' (Windows PowerShell: $env:PORT=8001; npm run dev).");
    } else console.error('Server xatosi:', e.message);
    process.exit(1);
  });
  server.listen(PORT, HOST, () => console.log(`Sayt ishga tushdi: http://localhost:${PORT}  (ma'lumotlar: ${DATA_DIR})`));
  return server;
}

module.exports = { startServer };

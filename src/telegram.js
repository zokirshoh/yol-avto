'use strict';
// Telegram Bot API bilan ishlash: xabar yuborish, rasm yuborish, adminlarga bildirishnoma.
const { TOKEN, ADMINS, TG_API } = require('./config');

async function tg(method, params = {}, timeoutMs = 15000) {
  if (!TOKEN) return { ok: false };
  try {
    const r = await fetch(`${TG_API}/bot${TOKEN}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const j = await r.json().catch(() => ({ ok: false }));
    if (!j.ok) console.error(`Telegram xatosi ${method}:`, JSON.stringify(j).slice(0, 300));
    return j;
  } catch (e) {
    console.error(`Telegram tarmoq xatosi ${method}:`, e.message);
    return { ok: false };
  }
}

async function tgPhoto(chat, buf, mime, caption) {
  if (!TOKEN) return false;
  try {
    const fd = new FormData();
    fd.append('chat_id', String(chat));
    if (caption) { fd.append('caption', caption); fd.append('parse_mode', 'HTML'); }
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime] || 'jpg';
    fd.append('photo', new Blob([buf], { type: mime }), 'car.' + ext);
    const r = await fetch(`${TG_API}/bot${TOKEN}/sendPhoto`, { method: 'POST', body: fd, signal: AbortSignal.timeout(20000) });
    return !!(await r.json().catch(() => ({}))).ok;
  } catch (e) {
    console.error('Telegram rasm xatosi:', e.message);
    return false;
  }
}

const send = (chat, text, kb) => tg('sendMessage', {
  chat_id: chat, text: text.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true,
  ...(kb ? { reply_markup: kb } : {}),
});

async function edit(chat, mid, text, kb) {
  const r = await tg('editMessageText', {
    chat_id: chat, message_id: mid, text: text.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true,
    ...(kb ? { reply_markup: kb } : {}),
  });
  if (!r.ok) await send(chat, text, kb);
}

const kb = (rows) => ({ inline_keyboard: rows });
const btn = (text, data, url) => (url ? { text, url } : { text, callback_data: data });

// Barcha adminlarga yuboradi. Yetib borgan xabarlar sonini qaytaradi.
async function notifyAdmins(text, markup, photo) {
  if (!TOKEN || !ADMINS.length) return 0;
  let ok = 0;
  for (const a of ADMINS) {
    if (photo) await tgPhoto(a, photo[1], photo[0]);
    const r = await tg('sendMessage', {
      chat_id: a, text: text.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true,
      ...(markup ? { reply_markup: markup } : {}),
    }, 8000);
    if (r.ok) ok += 1;
  }
  return ok;
}
const isAdmin = (...ids) => ids.some((i) => i !== undefined && i !== null && ADMINS.includes(i));

module.exports = { tg, tgPhoto, send, edit, kb, btn, notifyAdmins, isAdmin };

'use strict';
// Telegram bot: menyu, katalog, kredit hisobi, ariza qoldirish, admin buyruqlari.
const { ADMINS, CREDIT_RATE, state } = require('./config');
const { esc, num, money, mln, title, digits, sleep, normalizePhone, annuity } = require('./util');
const store = require('./store');
const { listingText, leadMessage } = require('./text');
const { tg, send, edit, kb, btn, notifyAdmins, isAdmin } = require('./telegram');

const STATE = new Map(); // chat_id -> {step, car, name, phone, comment}
const PAGE_SIZE = 8;
const PRICE_BANDS = [[0, 10000], [10000, 20000], [20000, 30000], [30000, 1e9]];

const MENU = kb([
  [btn('🚗 Katalog', 'cat'), btn("💵 Narx bo'yicha", 'price')],
  [btn('💳 Kredit hisoblash', 'calcpick'), btn('📝 Ariza qoldirish', 'leadgen')],
  [btn('📞 Aloqa', 'contact')],
]);

const brands = () => [...new Set(store.allListings().map((c) => c.brand))].sort();
function bandLabel(lo, hi) {
  if (lo === 0) return '$10 000 gacha';
  if (hi >= 1e9) return '$30 000 dan yuqori';
  return `$${num(lo)} – $${num(hi)}`;
}

async function showMenu(chat, mid) {
  const text = "<b>Yo'l Avto</b>\nMoshina savdosi boti. Katalogni ko'ring, kredit hisoblang yoki ariza qoldiring.";
  if (mid) await edit(chat, mid, text, MENU); else await send(chat, text, MENU);
}

function listSource(kind, arg) {
  const cars = store.allListings();
  if (kind === 'a') return [cars, "Barcha e'lonlar", 'cat'];
  if (kind === 'b') {
    const bs = brands();
    if (arg >= 0 && arg < bs.length) return [cars.filter((c) => c.brand === bs[arg]), esc(bs[arg]), 'cat'];
  }
  if (kind === 'p' && arg >= 0 && arg < PRICE_BANDS.length) {
    const [lo, hi] = PRICE_BANDS[arg];
    return [cars.filter((c) => c.price >= lo && c.price < hi).sort((a, b) => a.price - b.price), bandLabel(lo, hi), 'price'];
  }
  return [[], "E'lonlar", 'menu'];
}

async function showList(chat, mid, kind, arg, page) {
  const [cars, label, back] = listSource(kind, arg);
  if (!cars.length) return edit(chat, mid, "Bu bo'limda e'lon yo'q.", kb([[btn('◀️ Orqaga', back)]]));
  const pages = Math.ceil(cars.length / PAGE_SIZE);
  page = Math.max(0, Math.min(page, pages - 1));
  const rows = cars.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
    .map((c) => [btn(`${title(c)} · ${c.year} · ${money(c.price)}`, `c:${c.id}:${kind}:${arg}:${page}`)]);
  const nav = [];
  if (page > 0) nav.push(btn('⬅️', `ls:${kind}:${arg}:${page - 1}`));
  if (page < pages - 1) nav.push(btn('➡️', `ls:${kind}:${arg}:${page + 1}`));
  if (nav.length) rows.push(nav);
  rows.push([btn('◀️ Orqaga', back), btn('🏠 Menyu', 'menu')]);
  return edit(chat, mid, `<b>${label}</b>: ${cars.length} ta e'lon` + (pages > 1 ? ` (${page + 1}/${pages})` : ''), kb(rows));
}

async function handleCallback(cq) {
  const chat = cq.message.chat.id;
  const mid = cq.message.message_id;
  const user = cq.from || {};
  const data = cq.data || '';
  await tg('answerCallbackQuery', { callback_query_id: cq.id });
  const parts = data.split(':');
  const k = parts[0];
  const int = (i) => parseInt(parts[i], 10);

  if (data === 'menu') { STATE.delete(chat); await showMenu(chat, mid); }
  else if (data === 'cat') {
    const cars = store.allListings(); const bs = brands(); const rows = [];
    for (let i = 0; i < bs.length; i += 2) {
      rows.push(bs.slice(i, i + 2).map((x, j) => btn(`${x} (${cars.filter((c) => c.brand === x).length})`, `ls:b:${i + j}:0`)));
    }
    rows.push([btn(`Hammasi (${cars.length})`, 'ls:a:0:0'), btn('🏠 Menyu', 'menu')]);
    await edit(chat, mid, '<b>Markani tanlang</b>', kb(rows));
  } else if (k === 'ls' && parts.length === 4) {
    await showList(chat, mid, parts[1], int(2), int(3));
  } else if (data === 'price') {
    const rows = PRICE_BANDS.map(([lo, hi], i) => [btn(bandLabel(lo, hi), `ls:p:${i}:0`)]);
    rows.push([btn('🏠 Menyu', 'menu')]);
    await edit(chat, mid, "<b>Narx oralig'ini tanlang</b>", kb(rows));
  } else if (k === 'c' && parts.length === 5) {
    const c = store.getListing(int(1));
    if (!c) return edit(chat, mid, "Bu e'lon o'chirilgan.", kb([[btn('🏠 Menyu', 'menu')]]));
    await edit(chat, mid, listingText(c), kb([
      [btn('📝 Ariza qoldirish', `l:${c.id}`), btn('💳 Kredit', `k:${c.id}`)],
      [btn('📞 Sotuvchi raqami', `p:${c.id}`)],
      [btn('◀️ Orqaga', `ls:${parts[2]}:${parts[3]}:${parts[4]}`), btn('🏠 Menyu', 'menu')]]));
  } else if (k === 'p') {
    const c = store.getListing(int(1));
    if (c) await send(chat, `<b>${esc(title(c))}</b>\nSotuvchi: ${esc(c.seller.name)} (${esc(c.seller.type)})\nTelefon: <code>${esc(c.phone)}</code>`);
  } else if (data === 'calcpick') {
    const cars = store.allListings().slice(0, 30);
    await edit(chat, mid, '<b>Kredit hisoblash uchun moshinani tanlang</b>',
      kb(cars.map((c) => [btn(`${title(c)} · ${money(c.price)}`, `k:${c.id}`)]).concat([[btn('🏠 Menyu', 'menu')]])));
  } else if (k === 'k') {
    const c = store.getListing(int(1));
    if (c) {
      await edit(chat, mid, `<b>${esc(title(c))}</b>\nBoshlang'ich to'lovni tanlang:`, kb([
        [10, 20, 30, 40, 50].map((p) => btn(`${p}%`, `kd:${c.id}:${p}`)),
        [btn('◀️ Orqaga', 'calcpick'), btn('🏠 Menyu', 'menu')]]));
    }
  } else if (k === 'kd') {
    const [cid, p] = [parts[1], parts[2]];
    await edit(chat, mid, `Boshlang'ich to'lov: <b>${esc(p)}%</b>\nMuddatni tanlang:`, kb([
      [12, 24, 36].map((m) => btn(`${m} oy`, `kt:${cid}:${p}:${m}`)),
      [48, 60].map((m) => btn(`${m} oy`, `kt:${cid}:${p}:${m}`)),
      [btn('◀️ Orqaga', `k:${cid}`)]]));
  } else if (k === 'kt') {
    const c = store.getListing(int(1));
    if (c) {
      const p = parts[2]; const m = parts[3];
      const r = annuity(c.price, Number(p), Number(m), CREDIT_RATE);
      const text = `<b>${esc(title(c))}</b>\nNarxi: ${money(c.price)}\nBoshlang'ich to'lov (${esc(p)}%): ${money(r.down)}\n` +
        `Muddat: ${esc(m)} oy, yillik foiz: ${CREDIT_RATE}%\n\n<b>Oylik to'lov: ${money(r.pay)}</b> (≈ ${mln(r.pay)})\n` +
        `Kredit summasi: ${money(r.loan)}\nFoizga ortiqcha to'lov: ${money(r.over)}\nJami to'lov: ${money(r.total)}\n\n` +
        '<i>Hisob taxminiy (annuitet). Aniq shartlarni bank bilan tekshiring.</i>';
      await edit(chat, mid, text, kb([[btn('📝 Ariza qoldirish', `l:${c.id}`)],
        [btn('◀️ Boshqa variant', `k:${parts[1]}`), btn('🏠 Menyu', 'menu')]]));
    }
  } else if (data === 'contact') {
    await send(chat, "<b>Yo'l Avto</b>\nSavollar bo'lsa, shu botda ariza qoldiring. Menejer siz bilan bog'lanadi.",
      kb([[btn('📝 Ariza qoldirish', 'leadgen')]]));
  } else if (data === 'leadgen') await startLead(chat, null);
  else if (k === 'l') await startLead(chat, store.getListing(int(1)));
  else if (k === 'done') {
    if (!isAdmin(chat, user.id)) return;
    store.setLeadStatus(int(1), 'done');
    await edit(chat, mid, (cq.message.text || '') + "\n\n✅ Bog'lanildi: " + (user.first_name || 'admin'));
  } else if (k === 'del') {
    if (!isAdmin(chat, user.id)) return;
    const res = store.deleteListing(int(1), null, true);
    await edit(chat, mid, (cq.message.text || '') + (res ? "\n\n🗑 E'lon o'chirildi." : "\n\nE'lon topilmadi."));
  }
}

async function startLead(chat, car) {
  STATE.set(chat, { step: 'name', car });
  const what = car ? `<b>${esc(title(car))}</b> bo'yicha ariza.\n\n` : '';
  await send(chat, what + 'Ismingizni yozing:');
}

async function finalizeLead(chat, user, st) {
  const car = st.car;
  const uname = user.username || '';
  const lid = store.addLead(car, st.name, st.phone, '', st.comment || '', 'bot', user.id, uname);
  const who = `Telegram: ${uname ? esc('@' + uname) : "username yo'q"} (ID ${user.id})`;
  const text = leadMessage(lid, st.name, st.phone, '', st.comment || '', 'Telegram bot', car, who);
  const link = uname ? 'https://t.me/' + uname : `tg://user?id=${user.id}`;
  await notifyAdmins(text, kb([[btn('💬 Mijozga yozish', null, link)], [btn("✅ Bog'lanildi", `done:${lid}`)]]));
  if (!ADMINS.length) console.error('DIQQAT: ADMIN_CHAT_IDS berilmagan, ariza faqat saqlandi.');
  STATE.delete(chat);
  await send(chat, `Rahmat, ${esc(st.name)}! Arizangiz qabul qilindi (#${lid}). Menejer tez orada bog'lanadi.`, { remove_keyboard: true });
  await showMenu(chat);
}

async function handleMessage(m) {
  const chat = m.chat.id;
  const user = m.from || {};
  const text = (m.text || '').trim();
  const st = STATE.get(chat);
  const admin = isAdmin(chat, user.id);

  if (text.startsWith('/')) {
    const sp = text.indexOf(' ');
    const cmd = (sp < 0 ? text : text.slice(0, sp)).split('@')[0].toLowerCase();
    const arg = sp < 0 ? '' : text.slice(sp + 1).trim();
    if (cmd === '/start') {
      STATE.delete(chat);
      if (/^L\d{1,12}$/.test(arg)) {
        const c = store.getListing(parseInt(arg.slice(1), 10));
        if (c) {
          await send(chat, "Saytdan kelgan e'lon:\n\n" + listingText(c), kb([
            [btn('📝 Ariza qoldirish', `l:${c.id}`), btn('💳 Kredit', `k:${c.id}`)],
            [btn('📞 Sotuvchi raqami', `p:${c.id}`)], [btn('🏠 Menyu', 'menu')]]));
          return;
        }
      }
      await showMenu(chat);
    } else if (cmd === '/menu') { STATE.delete(chat); await showMenu(chat); }
    else if (cmd === '/katalog') {
      const r = await send(chat, 'Yuklanmoqda...');
      if (r.ok) await showList(chat, r.result.message_id, 'a', 0, 0);
    } else if (cmd === '/kredit') {
      await send(chat, '<b>Kredit hisoblash uchun moshinani tanlang</b>',
        kb(store.allListings().slice(0, 30).map((c) => [btn(`${title(c)} · ${money(c.price)}`, `k:${c.id}`)])));
    } else if (cmd === '/ariza') await startLead(chat, null);
    else if (cmd === '/aloqa') await send(chat, "Savollar bo'lsa, ariza qoldiring.", kb([[btn('📝 Ariza qoldirish', 'leadgen')]]));
    else if (cmd === '/id') await send(chat, `Sizning chat ID: <code>${chat}</code>`);
    else if (cmd === '/cancel') { STATE.delete(chat); await send(chat, 'Bekor qilindi.', { remove_keyboard: true }); await showMenu(chat); }
    else if (cmd === '/skip' && st && st.step === 'comment') await finalizeLead(chat, user, st);
    else if (cmd === '/stats' && admin) {
      const s = store.stats();
      await send(chat, `<b>Statistika</b>\nE'lonlar: ${s.listings} (foydalanuvchilar qo'shgan: ${s.user_listings})\nKo'rishlar: ${s.views}\nArizalar: ${s.leads} (yangi: ${s.new_leads})`);
    } else if (cmd === '/leads' && admin) {
      const rows = store.recentLeads(10);
      if (!rows.length) await send(chat, "Hali ariza yo'q.");
      for (const r of rows) {
        await send(chat, `#${r.id} · ${r.status === 'done' ? '✅' : '🆕'} · ${esc(r.source)}\n${esc(r.name)} · ${esc(r.phone)}\n${esc(r.listing_title || 'umumiy ariza')}`,
          r.status === 'done' ? undefined : kb([[btn("✅ Bog'lanildi", `done:${r.id}`)]]));
      }
    } else if (cmd === '/del' && admin) {
      if (/^\d+$/.test(arg)) await send(chat, store.deleteListing(parseInt(arg, 10), null, true) ? `E'lon #${arg} o'chirildi.` : "E'lon topilmadi.");
      else await send(chat, 'Foydalanish: /del 15');
    } else await showMenu(chat);
    return;
  }

  if (st) {
    if (st.step === 'name') {
      if (text.length < 2) return void (await send(chat, "Ismingizni to'liq yozing:"));
      st.name = text.slice(0, 80); st.step = 'phone';
      await send(chat, "Telefon raqamingizni yozing yoki pastdagi tugma bilan yuboring:", {
        keyboard: [[{ text: '📱 Raqamimni yuborish', request_contact: true }], [{ text: '/cancel' }]],
        resize_keyboard: true, one_time_keyboard: true });
    } else if (st.step === 'phone') {
      const phone = m.contact ? m.contact.phone_number : text;
      if (digits(phone).length < 9) return void (await send(chat, "Raqam noto'g'ri. Masalan: +998 90 123 45 67"));
      st.phone = normalizePhone(phone); st.step = 'comment';
      await send(chat, "Izoh yoki qulay vaqtni yozing. O'tkazib yuborish uchun /skip bosing.", { remove_keyboard: true });
    } else if (st.step === 'comment') {
      st.comment = text.slice(0, 500);
      await finalizeLead(chat, user, st);
    }
    return;
  }
  await showMenu(chat);
}

async function processUpdate(u) {
  if (u.callback_query) await handleCallback(u.callback_query);
  else if (u.message) await handleMessage(u.message);
}

async function botMain() {
  const me = await tg('getMe');
  if (!me.ok) { console.error("Telegram: token noto'g'ri yoki internet yo'q. Bot o'chirilgan, sayt ishlayveradi."); return; }
  state.botUsername = me.result.username || '';
  console.log(`Telegram bot ishga tushdi: @${state.botUsername} (https://t.me/${state.botUsername}), adminlar: ${ADMINS.length ? ADMINS.join(',') : "yo'q (/id yozib ID oling)"}`);
  await tg('setMyCommands', { commands: [
    { command: 'start', description: 'Boshlash' }, { command: 'katalog', description: 'Moshinalar katalogi' },
    { command: 'kredit', description: 'Kredit hisoblash' }, { command: 'ariza', description: 'Ariza qoldirish' },
    { command: 'aloqa', description: 'Aloqa' }, { command: 'id', description: 'Chat ID ni bilish' }] });
  let offset;
  for (;;) {
    const params = { timeout: 25, allowed_updates: ['message', 'callback_query'] };
    if (offset !== undefined) params.offset = offset;
    const res = await tg('getUpdates', params, 40000);
    if (!res.ok) { await sleep(3000); continue; }
    for (const u of res.result) {
      offset = u.update_id + 1;
      try { await processUpdate(u); } catch (e) { console.error('Bot xatosi:', e); }
    }
  }
}

module.exports = { botMain };

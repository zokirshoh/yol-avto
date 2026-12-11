'use strict';
// Telegram xabarlari matni: e'lon kartasi va ariza xabari (HTML format).
const { esc, num, money, mln, title } = require('./util');

function listingText(c) {
  const s = c.seller || {};
  let priceLine = `Narx: <b>${money(c.price)}</b> (≈ ${mln(c.price)})`;
  if (c.negotiable) priceLine += ' · kelishiladi';
  const tech = [];
  if (c.engine) tech.push(esc(c.engine));
  if (c.hp) tech.push(`${c.hp} ot kuchi`);
  tech.push(esc(c.fuel), esc(c.trans));
  if (c.drive) tech.push(`${esc(c.drive)} yuritma`);
  const lines = [
    `<b>${esc(title(c))}</b>, ${c.year} yil`, priceLine,
    `Joyi: ${esc(c.city)} · probeg ${num(c.km)} km`,
    'Texnik: ' + tech.join(' · '),
    `Rangi: ${esc(c.color)} · kuzov: ${esc(c.body || '-')} · egalari: ${c.owners || 1} ta`,
  ];
  const flags = [];
  if (c.credit) flags.push('kredit mumkin');
  if (c.exchange) flags.push('almashtirish mumkin');
  if (flags.length) lines.push('Shartlar: ' + flags.join(', '));
  if (c.features && c.features.length) lines.push('Jihozlar: ' + esc(c.features.join(', ')));
  if (c.desc) lines.push('', esc(c.desc.slice(0, 700)));
  if (s.name) lines.push('', `Sotuvchi: ${esc(s.name)} (${esc(s.type || '')})`);
  return lines.join('\n');
}

function leadMessage(leadId, name, phone, timePref, note, source, car, whoLine) {
  const parts = [`🆕 <b>Yangi ariza #${leadId}</b> (${source})`, `Ism: ${esc(name)}`, `Telefon: <code>${esc(phone)}</code>`];
  if (whoLine) parts.push(whoLine);
  if (timePref) parts.push(`Qulay vaqt: ${esc(timePref)}`);
  if (note) parts.push(`Izoh: ${esc(note)}`);
  const d = new Date(); const p2 = (n) => String(n).padStart(2, '0');
  parts.push(`Vaqt: ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`);
  if (car) {
    parts.push('', `<b>E'lon #${car.id}</b>`, listingText(car), `Sotuvchi tel: <code>${esc(car.phone)}</code>`);
    if (car.tg) parts.push(`Sotuvchi Telegram: @${esc(car.tg)}`);
  } else parts.push('', "E'lon tanlanmagan (umumiy ariza).");
  return parts.join('\n');
}

module.exports = { listingText, leadMessage };

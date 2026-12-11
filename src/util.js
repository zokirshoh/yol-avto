'use strict';
// Yordamchi funksiyalar: matn, narx, telefon, kredit hisobi.
const { USD_UZS } = require('./config');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const money = (n) => '$' + num(n);
const mln = (usd) => (usd * USD_UZS / 1e6).toFixed(1).replace('.', ',') + " mln so'm";
const title = (c) => c.brand + ' ' + c.model;
const digits = (s) => String(s).replace(/\D/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function normalizePhone(raw) {
  let d = digits(raw);
  if (d.length === 9) d = '998' + d;
  if (d.length === 12 && d.startsWith('998')) {
    return `+${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10, 12)}`;
  }
  return String(raw).trim();
}

// Teng oylik to'lovli (annuitet) kredit
function annuity(price, downPct, months, rateYear) {
  const loan = price * (1 - downPct / 100);
  const r = rateYear / 100 / 12;
  const pay = r === 0 ? loan / months : loan * r / (1 - Math.pow(1 + r, -months));
  const down = price * downPct / 100;
  return { loan, pay, down, over: pay * months - loan, total: pay * months + down };
}

module.exports = { esc, num, money, mln, title, digits, sleep, normalizePhone, annuity };

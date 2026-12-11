#!/usr/bin/env node
'use strict';
/*
 Yo'l Avto: moshina savdosi sayti, backend va Telegram bot, hammasi BITTA faylda (Node.js).

 Bu fayl papkadagi (server.js, src/, public/) barcha fayllardan avtomatik yig'ilgan: `node build.js`.
 Uni tahrirlash o'rniga papkadagi fayllarni tahrirlang va qayta yig'ing.

 Faqat Node.js 18 yoki yangiroq kerak (https://nodejs.org). Hech qanday paket o'rnatish shart emas.

 ISHGA TUSHIRISH
     node yol_avto.js
 Brauzerda http://localhost:8000 ni oching. Sayt va e'lonlar shu zahoti ishlaydi.

 TELEGRAM BOTNI ULASH
  1. Telegramda @BotFather ga kiring, /newbot yozing, bot nomi va username bering. U sizga TOKEN beradi.
     Botingiz havolasi: https://t.me/<bergan_username_ingiz>
  2. Tokenni berib ishga tushiring:
         BOT_TOKEN="123456:ABC..." node yol_avto.js        (Windows PowerShell: $env:BOT_TOKEN="..."; node yol_avto.js)
  3. Botga Telegramda /id yozing. U sizning chat ID raqamingizni qaytaradi.
  4. Shu ID ni admin qilib qayta ishga tushiring (bir nechta bo'lsa vergul bilan):
         BOT_TOKEN="123456:ABC..." ADMIN_CHAT_IDS="11111111,22222222" node yol_avto.js
 Shundan keyin saytdagi har bir ariza va yangi e'lon (barcha ma'lumoti, rasmi va tugmalari bilan)
 adminlarga Telegramda keladi. Mijozlar botda katalogni ko'radi, kredit hisoblaydi, ariza qoldiradi.

 SOZLAMALAR (muhit o'zgaruvchilari, hammasi ixtiyoriy)
     PORT=8000              sayt porti
     HOST=0.0.0.0           tinglanadigan manzil
     DATA_DIR=yol_avto_data ma'lumotlar papkasi (e'lonlar, rasmlar, arizalar; zaxira nusxasini oling)
     CREDIT_RATE=22         kredit yillik foizi
     USD_UZS=12800          dollar kursi
     TRUST_PROXY=1          nginx/Cloudflare orqasida ishlasa
     Qiymatlarni shu fayl yonidagi .env faylga ham yozish mumkin (BOT_TOKEN=..., ADMIN_CHAT_IDS=...).

 ADMIN BUYRUQLARI (botda, faqat adminlar uchun)
     /stats       statistika
     /leads       oxirgi arizalar
     /del 15      15-raqamli e'lonni o'chirish

 ESLATMALAR
  - Dastlabki 13 ta e'lon namuna: telefon raqamlari soxta. Haqiqiy e'lonlar kelgach /del bilan o'chiring.
  - Internetga chiqarish uchun fayl doim ishlab turadigan serverga (VPS) qo'yiladi. HTTPS uchun oldiga
    nginx yoki Caddy qo'ying. Doim ishlashi uchun: npm i -g pm2 && pm2 start yol_avto.js
  - Tokenni hech kimga bermang va kodga yozmang.
  - Sayt fayllari shu fayl oxirida "//#file" va "//|" belgili qatorlarda turadi. Belgilarni o'chirmang.
*/

// ======================================================================
//  MODUL YUKLOVCHI (papkadagi require() tuzilmasini bitta fayl ichida saqlaydi)
// ======================================================================
const __path = require('path');
const __fs = require('fs');
const __mods = Object.create(null);
const __cache = Object.create(null);

// Sayt fayllarini shu fayl oxiridan o'qiydi ("//#file nom" va "//|" qatorlari)
(function () {
  const st = {}; let cur = null;
  for (const line of __fs.readFileSync(__filename, 'utf8').split('\n')) {
    if (line.startsWith('//#file ')) { cur = line.slice(8).trim(); st[cur] = []; }
    else if (cur && line.startsWith('//|')) st[cur].push(line.slice(3).replace(/\r$/, ''));
  }
  const files = {};
  for (const k of Object.keys(st)) files[k] = st[k].join('\n');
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

// ---------------------------------------------------------------------- src/config.js
__mods['src/config.js'] = function (module, exports, require, __dirname, __filename) {
'use strict';
// Sozlamalar: hammasi muhit o'zgaruvchilaridan olinadi (README.md ga qarang).
const path = require('path');

const fs = require('fs');

const ROOT = path.join(__dirname, '..');

// Ixtiyoriy .env fayli: BOT_TOKEN=... kabi qatorlar. Terminalda berilgan qiymat .env dan ustun turadi.
try {
  const envFile = path.join(ROOT, '.env');
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
      if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) {
        process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
      }
    }
  }
} catch (e) { /* .env o'qilmasa ham davom etamiz */ }

const env = (k, d = '') => (process.env[k] === undefined ? d : String(process.env[k]).trim());

module.exports = {
  TOKEN: env('BOT_TOKEN'),
  ADMINS: env('ADMIN_CHAT_IDS').split(/[,\s]+/).filter((x) => /^-?\d+$/.test(x)).map(Number),
  HOST: env('HOST', '0.0.0.0'),
  PORT: Number(env('PORT', '8000')),
  DATA_DIR: path.resolve(env('DATA_DIR', path.join(ROOT, 'yol_avto_data'))),
  CREDIT_RATE: Number(env('CREDIT_RATE', '22')),
  USD_UZS: Number(env('USD_UZS', '12800')),
  TG_API: env('TELEGRAM_API', 'https://api.telegram.org'),
  TRUST_PROXY: env('TRUST_PROXY') === '1',

  MAX_BODY: 14 * 1024 * 1024,
  MAX_PHOTO: 2 * 1024 * 1024,
  MAX_PHOTOS: 6,

  CITIES: ['Toshkent', 'Toshkent viloyati', 'Sirdaryo', 'Jizzax', 'Samarqand', "Farg'ona", 'Namangan',
    'Andijon', 'Qashqadaryo', 'Surxondaryo', 'Buxoro', 'Navoiy', 'Xorazm', "Qoraqalpog'iston"],
  FUELS: ['Benzin', 'Metan', 'Gibrid', 'Elektr', 'Dizel'],
  TRANS: ['Avtomat', 'Mexanika'],
  BODIES: ['Sedan', 'Xetchbek', 'Krossover', 'Miniven'],
  DRIVES: ['Oldingi', 'Orqa', "To'liq"],
  COLORS: ['Oq', 'Qora', 'Kumush', 'Kulrang', 'Qizil', "Ko'k", 'Yashil', 'Jigarrang'],
  FEATURES: ['Konditsioner', 'ABS', 'Havo yostiqlari', 'Orqa kamera', 'Parktronik', 'Lyuk', 'Charm salon',
    "Isitiladigan o'rindiq", 'Multimedia', 'Kruiz-kontrol', 'Keyless', 'Elektr oynalar'],

  // Bot ishga tushganda username shu yerga yoziladi
  state: { botUsername: '' },
};
};

// ---------------------------------------------------------------------- src/util.js
__mods['src/util.js'] = function (module, exports, require, __dirname, __filename) {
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
};

// ---------------------------------------------------------------------- src/seed.json
__mods['src/seed.json'] = function (module) {
module.exports = [
 {
  "id": 1,
  "brand": "Chevrolet",
  "model": "Gentra",
  "year": 2023,
  "price": 13500,
  "km": 18000,
  "city": "Toshkent",
  "fuel": "Metan",
  "trans": "Avtomat",
  "color": "Oq",
  "body": "Sedan",
  "engine": "1.5 L",
  "hp": 106,
  "drive": "Oldingi",
  "owners": 1,
  "features": [
   "Konditsioner",
   "ABS",
   "Havo yostiqlari",
   "Orqa kamera",
   "Multimedia"
  ],
  "seller": {
   "name": "Azizbek",
   "type": "Egasi"
  },
  "phone": "+998 90 000 00 01",
  "negotiable": true,
  "exchange": false,
  "credit": true,
  "days": 1,
  "views": 214,
  "desc": "Birinchi egasi. Servis daftarchasi bor, bo'yoq asl holatida. Metan balloni 2023 yilda tekshirilgan."
 },
 {
  "id": 2,
  "brand": "Chevrolet",
  "model": "Cobalt",
  "year": 2022,
  "price": 11800,
  "km": 41000,
  "city": "Samarqand",
  "fuel": "Metan",
  "trans": "Avtomat",
  "color": "Kumush",
  "body": "Sedan",
  "engine": "1.5 L",
  "hp": 106,
  "drive": "Oldingi",
  "owners": 1,
  "features": [
   "Konditsioner",
   "ABS",
   "Elektr oynalar",
   "Parktronik"
  ],
  "seller": {
   "name": "Jasur",
   "type": "Egasi"
  },
  "phone": "+998 90 000 00 02",
  "negotiable": true,
  "exchange": true,
  "credit": true,
  "days": 2,
  "views": 167,
  "desc": "Yaxshi holatda, shinalar yangi. Texpasport asl, hujjatlar to'liq."
 },
 {
  "id": 3,
  "brand": "Chevrolet",
  "model": "Onix",
  "year": 2023,
  "price": 14900,
  "km": 12000,
  "city": "Toshkent",
  "fuel": "Benzin",
  "trans": "Avtomat",
  "color": "Qora",
  "body": "Sedan",
  "engine": "1.2 turbo",
  "hp": 114,
  "drive": "Oldingi",
  "owners": 1,
  "features": [
   "Konditsioner",
   "ABS",
   "Havo yostiqlari",
   "Orqa kamera",
   "Parktronik",
   "Multimedia",
   "Kruiz-kontrol"
  ],
  "seller": {
   "name": "Yo'l Avto diler markazi",
   "type": "Diler"
  },
  "phone": "+998 90 000 00 03",
  "negotiable": false,
  "exchange": true,
  "credit": true,
  "days": 0,
  "views": 342,
  "desc": "Turbo dvigatel, salonda hech kim chekmagan. Kafolat muddati davom etmoqda."
 },
 {
  "id": 4,
  "brand": "Chevrolet",
  "model": "Tracker 2",
  "year": 2022,
  "price": 19500,
  "km": 36000,
  "city": "Farg'ona",
  "fuel": "Benzin",
  "trans": "Avtomat",
  "color": "Ko'k",
  "body": "Krossover",
  "engine": "1.2 turbo",
  "hp": 133,
  "drive": "Oldingi",
  "owners": 1,
  "features": [
   "Konditsioner",
   "ABS",
   "Havo yostiqlari",
   "Orqa kamera",
   "Parktronik",
   "Lyuk",
   "Multimedia",
   "Keyless"
  ],
  "seller": {
   "name": "Dilshod",
   "type": "Egasi"
  },
  "phone": "+998 90 000 00 04",
  "negotiable": true,
  "exchange": false,
  "credit": true,
  "days": 3,
  "views": 289,
  "desc": "To'liq komplektatsiya, panorama tom. Faqat rasmiy servisda xizmat ko'rsatilgan."
 },
 {
  "id": 5,
  "brand": "Chevrolet",
  "model": "Damas",
  "year": 2021,
  "price": 7800,
  "km": 68000,
  "city": "Andijon",
  "fuel": "Metan",
  "trans": "Mexanika",
  "color": "Oq",
  "body": "Miniven",
  "engine": "0.8 L",
  "hp": 38,
  "drive": "Orqa",
  "owners": 2,
  "features": [
   "ABS",
   "Elektr oynalar"
  ],
  "seller": {
   "name": "Rustam",
   "type": "Egasi"
  },
  "phone": "+998 90 000 00 05",
  "negotiable": true,
  "exchange": false,
  "credit": false,
  "days": 4,
  "views": 121,
  "desc": "Tadbirkorlik uchun mos, yuk tashishga tayyor. Hujjatlari to'liq."
 },
 {
  "id": 6,
  "brand": "Chevrolet",
  "model": "Malibu 2",
  "year": 2021,
  "price": 20500,
  "km": 52000,
  "city": "Toshkent viloyati",
  "fuel": "Benzin",
  "trans": "Avtomat",
  "color": "Kulrang",
  "body": "Sedan",
  "engine": "2.0 turbo",
  "hp": 245,
  "drive": "Oldingi",
  "owners": 1,
  "features": [
   "Konditsioner",
   "ABS",
   "Havo yostiqlari",
   "Orqa kamera",
   "Parktronik",
   "Charm salon",
   "Isitiladigan o'rindiq",
   "Lyuk",
   "Kruiz-kontrol",
   "Keyless"
  ],
  "seller": {
   "name": "Sardor",
   "type": "Egasi"
  },
  "phone": "+998 90 000 00 06",
  "negotiable": true,
  "exchange": true,
  "credit": true,
  "days": 5,
  "views": 403,
  "desc": "2.0 turbo, charm salon, isitiladigan o'rindiqlar. Avariyasiz."
 },
 {
  "id": 7,
  "brand": "Chevrolet",
  "model": "Nexia 3",
  "year": 2019,
  "price": 8900,
  "km": 95000,
  "city": "Namangan",
  "fuel": "Metan",
  "trans": "Mexanika",
  "color": "Kumush",
  "body": "Sedan",
  "engine": "1.5 L",
  "hp": 106,
  "drive": "Oldingi",
  "owners": 2,
  "features": [
   "Konditsioner",
   "ABS",
   "Elektr oynalar"
  ],
  "seller": {
   "name": "Bobur",
   "type": "Egasi"
  },
  "phone": "+998 90 000 00 07",
  "negotiable": true,
  "exchange": false,
  "credit": false,
  "days": 6,
  "views": 98,
  "desc": "Ikkinchi egasi, dvigateli kapital ta'mirdan o'tmagan."
 },
 {
  "id": 8,
  "brand": "Chevrolet",
  "model": "Spark",
  "year": 2020,
  "price": 7200,
  "km": 61000,
  "city": "Buxoro",
  "fuel": "Benzin",
  "trans": "Avtomat",
  "color": "Qizil",
  "body": "Xetchbek",
  "engine": "1.25 L",
  "hp": 82,
  "drive": "Oldingi",
  "owners": 1,
  "features": [
   "Konditsioner",
   "ABS",
   "Multimedia"
  ],
  "seller": {
   "name": "Madina",
   "type": "Egasi"
  },
  "phone": "+998 90 000 00 08",
  "negotiable": true,
  "exchange": false,
  "credit": true,
  "days": 8,
  "views": 134,
  "desc": "Shahar uchun ixcham, yoqilg'i kam sarflaydi."
 },
 {
  "id": 9,
  "brand": "Kia",
  "model": "K5",
  "year": 2021,
  "price": 27000,
  "km": 44000,
  "city": "Toshkent",
  "fuel": "Benzin",
  "trans": "Avtomat",
  "color": "Oq",
  "body": "Sedan",
  "engine": "2.0 L",
  "hp": 152,
  "drive": "Oldingi",
  "owners": 1,
  "features": [
   "Konditsioner",
   "ABS",
   "Havo yostiqlari",
   "Orqa kamera",
   "Parktronik",
   "Charm salon",
   "Isitiladigan o'rindiq",
   "Kruiz-kontrol",
   "Keyless",
   "Multimedia"
  ],
  "seller": {
   "name": "Anvar",
   "type": "Egasi"
  },
  "phone": "+998 90 000 00 09",
  "negotiable": true,
  "exchange": true,
  "credit": true,
  "days": 2,
  "views": 376,
  "desc": "Premium paket, adaptiv kruiz-kontrol, orqa kamera. Bitta egasi."
 },
 {
  "id": 10,
  "brand": "Toyota",
  "model": "Camry",
  "year": 2020,
  "price": 29500,
  "km": 58000,
  "city": "Samarqand",
  "fuel": "Benzin",
  "trans": "Avtomat",
  "color": "Qora",
  "body": "Sedan",
  "engine": "2.5 L",
  "hp": 181,
  "drive": "Oldingi",
  "owners": 1,
  "features": [
   "Konditsioner",
   "ABS",
   "Havo yostiqlari",
   "Orqa kamera",
   "Parktronik",
   "Charm salon",
   "Isitiladigan o'rindiq",
   "Lyuk",
   "Kruiz-kontrol",
   "Keyless",
   "Multimedia"
  ],
  "seller": {
   "name": "Samarqand avto savdo",
   "type": "Diler"
  },
  "phone": "+998 90 000 00 10",
  "negotiable": false,
  "exchange": true,
  "credit": true,
  "days": 7,
  "views": 455,
  "desc": "To'liq servis tarixi mavjud, avariyasiz."
 },
 {
  "id": 11,
  "brand": "Hyundai",
  "model": "Sonata",
  "year": 2019,
  "price": 19800,
  "km": 77000,
  "city": "Qashqadaryo",
  "fuel": "Metan",
  "trans": "Avtomat",
  "color": "Kulrang",
  "body": "Sedan",
  "engine": "2.0 L",
  "hp": 152,
  "drive": "Oldingi",
  "owners": 2,
  "features": [
   "Konditsioner",
   "ABS",
   "Havo yostiqlari",
   "Orqa kamera",
   "Elektr oynalar",
   "Multimedia"
  ],
  "seller": {
   "name": "Otabek",
   "type": "Egasi"
  },
  "phone": "+998 90 000 00 11",
  "negotiable": true,
  "exchange": false,
  "credit": true,
  "days": 9,
  "views": 156,
  "desc": "Metanga o'tkazilgan, hujjatlari rasmiylashtirilgan."
 },
 {
  "id": 12,
  "brand": "Chery",
  "model": "Tiggo 7 Pro",
  "year": 2022,
  "price": 18500,
  "km": 33000,
  "city": "Xorazm",
  "fuel": "Benzin",
  "trans": "Avtomat",
  "color": "Yashil",
  "body": "Krossover",
  "engine": "1.5 turbo",
  "hp": 147,
  "drive": "Oldingi",
  "owners": 1,
  "features": [
   "Konditsioner",
   "ABS",
   "Havo yostiqlari",
   "Orqa kamera",
   "Parktronik",
   "Lyuk",
   "Multimedia",
   "Keyless"
  ],
  "seller": {
   "name": "Shohruh",
   "type": "Egasi"
  },
  "phone": "+998 90 000 00 12",
  "negotiable": true,
  "exchange": true,
  "credit": true,
  "days": 4,
  "views": 201,
  "desc": "Keng salon, to'rt kameralik ko'rinish tizimi, yaxshi holatda."
 },
 {
  "id": 13,
  "brand": "BYD",
  "model": "Han",
  "year": 2023,
  "price": 31000,
  "km": 15000,
  "city": "Toshkent",
  "fuel": "Elektr",
  "trans": "Avtomat",
  "color": "Ko'k",
  "body": "Sedan",
  "engine": "Elektr motor",
  "hp": 222,
  "drive": "Oldingi",
  "owners": 1,
  "features": [
   "Konditsioner",
   "ABS",
   "Havo yostiqlari",
   "Orqa kamera",
   "Parktronik",
   "Charm salon",
   "Isitiladigan o'rindiq",
   "Lyuk",
   "Kruiz-kontrol",
   "Keyless",
   "Multimedia"
  ],
  "seller": {
   "name": "Elektro avto markazi",
   "type": "Diler"
  },
  "phone": "+998 90 000 00 13",
  "negotiable": false,
  "exchange": false,
  "credit": true,
  "days": 1,
  "views": 512,
  "desc": "Elektromobil. Uy zaryadlash qurilmasi bilan beriladi."
 }
];
};

// ---------------------------------------------------------------------- src/store.js
__mods['src/store.js'] = function (module, exports, require, __dirname, __filename) {
'use strict';
// Ma'lumotlar ombori: db.json (e'lonlar, arizalar) va photos/ papkasi (rasmlar).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DATA_DIR } = require('./config');
const SEED = require('./seed.json');
const { title } = require('./util');

const DB_FILE = path.join(DATA_DIR, 'db.json');
const PHOTO_DIR = path.join(DATA_DIR, 'photos');
let db = null;
const now = () => Math.floor(Date.now() / 1000);

function save() {
  const json = JSON.stringify(db);
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, json);
  try {
    fs.renameSync(tmp, DB_FILE);
  } catch (e) {
    // Windows/OneDrive/antivirus ba'zan faylni vaqtincha band qiladi: to'g'ridan-to'g'ri yozamiz
    fs.writeFileSync(DB_FILE, json);
    try { fs.unlinkSync(tmp); } catch (e2) { /* vaqtinchalik fayl yo'q bo'lsa ham mayli */ }
  }
}

function dbInit() {
  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    return;
  }
  db = { nextListing: 1, nextLead: 1, nextPhoto: 1, listings: [], leads: [] };
  for (const it0 of SEED) {
    const it = { ...it0 };
    const id = it.id; const days = it.days || 0; const views = it.views || 0;
    delete it.id; delete it.days; delete it.views;
    db.listings.push({ id, data: it, token_hash: null, views, created_at: now() - days * 86400 - 3600, photos: [] });
    db.nextListing = Math.max(db.nextListing, id + 1);
  }
  save();
}

function toPublic(r) {
  return {
    ...r.data, id: r.id, views: r.views,
    days: Math.max(0, Math.floor((now() - r.created_at) / 86400)),
    photos: r.photos.map((p) => '/photo/' + p.id),
  };
}
const allListings = () => db.listings.slice().sort((a, b) => b.id - a.id).map(toPublic);
const findRow = (id) => db.listings.find((r) => r.id === id);
const getListing = (id) => { const r = findRow(id); return r ? toPublic(r) : null; };

function createListing(data, photos) {
  const token = crypto.randomBytes(18).toString('base64url');
  const th = crypto.createHash('sha256').update(token).digest('hex');
  const id = db.nextListing++;
  const ph = [];
  for (const [mime, raw] of photos) {
    const pid = db.nextPhoto++;
    fs.writeFileSync(path.join(PHOTO_DIR, String(pid)), raw);
    ph.push({ id: pid, mime });
  }
  db.listings.push({ id, data, token_hash: th, views: 0, created_at: now(), photos: ph });
  save();
  return [id, token];
}

// true: o'chirildi, false: topilmadi, null: ruxsat yo'q
function deleteListing(id, token, force) {
  const r = findRow(id);
  if (!r) return false;
  if (!force) {
    if (!r.token_hash || !token) return null;
    const a = Buffer.from(r.token_hash);
    const b = Buffer.from(crypto.createHash('sha256').update(String(token)).digest('hex'));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  }
  for (const p of r.photos) {
    try { fs.unlinkSync(path.join(PHOTO_DIR, String(p.id))); } catch (e) { /* fayl yo'q bo'lsa ham mayli */ }
  }
  db.listings = db.listings.filter((x) => x.id !== id);
  save();
  return true;
}

function addView(id) { const r = findRow(id); if (r) { r.views += 1; save(); } }

function photoById(pid) {
  for (const r of db.listings) {
    const p = r.photos.find((x) => x.id === pid);
    if (p) {
      try { return [p.mime, fs.readFileSync(path.join(PHOTO_DIR, String(pid)))]; } catch (e) { return null; }
    }
  }
  return null;
}
function firstPhoto(lid) {
  const r = findRow(lid);
  return r && r.photos.length ? photoById(r.photos[0].id) : null;
}

function addLead(listing, name, phone, timePref, note, source, tgId, tgUsername) {
  const id = db.nextLead++;
  db.leads.push({
    id, listing_id: listing ? listing.id : null, listing_title: listing ? title(listing) : '', name, phone,
    time_pref: timePref || '', note: note || '', source, tg_id: tgId || null, tg_username: tgUsername || '',
    status: 'new', created_at: now(),
  });
  save();
  return id;
}
function setLeadStatus(id, status) { const l = db.leads.find((x) => x.id === id); if (l) { l.status = status; save(); } }
function stats() {
  return {
    listings: db.listings.length,
    user_listings: db.listings.filter((r) => r.token_hash).length,
    views: db.listings.reduce((s, r) => s + r.views, 0),
    leads: db.leads.length,
    new_leads: db.leads.filter((l) => l.status === 'new').length,
  };
}
const recentLeads = (n) => db.leads.slice(-n).reverse();

module.exports = {
  dbInit, allListings, getListing, createListing, deleteListing, addView, photoById, firstPhoto,
  addLead, setLeadStatus, stats, recentLeads,
};
};

// ---------------------------------------------------------------------- src/text.js
__mods['src/text.js'] = function (module, exports, require, __dirname, __filename) {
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
};

// ---------------------------------------------------------------------- src/telegram.js
__mods['src/telegram.js'] = function (module, exports, require, __dirname, __filename) {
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
};

// ---------------------------------------------------------------------- src/bot.js
__mods['src/bot.js'] = function (module, exports, require, __dirname, __filename) {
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
};

// ---------------------------------------------------------------------- src/validate.js
__mods['src/validate.js'] = function (module, exports, require, __dirname, __filename) {
'use strict';
// Saytdan kelgan ma'lumotni tekshirish: e'lon maydonlari va rasmlar.
const {
  CITIES, FUELS, TRANS, BODIES, DRIVES, COLORS, FEATURES, MAX_PHOTO, MAX_PHOTOS,
} = require('./config');
const { digits, normalizePhone } = require('./util');

class ApiError extends Error {
  constructor(code, msg) { super(msg); this.code = code; this.msg = msg; }
}

function textField(v, lo, hi, what) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < lo) throw new ApiError(400, `${what} kiritilmagan yoki juda qisqa.`);
  return s.slice(0, hi);
}
function numField(v, lo, hi, what) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) {
    throw new ApiError(400, `${what} noto'g'ri (${lo} dan ${hi} gacha).`);
  }
  return Math.trunc(v);
}
function choice(v, options, what) {
  if (!options.includes(v)) throw new ApiError(400, `${what} noto'g'ri tanlangan.`);
  return v;
}

// "data:image/...;base64,..." -> [mime, Buffer]. Faqat JPG, PNG, WEBP.
function decodePhoto(s) {
  if (typeof s !== 'string' || !s.startsWith('data:image/') || !s.slice(0, 40).includes(';base64,')) {
    throw new ApiError(400, "Rasm formati noto'g'ri.");
  }
  const b64 = s.slice(s.indexOf(',') + 1);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new ApiError(400, 'Rasm buzilgan.');
  const raw = Buffer.from(b64, 'base64');
  if (raw.length > MAX_PHOTO) throw new ApiError(413, 'Rasm hajmi 2 MB dan oshmasligi kerak.');
  let mime;
  if (raw.length > 3 && raw[0] === 0xff && raw[1] === 0xd8 && raw[2] === 0xff) mime = 'image/jpeg';
  else if (raw.length > 8 && raw.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) mime = 'image/png';
  else if (raw.length > 12 && raw.slice(0, 4).toString() === 'RIFF' && raw.slice(8, 12).toString() === 'WEBP') mime = 'image/webp';
  else throw new ApiError(400, 'Faqat JPG, PNG yoki WEBP rasmlar qabul qilinadi.');
  return [mime, raw];
}

function cleanListing(b) {
  const tgUser = typeof b.tg === 'string' ? b.tg.trim().replace(/^@+/, '') : '';
  if (tgUser && !/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(tgUser)) throw new ApiError(400, "Telegram username noto'g'ri.");
  const phone = textField(b.phone, 5, 30, 'Telefon');
  if (digits(phone).length < 9 || digits(phone).length > 15) throw new ApiError(400, "Telefon raqami noto'g'ri.");
  const seller = b.seller && typeof b.seller === 'object' && !Array.isArray(b.seller) ? b.seller : {};
  const feats = Array.isArray(b.features) ? b.features : [];
  const data = {
    brand: textField(b.brand, 2, 40, 'Marka'),
    model: textField(b.model, 1, 40, 'Model'),
    year: numField(b.year, 1990, 2030, 'Yil'),
    price: numField(b.price, 500, 5000000, 'Narx'),
    km: numField(b.km, 0, 2000000, 'Probeg'),
    city: choice(b.city, CITIES, 'Viloyat'),
    fuel: choice(b.fuel, FUELS, "Yoqilg'i"),
    trans: choice(b.trans, TRANS, 'Uzatma'),
    body: choice(b.body, BODIES, 'Kuzov'),
    drive: choice(b.drive, DRIVES, 'Yuritma'),
    color: choice(b.color, COLORS, 'Rang'),
    engine: typeof b.engine === 'string' ? b.engine.trim().slice(0, 30) : '',
    hp: numField(b.hp === undefined ? 0 : b.hp, 0, 2000, 'Ot kuchi'),
    owners: numField(b.owners === undefined ? 1 : b.owners, 1, 9, 'Egalari soni'),
    features: FEATURES.filter((x) => feats.includes(x)),
    seller: { name: textField(seller.name, 2, 60, 'Ism'), type: choice(seller.type, ['Egasi', 'Diler'], 'Sotuvchi turi') },
    phone: normalizePhone(phone),
    tg: tgUser,
    negotiable: !!b.negotiable,
    exchange: !!b.exchange,
    credit: !!b.credit,
    desc: typeof b.desc === 'string' ? b.desc.trim().slice(0, 2000) : '',
  };
  const photosIn = Array.isArray(b.photos) ? b.photos : [];
  if (photosIn.length > MAX_PHOTOS) throw new ApiError(400, `Ko'pi bilan ${MAX_PHOTOS} ta rasm qo'shish mumkin.`);
  return [data, photosIn.map(decodePhoto)];
}

module.exports = { ApiError, textField, cleanListing, decodePhoto };
};

// ---------------------------------------------------------------------- src/assets.js
__mods['src/assets.js'] = function (module, exports, require, __dirname, __filename) {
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
};

// ---------------------------------------------------------------------- src/api.js
__mods['src/api.js'] = function (module, exports, require, __dirname, __filename) {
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
};

// ---------------------------------------------------------------------- server.js
__mods['server.js'] = function (module, exports, require, __dirname, __filename) {
'use strict';
// Kirish nuqtasi: ma'lumotlar omborini ochadi, botni va saytni ishga tushiradi.
if (parseInt(process.versions.node.split('.')[0], 10) < 18) {
  console.error(`Xato: Node.js ${process.versions.node} juda eski. Node.js 18 yoki yangiroq o'rnating: https://nodejs.org`);
  process.exit(1);
}
const { TOKEN, ADMINS } = require('./src/config');
const store = require('./src/store');
const { botMain } = require('./src/bot');
const { startServer } = require('./src/api');

process.on('unhandledRejection', (e) => console.error('Kutilmagan xato:', e));

store.dbInit();
if (TOKEN && !ADMINS.length) {
  console.error('DIQQAT: ADMIN_CHAT_IDS berilmagan. Botga /id yozib ID ni oling va qayta ishga tushiring.');
}
if (TOKEN) botMain().catch((e) => console.error("Bot to'xtadi:", e));
else console.log("BOT_TOKEN berilmagan: Telegram bot o'chiq (sayt ishlayveradi).");
startServer();
};

__load('server.js');

// ======================================================================
//  SAYT FAYLLARI (public/ papkasi). "//|" belgisini o'chirmang.
// ======================================================================
//#file index.html
//|<!doctype html>
//|<html lang="uz">
//|<head>
//|<meta charset="utf-8">
//|<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
//|<title>Yo'l Avto</title>
//|<link rel="icon" href="/favicon.svg" type="image/svg+xml">
//|<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;700&display=swap">
//|<link rel="stylesheet" href="/style.css">
//|
//|</head>
//|<body>
//|<div class="wrap">
//|  <header class="top">
//|    <div class="brand">
//|      <svg width="40" height="40" viewBox="0 0 40 40" role="img" aria-label="Yo'l Avto logotipi">
//|        <rect width="40" height="40" rx="10" fill="currentColor"/>
//|        <path d="M10.5 8.5 L20 21 L29.5 8.5" fill="none" stroke="var(--accent-ink)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
//|        <path d="M20 21 V32" fill="none" stroke="var(--accent-ink)" stroke-width="4.2" stroke-linecap="round"/>
//|        <path d="M20 25 V27.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
//|      </svg>
//|      <span>Yo'l <em>Avto</em></span>
//|    </div>
//|    <nav class="nav" aria-label="Asosiy">
//|      <span id="tg-head"></span>
//|      <button class="btn" id="open-cmp" type="button"><span>Taqqoslash (<span id="cmp-n">0</span>)</span></button>
//|      <button class="btn primary" id="open-add" type="button">+ E'lon qo'shish</button>
//|    </nav>
//|  </header>
//|
//|  <section class="hero">
//|    <h1>Ishonchli moshina savdosi: narx, yil va viloyat bo'yicha toping</h1>
//|    <p>Sotuvchi bilan to'g'ridan-to'g'ri bog'laning, moshinalarni yonma-yon taqqoslang va oylik kredit to'lovini shu yerning o'zida hisoblang.</p>
//|    <input id="q" type="search" placeholder="Marka yoki model: Gentra, Camry, Tracker..." aria-label="Qidiruv">
//|  </section>
//|
//|  <section class="filters" aria-label="Filtrlar">
//|    <label>Marka <select id="f-brand"></select></label>
//|    <label>Viloyat <select id="f-city"></select></label>
//|    <label>Yoqilg'i <select id="f-fuel"></select></label>
//|    <label>Uzatma <select id="f-trans"></select></label>
//|    <label>Kuzov <select id="f-body"></select></label>
//|    <label>Yil (dan) <input id="f-year" type="number" inputmode="numeric" placeholder="2018" min="1990" max="2030"></label>
//|    <label>Narx (dan, $) <input id="f-pmin" type="number" inputmode="numeric" placeholder="5000" min="0"></label>
//|    <label>Narx (gacha, $) <input id="f-price" type="number" inputmode="numeric" placeholder="20000" min="0"></label>
//|    <label>Probeg (gacha, km) <input id="f-km" type="number" inputmode="numeric" placeholder="80000" min="0"></label>
//|  </section>
//|  <div class="checks">
//|    <label class="check"><input id="f-credit" type="checkbox"> Kredit mumkin</label>
//|    <label class="check"><input id="f-exch" type="checkbox"> Almashtirish mumkin</label>
//|    <label class="check"><input id="f-dealer" type="checkbox"> Faqat egasidan</label>
//|  </div>
//|
//|  <div class="toolbar">
//|    <div class="count"><span id="count">0 ta e'lon</span><small id="avg"></small></div>
//|    <div class="right">
//|      <button class="btn" id="mine-only" type="button" aria-pressed="false" hidden><span>Mening e'lonlarim (<span id="mine-n">0</span>)</span></button>
//|      <button class="btn" id="fav-only" type="button" aria-pressed="false"><span>Saralanganlar (<span id="fav-n">0</span>)</span></button>
//|      <select id="sort" aria-label="Saralash">
//|        <option value="new">Yangilari avval</option>
//|        <option value="price-asc">Arzonidan qimmatiga</option>
//|        <option value="price-desc">Qimmatidan arzoniga</option>
//|        <option value="year-desc">Yil: yangisi avval</option>
//|        <option value="km-asc">Probeg kam</option>
//|      </select>
//|      <button class="btn" id="reset" type="button">Tozalash</button>
//|    </div>
//|  </div>
//|
//|  <div class="grid" id="grid"></div>
//|
//|  <div class="rate">
//|    <span>Kurs: 1 USD =</span>
//|    <input id="rate" type="number" inputmode="numeric" min="1000" step="50" aria-label="Dollar kursi">
//|    <span>so'm (taxminiy, o'zgartirishingiz mumkin)</span>
//|  </div>
//|</div>
//|
//|<div class="overlay" id="ov-detail" hidden>
//|  <div class="modal" role="dialog" aria-modal="true" aria-label="E'lon tafsilotlari">
//|    <button class="btn small close" type="button" data-close>Yopish</button>
//|    <div class="m-body" id="detail-body"></div>
//|  </div>
//|</div>
//|
//|<div class="overlay" id="ov-cmp" hidden>
//|  <div class="modal" role="dialog" aria-modal="true" aria-label="Taqqoslash">
//|    <button class="btn small close" type="button" data-close>Yopish</button>
//|    <div class="m-body" id="cmp-body"></div>
//|  </div>
//|</div>
//|
//|<div class="overlay" id="ov-add" hidden>
//|  <div class="modal" role="dialog" aria-modal="true" aria-label="Yangi e'lon" style="max-width:700px">
//|    <button class="btn small close" type="button" data-close>Yopish</button>
//|    <div class="m-body">
//|      <h2 style="font-size:22px;margin-bottom:14px">Yangi e'lon qo'shish</h2>
//|      <form id="add-form" class="form" novalidate>
//|        <label>Marka <input id="a-brand" list="brands" placeholder="Chevrolet"></label>
//|        <label>Model <input id="a-model" placeholder="Gentra"></label>
//|        <label>Yil <input id="a-year" type="number" inputmode="numeric" min="1990" max="2030" placeholder="2022"></label>
//|        <label>Narx ($) <input id="a-price" type="number" inputmode="numeric" min="500" placeholder="12500"></label>
//|        <label>Probeg (km) <input id="a-km" type="number" inputmode="numeric" min="0" placeholder="45000"></label>
//|        <label>Viloyat <select id="a-city"></select></label>
//|        <label>Yoqilg'i <select id="a-fuel"></select></label>
//|        <label>Uzatma <select id="a-trans"></select></label>
//|        <label>Kuzov <select id="a-body"></select></label>
//|        <label>Yuritma <select id="a-drive"></select></label>
//|        <label>Dvigatel <input id="a-engine" placeholder="1.5 L"></label>
//|        <label>Ot kuchi <input id="a-hp" type="number" inputmode="numeric" min="0" placeholder="106"></label>
//|        <label>Rangi <select id="a-color"></select></label>
//|        <label>Egalari soni <select id="a-owners"><option>1</option><option>2</option><option>3</option><option>4</option></select></label>
//|        <div class="full"><div style="font-size:13px;color:var(--muted);font-weight:500;margin-bottom:6px">Jihozlar</div><div class="feat" id="a-feat"></div></div>
//|        <div class="full checks" style="margin:0">
//|          <label class="check"><input id="a-neg" type="checkbox" checked> Narx kelishiladi</label>
//|          <label class="check"><input id="a-exch" type="checkbox"> Almashtirish mumkin</label>
//|          <label class="check"><input id="a-credit" type="checkbox"> Kredit mumkin</label>
//|        </div>
//|        <label class="full">Rasmlar (6 tagacha) <input id="a-photos" type="file" accept="image/*" multiple></label>
//|        <div class="full previews" id="a-prev"></div>
//|        <label>Ismingiz <input id="a-seller" placeholder="Azizbek"></label>
//|        <label>Sotuvchi turi <select id="a-stype"><option>Egasi</option><option>Diler</option></select></label>
//|        <label>Telefon <input id="a-phone" type="tel" placeholder="+998 90 123 45 67"></label>
//|        <label>Telegram username (ixtiyoriy) <input id="a-tg" placeholder="@username"></label>
//|        <label class="full">Tavsif <textarea id="a-desc" placeholder="Holati, hujjatlari, nega sotilayotgani haqida yozing"></textarea></label>
//|        <div class="full err" id="a-err" role="alert"></div>
//|        <div class="full btns">
//|          <button class="btn primary" id="a-submit" type="submit">E'lonni joylash</button>
//|          <button class="btn" type="button" data-close>Bekor qilish</button>
//|        </div>
//|      </form>
//|      <datalist id="brands"></datalist>
//|    </div>
//|  </div>
//|</div>
//|
//|<div id="toast" role="status" aria-live="polite" hidden></div>
//|
//|<script src="/app.js" defer></script>
//|
//|</body>
//|</html>
//#file style.css
//|/* Layout: logo va tugmalar qatori, qidiruv, filtrlar, 4:3 foto kartalar to'ri; tafsilot, taqqoslash va forma oynalari modal.
//|   Subject detail: viloyat davlat raqami kodlari (01, 10, 30...) va so'mdagi narx. */
//|:root{
//|  --bg:#EDF0F3; --surface:#FFFFFF; --ink:#13202B; --muted:#5B6B78; --line:#D9E0E6;
//|  --accent:#1B4DDB; --accent-ink:#FFFFFF; --soft:#E3EAFB; --plate:#FFD84A; --plate-ink:#13202B;
//|  --good:#0E7A53; --danger:#B42318; --ph1:#E4E9EE; --ph2:#CDD5DC;
//|  --shadow:0 1px 2px rgba(19,32,43,.06),0 6px 18px rgba(19,32,43,.06);
//|  --font-display:"Space Grotesk","Inter",system-ui,sans-serif;
//|  --font-body:"Inter",system-ui,-apple-system,"Segoe UI",sans-serif;
//|  color-scheme:light;
//|}
//|@media (prefers-color-scheme: dark){
//|  :root:not([data-theme="light"]){
//|    --bg:#0E151B; --surface:#16202A; --ink:#E8EEF3; --muted:#9AA9B5; --line:#26333E;
//|    --accent:#7C9CFF; --accent-ink:#0B1220; --soft:#1C2B4B; --good:#4CC796; --danger:#FF8A7A;
//|    --ph1:#223040; --ph2:#1A2531; --shadow:0 1px 2px rgba(0,0,0,.4),0 6px 18px rgba(0,0,0,.3); color-scheme:dark;
//|  }
//|}
//|:root[data-theme="dark"]{
//|  --bg:#0E151B; --surface:#16202A; --ink:#E8EEF3; --muted:#9AA9B5; --line:#26333E;
//|  --accent:#7C9CFF; --accent-ink:#0B1220; --soft:#1C2B4B; --good:#4CC796; --danger:#FF8A7A;
//|  --ph1:#223040; --ph2:#1A2531; --shadow:0 1px 2px rgba(0,0,0,.4),0 6px 18px rgba(0,0,0,.3); color-scheme:dark;
//|}
//|*{box-sizing:border-box}
//|html{-webkit-text-size-adjust:100%}
//|body{
//|  margin:0; background:var(--bg); color:var(--ink); font-family:var(--font-body); font-size:15px; line-height:1.5;
//|  padding-left:max(16px,env(safe-area-inset-left,0px)); padding-right:max(16px,env(safe-area-inset-right,0px));
//|  padding-block:18px 48px;
//|}
//|img{max-width:100%}
//|[hidden]{display:none!important}
//|.wrap{max-width:1180px;margin:0 auto}
//|h1,h2,h3{font-family:var(--font-display);margin:0;text-wrap:balance;line-height:1.15}
//|button,input,select,textarea{font:inherit;color:inherit}
//|a{color:var(--accent)}
//|:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
//|.top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:20px}
//|.brand{display:flex;align-items:center;gap:10px;font-family:var(--font-display);font-weight:700;font-size:23px;letter-spacing:-.01em}
//|.brand svg{display:block;color:var(--accent)}
//|.brand em{font-style:normal;color:var(--accent)}
//|.nav{display:flex;gap:8px;flex-wrap:wrap}
//|.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:9px 14px;cursor:pointer;font-weight:500;min-height:40px;text-decoration:none;color:var(--ink);line-height:1.2}
//|.btn:hover{border-color:var(--accent)}
//|.btn:disabled{opacity:.6;cursor:default}
//|.btn.primary{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
//|.btn.primary:hover{filter:brightness(1.08)}
//|.btn.tg{background:#229ED9;border-color:#229ED9;color:#fff}
//|.btn.tg:hover{filter:brightness(1.08)}
//|.btn.danger{color:var(--danger)}
//|.btn.small{padding:6px 10px;min-height:34px;font-size:13px}
//|.btn[aria-pressed="true"]{background:var(--soft);border-color:var(--accent);color:var(--accent)}
//|.hero{display:grid;gap:12px;margin-bottom:16px}
//|.hero h1{font-size:clamp(26px,4.2vw,40px);max-width:22ch}
//|.hero p{margin:0;color:var(--muted);max-width:62ch}
//|input,select,textarea{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:9px 11px;min-height:40px;width:100%}
//|input[type="checkbox"]{width:auto;min-height:0}
//|input[type="range"]{padding:0;min-height:28px}
//|textarea{min-height:84px;resize:vertical}
//|label{display:grid;gap:5px;font-size:13px;color:var(--muted);font-weight:500;min-width:0}
//|label.check{display:flex;align-items:center;gap:8px;color:var(--ink);font-size:14px;font-weight:400}
//|.filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:14px}
//|.checks{display:flex;gap:18px;flex-wrap:wrap;margin-bottom:14px}
//|.toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px}
//|.toolbar .count{font-weight:600}
//|.toolbar .count small{color:var(--muted);font-weight:400;margin-left:6px}
//|.toolbar .right{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
//|.toolbar select{width:auto}
//|.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(262px,1fr));gap:16px}
//|.card{background:var(--surface);border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column;min-width:0;box-shadow:var(--shadow)}
//|.pic{position:relative;aspect-ratio:4/3;max-width:100%;background:var(--ph2);overflow:hidden}
//|.pic img{display:block;width:100%;height:100%;object-fit:cover}
//|.pic-open{position:absolute;inset:0;border:0;padding:0;margin:0;background:none;cursor:pointer;width:100%;height:100%}
//|.ph{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;width:100%;height:100%;background:linear-gradient(160deg,var(--ph1),var(--ph2));color:var(--muted);font-size:12px}
//|.ph svg{width:34px;height:34px;opacity:.7}
//|.plate{position:absolute;left:10px;top:10px;display:inline-flex;align-items:stretch;border-radius:4px;overflow:hidden;border:1.5px solid #13202B;background:#fff;font-family:var(--font-display);font-weight:700;font-size:13px;color:#13202B;line-height:1;pointer-events:none}
//|.plate b{background:#1B4DDB;color:#fff;font-size:8px;padding:3px 4px;display:flex;align-items:flex-end;letter-spacing:.04em}
//|.plate span{padding:4px 7px}
//|.badge{position:absolute;left:10px;bottom:10px;background:var(--plate);color:var(--plate-ink);font-size:11px;font-weight:700;border-radius:4px;padding:2px 7px;text-transform:uppercase;letter-spacing:.05em;pointer-events:none}
//|.pill{position:absolute;right:10px;bottom:10px;background:rgba(19,32,43,.78);color:#fff;font-size:12px;border-radius:999px;padding:2px 9px;pointer-events:none}
//|.fav{position:absolute;right:8px;top:8px;width:38px;height:38px;border-radius:50%;border:1px solid var(--line);background:var(--surface);cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--muted)}
//|.fav[aria-pressed="true"]{color:#D92D4A;border-color:#D92D4A}
//|.fav svg{width:18px;height:18px}
//|.card .info{padding:14px;display:grid;gap:8px;flex:1;align-content:start}
//|.card h3{font-size:18px}
//|.sub{color:var(--muted);font-size:13px}
//|.price{font-family:var(--font-display);font-weight:700;font-size:22px;font-variant-numeric:tabular-nums}
//|.price small{display:block;font-family:var(--font-body);font-weight:400;font-size:12px;color:var(--muted)}
//|.row{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
//|.tags{display:flex;flex-wrap:wrap;gap:6px}
//|.tag{font-size:12px;border:1px solid var(--line);border-radius:999px;padding:2px 9px;color:var(--muted)}
//|.tag.ok{border-color:var(--good);color:var(--good)}
//|.card .acts{display:flex;gap:8px;margin-top:auto}
//|.card .acts .btn{flex:1}
//|.empty{grid-column:1/-1;text-align:center;padding:40px 16px;background:var(--surface);border:1px dashed var(--line);border-radius:12px;display:grid;gap:10px;justify-items:center}
//|.rate{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted);flex-wrap:wrap;margin-top:22px}
//|.rate input{width:100px}
//|.note{font-size:12px;color:var(--muted);margin:10px 0 0}
//|.overlay{position:fixed;inset:0;background:rgba(8,14,20,.6);display:flex;align-items:flex-start;justify-content:center;padding:max(16px,env(safe-area-inset-top,0px)) max(12px,env(safe-area-inset-right,0px)) max(16px,env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px));overflow-y:auto;z-index:50}
//|.modal{background:var(--surface);border:1px solid var(--line);border-radius:14px;width:100%;max-width:900px;margin:auto;position:relative}
//|.modal .close{position:absolute;right:10px;top:10px;z-index:3}
//|.m-body{padding:18px}
//|.detail{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:22px}
//|.gal-main{position:relative;aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:var(--ph2)}
//|.gal-main img{display:block;width:100%;height:100%;object-fit:cover}
//|.gal-nav{position:absolute;top:50%;transform:translateY(-50%);width:38px;height:38px;border-radius:50%;border:0;background:rgba(19,32,43,.7);color:#fff;cursor:pointer;font-size:20px;line-height:1}
//|.gal-nav.prev{left:8px}.gal-nav.next{right:8px}
//|.thumbs{display:flex;gap:8px;margin-top:8px;overflow-x:auto;padding-bottom:4px}
//|.thumbs button{flex:0 0 70px;aspect-ratio:4/3;border:2px solid transparent;border-radius:6px;padding:0;overflow:hidden;cursor:pointer;background:var(--ph2)}
//|.thumbs button[aria-current="true"]{border-color:var(--accent)}
//|.thumbs img{width:100%;height:100%;object-fit:cover;display:block}
//|dl.specs{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0;font-size:14px}
//|dl.specs dt{color:var(--muted)}
//|dl.specs dd{margin:0;font-weight:500;text-align:right}
//|.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
//|.chips span{font-size:12px;background:var(--soft);color:var(--accent);border-radius:6px;padding:3px 8px}
//|.seller{margin-top:14px;border:1px solid var(--line);border-radius:10px;padding:12px;display:grid;gap:8px}
//|.seller .who{display:flex;align-items:center;gap:10px}
//|.avatar{width:38px;height:38px;border-radius:50%;background:var(--soft);color:var(--accent);display:flex;align-items:center;justify-content:center;font-weight:700;font-family:var(--font-display)}
//|.phone code{font-family:var(--font-body);font-weight:600;font-size:16px;background:var(--bg);border-radius:6px;padding:6px 10px;user-select:all}
//|.btns{display:flex;gap:8px;flex-wrap:wrap}
//|.panel{margin-top:14px;border:1px solid var(--line);border-radius:10px;padding:14px;display:grid;gap:10px;background:var(--bg)}
//|.calc{margin-top:18px;border-top:1px solid var(--line);padding-top:16px;display:grid;gap:12px}
//|.row3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
//|.result{background:var(--soft);border-radius:10px;padding:12px 14px;display:grid;gap:4px}
//|.result .big{font-family:var(--font-display);font-weight:700;font-size:26px;font-variant-numeric:tabular-nums}
//|.result .line{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}
//|.similar{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:10px}
//|.similar button{text-align:left;border:1px solid var(--line);background:var(--surface);border-radius:10px;padding:10px;cursor:pointer;display:grid;gap:2px}
//|.similar button:hover{border-color:var(--accent)}
//|.form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
//|.form .full{grid-column:1/-1}
//|.feat{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px 12px}
//|.err{color:var(--danger);font-size:13px;min-height:18px}
//|.ok-msg{color:var(--good);font-weight:600}
//|.previews{display:flex;gap:8px;flex-wrap:wrap}
//|.previews .pv{position:relative;width:84px;aspect-ratio:4/3;border-radius:6px;overflow:hidden;border:1px solid var(--line)}
//|.previews img{width:100%;height:100%;object-fit:cover;display:block}
//|.previews button{position:absolute;right:2px;top:2px;width:22px;height:22px;border-radius:50%;border:0;background:rgba(19,32,43,.8);color:#fff;cursor:pointer;line-height:1;font-size:14px}
//|.tablewrap{overflow-x:auto}
//|table.cmp{border-collapse:collapse;width:100%;min-width:520px;font-size:14px}
//|table.cmp th,table.cmp td{border-bottom:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}
//|table.cmp th{color:var(--muted);font-weight:500;width:130px}
//|table.cmp td.best{color:var(--good);font-weight:700}
//|#toast{position:fixed;left:50%;transform:translateX(-50%);bottom:max(18px,env(safe-area-inset-bottom,0px));background:#13202B;color:#fff;border-radius:8px;padding:10px 16px;font-size:14px;z-index:100;max-width:calc(100% - 32px);box-shadow:var(--shadow)}
//|@media (max-width:760px){
//|  .detail{grid-template-columns:minmax(0,1fr)}
//|  .form{grid-template-columns:minmax(0,1fr)}
//|  .row3{grid-template-columns:minmax(0,1fr)}
//|}
//|@media (prefers-reduced-motion:no-preference){
//|  .card{transition:transform .15s ease}
//|  .card:hover{transform:translateY(-2px)}
//|}
//#file app.js
//|(function(){
//|  var CITIES=[["Toshkent","01"],["Toshkent viloyati","10"],["Sirdaryo","20"],["Jizzax","25"],["Samarqand","30"],["Farg'ona","40"],["Namangan","50"],["Andijon","60"],["Qashqadaryo","70"],["Surxondaryo","75"],["Buxoro","80"],["Navoiy","85"],["Xorazm","90"],["Qoraqalpog'iston","95"]];
//|  var FUELS=["Benzin","Metan","Gibrid","Elektr","Dizel"];
//|  var TRANS=["Avtomat","Mexanika"];
//|  var BODIES=["Sedan","Xetchbek","Krossover","Miniven"];
//|  var DRIVES=["Oldingi","Orqa","To'liq"];
//|  var COLORS=["Oq","Qora","Kumush","Kulrang","Qizil","Ko'k","Yashil","Jigarrang"];
//|  var FEATURES=["Konditsioner","ABS","Havo yostiqlari","Orqa kamera","Parktronik","Lyuk","Charm salon","Isitiladigan o'rindiq","Multimedia","Kruiz-kontrol","Keyless","Elektr oynalar"];
//|  var STORE="yolavto:";
//|
//|  var ls={
//|    get:function(k,d){try{var v=localStorage.getItem(STORE+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
//|    set:function(k,v){try{localStorage.setItem(STORE+k,JSON.stringify(v));return true}catch(e){return false}}
//|  };
//|  var tokens=ls.get("tokens",{}); if(!tokens||typeof tokens!=="object"||Array.isArray(tokens))tokens={};
//|  var favs=ls.get("fav",[]); if(!Array.isArray(favs))favs=[];
//|  var cmp=ls.get("cmp",[]); if(!Array.isArray(cmp))cmp=[];
//|  var cfg={bot:"",usd_uzs:12800,telegram:false};
//|  var DATA=[];
//|  var rate=Number(ls.get("rate",0))||12800;
//|  var f=blankFilters();
//|  var newPhotos=[];
//|  var lastFocus=null;
//|
//|  function blankFilters(){return {q:"",brand:"",city:"",fuel:"",trans:"",body:"",year:"",pmin:"",price:"",km:"",credit:false,exch:false,owner:false,sort:"new",favOnly:false,mineOnly:false}}
//|  var $=function(id){return document.getElementById(id)};
//|  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]})}
//|  function all(){return DATA}
//|  function byId(id){for(var i=0;i<DATA.length;i++){if(DATA[i].id===id)return DATA[i]}return null}
//|  function usd(n){return "$"+num(n)}
//|  function num(n){return Math.round(n).toLocaleString("en-US").replace(/,/g," ")}
//|  function mln(u){return (u*rate/1e6).toFixed(1).replace(".",",")+" mln so'm"}
//|  function title(c){return c.brand+" "+c.model}
//|  function plateCode(city){for(var i=0;i<CITIES.length;i++){if(CITIES[i][0]===city)return CITIES[i][1]}return "01"}
//|  function ageDays(c){return c.days||0}
//|  function ago(d){return d<=0?"Bugun":d===1?"Kecha":d<7?d+" kun oldin":Math.floor(d/7)+" hafta oldin"}
//|  function sellerOf(c){return c.seller||{name:"Sotuvchi",type:"Egasi"}}
//|
//|  function api(path,opts){
//|    return fetch(path,opts).then(function(r){
//|      return r.json().catch(function(){return {}}).then(function(j){
//|        if(!r.ok)throw new Error(j.error||("Server xatosi ("+r.status+")"));
//|        return j;
//|      });
//|    });
//|  }
//|  function toast(msg){
//|    var t=$("toast");t.textContent=msg;t.hidden=false;
//|    clearTimeout(toast._t);toast._t=setTimeout(function(){t.hidden=true},2600);
//|  }
//|  function copyText(txt,okMsg){
//|    function fb(){
//|      try{
//|        var ta=document.createElement("textarea");ta.value=txt;ta.setAttribute("readonly","");
//|        ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();
//|        var ok=document.execCommand("copy");document.body.removeChild(ta);
//|        toast(ok?okMsg:"Nusxalab bo'lmadi, matnni qo'lda belgilang");
//|      }catch(e){toast("Nusxalab bo'lmadi, matnni qo'lda belgilang")}
//|    }
//|    try{navigator.clipboard.writeText(txt).then(function(){toast(okMsg)},fb)}catch(e){fb()}
//|  }
//|
//|  /* ---- Telegram havolalari ---- */
//|  function botLink(c,label,cls){
//|    if(!cfg.bot)return "";
//|    return `<a class="btn ${cls||"tg"}" href="https://t.me/${encodeURIComponent(cfg.bot)}?start=L${c.id}" target="_blank" rel="noopener">${label}</a>`;
//|  }
//|  function infoText(c){
//|    var s=sellerOf(c);
//|    return [
//|      "🚗 "+title(c)+", "+c.year+" yil",
//|      "💵 "+usd(c.price)+" (≈ "+mln(c.price)+")"+(c.negotiable?" · kelishiladi":""),
//|      "📍 "+c.city+" · "+num(c.km)+" km · "+c.fuel+" · "+c.trans,
//|      "⚙️ "+(c.engine||"")+(c.hp?", "+c.hp+" ot kuchi":"")+(c.drive?" · "+c.drive+" yuritma":""),
//|      "👤 "+s.name+" ("+s.type+")",
//|      "📞 "+c.phone
//|    ].join("\n");
//|  }
//|  function shareUrl(c){
//|    var page=location.origin+"/";
//|    return "https://t.me/share/url?url="+encodeURIComponent(page)+"&text="+encodeURIComponent(infoText(c));
//|  }
//|  function renderTgHead(){
//|    $("tg-head").innerHTML=cfg.bot?`<a class="btn tg" href="https://t.me/${encodeURIComponent(cfg.bot)}" target="_blank" rel="noopener">Telegram bot</a>`:"";
//|  }
//|
//|  /* ---- ikonlar va rasm ---- */
//|  var heartFull='<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-4.6-9.3-9.2C1.2 8.6 3 5 6.5 5c2 0 3.7 1.1 5.5 3 1.8-1.9 3.5-3 5.5-3C21 5 22.8 8.6 21.3 11.8 19 16.4 12 21 12 21z"/></svg>';
//|  var heartLine='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-4.6-9.3-9.2C1.2 8.6 3 5 6.5 5c2 0 3.7 1.1 5.5 3 1.8-1.9 3.5-3 5.5-3C21 5 22.8 8.6 21.3 11.8 19 16.4 12 21 12 21z"/></svg>';
//|  var cam='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/></svg>';
//|  function photoHtml(c,i){
//|    var p=c.photos||[];
//|    if(p.length)return `<img src="${esc(p[i]||p[0])}" alt="${esc(title(c))}, ${i+1}-rasm" loading="lazy">`;
//|    return `<div class="ph">${cam}<span>Foto qo'shilmagan</span></div>`;
//|  }
//|  function plateHtml(c){return `<span class="plate" title="${esc(c.city)} davlat raqami kodi"><b>UZ</b><span>${plateCode(c.city)}</span></span>`}
//|
//|  function fillSelect(el,first,items){
//|    el.innerHTML=(first?`<option value="">${first}</option>`:"")+items.map(function(i){
//|      var v=Array.isArray(i)?i[0]:i;return `<option value="${esc(v)}">${esc(v)}</option>`;
//|    }).join("");
//|  }
//|  function brandList(){var s={};all().forEach(function(c){s[c.brand]=1});return Object.keys(s).sort()}
//|  function initControls(){
//|    fillSelect($("f-city"),"Hammasi",CITIES);fillSelect($("f-fuel"),"Hammasi",FUELS);
//|    fillSelect($("f-trans"),"Hammasi",TRANS);fillSelect($("f-body"),"Hammasi",BODIES);
//|    fillSelect($("a-city"),"",CITIES);fillSelect($("a-fuel"),"",FUELS);fillSelect($("a-trans"),"",TRANS);
//|    fillSelect($("a-body"),"",BODIES);fillSelect($("a-drive"),"",DRIVES);fillSelect($("a-color"),"",COLORS);
//|    $("a-feat").innerHTML=FEATURES.map(function(x,i){return `<label class="check"><input type="checkbox" id="a-ft${i}" value="${esc(x)}"> ${esc(x)}</label>`}).join("");
//|    fillSelect($("f-brand"),"Hammasi",[]);
//|  }
//|  function refreshBrands(){
//|    var cur=$("f-brand").value, bl=brandList();
//|    fillSelect($("f-brand"),"Hammasi",bl);
//|    $("f-brand").value=bl.indexOf(cur)>=0?cur:"";
//|    f.brand=$("f-brand").value;
//|    $("brands").innerHTML=bl.map(function(b){return `<option value="${esc(b)}"></option>`}).join("");
//|  }
//|
//|  /* ---- filtr va ro'yxat ---- */
//|  function filtered(){
//|    var q=f.q.trim().toLowerCase();
//|    var list=all().filter(function(c){
//|      if(q&&(title(c)+" "+c.year).toLowerCase().indexOf(q)<0)return false;
//|      if(f.brand&&c.brand!==f.brand)return false;
//|      if(f.city&&c.city!==f.city)return false;
//|      if(f.fuel&&c.fuel!==f.fuel)return false;
//|      if(f.trans&&c.trans!==f.trans)return false;
//|      if(f.body&&c.body!==f.body)return false;
//|      if(f.year&&c.year<Number(f.year))return false;
//|      if(f.pmin&&c.price<Number(f.pmin))return false;
//|      if(f.price&&c.price>Number(f.price))return false;
//|      if(f.km&&c.km>Number(f.km))return false;
//|      if(f.credit&&!c.credit)return false;
//|      if(f.exch&&!c.exchange)return false;
//|      if(f.owner&&sellerOf(c).type!=="Egasi")return false;
//|      if(f.favOnly&&favs.indexOf(c.id)<0)return false;
//|      if(f.mineOnly&&!c.mine)return false;
//|      return true;
//|    });
//|    var s=f.sort;
//|    list.sort(function(a,b){
//|      if(s==="price-asc")return a.price-b.price;
//|      if(s==="price-desc")return b.price-a.price;
//|      if(s==="year-desc")return b.year-a.year||a.km-b.km;
//|      if(s==="km-asc")return a.km-b.km;
//|      return ageDays(a)-ageDays(b)||b.id-a.id;
//|    });
//|    return list;
//|  }
//|
//|  function cardHtml(c){
//|    var isFav=favs.indexOf(c.id)>=0, inCmp=cmp.indexOf(c.id)>=0, n=(c.photos||[]).length, s=sellerOf(c);
//|    return `<article class="card">
//|      <div class="pic">
//|        <button class="pic-open" type="button" data-open="${c.id}" aria-label="${esc(title(c))} e'lonini ochish">${photoHtml(c,0)}</button>
//|        ${plateHtml(c)}
//|        ${c.mine?'<span class="badge">Sizniki</span>':""}
//|        ${n>1?`<span class="pill">${n} ta foto</span>`:""}
//|        <button class="fav" type="button" data-fav="${c.id}" aria-pressed="${isFav}" aria-label="Saralanganlarga qo'shish: ${esc(title(c))}">${isFav?heartFull:heartLine}</button>
//|      </div>
//|      <div class="info">
//|        <h3>${esc(title(c))}</h3>
//|        <div class="row"><div class="price">${usd(c.price)}<small>≈ ${mln(c.price)}</small></div>${c.negotiable?'<span class="tag">Kelishiladi</span>':""}</div>
//|        <div class="sub">${c.year} yil · ${num(c.km)} km · ${esc(c.city)}</div>
//|        <div class="sub">${esc(c.engine||"")}${c.hp?(c.engine?", ":"")+c.hp+" ot kuchi":""}</div>
//|        <div class="tags"><span class="tag">${esc(c.fuel)}</span><span class="tag">${esc(c.trans)}</span>${c.credit?'<span class="tag ok">Kredit</span>':""}${c.exchange?'<span class="tag ok">Almashtirish</span>':""}</div>
//|        <div class="sub">${esc(s.type)} · ${ago(ageDays(c))} · ${c.views||0} ko'rish</div>
//|        <div class="acts">
//|          <button class="btn" type="button" data-open="${c.id}">Batafsil</button>
//|          <button class="btn" type="button" data-cmp="${c.id}" aria-pressed="${inCmp}">Taqqoslash</button>
//|        </div>
//|      </div></article>`;
//|  }
//|
//|  function render(){
//|    var list=filtered(), mineN=DATA.filter(function(c){return c.mine}).length;
//|    $("count").textContent=list.length+" ta e'lon";
//|    if(list.length){var avg=list.reduce(function(s,c){return s+c.price},0)/list.length;$("avg").textContent="o'rtacha narx "+usd(avg)}else $("avg").textContent="";
//|    $("fav-n").textContent=favs.length;$("cmp-n").textContent=cmp.length;$("mine-n").textContent=mineN;
//|    $("mine-only").hidden=!mineN&&!f.mineOnly;
//|    $("fav-only").setAttribute("aria-pressed",String(f.favOnly));
//|    $("mine-only").setAttribute("aria-pressed",String(f.mineOnly));
//|    $("grid").innerHTML=list.length?list.map(cardHtml).join(""):
//|      `<div class="empty"><strong>Mos e'lon topilmadi</strong><span style="color:var(--muted)">Filtrlarni yumshatib ko'ring yoki hammasini tozalang.</span><button class="btn" type="button" data-reset>Filtrlarni tozalash</button></div>`;
//|  }
//|
//|  function load(){
//|    $("grid").innerHTML='<div class="empty">Yuklanmoqda...</div>';
//|    return Promise.all([api("/api/config"),api("/api/listings")]).then(function(r){
//|      cfg=r[0];rate=Number(ls.get("rate",0))||cfg.usd_uzs||12800;
//|      DATA=r[1].listings||[];
//|      DATA.forEach(function(c){c.mine=!!tokens[c.id]});
//|      favs=favs.filter(function(id){return byId(id)});cmp=cmp.filter(function(id){return byId(id)});
//|      $("rate").value=rate;refreshBrands();renderTgHead();render();
//|    }).catch(function(e){
//|      $("grid").innerHTML=`<div class="empty"><strong>Server bilan aloqa yo'q</strong><span style="color:var(--muted)">${esc(e.message)}</span><button class="btn" type="button" data-reload>Qayta urinish</button></div>`;
//|    });
//|  }
//|
//|  function toggleFav(id){var i=favs.indexOf(id);if(i>=0)favs.splice(i,1);else favs.push(id);ls.set("fav",favs);render()}
//|  function toggleCmp(id){
//|    var i=cmp.indexOf(id);
//|    if(i>=0)cmp.splice(i,1);
//|    else{if(cmp.length>=3){toast("Taqqoslash uchun eng ko'pi bilan 3 ta moshina tanlanadi");return}cmp.push(id)}
//|    ls.set("cmp",cmp);render();
//|  }
//|
//|  /* ---- modal boshqaruvi ---- */
//|  function anyOpen(){return Array.prototype.some.call(document.querySelectorAll(".overlay"),function(o){return !o.hidden})}
//|  function openOv(id){
//|    if(!anyOpen())lastFocus=document.activeElement;
//|    var o=$(id);o.hidden=false;
//|    var cl=o.querySelector(".close");if(cl)cl.focus();
//|  }
//|  function closeOv(o){
//|    o.hidden=true;
//|    if(!anyOpen()&&lastFocus&&lastFocus.focus){try{lastFocus.focus()}catch(e){}}
//|  }
//|  function closeTop(){
//|    var open=Array.prototype.filter.call(document.querySelectorAll(".overlay"),function(o){return !o.hidden});
//|    if(open.length)closeOv(open[open.length-1]);
//|  }
//|
//|  /* ---- tafsilot oynasi ---- */
//|  function openDetail(id){
//|    var c=byId(id);if(!c)return;
//|    c.views=(c.views||0)+1;
//|    api("/api/view/"+id,{method:"POST"}).catch(function(){});
//|    var s=sellerOf(c), photos=c.photos||[], cur=0;
//|    var spec=[["Yili",c.year],["Probeg",num(c.km)+" km"],["Dvigatel",(c.engine||"-")+(c.hp?", "+c.hp+" ot kuchi":"")],["Yoqilg'i",c.fuel],["Uzatma",c.trans],["Yuritma",c.drive||"-"],["Kuzov",c.body||"-"],["Rangi",c.color],["Egalari",(c.owners||1)+" ta"],["Viloyat",c.city+" ("+plateCode(c.city)+")"],["E'lon",ago(ageDays(c))+" · "+(c.views||0)+" ko'rish"]];
//|    var similar=all().filter(function(x){return x.id!==c.id&&(x.brand===c.brand||x.body===c.body)})
//|      .sort(function(a,b){return Math.abs(a.price-c.price)-Math.abs(b.price-c.price)}).slice(0,3);
//|    var fav=favs.indexOf(c.id)>=0, inCmp=cmp.indexOf(c.id)>=0;
//|    $("detail-body").innerHTML=`
//|      <div class="detail">
//|        <div>
//|          <div class="gal-main" id="g-main"><div id="g-img" style="width:100%;height:100%">${photoHtml(c,0)}</div>${plateHtml(c)}
//|            ${photos.length>1?'<button class="gal-nav prev" type="button" id="g-prev" aria-label="Oldingi rasm">&#8249;</button><button class="gal-nav next" type="button" id="g-next" aria-label="Keyingi rasm">&#8250;</button>':""}
//|          </div>
//|          ${photos.length>1?`<div class="thumbs" id="g-thumbs">${photos.map(function(p,i){return `<button type="button" data-th="${i}" aria-label="${i+1}-rasm" aria-current="${i===0}"><img src="${esc(p)}" alt=""></button>`}).join("")}</div>`:""}
//|          <div class="seller">
//|            <div class="who"><div class="avatar" aria-hidden="true">${esc(s.name.charAt(0).toUpperCase())}</div><div><strong>${esc(s.name)}</strong><div class="sub">${esc(s.type)} · ${esc(c.city)}</div></div></div>
//|            <div class="phone"><code id="d-phone">${esc(c.phone)}</code></div>
//|            <div class="btns">
//|              <a class="btn primary" href="tel:${esc(c.phone.replace(/[^+\d]/g,""))}">Qo'ng'iroq qilish</a>
//|              <button class="btn" type="button" id="d-copy">Raqamni nusxalash</button>
//|              ${c.tg?`<a class="btn tg" href="https://t.me/${encodeURIComponent(c.tg)}" target="_blank" rel="noopener">Sotuvchiga Telegramda yozish</a>`:""}
//|            </div>
//|          </div>
//|        </div>
//|        <div>
//|          <h2 style="font-size:26px;margin-bottom:6px;padding-right:80px">${esc(title(c))}</h2>
//|          <div class="row" style="margin-bottom:12px"><div class="price">${usd(c.price)}<small>≈ ${mln(c.price)}</small></div>
//|            <div class="tags">${c.negotiable?'<span class="tag">Kelishiladi</span>':""}${c.credit?'<span class="tag ok">Kredit mumkin</span>':""}${c.exchange?'<span class="tag ok">Almashtirish mumkin</span>':""}</div></div>
//|          <dl class="specs">${spec.map(function(r){return `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`}).join("")}</dl>
//|          ${(c.features&&c.features.length)?`<div class="chips" aria-label="Jihozlar">${c.features.map(function(x){return `<span>${esc(x)}</span>`}).join("")}</div>`:""}
//|          <p style="color:var(--muted);margin:12px 0 0;white-space:pre-line">${esc(c.desc||"Tavsif kiritilmagan.")}</p>
//|          <div class="btns" style="margin-top:14px">
//|            <button class="btn primary" type="button" id="d-lead">Ariza qoldirish</button>
//|            ${botLink(c,"Telegram botda ochish")}
//|            <a class="btn" href="${shareUrl(c)}" target="_blank" rel="noopener">Telegramda ulashish</a>
//|            <button class="btn" type="button" id="d-share-copy">Ma'lumotni nusxalash</button>
//|            <button class="btn" type="button" id="d-fav" aria-pressed="${fav}">${fav?"Saralanganlardan olib tashlash":"Saralanganlarga qo'shish"}</button>
//|            <button class="btn" type="button" id="d-cmp" aria-pressed="${inCmp}">${inCmp?"Taqqoslashdan olib tashlash":"Taqqoslashga qo'shish"}</button>
//|            ${c.mine?'<button class="btn danger" type="button" id="d-del">E\'lonni o\'chirish</button>':""}
//|          </div>
//|          <div class="panel" id="lead-panel" hidden>
//|            <strong>Ariza qoldirish</strong>
//|            <label>Ismingiz <input id="l-name" autocomplete="name"></label>
//|            <label>Telefon <input id="l-phone" type="tel" placeholder="+998 90 123 45 67" autocomplete="tel"></label>
//|            <label>Qulay vaqt <select id="l-time"><option>Istalgan vaqtda</option><option>Ertalab (9:00–12:00)</option><option>Tushdan keyin (12:00–17:00)</option><option>Kechqurun (17:00–21:00)</option></select></label>
//|            <label>Izoh <textarea id="l-note" placeholder="Masalan: ko'rishga kelmoqchiman, kreditga olaman"></textarea></label>
//|            <div class="err" id="l-err" role="alert"></div>
//|            <div class="btns"><button class="btn primary" type="button" id="l-send">Arizani yuborish</button><button class="btn" type="button" id="l-cancel">Bekor qilish</button></div>
//|          </div>
//|          <div class="panel" id="lead-done" hidden>
//|            <div class="ok-msg" id="l-done-msg"></div>
//|          </div>
//|        </div>
//|      </div>
//|      <div class="calc">
//|        <h3 style="font-size:18px">Kredit kalkulyatori</h3>
//|        <div class="row3">
//|          <label>Boshlang'ich to'lov: <b id="c-down-v">30%</b><input id="c-down" type="range" min="10" max="70" step="5" value="30"></label>
//|          <label>Muddat<select id="c-term"><option value="12">12 oy</option><option value="24">24 oy</option><option value="36" selected>36 oy</option><option value="48">48 oy</option><option value="60">60 oy</option></select></label>
//|          <label>Yillik foiz (%)<input id="c-rate" type="number" inputmode="decimal" min="0" max="60" step="0.5" value="${esc(cfg.credit_rate||22)}"></label>
//|        </div>
//|        <div class="result" aria-live="polite">
//|          <div class="sub">Oylik to'lov</div>
//|          <div class="big" id="c-pay"></div>
//|          <div class="line"><span>Boshlang'ich to'lov</span><span id="c-dp"></span></div>
//|          <div class="line"><span>Kredit summasi</span><span id="c-loan"></span></div>
//|          <div class="line"><span>Foizga ortiqcha to'lov</span><span id="c-over"></span></div>
//|          <div class="line"><span>Jami to'lov</span><span id="c-total"></span></div>
//|        </div>
//|        <p class="sub" style="margin:0">Hisob-kitob taxminiy: teng oylik to'lovli (annuitet) usul. Aniq shartlarni bank bilan tekshiring.</p>
//|      </div>
//|      ${similar.length?`<div style="margin-top:18px"><h3 style="font-size:18px">O'xshash e'lonlar</h3><div class="similar">${similar.map(function(x){return `<button type="button" data-sim="${x.id}"><strong>${esc(title(x))}</strong><span class="sub">${x.year} yil · ${num(x.km)} km</span><span style="font-weight:600">${usd(x.price)}</span></button>`}).join("")}</div></div>`:""}`;
//|
//|    function calc(){
//|      var down=Number($("c-down").value), n=Number($("c-term").value), yr=Math.max(0,Number($("c-rate").value)||0);
//|      var loan=c.price*(1-down/100), r=yr/100/12;
//|      var pay=r===0?loan/n:loan*r/(1-Math.pow(1+r,-n));
//|      $("c-down-v").textContent=down+"%";
//|      $("c-pay").textContent=usd(pay)+" / oy";
//|      $("c-dp").textContent=usd(c.price*down/100)+" · "+mln(c.price*down/100);
//|      $("c-loan").textContent=usd(loan)+" · "+mln(loan);
//|      $("c-over").textContent=usd(pay*n-loan)+" · "+mln(pay*n-loan);
//|      $("c-total").textContent=usd(pay*n+c.price*down/100)+" · "+mln(pay*n+c.price*down/100);
//|    }
//|    ["c-down","c-term","c-rate"].forEach(function(i){$(i).addEventListener("input",calc)});
//|    calc();
//|
//|    function show(i){
//|      if(!photos.length)return;
//|      cur=(i+photos.length)%photos.length;
//|      $("g-img").innerHTML=photoHtml(c,cur);
//|      var th=document.querySelectorAll("#g-thumbs button");
//|      Array.prototype.forEach.call(th,function(b,k){b.setAttribute("aria-current",String(k===cur))});
//|    }
//|    if(photos.length>1){
//|      $("g-prev").addEventListener("click",function(){show(cur-1)});
//|      $("g-next").addEventListener("click",function(){show(cur+1)});
//|      $("g-thumbs").addEventListener("click",function(e){var b=e.target.closest("[data-th]");if(b)show(Number(b.getAttribute("data-th")))});
//|    }
//|    $("d-copy").addEventListener("click",function(){copyText(c.phone,"Raqam nusxalandi")});
//|    $("d-share-copy").addEventListener("click",function(){copyText(infoText(c),"E'lon ma'lumoti nusxalandi")});
//|    $("d-fav").addEventListener("click",function(){toggleFav(c.id);openDetail(c.id)});
//|    $("d-cmp").addEventListener("click",function(){toggleCmp(c.id);openDetail(c.id)});
//|    var del=$("d-del");
//|    if(del){
//|      var armed=false;
//|      del.addEventListener("click",function(){
//|        if(!armed){armed=true;del.textContent="Ha, o'chirish";return}
//|        del.disabled=true;
//|        api("/api/listings/"+c.id,{method:"DELETE",headers:{"X-Token":tokens[c.id]||""}}).then(function(){
//|          delete tokens[c.id];ls.set("tokens",tokens);
//|          favs=favs.filter(function(x){return x!==c.id});cmp=cmp.filter(function(x){return x!==c.id});
//|          ls.set("fav",favs);ls.set("cmp",cmp);
//|          closeOv($("ov-detail"));toast("E'lon o'chirildi");return load();
//|        }).catch(function(e){del.disabled=false;armed=false;del.textContent="E'lonni o'chirish";toast(e.message)});
//|      });
//|    }
//|    $("d-lead").addEventListener("click",function(){$("lead-done").hidden=true;$("lead-panel").hidden=false;$("l-name").focus()});
//|    $("l-cancel").addEventListener("click",function(){$("lead-panel").hidden=true});
//|    $("l-send").addEventListener("click",function(){
//|      var name=$("l-name").value.trim(), phone=$("l-phone").value.trim(), err=$("l-err"), btn=this;
//|      if(name.length<2){err.textContent="Ismingizni kiriting.";return}
//|      if(phone.replace(/\D/g,"").length<9){err.textContent="Telefon raqamini to'liq kiriting, masalan +998 90 123 45 67.";return}
//|      err.textContent="";btn.disabled=true;
//|      api("/api/leads",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({listing_id:c.id,name:name,phone:phone,time:$("l-time").value,note:$("l-note").value.trim()})})
//|        .then(function(res){
//|          $("lead-panel").hidden=true;$("lead-done").hidden=false;
//|          $("l-done-msg").textContent=res.telegram?"Ariza yuborildi. Menejer Telegram orqali xabar oldi va tez orada siz bilan bog'lanadi.":"Ariza qabul qilindi. Menejer tez orada siz bilan bog'lanadi.";
//|          btn.disabled=false;
//|        }).catch(function(e){err.textContent=e.message;btn.disabled=false});
//|    });
//|    openOv("ov-detail");
//|    render();
//|  }
//|
//|  /* ---- taqqoslash ---- */
//|  function openCompare(){
//|    var items=cmp.map(byId).filter(Boolean);
//|    var body=$("cmp-body");
//|    if(items.length<2){
//|      body.innerHTML=`<h2 style="font-size:22px;margin-bottom:10px">Taqqoslash</h2><p style="color:var(--muted)">Taqqoslash uchun kamida 2 ta moshinani kartadagi "Taqqoslash" tugmasi bilan tanlang (eng ko'pi 3 ta).${items.length?` Hozir ${items.length} ta tanlangan.`:""}</p>`;
//|      openOv("ov-cmp");return;
//|    }
//|    var minP=Math.min.apply(null,items.map(function(c){return c.price}));
//|    var maxY=Math.max.apply(null,items.map(function(c){return c.year}));
//|    var minK=Math.min.apply(null,items.map(function(c){return c.km}));
//|    var rows=[
//|      ["Narx",function(c){return usd(c.price)+" ("+mln(c.price)+")"},function(c){return c.price===minP}],
//|      ["Yili",function(c){return c.year},function(c){return c.year===maxY}],
//|      ["Probeg",function(c){return num(c.km)+" km"},function(c){return c.km===minK}],
//|      ["Dvigatel",function(c){return (c.engine||"-")+(c.hp?", "+c.hp+" ot kuchi":"")}],
//|      ["Yoqilg'i",function(c){return c.fuel}],["Uzatma",function(c){return c.trans}],
//|      ["Yuritma",function(c){return c.drive||"-"}],["Kuzov",function(c){return c.body||"-"}],
//|      ["Rangi",function(c){return c.color}],["Egalari",function(c){return (c.owners||1)+" ta"}],
//|      ["Viloyat",function(c){return c.city}],
//|      ["Kredit",function(c){return c.credit?"Mumkin":"Yo'q"}],["Almashtirish",function(c){return c.exchange?"Mumkin":"Yo'q"}],
//|      ["Jihozlar soni",function(c){return (c.features||[]).length}],
//|      ["Sotuvchi",function(c){var s=sellerOf(c);return s.name+" ("+s.type+")"}]
//|    ];
//|    body.innerHTML=`<h2 style="font-size:22px;margin-bottom:12px;padding-right:80px">Taqqoslash</h2>
//|      <div class="tablewrap"><table class="cmp"><thead><tr><th></th>${items.map(function(c){return `<th style="color:var(--ink)">${esc(title(c))}</th>`}).join("")}</tr></thead><tbody>
//|      ${rows.map(function(r){return `<tr><th>${r[0]}</th>${items.map(function(c){return `<td${r[2]&&r[2](c)?' class="best"':""}>${esc(r[1](c))}</td>`}).join("")}</tr>`}).join("")}
//|      <tr><th></th>${items.map(function(c){return `<td><div class="btns"><button class="btn small" type="button" data-open-cmp="${c.id}">Ochish</button><button class="btn small" type="button" data-rm-cmp="${c.id}">Olib tashlash</button></div></td>`}).join("")}</tr>
//|      </tbody></table></div>
//|      <p class="sub" style="margin:10px 0 0">Yashil rangda eng arzon narx, eng yangi yil va eng kam probeg ajratilgan.</p>`;
//|    openOv("ov-cmp");
//|  }
//|
//|  /* ---- hodisalar ---- */
//|  document.addEventListener("click",function(e){
//|    var t=e.target;
//|    var el=t.closest("[data-fav]");if(el){toggleFav(Number(el.getAttribute("data-fav")));return}
//|    el=t.closest("[data-cmp]");if(el){toggleCmp(Number(el.getAttribute("data-cmp")));return}
//|    el=t.closest("[data-open]");if(el){openDetail(Number(el.getAttribute("data-open")));return}
//|    el=t.closest("[data-sim]");if(el){openDetail(Number(el.getAttribute("data-sim")));$("ov-detail").scrollTop=0;return}
//|    el=t.closest("[data-open-cmp]");if(el){closeOv($("ov-cmp"));openDetail(Number(el.getAttribute("data-open-cmp")));return}
//|    el=t.closest("[data-rm-cmp]");if(el){toggleCmp(Number(el.getAttribute("data-rm-cmp")));openCompare();return}
//|    if(t.closest("[data-reset]")){resetAll();return}
//|    if(t.closest("[data-reload]")){load();return}
//|    el=t.closest("[data-close]");if(el){closeOv(el.closest(".overlay"));return}
//|    if(t.classList.contains("overlay")){closeOv(t)}
//|  });
//|  document.addEventListener("keydown",function(e){
//|    if(e.key==="Escape")closeTop();
//|    if(!$("ov-detail").hidden&&$("g-next")&&(e.key==="ArrowRight"||e.key==="ArrowLeft")&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){
//|      $(e.key==="ArrowRight"?"g-next":"g-prev").click();
//|    }
//|  });
//|
//|  function bind(id,key,evt){$(id).addEventListener(evt||"input",function(){f[key]=this.value;render()})}
//|  bind("q","q");bind("f-brand","brand","change");bind("f-city","city","change");bind("f-fuel","fuel","change");
//|  bind("f-trans","trans","change");bind("f-body","body","change");bind("f-year","year");bind("f-pmin","pmin");
//|  bind("f-price","price");bind("f-km","km");bind("sort","sort","change");
//|  $("f-credit").addEventListener("change",function(){f.credit=this.checked;render()});
//|  $("f-exch").addEventListener("change",function(){f.exch=this.checked;render()});
//|  $("f-dealer").addEventListener("change",function(){f.owner=this.checked;render()});
//|  $("fav-only").addEventListener("click",function(){f.favOnly=!f.favOnly;render()});
//|  $("mine-only").addEventListener("click",function(){f.mineOnly=!f.mineOnly;render()});
//|  $("open-cmp").addEventListener("click",openCompare);
//|  function resetAll(){
//|    f=blankFilters();
//|    ["q","f-brand","f-city","f-fuel","f-trans","f-body","f-year","f-pmin","f-price","f-km"].forEach(function(i){$(i).value=""});
//|    ["f-credit","f-exch","f-dealer"].forEach(function(i){$(i).checked=false});
//|    $("sort").value="new";render();
//|  }
//|  $("reset").addEventListener("click",resetAll);
//|  $("rate").addEventListener("input",function(){var v=Number(this.value);if(v>=1000){rate=v;ls.set("rate",rate);render()}});
//|
//|  /* ---- e'lon qo'shish ---- */
//|  function renderPrev(){
//|    $("a-prev").innerHTML=newPhotos.map(function(p,i){return `<div class="pv"><img src="${p}" alt="${i+1}-rasm"><button type="button" data-rm-photo="${i}" aria-label="${i+1}-rasmni olib tashlash">&times;</button></div>`}).join("");
//|  }
//|  $("a-prev").addEventListener("click",function(e){
//|    var b=e.target.closest("[data-rm-photo]");if(b){newPhotos.splice(Number(b.getAttribute("data-rm-photo")),1);renderPrev()}
//|  });
//|  function resizeFile(file,cb){
//|    var rd=new FileReader();
//|    rd.onload=function(){
//|      var img=new Image();
//|      img.onload=function(){
//|        var max=1000,w=img.width,h=img.height,k=Math.min(1,max/Math.max(w,h));
//|        var cv=document.createElement("canvas");cv.width=Math.round(w*k);cv.height=Math.round(h*k);
//|        cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
//|        cb(cv.toDataURL("image/jpeg",0.78));
//|      };
//|      img.onerror=function(){cb(null)};
//|      img.src=rd.result;
//|    };
//|    rd.onerror=function(){cb(null)};
//|    rd.readAsDataURL(file);
//|  }
//|  $("a-photos").addEventListener("change",function(){
//|    var files=Array.prototype.slice.call(this.files||[]), input=this, room=6-newPhotos.length;
//|    if(files.length>room)toast("Ko'pi bilan 6 ta rasm qo'shiladi");
//|    files=files.slice(0,Math.max(0,room));
//|    var left=files.length;
//|    if(!left){input.value="";return}
//|    files.forEach(function(file){
//|      if(!/^image\//.test(file.type)){left--;if(left<=0){renderPrev();input.value=""}return}
//|      resizeFile(file,function(d){
//|        if(d)newPhotos.push(d);
//|        left--;if(left<=0){renderPrev();input.value=""}
//|      });
//|    });
//|  });
//|  $("open-add").addEventListener("click",function(){$("a-err").textContent="";openOv("ov-add");$("a-brand").focus()});
//|  $("add-form").addEventListener("submit",function(e){
//|    e.preventDefault();
//|    var form=this, err=$("a-err"), btn=$("a-submit");
//|    var brand=$("a-brand").value.trim(), model=$("a-model").value.trim();
//|    var year=Number($("a-year").value), price=Number($("a-price").value), km=Number($("a-km").value);
//|    var phone=$("a-phone").value.trim(), sname=$("a-seller").value.trim();
//|    if(!brand||!model){err.textContent="Marka va modelni kiriting.";return}
//|    if(!(year>=1990&&year<=2030)){err.textContent="Yilni 1990 va 2030 oralig'ida kiriting.";return}
//|    if(!(price>=500)){err.textContent="Narxni dollarda kiriting (kamida 500).";return}
//|    if($("a-km").value===""||!(km>=0)){err.textContent="Probegni kilometrda kiriting.";return}
//|    if(sname.length<2){err.textContent="Ismingizni kiriting.";return}
//|    if(phone.replace(/\D/g,"").length<9){err.textContent="Telefon raqamini to'liq kiriting, masalan +998 90 123 45 67.";return}
//|    var feats=FEATURES.filter(function(x,i){return $("a-ft"+i).checked});
//|    var body={brand:brand,model:model,year:year,price:price,km:km,city:$("a-city").value,fuel:$("a-fuel").value,trans:$("a-trans").value,
//|      color:$("a-color").value,body:$("a-body").value,engine:$("a-engine").value.trim(),hp:Number($("a-hp").value)||0,drive:$("a-drive").value,
//|      owners:Number($("a-owners").value),features:feats,seller:{name:sname,type:$("a-stype").value},phone:phone,tg:$("a-tg").value.trim(),
//|      negotiable:$("a-neg").checked,exchange:$("a-exch").checked,credit:$("a-credit").checked,
//|      desc:$("a-desc").value.trim(),photos:newPhotos.slice()};
//|    err.textContent="";btn.disabled=true;btn.textContent="Yuborilmoqda...";
//|    api("/api/listings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}).then(function(res){
//|      tokens[res.id]=res.token;ls.set("tokens",tokens);
//|      newPhotos=[];renderPrev();form.reset();
//|      closeOv($("ov-add"));resetAll();toast("E'lon joylandi");return load();
//|    }).catch(function(e){err.textContent=e.message}).then(function(){btn.disabled=false;btn.textContent="E'lonni joylash"});
//|  });
//|
//|  initControls();
//|  load();
//|})();
//#file favicon.svg
//|<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="#1B4DDB"/><path d="M10.5 8.5 L20 21 L29.5 8.5" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 21 V32" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round"/></svg>

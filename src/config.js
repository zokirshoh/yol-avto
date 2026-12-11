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

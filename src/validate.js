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

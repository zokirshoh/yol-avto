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

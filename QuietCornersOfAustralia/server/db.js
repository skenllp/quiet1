/**
 * Quiet Corners — JSON File Database (no native compilation needed)
 * All data stored in server/data/*.json files
 */
const fs   = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, 'data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function filePath(name) { return path.join(DATA_DIR, name + '.json'); }

function readJSON(name) {
  try {
    const p = filePath(name);
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch(e) { return null; }
}

function writeJSON(name, data) {
  fs.writeFileSync(filePath(name), JSON.stringify(data, null, 2), 'utf8');
}

/* ─── ROOMS ─── */
function getRooms() {
  let rooms = readJSON('rooms');
  if (!rooms) {
    rooms = [
      { id: 1, name: 'Single Room',   slug: 'single',  nightly_rate: 100, byo_discount: 25,
        ical_url: 'https://www.airbnb.com.au/calendar/ical/1710639122589263458.ics?t=5f65b7a8e7994a4d9d25376d5c45e7fb' },
      { id: 2, name: 'Double Room A', slug: 'doubleA', nightly_rate: 160, byo_discount: 35,
        ical_url: 'https://www.airbnb.com.au/calendar/ical/1710684737054424829.ics?t=f509531f49014ad69384420036154e20' },
      { id: 3, name: 'Double Room B', slug: 'doubleB', nightly_rate: 120, byo_discount: 35,
        ical_url: 'https://www.airbnb.com.au/calendar/ical/1710687048646784613.ics?t=1332e77875754e418bf7b78c05d20604' }
    ];
    writeJSON('rooms', rooms);
  }
  return rooms;
}

/* ─── BLOCKED DATES ─── */
function getBlockedDates() {
  return readJSON('blocked_dates') || [];
}
function saveBlockedDates(data) { writeJSON('blocked_dates', data); }

function setRoomBlockedDates(roomId, dates, source) {
  // dates: array of { date: 'YYYY-MM-DD', summary: string }
  let all = getBlockedDates().filter(b => b.room_id !== roomId);
  const now = new Date().toISOString();
  dates.forEach(d => {
    all.push({ room_id: roomId, date: d.date, source: source || 'airbnb',
               summary: d.summary || 'Booked', synced_at: now });
  });
  saveBlockedDates(all);
}

/* ─── CUSTOM BLOCKS ─── */
function getCustomBlocks() { return readJSON('custom_blocks') || []; }
function saveCustomBlocks(data) { writeJSON('custom_blocks', data); }

function addCustomBlock(roomId, startDate, endDate, reason, createdBy) {
  const blocks = getCustomBlocks();
  const id = Date.now();
  blocks.push({ id, room_id: roomId, start_date: startDate, end_date: endDate,
                reason: reason || 'Manual block', created_by: createdBy,
                created_at: new Date().toISOString() });
  saveCustomBlocks(blocks);
  return id;
}

function removeCustomBlock(id) {
  const blocks = getCustomBlocks().filter(b => b.id !== parseInt(id, 10));
  saveCustomBlocks(blocks);
}

/* ─── ADMIN USERS ─── */
function getAdminUsers() {
  let users = readJSON('admin_users');
  if (!users) {
    users = [{
      id: 1,
      phone: '+61402745853',
      password_hash: bcrypt.hashSync('QuietCorners2026!', 10),
      name: 'Host Admin'
    }];
    writeJSON('admin_users', users);
  }
  return users;
}

function findAdminByPhone(phone) {
  return getAdminUsers().find(u => u.phone === phone) || null;
}

/* ─── SYNC LOGS ─── */
function getSyncLogs() { return readJSON('sync_logs') || []; }
function addSyncLog(log) {
  const logs = getSyncLogs();
  logs.unshift({ ...log, synced_at: new Date().toISOString(), id: Date.now() });
  // Keep last 200 entries
  writeJSON('sync_logs', logs.slice(0, 200));
}

/* ─── PRICE CONFIG ─── */
function getPriceConfig() {
  let prices = readJSON('price_config');
  if (!prices) {
    prices = [
      { room_slug: 'single',  tier: 'nightly', nightly_rate: 100, weekly_rate: null, saving: 0 },
      { room_slug: 'single',  tier: 'short',   nightly_rate: null, weekly_rate: 420, saving: 280 },
      { room_slug: 'single',  tier: 'long',    nightly_rate: null, weekly_rate: 350, saving: 350 },
      { room_slug: 'single',  tier: 'vlong',   nightly_rate: null, weekly_rate: 280, saving: 420 },
      { room_slug: 'double2', tier: 'nightly', nightly_rate: 160, weekly_rate: null, saving: 0 },
      { room_slug: 'double2', tier: 'short',   nightly_rate: null, weekly_rate: 672, saving: 448 },
      { room_slug: 'double2', tier: 'long',    nightly_rate: null, weekly_rate: 560, saving: 560 },
      { room_slug: 'double2', tier: 'vlong',   nightly_rate: null, weekly_rate: 448, saving: 672 },
      { room_slug: 'double1', tier: 'nightly', nightly_rate: 120, weekly_rate: null, saving: 0 },
      { room_slug: 'double1', tier: 'short',   nightly_rate: null, weekly_rate: 504, saving: 336 },
      { room_slug: 'double1', tier: 'long',    nightly_rate: null, weekly_rate: 420, saving: 420 },
      { room_slug: 'double1', tier: 'vlong',   nightly_rate: null, weekly_rate: 336, saving: 504 }
    ];
    writeJSON('price_config', prices);
  }
  return prices;
}

function updatePriceConfig(updates) {
  let prices = getPriceConfig();
  updates.forEach(u => {
    const idx = prices.findIndex(p => p.room_slug === u.room_slug && p.tier === u.tier);
    if (idx >= 0) {
      prices[idx] = { ...prices[idx], ...u };
    }
  });
  writeJSON('price_config', prices);
}

module.exports = {
  getRooms, getBlockedDates, setRoomBlockedDates,
  getCustomBlocks, addCustomBlock, removeCustomBlock,
  findAdminByPhone, getSyncLogs, addSyncLog,
  getPriceConfig, updatePriceConfig
};

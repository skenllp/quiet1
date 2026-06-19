/**
 * Quiet Corners — iCal Sync Service
 * Fetches Airbnb iCal feeds server-side (bypasses CORS).
 * Runs every 30 min via node-cron.
 */
const cron = require('node-cron');
const db   = require('./db');

function parseICS(text) {
  const events = [];
  const blocks = text.split('BEGIN:VEVENT');
  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];
    const get = k => {
      const m = block.match(new RegExp(k + '[^:]*:([^\\r\\n]+)', 'i'));
      return m ? m[1].trim() : '';
    };
    const dtstart = parseICSDate(get('DTSTART'));
    const dtend   = parseICSDate(get('DTEND'));
    const summary = get('SUMMARY') || 'Booked';
    if (dtstart && dtend) events.push({ summary, dtstart, dtend });
  }
  return events;
}

function parseICSDate(str) {
  if (!str) return null;
  const c = str.replace(/[TZ]/g,'').replace(/\D/g,'');
  if (c.length >= 8) return c.slice(0,4)+'-'+c.slice(4,6)+'-'+c.slice(6,8);
  return null;
}

function dateRange(start, end) {
  const dates = [];
  const s = new Date(start), e = new Date(end), cur = new Date(s);
  while (cur < e) {
    const y = cur.getFullYear(), m = String(cur.getMonth()+1).padStart(2,'0'), d = String(cur.getDate()).padStart(2,'0');
    dates.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate()+1);
  }
  return dates;
}

async function syncRoom(room) {
  if (!room.ical_url) {
    db.addSyncLog({ room_id: room.id, room_name: room.name, status: 'skipped', events_count: 0, error: 'No iCal URL' });
    return;
  }
  try {
    const res = await fetch(room.ical_url, {
      headers: { 'User-Agent': 'QuietCorners-Sync/1.0' },
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text   = await res.text();
    const events = parseICS(text);
    const dates  = [];
    events.forEach(ev => {
      dateRange(ev.dtstart, ev.dtend).forEach(date => dates.push({ date, summary: ev.summary }));
    });
    db.setRoomBlockedDates(room.id, dates, 'airbnb');
    db.addSyncLog({ room_id: room.id, room_name: room.name, status: 'success', events_count: events.length });
    console.log(`[iCal] ${room.name}: ${events.length} events synced`);
  } catch (err) {
    db.addSyncLog({ room_id: room.id, room_name: room.name, status: 'error', events_count: 0, error: err.message });
    console.error(`[iCal] ${room.name}: ${err.message}`);
  }
}

async function syncAllRooms() {
  const rooms = db.getRooms();
  for (const room of rooms) await syncRoom(room);
  return db.getSyncLogs().slice(0, rooms.length);
}

function startSyncScheduler() {
  // Initial sync 5s after boot
  setTimeout(() => syncAllRooms().catch(e => console.error('[iCal] initial sync error:', e)), 5000);
  // Every 30 minutes
  cron.schedule('*/30 * * * *', () => syncAllRooms().catch(e => console.error('[iCal] sync error:', e)));
  console.log('[iCal] Scheduler started (every 30 min)');
}

module.exports = { syncAllRooms, startSyncScheduler };

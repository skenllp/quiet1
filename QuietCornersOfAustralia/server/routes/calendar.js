/**
 * Calendar API Routes
 * GET /api/availability?month=YYYY-MM&room=all|single|double
 */
const express = require('express');
const router  = express.Router();
const db      = require('../db');

router.get('/availability', (req, res) => {
  const { month, room } = req.query;
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return res.json({ blocked: [] });

  const [year, mon] = month.split('-').map(Number);
  const startDate   = month + '-01';
  const lastDay     = new Date(year, mon, 0).getDate();
  const endDate     = month + '-' + String(lastDay).padStart(2, '0');

  const rooms    = db.getRooms();
  const allBlocked = db.getBlockedDates();
  const customBlocks = db.getCustomBlocks();

  // Expand custom blocks into individual dates within range
  function expandCustom(roomId) {
    const dates = new Set();
    customBlocks
      .filter(b => b.room_id === roomId)
      .forEach(b => {
        const s = new Date(Math.max(new Date(b.start_date), new Date(startDate)));
        const e = new Date(Math.min(new Date(b.end_date),   new Date(endDate)));
        const c = new Date(s);
        while (c <= e) {
          const y = c.getFullYear(), m = String(c.getMonth()+1).padStart(2,'0'), d = String(c.getDate()).padStart(2,'0');
          dates.add(`${y}-${m}-${d}`);
          c.setDate(c.getDate()+1);
        }
      });
    return dates;
  }

  // Get all blocked dates for a room (synced + custom)
  function roomBlockedSet(slug) {
    const room = rooms.find(r => r.slug === slug);
    if (!room) return new Set();
    const synced = new Set(
      allBlocked
        .filter(b => b.room_id === room.id && b.date >= startDate && b.date <= endDate)
        .map(b => b.date)
    );
    const custom = expandCustom(room.id);
    return new Set([...synced, ...custom]);
  }

  let blocked = [];

  if (room === 'single') {
    blocked = [...roomBlockedSet('single')].map(date => ({ date, source: 'airbnb' }));

  } else if (room === 'double') {
    // Available if AT LEAST ONE physical double room is free
    // Blocked only when BOTH doubleA and doubleB are blocked on same date
    const setA = roomBlockedSet('doubleA');
    const setB = roomBlockedSet('doubleB');
    setA.forEach(date => {
      if (setB.has(date)) blocked.push({ date, source: 'airbnb' });
    });

  } else {
    // All rooms — union
    const seen = new Set();
    ['single','doubleA','doubleB'].forEach(slug => {
      roomBlockedSet(slug).forEach(date => {
        if (!seen.has(date)) { seen.add(date); blocked.push({ date, source: 'airbnb' }); }
      });
    });
  }

  blocked.sort((a, b) => a.date.localeCompare(b.date));
  res.json({ blocked, month });
});

module.exports = router;

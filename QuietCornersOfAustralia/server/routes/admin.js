/**
 * Admin API Routes — auth, dashboard, blocks, prices, sync
 */
const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');
const db      = require('../db');
const { syncAllRooms } = require('../ical-sync');

function requireAuth(req, res, next) {
  if (req.session && req.session.adminId) return next();
  return res.status(401).json({ error: 'Authentication required' });
}

/* POST /api/admin/login */
router.post('/login', (req, res) => {
  const { phone, password } = req.body || {};
  if (!phone || !password) return res.status(400).json({ error: 'Phone and password required' });
  const user = db.findAdminByPhone(phone);
  if (!user || !bcrypt.compareSync(password, user.password_hash))
    return res.status(401).json({ error: 'Invalid credentials' });
  req.session.adminId   = user.id;
  req.session.adminName = user.name;
  res.json({ success: true, name: user.name });
});

/* POST /api/admin/logout */
router.post('/logout', (req, res) => { req.session.destroy(); res.json({ success: true }); });

/* GET /api/admin/session */
router.get('/session', (req, res) => {
  if (req.session && req.session.adminId)
    return res.json({ authenticated: true, name: req.session.adminName });
  res.json({ authenticated: false });
});

/* GET /api/admin/dashboard */
router.get('/dashboard', requireAuth, (req, res) => {
  const rooms        = db.getRooms();
  const allBlocked   = db.getBlockedDates();
  const customBlocks = db.getCustomBlocks();
  const syncLogs     = db.getSyncLogs();
  const prices       = db.getPriceConfig();

  const today     = new Date().toISOString().split('T')[0];
  const in30      = new Date(); in30.setDate(in30.getDate()+30);
  const thirtyStr = in30.toISOString().split('T')[0];

  const roomStats = rooms.map(room => {
    const booked30 = allBlocked.filter(b =>
      b.room_id === room.id && b.date >= today && b.date <= thirtyStr
    ).length;
    const customCount = customBlocks.filter(b => b.room_id === room.id).length;
    return { ...room, bookedNights30d: booked30, customBlocks: customCount,
             occupancy30d: Math.round((booked30/30)*100) };
  });

  const totalBooked = roomStats.reduce((s,r) => s + r.bookedNights30d, 0);
  const avgOcc      = rooms.length ? Math.round(totalBooked/(30*rooms.length)*100) : 0;
  const estRevenue  = totalBooked * 130;

  // Attach room names to custom blocks
  const customWithNames = customBlocks.map(b => ({
    ...b, room_name: (rooms.find(r => r.id === b.room_id) || {}).name || 'Unknown'
  })).sort((a,b) => b.created_at > a.created_at ? 1 : -1).slice(0,50);

  res.json({
    rooms: roomStats,
    metrics: { bookedNights30d: totalBooked, avgOccupancy: avgOcc, estRevenue },
    syncLogs: syncLogs.slice(0,20),
    prices,
    customBlocks: customWithNames
  });
});

/* POST /api/admin/block-dates */
router.post('/block-dates', requireAuth, (req, res) => {
  const { room_id, start_date, end_date, reason } = req.body || {};
  if (!room_id || !start_date || !end_date)
    return res.status(400).json({ error: 'room_id, start_date, end_date required' });
  db.addCustomBlock(parseInt(room_id,10), start_date, end_date, reason, req.session.adminId);
  res.json({ success: true });
});

/* DELETE /api/admin/block-dates/:id */
router.delete('/block-dates/:id', requireAuth, (req, res) => {
  db.removeCustomBlock(req.params.id);
  res.json({ success: true });
});

/* POST /api/admin/sync-now */
router.post('/sync-now', requireAuth, async (req, res) => {
  try {
    const results = await syncAllRooms();
    res.json({ success: true, results });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

/* PUT /api/admin/prices */
router.put('/prices', requireAuth, (req, res) => {
  const { prices } = req.body || {};
  if (!Array.isArray(prices)) return res.status(400).json({ error: 'prices array required' });
  db.updatePriceConfig(prices);
  res.json({ success: true });
});

/* GET /api/admin/sync-logs */
router.get('/sync-logs', requireAuth, (req, res) => {
  res.json(db.getSyncLogs().slice(0,100));
});

module.exports = { router, requireAuth };

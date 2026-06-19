/**
 * Quiet Corners of Australia — Express Server
 * Serves the static site + API for calendar, admin, and iCal sync
 */
const express  = require('express');
const session  = require('express-session');
const path     = require('path');

const calendarRoutes          = require('./routes/calendar');
const { router: adminRoutes } = require('./routes/admin');
const { startSyncScheduler }  = require('./ical-sync');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'qca-secret-2026-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,   // set true when behind HTTPS in production
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000  // 24 hours
  }
}));

// ── API Routes ──────────────────────────────────────────────
app.use('/api', calendarRoutes);
app.use('/api/admin', adminRoutes);

// ── Static files (serves the main website + admin.html) ────
app.use(express.static(path.join(__dirname, '..')));

// ── Fallback — SPA-style, serve index.html for unknown GETs ─
app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'Not found' });
  }
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

// ── Boot ────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('\n  ╔═══════════════════════════════════════════════╗');
  console.log('  ║  Quiet Corners of Australia                   ║');
  console.log(`  ║  Website:  http://localhost:${PORT}              ║`);
  console.log(`  ║  Admin:    http://localhost:${PORT}/admin.html   ║`);
  console.log('  ╚═══════════════════════════════════════════════╝\n');
  startSyncScheduler();
});

module.exports = app;

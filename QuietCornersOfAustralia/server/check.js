try {
  require('express');
  console.log('express: OK');
} catch(e) { console.log('express: MISSING -', e.message); }

try {
  require('bcryptjs');
  console.log('bcryptjs: OK');
} catch(e) { console.log('bcryptjs: MISSING -', e.message); }

try {
  require('express-session');
  console.log('express-session: OK');
} catch(e) { console.log('express-session: MISSING -', e.message); }

try {
  require('node-cron');
  console.log('node-cron: OK');
} catch(e) { console.log('node-cron: MISSING -', e.message); }

console.log('Node version:', process.version);
console.log('All checks done.');

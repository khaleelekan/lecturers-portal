const cfg = require('./src/config');
const { openDb } = require('./src/db');
const { createApp, ensureAdmin } = require('./src/app');
(async () => {
  if (cfg.production && !cfg.databaseUrl) throw new Error('Set DATABASE_URL. Without it, all accounts and records would be lost on each restart.');
  const db = await openDb();
  await ensureAdmin(db);
  await require('./src/profile')(db);
  const port = process.env.PORT || 3000;
  createApp(db).listen(port, () => console.log(`The website is running on http://localhost:${port}`));
})().catch((e) => { console.error(e.message); process.exit(1); });

// A practice copy with a pretend class. Nothing is saved when you stop it.
const { openDb } = require('./src/db');
const { createApp } = require('./src/app');
(async () => {
  const db = await openDb({ memory: true });
  await require('./src/seed')(db);
  const port = process.env.PORT || 3000;
  createApp(db).listen(port, '127.0.0.1', () => console.log(`Demo is running on http://localhost:${port}\nSign in as admin@demo.test, lecturer@demo.test or student@demo.test. Password: demo12345`));
})();

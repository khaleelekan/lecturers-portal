const crypto = require('crypto'), path = require('path'), express = require('express'), bcrypt = require('bcryptjs'), multer = require('multer');
const cfg = require('./config'), ui = require('./ui');
const { sniff } = require('./media');
const { html, field, layout } = ui;
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const id = (v) => (/^\d{1,9}$/.test(v) ? Number(v) : 0);
const NO_USER = bcrypt.hashSync('no such user', 10);
const fail = (status) => Object.assign(new Error('http ' + status), { status });
const wrap = (f) => (req, res, next) => Promise.resolve(f(req, res, next)).catch(next);
const badPassword = (p) => typeof p !== 'string' || p.length < 8 || Buffer.byteLength(p) > 72;
// Easy to read out on the phone: no 0, O, 1, l or I.
const newPassword = () => Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[crypto.randomInt(31)]).join('');

function createApp(db) {
  const app = express();
  app.disable('x-powered-by'); app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.set({ 'Content-Security-Policy': "default-src 'self'; img-src 'self'; media-src 'self' https:; frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com; form-action 'self' https:; frame-ancestors 'self'; base-uri 'none'; object-src 'none'", 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
    if (cfg.production) res.set('Strict-Transport-Security', 'max-age=15552000');
    next();
  });
  app.get('/healthz', (req, res) => res.send('ok'));
  app.use(express.static(path.join(__dirname, '..', 'public'), { index: false, maxAge: cfg.production ? '1d' : 0 }));

  app.use(express.urlencoded({ extended: true, limit: '500kb', parameterLimit: 3000 }));
  app.use((req, res, next) => {
    if (req.method !== 'POST') return next();
    const origin = req.get('origin'), s = req.get('sec-fetch-site');
    let ok = !s || s === 'same-origin' || s === 'none';
    if (origin) { try { ok = new URL(origin).host === req.get('host'); } catch { ok = false; } }
    next(ok ? undefined : fail(403));
  });
  const cookie = { httpOnly: true, sameSite: 'lax', secure: cfg.production, path: '/' };
  app.use(wrap(async (req, res, next) => {
    const m = (req.get('cookie') || '').match(/(?:^|; )sid=([0-9a-f]{64})/);
    req.sid = m ? m[1] : '';
    req.user = req.sid ? await db.one('select u.* from sessions s join users u on u.id=s.user_id where s.token_hash=$1 and s.expires_at>now() and not u.blocked', sha(req.sid)) : null;
    const set = Object.fromEntries((await db.all('select * from settings where owner=0')).map((r) => [r.key, r.value]));
    req.c = { user: req.user, set, path: req.path, note: str(req.query.ok, 20), base: x.base(req) };
    res.set('Cache-Control', 'private, no-store');
    next();
  }));

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: cfg.maxUploadMb * 1048576, files: 1, fields: 40, fieldSize: 100000 } }).single('file');
  const x = {
    app, db, cfg, str, id, fail, wrap, sha, newPassword, badPassword,
    page: (req, res, name, body, o) => res.send(layout(req.c, name, body, o)),
    go: (res, url, ok) => res.redirect(303, ok ? url + (url.includes('?') ? '&' : '?') + 'ok=' + ok : url),
    need: (...roles) => (req, res, next) => (!req.user ? x.go(res, '/login?next=' + encodeURIComponent(req.method === 'GET' ? req.originalUrl : '/')) : roles.length && !roles.includes(req.user.role) ? next(fail(404)) : next()),
    takeFile: (req, res, next) => upload(req, res, (e) => { if (e instanceof multer.MulterError) { req.fileError = true; req.body = req.body || {}; e = null; } next(e); }),
    // Returns a file id, null when no file was sent, or false when it is not allowed.
    keepFile: async (req, only = /./) => {
      if (req.fileError) return false;
      if (!req.file) return null;
      const mime = sniff(req.file.buffer);
      if (!mime || !only.test(mime)) return false;
      return (await db.one('insert into files(name,mime,size,data) values($1,$2,$3,$4) returning id', Buffer.from(req.file.originalname, 'latin1').toString('utf8').slice(0, 150), mime, req.file.size, req.file.buffer)).id;
    },
    // Details each lecturer writes about themselves.
    profile: async (uid) => Object.fromEntries((await db.all('select key,value from settings where owner=$1', uid)).map((r) => [r.key, r.value])),
    set: (uid, k, v) => db.all('insert into settings(owner,key,value) values($1,$2,$3) on conflict(owner,key) do update set value=$3', uid, k, v),
    addLecturer: async (l) => {
      const base = l.name.toLowerCase().replace(/^(dr|prof|professor|mr|mrs|ms|miss|mallam)\b\.?\s*/, '').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lecturer';
      if (await db.one('select 1 as x from users where email=$1', l.email)) return null;
      for (let i = 1; i < 50; i++) {
        const u = await db.one(`insert into users(role,name,email,slug,approved,note,pass_hash) values('lecturer',$1,$2,$3,$4,$5,$6) on conflict do nothing returning id`, l.name, l.email, i > 1 ? base + '-' + i : base, !!l.approved, l.note || '', l.hash);
        if (u) { await x.set(u.id, 'dept', l.dept || ''); return u.id; }
      }
      return null;
    },
    base: (req) => cfg.baseUrl || `${req.protocol}://${req.get('host')}`,
  };

  const hits = new Map();
  const limited = (k, max) => { const now = Date.now(); if (hits.size > 5000) for (const [a, v] of hits) if (v.until < now) hits.delete(a); const h = hits.get(k); if (!h || h.until < now) { hits.set(k, { n: 1, until: now + 9e5 }); return false; } return ++h.n > max; };
  const nextPath = (v) => (typeof v === 'string' && /^\/(?![\/\\])[^\\\s]*$/.test(v) ? v : '/');
  const err = (e) => e && html`<p class="note bad" role="alert">${e}</p>`;
  const home = (u) => ({ admin: '/admin', lecturer: '/manage', student: '/my' }[u.role]);
  const loginPage = (req, res, e, code = 200) => res.status(code).send(layout(req.c, 'Sign in', html`<div class="box"><h1>Sign in</h1>${err(e)}<form method="post" action="/login"><input type="hidden" name="next" value="${nextPath(req.query.next || req.body?.next)}">
${field('Email or matric number', 'login', str(req.body?.login), { attrs: 'required autocomplete="username" autocapitalize="none"' })}${field('Password', 'password', '', { type: 'password', attrs: 'required autocomplete="current-password"' })}<button class="btn">Sign in</button></form><p>New here? Create an account as a <a href="/register">student</a> or a <a href="/register/lecturer">lecturer</a>.</p><p><small>Forgot your password? Ask the portal admin for a new one.</small></p></div>`, { plain: true }));
  app.get('/login', (req, res) => (req.user ? x.go(res, home(req.user)) : loginPage(req, res)));
  app.post('/login', wrap(async (req, res) => {
    const who = str(req.body.login);
    if (limited('ip' + req.ip, 1500) || limited('u' + who.toLowerCase(), 10)) return loginPage(req, res, 'Too many tries. Wait 15 minutes and try again.', 429);
    const u = await db.one('select * from users where matric=upper($1) or email=lower($1)', who);
    const ok = await bcrypt.compare(String(req.body.password || ''), u ? u.pass_hash : NO_USER);
    if (!u || !ok) return loginPage(req, res, 'The matric number, email or password is not correct.', 401);
    if (u.blocked) return loginPage(req, res, 'This account is blocked. Please contact the portal admin.', 403);
    await signIn(res, u.id);
    const to = nextPath(req.body.next); x.go(res, to === '/' ? home(u) : to);
  }));
  async function signIn(res, uid) {
    const s = crypto.randomBytes(32).toString('hex');
    await db.all('delete from sessions where expires_at<now()');
    await db.all(`insert into sessions values($1,$2,now()+interval '30 days')`, sha(s), uid);
    res.cookie('sid', s, { ...cookie, maxAge: 30 * 864e5 });
  }
  const regPage = (req, res, e) => res.status(e ? 400 : 200).send(layout(req.c, 'Create account', html`<div class="box"><h1>Create a student account</h1>${err(e)}<form method="post" action="/register">${field('Full name', 'name', str(req.body?.name), { attrs: 'required maxlength="100" autocomplete="name"', hint: 'As it appears on your course form.' })}${field('Matric number', 'matric', str(req.body?.matric), { attrs: 'required maxlength="20"' })}${field('Email', 'email', str(req.body?.email), { type: 'email', attrs: 'required maxlength="200" autocomplete="email"' })}${field('Password', 'password', '', { type: 'password', hint: 'At least 8 characters.', attrs: 'required minlength="8" autocomplete="new-password"' })}<button class="btn">Create account</button></form><p>Already have an account? <a href="/login">Sign in</a></p></div>`, { plain: true }));
  app.get('/register', (req, res) => (req.user ? x.go(res, home(req.user)) : regPage(req, res)));
  app.post('/register', wrap(async (req, res) => {
    const name = str(req.body.name, 100), matric = str(req.body.matric, 20).toUpperCase().replace(/\s/g, ''), email = str(req.body.email).toLowerCase();
    if (limited('reg' + req.ip, 600)) return regPage(req, res, 'Too many tries. Wait 15 minutes and try again.');
    if (!name || !/^[A-Z0-9/.-]{5,20}$/.test(matric) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return regPage(req, res, 'Enter your name, a correct matric number and a correct email.');
    if (badPassword(req.body.password)) return regPage(req, res, 'Use a password of 8 to 72 characters.');
    const u = await db.one('insert into users(name,matric,email,pass_hash) values($1,$2,$3,$4) on conflict do nothing returning id', name, matric, email, await bcrypt.hash(req.body.password, 10));
    if (!u) return regPage(req, res, 'That matric number or email already has an account. If it is not yours, tell the portal admin.');
    await signIn(res, u.id); x.go(res, '/my', 'welcome');
  }));
  app.post('/logout', wrap(async (req, res) => { if (req.sid) await db.all('delete from sessions where token_hash=$1', sha(req.sid)); res.clearCookie('sid', cookie); x.go(res, '/'); }));

  const accountPage = (req, res, e) => res.status(e ? 400 : 200).send(layout(req.c, 'Account', html`<div class="box"><h1>Your account</h1>${err(e)}<p>${req.user.name}<br>${req.user.matric || req.user.email}</p><form method="post" action="/account">${field('Current password', 'current', '', { type: 'password', attrs: 'required autocomplete="current-password"' })}${field('New password', 'password', '', { type: 'password', hint: 'At least 8 characters.', attrs: 'required minlength="8" autocomplete="new-password"' })}<button class="btn">Change password</button></form></div>`, { plain: true }));
  app.get('/account', x.need(), (req, res) => accountPage(req, res));
  app.post('/account', x.need(), wrap(async (req, res) => {
    if (limited('acc' + req.user.id, 10) || !(await bcrypt.compare(String(req.body.current || ''), req.user.pass_hash))) return accountPage(req, res, 'The current password is not correct.');
    if (badPassword(req.body.password)) return accountPage(req, res, 'Use a password of 8 to 72 characters.');
    await db.all('update users set pass_hash=$1 where id=$2', await bcrypt.hash(req.body.password, 10), req.user.id);
    await db.all('delete from sessions where user_id=$1 and token_hash<>$2', req.user.id, sha(req.sid)); x.go(res, '/account', 'saved');
  }));
  x.limited = limited;

  const lecPage = (req, res, e) => { const b = req.body || {}; res.status(e ? 400 : 200).send(layout(req.c, 'Lecturer account', html`<div class="box"><h1>Create a lecturer account</h1><p>The portal admin checks each lecturer before the account opens.</p>${err(e)}<form method="post" action="/register/lecturer">${field('Title and full name', 'name', str(b.name), { attrs: 'required maxlength="100" placeholder="Dr. Amina Bello"' })}${field('Staff email', 'email', str(b.email), { type: 'email', hint: 'Use your university email so the admin can confirm you.', attrs: 'required maxlength="200"' })}${field('Department and university', 'dept', str(b.dept), { attrs: 'required maxlength="200"' })}${field('Phone number', 'phone', str(b.phone), { type: 'tel', attrs: 'required maxlength="30"' })}${field('Password', 'password', '', { type: 'password', hint: 'At least 8 characters.', attrs: 'required minlength="8" autocomplete="new-password"' })}<button class="btn">Create account</button></form></div>`, { plain: true })); };
  app.get('/register/lecturer', (req, res) => (req.user ? x.go(res, home(req.user)) : lecPage(req, res)));
  app.post('/register/lecturer', wrap(async (req, res) => {
    const b = req.body, name = str(b.name, 100), email = str(b.email).toLowerCase(), dept = str(b.dept), phone = str(b.phone, 30);
    if (limited('lec' + req.ip, 30)) return lecPage(req, res, 'Too many tries. Wait 15 minutes and try again.');
    if (!name || !dept || !phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return lecPage(req, res, 'Fill in every box with correct details.');
    if (badPassword(b.password)) return lecPage(req, res, 'Use a password of 8 to 72 characters.');
    const u = await x.addLecturer({ name, email, dept, note: phone, approved: false, hash: await bcrypt.hash(b.password, 10) });
    if (!u) return lecPage(req, res, 'That email already has an account.');
    await signIn(res, u); x.go(res, '/manage', 'asked');
  }));
  require('./public')(x); require('./student')(x); require('./manage')(x); require('./tests')(x); require('./admin')(x);
  app.use((req, res, next) => next(fail(404)));
  app.use((e, req, res, next) => {
    const code = e.status || 500; if (code >= 500) console.error(e); if (res.headersSent) return next(e);
    const m = code === 404 ? ['Page not found', 'It may have moved, or you may need to sign in to see it.'] : code < 500 ? ['That did not work', 'Go back, refresh the page and try again.'] : ['Something went wrong', 'Please try again in a moment.'];
    res.status(code).send(layout(req.c || { set: { name: '', dept: '' }, path: '' }, m[0], html`<div class="box"><h1>${m[0]}</h1><p>${m[1]}</p><a class="btn" href="/">Go to home</a></div>`));
  });
  return app;
}
async function ensureAdmin(db) {
  if (!cfg.adminEmail || !cfg.adminPassword) return;
  if (badPassword(cfg.adminPassword)) throw new Error('ADMIN_PASSWORD must have 8 to 72 characters.');
  await db.all(`insert into users(name,email,role,pass_hash) values('Portal Admin',$1,'admin',$2) on conflict do nothing`, cfg.adminEmail, await bcrypt.hash(cfg.adminPassword, 10));
}
module.exports = { createApp, ensureAdmin };

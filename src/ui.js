const cfg = require('./config');
const { html, lines, Safe } = require('./html'), astrolabe = require('./astrolabe');
const TZ = 'Africa/Lagos', fmt = (d, o) => new Date(d).toLocaleString('en-GB', { timeZone: TZ, ...o });
const when = (d) => html`<time datetime="${new Date(d).toISOString()}">${fmt(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>`;
const date = (d) => fmt(d, { day: 'numeric', month: 'long', year: 'numeric' });
const toLocal = (d) => (d ? new Date(new Date(d).getTime() + parseInt(cfg.utcOffset) * 36e5).toISOString().slice(0, 16) : '');
const fromLocal = (v) => { if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v || '')) return null; const d = new Date(v.slice(0, 16) + ':00' + cfg.utcOffset); return isNaN(d) ? null : d; };
const num = (n) => String(Math.round(n * 100) / 100);
const list = (t) => (t || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const NOTES = {
  saved: 'Saved.', deleted: 'Deleted.', added: 'Added.', sent: 'Message sent. Thank you.', joined: 'Request sent. You can open the course once the lecturer approves you.', handed: 'Assignment handed in.', done: 'Test submitted.', welcome: 'Your account is ready. Enter a course code to join your course.',
  published: 'Published.', copied: 'Scores copied from the test.', asked: 'Account created. The portal admin will check your details and open it.', early: '!This class is not open yet. You can join 15 minutes before it starts.', over: '!This class has ended.', nolink: '!The class link has not been added yet.', code: '!That course code is not correct. Check it with your lecturer.', bad: '!Please check the form. Something is missing or not correct.', badfile: '!That file type is not allowed or the file is too large.', badlink: '!Use a full link that starts with https://', badvideo: '!Use a video link from YouTube, Vimeo or Google Drive.',
  locked: '!Students have started this test, so questions can no longer be added or removed. You can still correct an answer.', noq: '!Add at least one question before you publish the test.', unmarked: '!Mark all the written answers in this test first.', open: '!The test is still open. Release results after it closes.', closed: '!This test is not open.', badscore: '!Scores must be numbers from 0 to the maximum. Nothing was saved.', taken: '!That email or matric number is already used.',
};
const field = (label, name, val = '', { type = 'text', hint, area, attrs = '' } = {}) => html`<label class="field"><span>${label}</span>${area ? html`<textarea name="${name}" rows="${area}" ${new Safe(attrs)}>${val}</textarea>` : html`<input type="${type}" name="${name}" value="${val}" ${new Safe(attrs)}>`}${hint && html`<small>${hint}</small>`}</label>`;
const pick = (label, name, opts, val, first) => html`<label class="field"><span>${label}</span><select name="${name}">${first && html`<option value="">${first}</option>`}${opts.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return html`<option value="${v}"${String(v) === String(val ?? '') && html` selected`}>${l}</option>`; })}</select></label>`;
const check = (label, name, on) => html`<label class="check"><input type="checkbox" name="${name}" value="1"${on && html` checked`}> <span>${label}</span></label>`;
const file = (label = 'Attach a file', hint, accept = '.pdf,.jpg,.jpeg,.png,.webp,.mp3,.m4a') => html`<label class="field"><span>${label}</span><input type="file" name="file" accept="${accept}"><small>${hint || `PDF, picture or audio, up to ${cfg.maxUploadMb} MB.`}</small></label>`;
const act = (url, label, { cls = 'link', hidden = {}, ask } = {}) => html`<form method="post" action="${url}"${ask && html` data-ask="${ask}"`}>${Object.entries(hidden).map(([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`)}<button class="${cls}">${label}</button></form>`;
const table = (heads, rows, empty = 'Nothing here yet.') => (rows.length ? html`<div class="scroll"><table><thead><tr>${heads.map((h) => html`<th>${h}</th>`)}</tr></thead><tbody>${rows.map((r) => html`<tr>${r.map((x) => html`<td>${x}</td>`)}</tr>`)}</tbody></table></div>` : html`<p class="empty">${empty}</p>`);
const fold = (label, body, open) => html`<details${open && html` open`}><summary>${label}</summary>${body}</details>`;

function layout(c, name, body, { plain, about } = {}) {
  const u = c.user, s = c.set, n = NOTES[c.note], bad = n && n[0] === '!', on = (h) => (h === '/' ? c.path === '/' : c.path === h || c.path.startsWith(h + '/'));
  const menu = [['/lecturers', 'Lecturers'], ['/courses', 'Courses'], ['/news', 'News']];
  const mine = u && { admin: [['/admin', 'Lecturers'], ['/admin/students', 'Students'], ['/admin/site', 'Site settings'], ['/account', 'Account']], student: [['/my', 'My courses'], ['/account', 'Account']],
    lecturer: u.approved ? [['/manage', 'Overview'], ['/manage/courses', 'Courses'], ['/manage/publications', 'Publications'], ['/manage/supervision', 'Supervision'], ['/manage/news', 'News and talks'], ['/manage/messages', 'Messages'], ['/manage/profile', 'Profile'], ['/account', 'Account']] : [['/account', 'Account']] }[u.role];
  const link = (h, l) => html`<a href="${h}"${(h === '/manage' || h === '/admin' ? c.path === h : on(h)) && html` aria-current="page"`}>${l}</a>`;
  const desc = about || s.intro;
  return html`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name ? name + ' | ' : ''}${s.name}</title><meta name="description" content="${desc}">
<meta property="og:title" content="${name || s.name}"><meta property="og:description" content="${desc}">${plain && html`<meta name="robots" content="noindex">`}
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/style.css"><script src="/app.js" defer></script></head><body><a class="skip" href="#main">Skip to content</a><div class="scene" aria-hidden="true"><i></i><i></i><i></i>${astrolabe}</div>
<header><div class="bar"><a class="brand" href="/">${s.name}</a><button class="menu" aria-expanded="false" aria-controls="nav">Menu</button><nav id="nav">${menu.map(([h, l]) => link(h, l))}${u ? act('/logout', 'Sign out') : html`<a class="btn gold" href="/login">Sign in</a>`}</nav></div>${mine && html`<div class="sub"><nav class="bar" aria-label="Your area">${mine.map(([h, l]) => link(h, l))}</nav></div>`}</header>
<main id="main">${n && html`<p class="note${bad && ' bad'}" role="status">${bad ? n.slice(1) : n}</p>`}${body}</main>
<footer><div class="bar"><span>${s.rights && html`© ${new Date().getFullYear()} ${s.rights}. All rights reserved.`}${s.contact && html`<br>${s.contact}`}</span><span>alkhaleely</span></div></footer></body></html>`.toString();
}
module.exports = { astrolabe, html, lines, Safe, when, date, toLocal, fromLocal, num, list, field, pick, check, file, act, table, fold, layout };

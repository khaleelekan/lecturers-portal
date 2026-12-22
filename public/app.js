const nav = document.getElementById('nav');
document.querySelector('.menu')?.addEventListener('click', (e) => e.currentTarget.setAttribute('aria-expanded', nav.classList.toggle('open')));
document.querySelectorAll('form[data-ask]').forEach((f) => f.addEventListener('submit', (e) => { if (!confirm(f.dataset.ask)) e.preventDefault(); }));
document.querySelectorAll('[data-question]').forEach((f) => { const go = () => f.querySelectorAll('[data-for]').forEach((el) => { el.hidden = el.dataset.for !== f.kind.value; }); f.kind.addEventListener('change', go); go(); });
const test = document.querySelector('[data-test]');
if (test) {
  const clock = document.querySelector('.clock'), show = clock.querySelector('b'), note = clock.querySelector('[data-saved]');
  const end = performance.now() + clock.dataset.left * 1000, wait = new Map(); let busy = false, over = false, warned = false;
  const send = async (extra) => {
    if (busy || over || (!wait.size && !extra)) return; busy = true;
    const now = new Map(wait), body = new URLSearchParams(extra); now.forEach((v, k) => body.set(k, v)); note.textContent = 'Saving';
    try {
      const r = await fetch(test.dataset.test, { method: 'POST', body, redirect: 'manual' });
      if (r.status === 204) { now.forEach((v, k) => { if (wait.get(k) === v) wait.delete(k); }); note.textContent = 'All answers saved'; note.className = ''; }
      else if (r.status === 409) { over = true; location.reload(); } else throw 0;
    } catch { note.textContent = 'Not saved yet. Check your internet.'; note.className = 'off'; }
    busy = false;
  };
  let t; test.addEventListener('input', (e) => { wait.set(e.target.name, e.target.value); clearTimeout(t); t = setTimeout(send, 700); });
  setInterval(() => send(), 5000);
  let last = 0; document.addEventListener('visibilitychange', () => { if (document.hidden && Date.now() - last > 2000) { last = Date.now(); send({ away: '1' }); } });
  const tick = () => {
    const s = Math.max(0, Math.round((end - performance.now()) / 1000)); show.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    clock.classList.toggle('low', s <= 60);
    if (s <= 0 && !over) { over = true; warned = true; test.submit(); }
  }; tick(); setInterval(tick, 1000);
  test.addEventListener('submit', (e) => {
    const names = new Set([...test.elements].map((x) => x.name).filter((n) => n.startsWith('a['))), d = new FormData(test); let blank = 0; names.forEach((n) => { if (!(d.get(n) || '').trim()) blank++; });
    if (!warned && !confirm(blank ? `${blank} questions have no answer. Submit anyway?` : 'Submit your test now? You cannot change it after this.')) e.preventDefault(); else over = true;
  });
}
// The light on a glass panel follows the pointer.
if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) document.querySelector('.people')?.addEventListener('pointermove', (e) => { const a = e.target.closest('a'); if (!a) return; const r = a.getBoundingClientRect(); a.style.setProperty('--x', e.clientX - r.left + 'px'); a.style.setProperty('--y', e.clientY - r.top + 'px'); });

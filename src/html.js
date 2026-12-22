// Tiny template helper. Every value is escaped unless it is already html``.
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const show = (v) => v === null || v === undefined || v === false || v === true ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(show).join('') : esc(v);
const html = (parts, ...vals) => new Safe(parts.reduce((out, p, i) => out + p + (i < vals.length ? show(vals[i]) : ''), ''));
const lines = (text) => new Safe(esc(text || '').replace(/\r?\n/g, '<br>'));
module.exports = { html, lines, Safe };

// Draws an astrolabe, the instrument scholars used to read the sky and tell the time.
const { Safe } = require('./html');
const at = (r, d) => { const a = ((d - 90) * Math.PI) / 180; return [300 + r * Math.cos(a), 300 + r * Math.sin(a)].map((n) => n.toFixed(1)); };
const ticks = (r1, r2, step, skip) => { let p = ''; for (let d = 0; d < 360; d += step) if (!skip || d % skip) p += `M${at(r1, d)}L${at(r2, d)}`; return p; };
const ring = (...rs) => rs.map((r) => `<circle cx="300" cy="300" r="${r}"/>`).join('');
// Letters used as numbers on old Arabic instruments, one for each part of the ring.
const abjad = ['ا', 'ب', 'ج', 'د', 'ه', 'و', 'ز', 'ح', 'ط', 'ي', 'يا', 'يب'];
const letters = abjad.map((l, i) => { const d = i * 30 + 15; return `<text transform="translate(${at(247, d)}) rotate(${d})">${l}</text>`; }).join('');
// Star pointers on the turning plate.
const stars = [[20, 172], [58, 128], [96, 178], [141, 118], [187, 168], [222, 132], [263, 176], [312, 122], [338, 158]].map(([d, r]) => { const [x, y] = at(r, d), [a, b] = at(r - 34, d - 9), [c, e] = at(r - 34, d + 9); return `<path d="M${a} ${b}Q${at(r - 14, d - 1)} ${x} ${y}Q${at(r - 14, d + 1)} ${c} ${e}"/><circle class="star" cx="${x}" cy="${y}" r="3.2"/>`; }).join('');
const svg = `<svg class="astro" viewBox="0 0 600 600" aria-hidden="true" focusable="false"><g class="rim">${ring(292, 272, 226)}<path d="${ticks(272, 282, 2, 10)}"/><path class="bold" d="${ticks(272, 292, 10)}"/><path d="${ticks(226, 272, 30)}"/>${letters}</g>
<g class="plate">${ring(218, 150, 92)}<path d="M82 300A330 330 0 01518 300M94 236A300 300 0 01506 236M118 180A270 270 0 01482 180M300 82V518M82 300H518"/></g><g class="rete"><circle cx="300" cy="244" r="118"/><circle cx="300" cy="244" r="104"/>${stars}</g>
<g class="alidade"><path class="bold" d="M294 24L300 10L306 24V576L300 590L294 576Z"/><path d="M288 92H312M288 508H312"/></g><circle class="hub" cx="300" cy="300" r="11"/></svg>`;
module.exports = new Safe(svg);

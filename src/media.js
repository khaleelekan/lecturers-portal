// Turns links into players and checks uploaded files by their contents.
function safeUrl(v) {
  try { const u = new URL(String(v).trim()); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
}
function videoEmbed(link) {
  const href = safeUrl(link);
  if (!href) return null;
  const u = new URL(href), host = u.hostname.replace(/^(www|m)\./, '');
  let id;
  if (host === 'youtu.be') id = u.pathname.slice(1);
  if (host === 'youtube.com') id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:embed|live|shorts)\/([^/]+)/) || [])[1];
  if (id && /^[\w-]{6,20}$/.test(id)) return { kind: 'frame', src: 'https://www.youtube-nocookie.com/embed/' + id };
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = u.pathname.match(/^\/(?:video\/)?(\d+)(?:\/(\w+))?/);
    const h = u.searchParams.get('h') || (m && m[2]);
    if (m) return { kind: 'frame', src: `https://player.vimeo.com/video/${m[1]}${h && /^\w+$/.test(h) ? '?h=' + h : ''}` };
  }
  if (host === 'drive.google.com') {
    const m = u.pathname.match(/^\/file\/d\/([\w-]+)/);
    if (m) return { kind: 'frame', src: `https://drive.google.com/file/d/${m[1]}/preview` };
  }
  if (/\.(mp4|webm)$/i.test(u.pathname)) return { kind: 'file', src: href };
  return null;
}
function sniff(b) {
  const s = b.subarray(0, 12).toString('latin1');
  if (s.startsWith('%PDF-')) return 'application/pdf';
  if (s.startsWith('ID3') || (b[0] === 0xff && [0xfb, 0xf3, 0xf2, 0xfa].includes(b[1]))) return 'audio/mpeg';
  if (s.slice(4, 8) === 'ftyp') return 'audio/mp4';
  if (s.startsWith('OggS')) return 'audio/ogg';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WAVE') return 'audio/wav';
  if (s.startsWith('\x89PNG')) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'image/webp';
  return '';
}
module.exports = { safeUrl, videoEmbed, sniff };

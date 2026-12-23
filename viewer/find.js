// The text as a person would search it: without accents and capitals, with words cut at the end of a line put together again, and with a way back to where each letter stands.
const ACCENT = /[\u00b4\u02c6-\u02dd`\u00a8\u00b8\u00ad\u200b-\u200d\ufeff]/; // accents standing beside their letters (old TeX), soft hyphens and invisible signs
// `pieces`: [{ text, end }], end = a line ends behind the piece. The result: the text and, for each of its letters, [piece, position, length]
export function fold(pieces) {
  let s = ''; const map = []; const add = (t, i, at, n) => { for (const c of t) { s += c; for (let k = 0; k < c.length; k++) map.push([i, at, n]); } };
  pieces.forEach(({ text, end }, i) => {
    let at = 0;
    for (const ch of text) {
      if (/\s/.test(ch)) { if (s && !s.endsWith(' ')) add(' ', i, at, ch.length); } else if (!ACCENT.test(ch)) add(ch === 'ı' ? 'i' : ch === '‐' || ch === '‑' || ch === '−' || ch === '–' ? '-' : ch.normalize('NFKD').replace(/\p{M}/gu, '').replace(/\s/g, '').toLowerCase(), i, at, ch.length);
      at += ch.length;
    }
    if (end && s && !s.endsWith(' ')) add(' ', i, text.length, 0);
  });
  // "algo- ritmus" at the end of a line is one word
  const ends = new Set(); let line = 0; const re = /[\p{L}]- (?=\p{Ll})/gu; for (let m; (m = re.exec(s));) { const k = m.index + m[0].length - 1; if (map[k][2] === 0) { ends.add(k - 1); ends.add(k); } line++; }
  if (!ends.size) return { s, map }; let t = ''; const back = []; for (let i = 0; i < s.length; i++) if (!ends.has(i)) { t += s[i]; back.push(map[i]); } return { s: t, map: back };
}
// what was typed, as a rule for that text; null when there is too little of it
export function wanted(query) {
  const q = fold([{ text: query }]).s.trim(); if (q.length < 2 && !/[^\x00-\x7f]/.test(query.trim())) return null;
  return q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/-/g, '-?'), 'gu') : null;
}
// all the places: [[piece, from, to], …] for each hit, one part for every piece it runs through
export function places({ s, map }, rule) {
  const out = []; rule.lastIndex = 0;
  for (let m; (m = rule.exec(s));) { if (!m[0]) { rule.lastIndex++; continue; } const parts = []; for (let i = m.index; i < m.index + m[0].length; i++) { const [p, at, n] = map[i], last = parts.at(-1); if (last?.[0] === p) last[2] = Math.max(last[2], at + n); else parts.push([p, at, at + n]); } out.push({ at: m.index, parts: parts.filter(x => x[2] > x[1]) }); }
  return out;
}

// A long PDF without a table of contents of its own: its chapters are the numbered headings written in bigger letters ("2.1 Vlastnosti algoritmu").
const NUMBER = /^\s*[\d.]+\s*$/;
export function chapters(pages, sizes) {
  const lines = [], weight = new Map();
  pages.forEach((items, p) => {
    let l = null; const end = () => { if (l?.text.trim()) lines.push(l); l = null; };
    for (const it of items) { const h = Math.round(Math.hypot(it.transform[2], it.transform[3]) * 2) / 2, y = sizes[p].v.convertToViewportPoint(it.transform[4], it.transform[5])[1]; if (it.str.trim() && l && (Math.abs(y - l.base) > h * (NUMBER.test(l.text) && !NUMBER.test(it.str) ? 1.3 : .6) || Math.abs(h - l.h) > l.h * .1)) end(); // another line, though the file does not say so (a number may stand a little higher than its heading)
      if (it.str.trim()) { weight.set(h, (weight.get(h) || 0) + it.str.length); l ||= { text: '', base: y, h, page: p + 1, y: y - h }; l.h = Math.min(l.h, h); } if (l) { if (NUMBER.test(l.text) && it.str.trim()) l.base = y; l.text += it.str; } if (it.hasEOL) end(); } end();
  });
  const body = [...weight].sort((a, b) => b[1] - a[1])[0]?.[0] || 0, runs = [[]]; let last = [], out = runs[0];
  for (const l of lines) {
    const m = /^\s*(\d{1,2}(?:\.\d{1,2}){0,3})\.?\s+(\p{Lu}.{1,90})$/u.exec(l.text.replace(/\s+/g, ' ')); if (!m || l.h < body * 1.12 || /\.{4}|(\. ){4}/.test(l.text)) continue;
    const n = m[1].split('.').map(Number); let i = 0; while (i < n.length && n[i] === last[i]) i++; if (i === n.length && last.length) continue; // a running head repeats the number
    if (last.length && n[i] < (last[i] ?? 0)) { if (n[0] !== 1 || n.length > 1 && n[1] !== 1) continue; runs.push(out = []); last = []; } // the numbers go up; from the beginning again they go after a page with the contents
    last = n; out.push({ title: m[1] + ' ' + m[2].trim(), depth: n.length - 1, page: l.page, y: Math.max(0, l.y - 8) });
  }
  const spread = r => new Set(r.map(x => x.page)).size, best = runs.sort((a, b) => spread(b) - spread(a))[0]; return best.length >= 4 && spread(best) > 2 ? best : [];
}

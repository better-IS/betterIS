// Where things are on a sheet. The unit is a thousandth of its width, so the same numbers are true at every zoom.
import { tight } from '../letters.js';
export const unit = el => { const b = el.getBoundingClientRect(); return { b, k: b.width / 1000 || 1 }; };
export const spot = (el, x, y) => { const { b, k } = unit(el); return [Math.round((x - b.left) / k * 10) / 10, Math.round((y - b.top) / k * 10) / 10]; };
const own = n => !!n.parentElement?.closest('.own');
export function texts(root) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), out = []; while (w.nextNode()) if (!own(w.currentNode)) out.push(w.currentNode); return out; }

// a selection as places in the text of a sheet: { s, e, q }, or null when there is nothing of it here
export function cut(el, range) {
  let at = 0, s = -1, e = -1, q = ''; const r = document.createRange();
  for (const n of texts(el)) { r.selectNodeContents(n); if (range.compareBoundaryPoints(Range.END_TO_START, r) < 0 && range.compareBoundaryPoints(Range.START_TO_END, r) > 0) { const a = n === range.startContainer ? range.startOffset : 0, b = n === range.endContainer ? range.endOffset : n.length; if (b > a) { if (s < 0) s = at + a; e = at + b; q += n.data.slice(a, b) + (n.nextSibling || n.parentElement.nextElementSibling?.nodeName === 'SPAN' ? '' : ' '); } } at += n.length; }
  return s < 0 || !q.trim() ? null : { s, e, q: q.replace(/\s+/g, ' ').trim().slice(0, 600), raw: raw(el, s, e), pre: raw(el, Math.max(0, s - 40), s) };
}
const raw = (el, s, e) => texts(el).map(n => n.data).join('').slice(s, e);
// the same place again: where it was, else where the same words stand after the same words
export function find(el, m) { const all = texts(el).map(n => n.data).join(''); if (all.slice(m.s, m.e) === m.raw) return [m.s, m.e]; const same = i => { let n = 0; while (n < (m.pre || '').length && all[i - 1 - n] === m.pre[m.pre.length - 1 - n]) n++; return n; }; let best = -1, sure = -1; for (let i = all.indexOf(m.raw); i >= 0; i = all.indexOf(m.raw, i + 1)) { const n = same(i); if (n > sure || n === sure && Math.abs(i - m.s) < Math.abs(best - m.s)) { best = i; sure = n; } } return best < 0 ? null : [best, best + m.raw.length]; }
// one stripe for each line of the text between two places
export function stripes(el, s, e) {
  const { b, k } = unit(el), r = document.createRange(), out = []; let at = 0, colour = null;
  for (const n of texts(el)) { const a = Math.max(0, s - at), z = Math.min(n.length, e - at); at += n.length; if (a >= z || a >= n.length) continue; if (!n.data.slice(a, z).trim() && !out.length) continue; r.setStart(n, a); r.setEnd(n, z); colour ||= n.parentElement;
    for (const whole of r.getClientRects()) { const q = tight(whole, n.parentElement); if (q.width < .5 || !q.height) continue; const l = out.at(-1), up = q.height > q.width * 2 && l && l.b - l.t > l.r - l.l; if (l && !up && Math.abs(q.top + q.height / 2 - (l.t + l.b) / 2) < Math.min(q.height, l.b - l.t) * .6 && q.left - l.r < q.height * 1.2 && q.left > l.l - 2) { l.r = Math.max(l.r, q.right); l.t = Math.min(l.t, q.top); l.b = Math.max(l.b, q.bottom); } else out.push({ l: q.left, r: q.right, t: q.top, b: q.bottom }); } }
  const f = v => Math.round(v / k * 10) / 10; return { rects: out.map(q => [f(q.l - b.left), f(q.t - b.top), f(q.r - q.l), f(q.b - q.t)]), of: colour };
}
export const light = css => { const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)/.exec(css || ''); return m ? (m[1] * .3 + m[2] * .59 + m[3] * .11) / 255 : 0; };

// a line drawn by hand, without the points that say nothing, as a smooth curve
export function thin(p, near) { if (p.length < 3) return p; const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const todo = [[0, p.length - 1]]; while (todo.length) { const [a, b] = todo.pop(); let far = 0, i = 0; for (let j = a + 1; j < b; j++) { const d = off(p[j], p[a], p[b]); if (d > far) { far = d; i = j; } } if (far > near) { keep[i] = 1; todo.push([a, i], [i, b]); } } return p.filter((_, i) => keep[i]); }
const off = ([x, y], [a, b], [c, d]) => { const l = (c - a) ** 2 + (d - b) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0; return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); };
export function curve(p) { if (p.length === 1) return `M${p[0]}l.01 0`; let d = `M${p[0]}`; for (let i = 1; i < p.length - 1; i++) d += `Q${p[i]} ${(p[i][0] + p[i + 1][0]) / 2} ${(p[i][1] + p[i + 1][1]) / 2}`; return d + `L${p.at(-1)}`; }
// is the point on this thing?
export const touches = (x, [a, b], near) => x.pts ? x.pts.some((p, i) => off([a, b], p, x.pts[i + 1] || p) < near + x.w / 2) : (x.r || []).some(([l, t, w, h]) => a > l - near / 2 && a < l + w + near / 2 && b > t - near / 2 && b < t + h + near / 2);

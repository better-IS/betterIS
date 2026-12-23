// One sheet as a table: the letters and numbers of the grid, the cells as they look in Excel, frozen rows and columns that stay in place, and pictures and charts above them.
// Formulas are not counted again: the file keeps the last results. What cannot be shown is written down in `missing`.
import { all, attr, h, kid, kids, num, on, rid, s } from '../pptx/xml.js';
import { chart } from '../pptx/chart.js';
import { outline } from '../pptx/outline.js';
import { tinted } from '../pptx/color.js';
import { general, written } from './format.js';
export const MAX = { rows: 3000, cols: 120, cells: 40000 };
export const letter = c => { let s = ''; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; };
export const place = ref => { const m = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(ref || ''); return m ? [Number(m[2]) - 1, [...m[1].toUpperCase()].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1] : null; };
const area = ref => { const [a, b = a] = (ref || '').split(':'), p = place(a), q = place(b); return p && q ? { r1: p[0], c1: p[1], r2: q[0], c2: q[1] } : null; };
const areas = list => (list || '').split(/\s+/).map(area).filter(Boolean), inside = (list, r, c) => list.some(a => r >= a.r1 && r <= a.r2 && c >= a.c1 && c <= a.c2);
const EMU = 9525; // in a pixel
const pen = document.createElement('canvas').getContext('2d');
const widths = new Map(), wide = (text, font) => { const k = font + '|' + text; if (!widths.has(k)) { if (widths.size > 50000) widths.clear(); pen.font = font; widths.set(k, pen.measureText(text).width); } return widths.get(k); };
const letters = (f, L) => `font:${f.i ? 'italic ' : ''}${f.b ? 700 : 400} ${((f.size || 11) * 4 / 3).toFixed(2)}px/1.2 ${L.family(f)};${f.color ? `color:#${f.color};` : ''}${f.u || f.strike ? `text-decoration:${[f.u && 'underline', f.strike && 'line-through'].filter(Boolean).join(' ')};` : ''}`;

// a text whose parts look different; the reading aid of Japanese (rPh) is left out
export const richText = (si, L) => { const runs = kids(si, 'r'); return runs.length ? { text: runs.map(r => kid(r, 't')?.textContent || '').join(''), runs: runs.map(r => ({ text: kid(r, 't')?.textContent || '', font: L.font(kid(r, 'rPr')) })) } : { text: kid(si, 't')?.textContent || '' }; };

// a chart usually keeps its values beside it; when it does not, they are read from the cells it points to
async function fillChart(doc, sheetOf, strings) {
  for (const ref of [...doc.getElementsByTagName('*')].filter(e => /^(num|str)Ref$/.test(e.localName) && !kid(e, 'numCache') && !kid(e, 'strCache'))) {
    const m = /^(?:'((?:[^']|'')+)'|([^!']+))!([$A-Z\d:]+)$/i.exec(kid(ref, 'f')?.textContent || ''), a = m && area(m[3]), sheet = a && await sheetOf((m[1] || m[2]).replace(/''/g, "'")); if (!sheet) return false;
    const make = (n, to) => to.appendChild(doc.ownerDocument.createElementNS(ref.namespaceURI, n)), cache = make(ref.localName.replace('Ref', 'Cache'), ref), found = new Map(); let n = 0;
    for (const row of kid(sheet, 'sheetData')?.children || []) for (const e of row.children) { const p = place(attr(e, 'r')); if (p && inside([a], ...p)) found.set(p.join(), attr(e, 't') === 's' ? strings[Number(kid(e, 'v')?.textContent)]?.text : attr(e, 't') === 'inlineStr' ? kid(e, 'is')?.textContent : kid(e, 'v')?.textContent); }
    for (let r = a.r1; r <= Math.min(a.r2, a.r1 + 5000); r++) for (let c = a.c1; c <= a.c2 && n < 10000; c++, n++) { const v = found.get(r + ',' + c); if (v) { const p = make('pt', cache); p.setAttribute('idx', n); make('v', p).textContent = v; } }
    make('ptCount', cache).setAttribute('val', n);
  }
  return true;
}

export async function drawSheet({ parts, path, L, strings, loc, y1904, words, sheetOf }) {
  const root = await parts.doc(path); if (!root || root.localName !== 'worksheet') throw new Error('sheet');
  const rels = await parts.relsOf(path), missing = new Set(), fmt = kid(root, 'sheetFormatPr'), view = kid(root, 'sheetViews/sheetView'), grid = on(view, 'showGridLines', true), zeros = on(view, 'showZeros', true);

  // ---- read ----
  const cells = new Map(), rows = new Map(), key = (r, c) => r * 16384 + c; let lastR = -1, lastC = -1, r = -1, cut = false, count = 0;
  for (const row of kid(root, 'sheetData')?.children || []) {
    r = row.hasAttribute('r') ? num(row, 'r') - 1 : r + 1; if (r >= MAX.rows || count > MAX.cells) { cut = true; break; }
    rows.set(r, { h: row.hasAttribute('ht') ? num(row, 'ht') * 4 / 3 : 0, hidden: on(row, 'hidden'), xf: on(row, 'customFormat') ? num(row, 's') : null });
    let c = -1;
    for (const e of row.children) {
      if (e.localName !== 'c') continue; const at = place(attr(e, 'r')); c = at ? at[1] : c + 1; if (c >= MAX.cols) { cut = true; break; }
      const t = attr(e, 't'), v = kid(e, 'v')?.textContent, x = { xf: num(e, 's'), type: 'n', v: null };
      if (t === 's') { const q = strings[Number(v)]; if (q) Object.assign(x, { type: 's', v: q.text, runs: q.runs }); }
      else if (t === 'inlineStr') { const q = richText(kid(e, 'is'), L); Object.assign(x, { type: 's', v: q.text, runs: q.runs }); }
      else if (t === 'str') Object.assign(x, { type: 's', v: v ?? '' });
      else if (t === 'b') Object.assign(x, { type: 'b', v: v === '1' ? words.yes : words.no });
      else if (t === 'e') Object.assign(x, { type: 'e', v: v || '' });
      else if (t === 'd' && v) { const d = Date.parse(v.endsWith('Z') || !v.includes('T') ? v : v + 'Z'); if (Number.isFinite(d)) x.v = d / 864e5 + (y1904 ? 24107 : 25569); }
      else if (v !== undefined && v !== '') { const n = Number(v); if (Number.isFinite(n)) x.v = n; else Object.assign(x, { type: 's', v }); }
      const f = kid(e, 'f'); if (f && !v && t !== 'str' && f.textContent) Object.assign(x, { type: 's', v: '=' + f.textContent }); // never counted by the program that wrote the file: the formula itself says more than an empty cell
      if (x.v === '') x.v = null; const k = L.xf(x.xf), seen = x.v !== null || k.fill || Object.keys(k.border).length;
      cells.set(key(r, c), x); count++; if (seen) { lastR = Math.max(lastR, r); lastC = Math.max(lastC, c); }
    }
  }
  const colDef = []; for (const c of kids(kid(root, 'cols'), 'col')) for (let i = Math.max(0, num(c, 'min') - 1); i < Math.min(num(c, 'max'), MAX.cols); i++) colDef[i] = { w: c.hasAttribute('width') ? Math.round(num(c, 'width') * 7) : 0, hidden: on(c, 'hidden'), xf: c.hasAttribute('style') ? num(c, 'style') : null };
  const defW = fmt?.hasAttribute('defaultColWidth') ? Math.round(num(fmt, 'defaultColWidth') * 7) : num(fmt, 'baseColWidth', 8) * 7 + 8, defH = num(fmt, 'defaultRowHeight', 15) * 4 / 3, zeroH = on(fmt, 'zeroHeight');
  const merges = kids(kid(root, 'mergeCells'), 'mergeCell').map(m => area(attr(m, 'ref'))).filter(a => a && a.r1 <= lastR && a.c1 <= lastC); for (const m of merges) { lastR = Math.max(lastR, Math.min(m.r2, MAX.rows - 1)); lastC = Math.max(lastC, Math.min(m.c2, MAX.cols - 1)); }

  // ---- pictures and charts: they may reach beyond the last cell ----
  const dr = rels[rid(kid(root, 'drawing'), 'id')], drawing = dr && await parts.doc(dr.path), drels = dr ? await parts.relsOf(dr.path) : {}, floats = [];
  for (const a of all(drawing)) {
    const from = kid(a, 'from'), to = kid(a, 'to'), ext = kid(a, 'ext'), pos = kid(a, 'pos'), spot = n => n && { c: Number(kid(n, 'col')?.textContent) || 0, x: (Number(kid(n, 'colOff')?.textContent) || 0) / EMU, r: Number(kid(n, 'row')?.textContent) || 0, y: (Number(kid(n, 'rowOff')?.textContent) || 0) / EMU };
    const f = { from: spot(from) || { c: 0, r: 0, x: num(pos, 'x') / EMU, y: num(pos, 'y') / EMU }, to: spot(to), w: num(ext, 'cx') / EMU, h: num(ext, 'cy') / EMU, what: all(a).find(e => /^(pic|graphicFrame|sp|cxnSp|grpSp|contentPart)$/.test(e.localName)) };
    if (f.from.r >= MAX.rows || f.from.c >= MAX.cols) { cut = true; continue; } if (!f.what) { missing.add('chart'); continue; } floats.push(f);
    lastR = Math.max(lastR, Math.min(MAX.rows - 1, f.to ? f.to.r : f.from.r + Math.ceil((f.from.y + f.h) / defH))); lastC = Math.max(lastC, Math.min(MAX.cols - 1, f.to ? f.to.c : f.from.c + Math.ceil((f.from.x + f.w) / defW)));
  }
  if (lastR < 0 || lastC < 0) return { el: null, missing: [], cut: false };
  // a long text may run over the last column: the sheet goes on under it
  const ends = new Map(); for (const [k, x] of cells) if (x.v !== null) ends.set(Math.floor(k / 16384), k % 16384); const edge = lastC;
  for (const [row, c] of ends) { const x = cells.get(key(row, c)), k = L.xf(x.xf); if (x.type !== 's' || k.wrap || k.turn || k.fill || /right|center/.test(k.h || '') || merges.some(m => inside([m], row, c))) continue; let have = 0, i = c; const need = wide(x.v, `${k.font.b ? 700 : 400} ${(k.font.size || 11) * 4 / 3}px ${L.family(k.font)}`) + 6; while (have < need && i < Math.min(edge + 14, MAX.cols)) have += colDef[i]?.hidden ? (i++, 0) : colDef[i++]?.w || defW; lastC = Math.max(lastC, i - 1); }
  const R = Array.from({ length: lastR + 1 }, (_, i) => i).filter(i => !(rows.get(i)?.hidden ?? zeroH)), C = Array.from({ length: lastC + 1 }, (_, i) => i).filter(i => !colDef[i]?.hidden);

  // ---- tables with a ready-made look ----
  const bands = [];
  for (const tp of kids(kid(root, 'tableParts'), 'tablePart')) {
    const t = await parts.doc(rels[rid(tp, 'id')]?.path), st = kid(t, 'tableStyleInfo'), m = /^TableStyle(Light|Medium|Dark)(\d+)$/.exec(attr(st, 'name') || ''), a = area(attr(t, 'ref')); if (!m || !a) continue;
    const i = (Number(m[2]) - 1) % 7, c = i ? L.theme('accent' + i) : L.theme('dk1'), solid = m[1] !== 'Light' || Number(m[2]) > 7;
    bands.push({ ...a, head: num(t, 'headerRowCount', 1), foot: num(t, 'totalsRowCount'), striped: on(st, 'showRowStripes'), solid, c, soft: '#' + tinted(c, i ? .8 : .85), line: `1px solid #${tinted(c, .4)}` });
  }
  const banded = (r, c) => { const t = bands.find(q => r >= q.r1 && r <= q.r2 && c >= q.c1 && c <= q.c2); if (!t) return null; const n = r - t.r1 - t.head; if (n < 0) return { fill: t.solid ? '#' + t.c : null, font: { b: true, ...(t.solid ? { color: 'FFFFFF' } : {}) }, line: t.line }; return { fill: t.striped && n % 2 === 0 && r <= t.r2 - t.foot ? t.soft : null, font: r > t.r2 - t.foot ? { b: true } : {}, line: t.line }; };

  // ---- rules that colour the cells by their values ----
  const value = (r, c) => cells.get(key(r, c))?.v ?? null, operand = t => { t = (t || '').trim(); if (/^-?[\d.]+(e[+-]?\d+)?$/i.test(t)) return Number(t); const q = /^"(.*)"$/s.exec(t); if (q) return q[1].replace(/""/g, '"'); const p = /^\$[A-Z]+\$\d+$/i.test(t) && place(t); return p ? value(...p) : undefined; };
  const rules = [];
  for (const cf of kids(root, 'conditionalFormatting')) {
    const where = areas(attr(cf, 'sqref')), nums = () => { const l = []; for (const [k, x] of cells) if (typeof x.v === 'number' && inside(where, Math.floor(k / 16384), k % 16384)) l.push(x.v); return l.sort((a, b) => a - b); };
    for (const q of kids(cf, 'cfRule')) {
      const type = attr(q, 'type'), look = q.hasAttribute('dxfId') ? L.rule(num(q, 'dxfId')) : null, op = attr(q, 'operator'), args = kids(q, 'formula').map(f => operand(f.textContent)), text = norm(attr(q, 'text') || ''), scale = kid(q, 'colorScale') || kid(q, 'dataBar'); let fits = null;
      if (type === 'cellIs' && args.every(a => a !== undefined)) { const [a, b] = args.map(x => typeof x === 'string' ? norm(x) : x); fits = v => { if (typeof v === 'string') v = norm(v); if (v === null || typeof v !== typeof a) return op === 'notEqual' && v !== null; return { equal: v === a, notEqual: v !== a, greaterThan: v > a, lessThan: v < a, greaterThanOrEqual: v >= a, lessThanOrEqual: v <= a, between: v >= Math.min(a, b) && v <= Math.max(a, b), notBetween: v < Math.min(a, b) || v > Math.max(a, b) }[op]; }; }
      else if (type === 'containsText') fits = v => v !== null && norm(String(v)).includes(text); else if (type === 'notContainsText') fits = v => !norm(String(v ?? '')).includes(text); else if (type === 'beginsWith') fits = v => norm(String(v ?? '')).startsWith(text); else if (type === 'endsWith') fits = v => norm(String(v ?? '')).endsWith(text);
      else if (type === 'containsBlanks') fits = v => v === null; else if (type === 'notContainsBlanks') fits = v => v !== null;
      else if (type === 'duplicateValues' || type === 'uniqueValues') { const seen = new Map(); for (const [k, x] of cells) if (x.v !== null && inside(where, Math.floor(k / 16384), k % 16384)) seen.set(norm(String(x.v)), (seen.get(norm(String(x.v))) || 0) + 1); fits = v => v !== null && (seen.get(norm(String(v))) > 1) === (type === 'duplicateValues'); }
      else if (type === 'top10') { const l = nums(), low = on(q, 'bottom'), n = Math.max(1, on(q, 'percent') ? Math.floor(l.length * num(q, 'rank', 10) / 100) : num(q, 'rank', 10)), edge = low ? l[Math.min(n, l.length) - 1] : l[Math.max(0, l.length - n)]; fits = v => typeof v === 'number' && (low ? v <= edge : v >= edge); }
      else if (type === 'aboveAverage' && !q.hasAttribute('stdDev')) { const l = nums(), avg = l.reduce((a, b) => a + b, 0) / l.length, up = on(q, 'aboveAverage', true), eq = on(q, 'equalAverage'); fits = v => typeof v === 'number' && (up ? v > avg : v < avg) || eq && v === avg; }
      else if (scale) {
        const l = nums(), stops = kids(scale, 'cfvo').map(o => { const t = attr(o, 'type'), n = Number(attr(o, 'val')); return t === 'num' ? n : t === 'percent' ? l[0] + (l.at(-1) - l[0]) * n / 100 : t === 'percentile' ? l[Math.round((l.length - 1) * n / 100)] : t === 'max' ? l.at(-1) : t === 'min' ? l[0] : NaN; }), cols = kids(scale, 'color').map(c => L.color(c) || 'FFFFFF');
        if (l.length && stops.every(Number.isFinite)) { const bar = scale.localName === 'dataBar'; rules.push({ where, rank: num(q, 'priority'), of: v => { if (typeof v !== 'number') return null; if (bar) { const lo = Math.min(0, stops[0]), k = Math.max(0, Math.min(1, (v - lo) / (stops[1] - lo || 1))) * 100; return { fill: `linear-gradient(90deg,#${tinted(cols[0], .35)} ${k}%,transparent ${k}%)` }; } let i = stops.findIndex((p, j) => j && v <= p); if (i < 0) i = stops.length - 1; const k = Math.max(0, Math.min(1, (v - stops[i - 1]) / (stops[i] - stops[i - 1] || 1))); return { fill: '#' + [0, 2, 4].map(j => Math.round(parseInt(cols[i - 1].slice(j, j + 2), 16) * (1 - k) + parseInt(cols[i].slice(j, j + 2), 16) * k).toString(16).padStart(2, '0')).join('') }; } }); continue; }
      }
      if (fits && look) rules.push({ where, rank: num(q, 'priority'), stop: on(q, 'stopIfTrue'), of: v => fits(v) ? look : null }); else missing.add('rules');
    }
  }
  rules.sort((a, b) => a.rank - b.rank);

  // ---- how each cell looks and what it says ----
  const styleOf = (r, c) => { const x = cells.get(key(r, c)); return x ? L.xf(x.xf) : rows.get(r)?.xf != null ? L.xf(rows.get(r).xf) : colDef[c]?.xf != null ? L.xf(colDef[c].xf) : L.base; }, known = new Map();
  const lookOf = (r, c) => {
    const k = key(r, c); if (known.has(k)) return known.get(k);
    const b = styleOf(r, c), o = { ...b, font: b.font }, t = bands.length ? banded(r, c) : null;
    if (t) { o.fill ||= t.fill; o.font = { ...o.font, ...t.font }; if (!Object.keys(o.border).length) o.border = { t: { w: 1, css: t.line }, b: { w: 1, css: t.line } }; }
    for (const q of rules) if (inside(q.where, r, c)) { const w = q.of(value(r, c)); if (!w) continue; o.fill = w.fill || o.fill; if (w.font) o.font = { ...o.font, ...w.font }; if (w.border) o.border = { ...o.border, ...w.border }; if (q.stop) break; }
    known.set(k, o); return o;
  };
  const W = C.map(c => colDef[c]?.w || defW), colAt = new Map(C.map((c, i) => [c, i])), rowAt = new Map(R.map((r, i) => [r, i])), covered = new Set(), spans = new Map();
  for (const m of merges) { const cs = C.filter(c => c >= m.c1 && c <= m.c2), rs = R.filter(r => r >= m.r1 && r <= m.r2); if (!cs.length || !rs.length) continue; for (const r of rs) for (const c of cs) covered.add(key(r, c)); covered.delete(key(rs[0], cs[0])); spans.set(key(rs[0], cs[0]), { m, cs: cs.length, rs: rs.length }); }
  // numbers must be readable whole: a column is made wider when the font here is wider than in Excel; a long number without a format loses decimals instead
  const says = new Map();
  for (const [k, x] of cells) {
    const r = Math.floor(k / 16384), c = k % 16384, i = colAt.get(c); if (x.v === null || i === undefined || !rowAt.has(r)) continue;
    const L1 = lookOf(r, c); let q = { text: String(x.v), color: null };
    if (x.type === 'n' || x.type === 's') q = written(x.v, L1.code, loc, { y1904 }); if (x.type === 'n' && !x.v && !zeros) q = { text: '' };
    if (q.text === null) q = { text: general(x.v, loc) };
    if (x.type === 'n' && !spans.has(k) && !L1.wrap && !L1.turn) {
      const f = `${L1.font.b ? 700 : 400} ${(L1.font.size || 11) * 4 / 3}px ${L.family(L1.font)}`; let w = wide(q.text, f);
      if (q.general && w > W[i] - 5) { q = written(x.v, L1.code, loc, { y1904, room: Math.floor((W[i] - 5) / (w / q.text.length)) }); w = wide(q.text, f); }
      if (w > W[i] - 5) W[i] = Math.min(260, Math.ceil(w) + 6);
    }
    if (x.type === 's' && !spans.has(k) && !L1.wrap && !L1.turn && q.text.length < 60) { // the same for a text that would just fit in Excel and has no free cell beside it
      const w = wide(q.text, `${L1.font.b ? 700 : 400} ${(L1.font.size || 11) * 4 / 3}px ${L.family(L1.font)}`) + 6, next = C[i + 1]; if (w > W[i] && w * .88 <= W[i] && next !== undefined && (value(r, next) !== null || L1.h === 'center' || L1.h === 'right')) W[i] = Math.ceil(w);
    }
    says.set(k, q);
  }
  const H = R.map(r => rows.get(r)?.h || defH), X = [0], Y = [0]; W.forEach(w => X.push(X.at(-1) + w)); H.forEach(q => Y.push(Y.at(-1) + q));

  // ---- frozen panes ----
  const pane = kid(view, 'pane'), frozen = /^frozen/.test(attr(pane, 'state') || ''), top = place(attr(view, 'topLeftCell')) || [0, 0], fr = frozen ? R.filter(r => r < top[0] + num(pane, 'ySplit')).length : 0, fc = frozen ? C.filter(c => c < top[1] + num(pane, 'xSplit')).length : 0;

  // ---- notes and links ----
  const cr = Object.values(rels).find(x => x.type === 'comments'), notes = new Map(kids(cr && kid(await parts.doc(cr.path), 'commentList'), 'comment').map(c => [attr(c, 'ref'), richText(kid(c, 'text'), L).text.trim()]));
  const links = new Map(); for (const l of kids(kid(root, 'hyperlinks'), 'hyperlink')) { const to = rels[rid(l, 'id')], a = area(attr(l, 'ref')); if (a && to?.out && /^(https?:|mailto:)/i.test(to.path)) links.set(key(a.r1, a.c1), to.path); }

  // ---- the table ----
  const NUMS = Math.max(34, String(lastR + 1).length * 8 + 14), line = (a, b) => !a ? b : !b ? a : b.w > a.w ? b : a, empty = (r, c) => value(r, c) === null && !covered.has(key(r, c)) && !spans.has(key(r, c));
  const cell = (r, i, first, stop) => { // `stop`: a text may not reach over the edge of the frozen columns
    const c = C[i], k = key(r, c), x = cells.get(k), q = says.get(k), o = lookOf(r, c), sp = spans.get(k), td = document.createElement('td'), f = o.font; let cs = sp?.cs || 1, over = false;
    const link = links.get(k), side = o.h === 'centerContinuous' ? 'center' : { left: 'left', right: 'right', center: 'center', justify: 'justify', distributed: 'center', fill: 'left' }[o.h] || (x?.type === 'n' ? 'right' : x?.type === 'b' || x?.type === 'e' ? 'center' : 'left');
    if (q?.text && x.type !== 'n' && !sp && !o.wrap && !o.turn) { // a long text runs over the empty cells beside it
      const need = wide(q.text.replace(/\n/g, ' '), `${f.b ? 700 : 400} ${(f.size || 11) * 4 / 3}px ${L.family(f)}`) + 6 + o.indent * 9; let have = W[i], j = i;
      if (side === 'left') { const same = t => { const y = lookOf(r, C[t]); return !y.fill && !Object.keys(y.border).length && !o.fill; }; while (have < need && j + 1 < stop && empty(r, C[j + 1]) && same(j + 1)) have += W[++j]; cs = j - i + 1; over = have < need && (j + 1 >= C.length || j + 1 < stop && empty(r, C[j + 1])); }
      else over = have < need && (side === 'right' ? i === 0 || empty(r, C[i - 1]) : (i === 0 || empty(r, C[i - 1])) && (i + 1 >= C.length || empty(r, C[i + 1])));
    }
    if (cs > 1) td.colSpan = cs; if (sp?.rs > 1) td.rowSpan = sp.rs;
    const R2 = sp ? Math.min(sp.m.r2, lastR) : r, C2 = sp ? Math.min(sp.m.c2, lastC) : C[i + cs - 1], below = R[rowAt.get(R2) + 1] ?? R2 + 1, beside = C[colAt.get(C2) + 1] ?? C2 + 1, right = line(lookOf(r, C2).border.r, beside <= lastC ? lookOf(r, beside).border.l : null), bottom = line(lookOf(R2, c).border.b, below <= lastR ? lookOf(below, c).border.t : null), thin = grid && !o.fill ? '1px solid #e2dfe8' : `1px solid ${/^#/.test(o.fill || '') ? o.fill : 'transparent'}`;
    let css = `border-right:${right?.css || thin};border-bottom:${bottom?.css || thin};`; if (r === R[0] && o.border.t) css += `border-top:${o.border.t.css};`; if (!i && o.border.l) css += `border-left:${o.border.l.css};`;
    if (o.fill) css += `background:${o.fill};`; if (i < fc) { css += `left:${NUMS + X[i]}px;`; td.className = 'hold'; }
    if (q?.text) {
      css += letters(q.color ? { ...f, color: q.color } : f, L) + `text-align:${side};vertical-align:${{ top: 'top', center: 'middle', justify: 'top', distributed: 'middle' }[o.v] || 'bottom'};${o.wrap ? 'white-space:pre-wrap;overflow-wrap:anywhere;' : ''}${over || o.turn && o.turn % 90 && o.turn !== 255 ? 'overflow:visible;' : ''}${o.indent ? `padding-${side === 'right' ? 'right' : 'left'}:${2 + o.indent * 9}px;` : ''}`;
      let inner = x.runs && q.text === x.v ? x.runs.map(n => h('span', letters({ ...f, ...n.font }, L) + (n.font.base ? `vertical-align:${n.font.base === 'superscript' ? 'super' : 'sub'};font-size:75%;line-height:0;` : ''), n.text)) : [o.wrap ? q.text : q.text.replace(/\n/g, ' ')];
      if (link) { const a = h('a', 'color:inherit', inner); a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer'; inner = [a]; }
      if (o.turn) inner = [h('span', o.turn === 255 ? 'writing-mode:vertical-rl;text-orientation:upright' : o.turn === 90 ? 'writing-mode:vertical-rl;rotate:180deg' : o.turn === 180 ? 'writing-mode:vertical-rl' : `display:inline-block;transform-origin:0 100%;rotate:${o.turn > 90 ? o.turn - 90 : -o.turn}deg`, inner)];
      td.append(...inner);
    }
    const note = notes.size && notes.get(letter(c) + (r + 1)); if (note) { td.title = note; td.classList.add('noted'); }
    td.style.cssText = css; return [td, cs];
  };
  const line1 = (r, first) => {
    const tr = document.createElement('tr'), th = document.createElement('th'); tr.style.height = H[rowAt.get(r)] + 'px'; th.textContent = r + 1; th.className = 'hold'; th.style.left = 0; tr.append(th);
    for (let i = 0; i < C.length;) { if (covered.has(key(r, C[i]))) { i++; continue; } const [td, n] = cell(r, i, first, i < fc ? fc : C.length); tr.append(td); i += spans.has(key(r, C[i])) ? 1 : n; }
    return tr;
  };
  const table = document.createElement('table'), head = table.createTHead(), body = document.createElement('tbody'), abc = document.createElement('tr'), corner = document.createElement('th'); corner.className = 'hold'; corner.style.left = 0;
  table.style.width = NUMS + X.at(-1) + 'px'; table.append(h('colgroup', '', h('col', `width:${NUMS}px`), W.map(w => h('col', `width:${w}px`)))); table.prepend(table.lastChild);
  abc.append(corner, ...C.map((c, i) => { const th = document.createElement('th'); th.textContent = letter(c); if (i < fc) { th.className = 'hold'; th.style.left = NUMS + X[i] + 'px'; } return th; })); head.append(abc);
  R.forEach((r, i) => (i < fr ? head : body).append(line1(r, i === 0))); table.append(body);
  const el = h('div', '', table); el.className = 'grid'; el.dataset.held = fr ? Y[fr] + 24 : 0; el.dataset.side = fc ? X[fc] + NUMS : 0;

  // ---- what floats above the cells ----
  const at = (axis, map, n, off) => { let i = map.get(n); if (i === undefined) { i = [...map.keys()].filter(q => q < n).length; off = 0; } return axis[i] + off; }, nameOf = e => attr([...e.children].map(c => kid(c, 'cNvPr')).find(Boolean), 'descr') || '';
  for (const f of floats) {
    const x = at(X, colAt, f.from.c, f.from.x), y = at(Y, rowAt, f.from.r, f.from.y), w = f.to ? at(X, colAt, f.to.c, f.to.x) - x : f.w, q = f.to ? at(Y, rowAt, f.to.r, f.to.y) - y : f.h, e = f.what; if (w < 1 || q < 1) continue;
    const box = h('div', `left:${NUMS + x}px;top:${24 + y}px;width:${w}px;height:${q}px`); box.className = 'float';
    if (e.localName === 'pic') { const blip = kid(e, 'blipFill/blip'), src = drels[rid(blip)], href = src && !src.out && await parts.picture(src.path); if (!href) { missing.add(/\.(emf|wmf)$/i.test(src?.path || '') ? 'emf' : 'picture'); continue; } const sr = kid(e, 'blipFill/srcRect'), [l, t, r1, b] = ['l', 't', 'r', 'b'].map(k => num(sr, k) / 1e5), kw = 1 / Math.max(.01, 1 - l - r1), kh = 1 / Math.max(.01, 1 - t - b), img = h('img', `position:absolute;left:${-l * kw * 100}%;top:${-t * kh * 100}%;width:${kw * 100}%;height:${kh * 100}%`); img.src = href; img.alt = nameOf(e); box.append(img); }
    else if (e.localName === 'graphicFrame') { const ch = kid(e, 'graphic/graphicData/chart'), c = drels[rid(ch, 'id')], doc = c && await parts.doc(c.path), g = doc && await fillChart(doc, sheetOf, strings) && chart(doc, w * .75, q * .75, { color: Object.assign((n, own) => L.pal.color(n, own), { look: L.pal.look }) }); if (!g) { missing.add('chart'); continue; } box.classList.add('plot'); box.append(s('svg', { viewBox: `0 0 ${w * .75} ${q * .75}`, width: '100%', height: '100%' }, g)); }
    else if (e.localName === 'sp' || e.localName === 'cxnSp') {
      const st = kid(e, 'style'), o = outline(e, w, q, L.pal, EMU); if (o.odd) missing.add('shape'); box.append(o.svg);
      const tx = kid(e, 'txBody'); if (tx?.textContent.trim()) { const fc1 = L.pal.color(kid(st, 'fontRef')), an = attr(kid(tx, 'bodyPr'), 'anchor'); box.append(h('div', `position:absolute;inset:4px 8px;display:flex;flex-direction:column;overflow:hidden;justify-content:${{ ctr: 'center', b: 'flex-end' }[an] || 'flex-start'};color:#${fc1?.hex || '000000'}`, kids(tx, 'p').map(p => h('div', `min-height:1.2em;white-space:pre-wrap;text-align:${{ ctr: 'center', r: 'right' }[attr(kid(p, 'pPr'), 'algn')] || 'left'};font:14.67px/1.2 ${L.family({})}`, kids(p, 'r').map(n => { const rp = kid(n, 'rPr'), c = L.pal.color(kid(rp, 'solidFill')); return h('span', `${on(rp, 'b') ? 'font-weight:700;' : ''}${on(rp, 'i') ? 'font-style:italic;' : ''}${rp?.hasAttribute('sz') ? `font-size:${num(rp, 'sz') / 75}px;` : ''}${c ? `color:#${c.hex};` : ''}`, kid(n, 't')?.textContent || ''); }))))); }
    } else { missing.add('shape'); continue; }
    el.append(box);
  }
  return { el, missing: [...missing], cut };
}
const norm = t => t.toLowerCase();

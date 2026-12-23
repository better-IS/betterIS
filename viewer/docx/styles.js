// The looks of a Word document: styles built on one another, lists and their numbers, and how it all turns into CSS. Sizes are points.
import { all, kid, kids } from '../pptx/xml.js';
import { counted, face, WING } from '../pptx/text.js';
export const at = (n, name) => { if (!n) return null; const v = n.getAttribute('w:' + name); if (v !== null) return v; for (const a of n.attributes) if (a.localName === name) return a.value; return null; };
export const val = (n, path) => at(path ? kid(n, path) : n, 'val');
export const is = (n, path) => { const e = kid(n, path); return e ? !/^(0|false|off|none)$/.test(at(e, 'val') || '') : undefined; };
export const tw = (n, name) => { const v = at(n, name); if (v === null) return undefined; const m = /^(-?[\d.]+)(pt|cm|mm|in|pi)?$/.exec(v); return m ? Number(m[1]) * ({ pt: 1, cm: 72 / 2.54, mm: 7.2 / 2.54, in: 72, pi: 12 }[m[2]] || 1 / 20) : undefined; };
const HIGH = { __proto__: null, yellow: 'ffff00', green: '00ff00', cyan: '00ffff', magenta: 'ff00ff', blue: '0000ff', red: 'ff0000', darkBlue: '000080', darkCyan: '008080', darkGreen: '008000', darkMagenta: '800080', darkRed: '800000', darkYellow: '808000', darkGray: '808080', lightGray: 'c0c0c0', black: '000000', white: 'ffffff' };
const LINES = { __proto__: null, double: 'double', dotted: 'dotted', dashed: 'dashed', dashSmallGap: 'dashed', dotDash: 'dashed', dotDotDash: 'dashed', triple: 'double', thinThickSmallGap: 'double', thickThinSmallGap: 'double', inset: 'inset', outset: 'outset' };
const hex = v => /^[0-9a-f]{6}$/i.test(v || '') ? v : null, put = (o, k, v) => { if (v !== undefined && v !== null) o[k] = v; };
export const shade = n => { const s = kid(n, 'shd'); if (!s) return undefined; const f = hex(at(s, 'fill')), v = at(s, 'val'); return v === 'solid' ? hex(at(s, 'color')) || '000000' : f || null; };
export const border = e => { const v = at(e, 'val'); if (!e || !v) return undefined; if (v === 'nil' || v === 'none') return 'none'; const w = Math.max(.5, (Number(at(e, 'sz')) || 4) / 8), l = LINES[v] || 'solid'; return `${l === 'double' ? Math.max(2.25, w * 3) : w}pt ${l} #${hex(at(e, 'color')) || '000000'}`; };
export const borders = n => { const o = {}; for (const e of all(n)) { const b = border(e), k = { start: 'left', end: 'right' }[e.localName] || e.localName; if (b) o[k] = b; } return o; };

export function looks(root, theme, numbering) {
  const fonts = { major: '', minor: '' }; for (const k of ['major', 'minor']) fonts[k] = kid(theme, `themeElements/fontScheme/${k}Font/latin`)?.getAttribute('typeface') || '';
  const run = n => { const o = {}; if (!n) return o;
    for (const [k, name] of [['b', 'b'], ['i', 'i'], ['caps', 'caps'], ['small', 'smallCaps'], ['strike', 'strike'], ['strike', 'dstrike'], ['hide', 'vanish'], ['webHide', 'webHidden']]) put(o, k, is(n, name));
    const u = val(n, 'u'); if (u) o.u = u; const c = val(n, 'color'); if (c) o.color = hex(c); const sz = Number(val(n, 'sz')); if (sz) o.sz = sz / 2;
    const f = kid(n, 'rFonts'); if (f) { const t = at(f, 'asciiTheme') || at(f, 'hAnsiTheme'); put(o, 'font', (t ? fonts[/^major/.test(t) ? 'major' : 'minor'] : '') || at(f, 'ascii') || at(f, 'hAnsi')); }
    const h = val(n, 'highlight'); if (h) o.mark = HIGH[h] || null; put(o, 'shade', shade(n)); const v = val(n, 'vertAlign'); if (v) o.base = v; put(o, 'gap', tw(kid(n, 'spacing'), 'val')); const p = Number(val(n, 'position')); if (p) o.lift = p / 2; const b = border(kid(n, 'bdr')); if (b) o.box = b;
    return o; };
  const par = n => { const o = {}; if (!n) return o;
    put(o, 'jc', val(n, 'jc')); const d = kid(n, 'ind'); if (d) { put(o, 'left', tw(d, 'left') ?? tw(d, 'start')); put(o, 'right', tw(d, 'right') ?? tw(d, 'end')); const h = tw(d, 'hanging'), f = tw(d, 'firstLine'); if (h !== undefined) o.first = -h; else put(o, 'first', f); }
    const s = kid(n, 'spacing'); if (s) { put(o, 'before', /^(1|true|on)$/.test(at(s, 'beforeAutospacing')) ? 14 : tw(s, 'before')); put(o, 'after', /^(1|true|on)$/.test(at(s, 'afterAutospacing')) ? 14 : tw(s, 'after')); const l = Number(at(s, 'line')); if (l) o.line = { v: l, rule: at(s, 'lineRule') || 'auto' }; }
    for (const [k, name] of [['same', 'contextualSpacing'], ['keep', 'keepNext'], ['page', 'pageBreakBefore'], ['bidi', 'bidi']]) put(o, k, is(n, name)); put(o, 'shade', shade(n));
    const b = kid(n, 'pBdr'); if (b) o.borders = borders(b); const t = kids(kid(n, 'tabs'), 'tab'); if (t.length) o.tabs = t.map(x => ({ at: tw(x, 'pos'), kind: at(x, 'val'), lead: at(x, 'leader') }));
    const q = kid(n, 'numPr'); if (q) { o.num = {}; put(o.num, 'id', val(q, 'numId')); put(o.num, 'lvl', val(q, 'ilvl')); } return o; };
  const join = (a, b) => { const o = { ...a, ...b }; if (a.num && b.num) o.num = { ...a.num, ...b.num }; if (a.tabs && b.tabs) o.tabs = [...a.tabs.filter(t => !b.tabs.some(x => x.at === t.at)), ...b.tabs]; if (a.borders && b.borders) o.borders = { ...a.borders, ...b.borders }; return o; };

  // ---- styles ----
  const byId = new Map(), usual = {}; for (const s of kids(root, 'style')) { byId.set(at(s, 'styleId'), s); if (/^(1|true|on)$/.test(at(s, 'default') || '')) usual[at(s, 'type')] ??= at(s, 'styleId'); }
  const chain = id => { const l = []; for (let s = byId.get(id); s && !l.includes(s); s = byId.get(val(s, 'basedOn'))) l.unshift(s); return l; }, made = new Map();
  const style = id => { if (!made.has(id)) { const l = chain(id); made.set(id, { p: l.reduce((o, s) => join(o, par(kid(s, 'pPr'))), {}), r: l.reduce((o, s) => ({ ...o, ...run(kid(s, 'rPr')) }), {}), name: val(l.at(-1), 'name') || '' }); } return made.get(id); };
  const base = { p: par(kid(root, 'docDefaults/pPrDefault/pPr')), r: { sz: 10, font: 'Times New Roman', ...run(kid(root, 'docDefaults/rPrDefault/rPr')) } };
  const tables = new Map(), table = id => { // a table style: for the whole table and for its parts (first row, bands…)
    if (!tables.has(id)) { const o = {}; for (const s of chain(id)) for (const [k, n] of [['all', s], ...kids(s, 'tblStylePr').map(x => [at(x, 'type'), x])]) { const w = o[k] ||= { p: {}, r: {}, borders: {}, cell: {}, tbl: {}, rows: 1 }; w.p = join(w.p, par(kid(n, 'pPr'))); Object.assign(w.r, run(kid(n, 'rPr'))); Object.assign(w.borders, borders(kid(n, 'tblPr/tblBorders'))); const c = kid(n, 'tcPr'); Object.assign(w.cell, borders(kid(c, 'tcBorders'))); const f = shade(c); if (f !== undefined) w.shade = f; const m = kid(n, 'tblPr/tblCellMar'); if (m) w.mar = m; const b = Number(val(n, 'tblPr/tblStyleRowBandSize')); if (b) w.rows = b; } tables.set(id, o); }
    return tables.get(id); };

  // ---- lists ----
  const abs = new Map(kids(numbering, 'abstractNum').map(a => [at(a, 'abstractNumId'), a])), nums = new Map(kids(numbering, 'num').map(n => [at(n, 'numId'), n])), counts = new Map(), started = new Set();
  const level = (id, lvl) => {
    const n = nums.get(id); if (!n) return null; let a = abs.get(val(n, 'abstractNumId')); const link = val(a, 'numStyleLink'); if (link) { const other = val(byId.get(link), 'pPr/numPr/numId') || at(kid(byId.get(link), 'pPr/numPr/numId'), 'val'); a = abs.get(val(nums.get(other), 'abstractNumId')) || a; }
    const over = kids(n, 'lvlOverride').find(o => at(o, 'ilvl') === String(lvl)), l = kid(over, 'lvl') || kids(a, 'lvl').find(x => at(x, 'ilvl') === String(lvl)); if (!l) return null;
    return { a, l, start: Number(val(l, 'start') ?? 1), again: val(over, 'startOverride'), fmt: val(l, 'numFmt') || 'decimal', text: val(l, 'lvlText') ?? '', p: par(kid(l, 'pPr')), r: run(kid(l, 'rPr')), after: val(l, 'suff') || 'tab', legal: is(l, 'isLgl'), jc: val(l, 'lvlJc') };
  };
  const write = (n, f) => f === 'none' ? '' : f === 'decimalZero' ? String(n).padStart(2, '0') : f === 'ordinal' ? n + '.' : counted(n, { lowerLetter: 'alphaLc', upperLetter: 'alphaUc', lowerRoman: 'romanLc', upperRoman: 'romanUc' }[f] || 'arabic');
  const next = (id, lvl) => { // the number of the next paragraph of a list
    const q = level(id, lvl); if (!q) return null; const c = counts.get(q.a) || []; counts.set(q.a, c); const mark = id + '/' + lvl;
    if (q.again !== null && !started.has(mark)) { started.add(mark); c[lvl] = Number(q.again); } else c[lvl] = c[lvl] === undefined ? q.start : c[lvl] + 1; c.length = lvl + 1; for (let i = 0; i < lvl; i++) c[i] ??= level(id, i)?.start ?? 1;
    if (q.fmt === 'bullet') { const sign = /[\uf000-\uf0ff]/.test(q.text) || /wingdings|symbol/i.test(q.r.font || '') ? WING[q.text] || WING[String.fromCharCode(q.text.charCodeAt(0) & 0xff)] || '•' : q.text === 'o' && /courier/i.test(q.r.font || '') ? '○' : q.text; return { ...q, sign, r: { ...q.r, font: undefined } }; }
    return { ...q, sign: q.text.replace(/%(\d)/g, (_, k) => write(c[k - 1] ?? 1, q.legal ? 'decimal' : level(id, k - 1)?.fmt || 'decimal')) };
  };

  // ---- CSS ----
  const tall = f => /calibri|carlito/i.test(f || '') ? 1.22 : /cambria/i.test(f || '') ? 1.17 : /segoe|tahoma|verdana|aptos/i.test(f || '') ? 1.25 : 1.15;
  const css = r => { const size = r.sz || 10, deco = [r.u && r.u !== 'none' && 'underline', r.strike && 'line-through'].filter(Boolean).join(' ');
    return `font-family:${face(r.font, fonts)};font-size:${size}pt;font-weight:${r.b ? 700 : 400};font-style:${r.i ? 'italic' : 'normal'};color:${r.color ? '#' + r.color : 'inherit'};${deco ? `text-decoration:${deco}${/^(double|dotted|dash|wave)/.test(r.u || '') ? ' ' + { do: r.u === 'double' ? 'double' : 'dotted', da: 'dashed', wa: 'wavy' }[r.u.slice(0, 2)] : ''};` : ''}${r.caps ? 'text-transform:uppercase;' : r.small ? 'font-variant-caps:small-caps;' : ''}${r.mark || r.shade ? `background:#${r.mark || r.shade};` : ''}${r.gap ? `letter-spacing:${r.gap}pt;` : ''}${r.lift ? `vertical-align:${r.lift}pt;` : ''}${r.box && r.box !== 'none' ? `border:${r.box};` : ''}`; };
  const lineOf = (l, r) => { const k = tall(r.font); return !l || l.rule === 'auto' ? `${((l?.v || 240) / 240 * k).toFixed(3)}` : l.rule === 'exact' ? l.v / 20 + 'pt' : `max(${l.v / 20}pt,${k}em)`; };
  return { run, par, join, style, usual, base, table, next, css, lineOf, fonts };
}

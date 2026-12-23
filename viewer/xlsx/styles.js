// The looks of the cells: fonts, fills, borders, alignment and number formats, as the workbook numbers them.
import { attr, kid, kids, num, on } from '../pptx/xml.js';
import { palette, tinted } from '../pptx/color.js';
import { face } from '../pptx/text.js';
import { builtin } from './format.js';
const OLD = '000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333'.split(' '); // the numbered palette, from 8 on (0 to 7 are the same as 8 to 15)
const THEME = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
const PATTERN = { mediumGray: .5, darkGray: .75, lightGray: .25, gray125: .125, gray0625: .0625 };
const LINE = { __proto__: null, thin: [1, 'solid'], hair: [1, 'dotted'], dotted: [1, 'dotted'], dashed: [1, 'dashed'], dashDot: [1, 'dashed'], dashDotDot: [1, 'dashed'], medium: [2, 'solid'], mediumDashed: [2, 'dashed'], mediumDashDot: [2, 'dashed'], mediumDashDotDot: [2, 'dashed'], slantDashDot: [2, 'dashed'], thick: [3, 'solid'], double: [3, 'double'] };
const mix = (a, b, k) => [0, 2, 4].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * k + parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('');

export function looks(root, theme, loc) {
  const pal = palette(theme), own = kids(kid(root || theme, 'colors/indexedColors'), 'rgbColor').map(c => (attr(c, 'rgb') || '').slice(-6));
  const color = (c, auto = null) => { // a colour element of Excel as six digits
    if (!c) return null; let hex = null;
    if (c.hasAttribute('rgb')) hex = attr(c, 'rgb').slice(-6); else if (c.hasAttribute('theme')) hex = pal.look(THEME[num(c, 'theme')]);
    else if (c.hasAttribute('indexed')) { const i = num(c, 'indexed'); hex = own[i] || (i > 63 ? (i === 65 ? 'FFFFFF' : '000000') : OLD[i < 8 ? i : i - 8]); } else return auto;
    return /^[0-9a-f]{6}$/i.test(hex || '') ? tinted(hex, num(c, 'tint')) : auto;
  };
  const flag = (n, k) => { const e = kid(n, k); return e ? on(e, 'val', true) : undefined; }, fonts = { major: attr(kid(theme, 'themeElements/fontScheme/majorFont/latin'), 'typeface') || '', minor: attr(kid(theme, 'themeElements/fontScheme/minorFont/latin'), 'typeface') || '' };
  const font = n => { if (!n) return {}; const f = { b: flag(n, 'b'), i: flag(n, 'i'), strike: flag(n, 'strike'), u: kid(n, 'u') ? attr(kid(n, 'u'), 'val') !== 'none' : undefined, size: num(kid(n, 'sz'), 'val') || undefined, color: color(kid(n, 'color')) || undefined, face: attr(kid(n, 'name') || kid(n, 'rFont'), 'val') || undefined, base: attr(kid(n, 'vertAlign'), 'val') || undefined }; for (const k in f) if (f[k] === undefined) delete f[k]; return f; };
  const fill = (n, inRule) => { // the background as CSS; in a rule the colour of a plain fill is the other one
    const p = kid(n, 'patternFill'), g = kid(n, 'gradientFill');
    if (g) { const stops = kids(g, 'stop').map(q => `#${color(kid(q, 'color')) || 'FFFFFF'} ${num(q, 'position') * 100}%`); return stops.length < 2 ? null : attr(g, 'type') === 'path' ? `radial-gradient(${stops.join(',')})` : `linear-gradient(${num(g, 'degree') + 90}deg,${stops.join(',')})`; }
    const type = attr(p, 'patternType') || (inRule ? 'solid' : 'none'); if (!p || type === 'none') return null;
    const fg = color(kid(p, 'fgColor')), bg = color(kid(p, 'bgColor'));
    if (type === 'solid') { const c = inRule ? bg || fg : fg; return c ? '#' + c : null; }
    return '#' + mix(fg || '000000', bg || 'FFFFFF', PATTERN[type] || .3);
  };
  const border = n => { const o = {}; for (const [k, name] of [['l', 'left'], ['r', 'right'], ['t', 'top'], ['b', 'bottom'], ['l', 'start'], ['r', 'end']]) { const e = kid(n, name), q = LINE[attr(e, 'style')]; if (q) o[k] = { w: q[0], css: `${q[0]}px ${q[1]} #${color(kid(e, 'color')) || '000000'}` }; } return o; };
  const formats = new Map(kids(kid(root, 'numFmts'), 'numFmt').map(f => [num(f, 'numFmtId'), attr(f, 'formatCode') || 'General'])), code = id => formats.get(id) || builtin(id, loc);
  const F = kids(kid(root, 'fonts'), 'font').map(font), B = kids(kid(root, 'fills'), 'fill').map(x => fill(x)), L = kids(kid(root, 'borders'), 'border').map(border);
  const xfs = kids(kid(root, 'cellXfs'), 'xf').map(x => { const a = kid(x, 'alignment'); return { font: { ...F[0], ...F[num(x, 'fontId')] }, fill: B[num(x, 'fillId')] || null, border: L[num(x, 'borderId')] || {}, code: code(num(x, 'numFmtId')), h: attr(a, 'horizontal'), v: attr(a, 'vertical'), wrap: on(a, 'wrapText'), turn: num(a, 'textRotation'), indent: num(a, 'indent'), shrink: on(a, 'shrinkToFit') }; });
  const plain = { font: F[0] || { size: 11, face: 'Calibri' }, fill: null, border: {}, code: 'General', h: null, v: null, wrap: false, turn: 0, indent: 0 };
  const rules = kids(kid(root, 'dxfs'), 'dxf').map(d => ({ font: font(kid(d, 'font')), fill: fill(kid(d, 'fill'), true), border: border(kid(d, 'border')) }));
  return { xf: i => xfs[i] || xfs[0] || plain, base: xfs[0] || plain, rule: i => rules[i] || null, font, color, theme: n => pal.look(n) || '4472C4', pal, fonts, family: f => face(f.face || 'Calibri', fonts) };
}

// Text of shapes and tables, as HTML: the browser breaks the lines, and the text can be selected and searched. Sizes are points, the unit of the whole picture.
import { all, attr, h, kid, kids, num, on, pt } from './xml.js';
import { css } from './color.js';
import { formula } from '../math.js';
export const WING = { n: '■', l: '●', q: '❑', '§': '▪', 'Ø': '➢', 'ü': '✓', v: '❖', u: '◆', w: '◆', 'è': '➔', 'à': '➔', o: '□', '¨': '□', '\uf0a7': '▪', '\uf0d8': '➢', '\uf0fc': '✓', '\uf0b7': '•', '\uf0e0': '➔', '\uf0a8': '□', '\uf06e': '■', '\uf06c': '●', '\uf076': '❖', '\uf0e8': '➔' }; // letters of Wingdings and Symbol used as bullets
const SOLID = { '■': 'width:.74em;height:.74em', '●': 'width:.74em;height:.74em;border-radius:50%', '▪': 'width:.38em;height:.38em;margin-bottom:.2em' }; // drawn, because these signs are much smaller in other fonts
const roman = n => [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((s, [v, c]) => { while (n >= v) { s += c; n -= v; } return s; }, '');
const letters = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(97 + (n - 1) % 26) + s; return s; };
export const counted = (n, type = 'arabicPeriod') => {
  const sane = n < 4000; // the file says where a list starts, and may say Infinity
  let c = sane && /^alpha/i.test(type) ? letters(n) : sane && /^roman/i.test(type) ? roman(n) : String(n);
  if (/^(alpha|roman)Uc/.test(type)) c = c.toUpperCase();
  return /ParenBoth$/.test(type) ? `(${c})` : /ParenR$/.test(type) ? c + ')' : /Period$/.test(type) ? c + '.' : /Minus$/.test(type) ? `- ${c} -` : c;
};
// what a run says about itself
function runProps(p, ctx) {
  const o = {}; if (!p) return o;
  if (p.hasAttribute('sz')) o.sz = num(p, 'sz') / 100;
  for (const k of ['b', 'i']) if (p.hasAttribute(k)) o[k] = on(p, k);
  if (p.hasAttribute('u')) o.u = attr(p, 'u') !== 'none'; if (p.hasAttribute('strike')) o.strike = attr(p, 'strike') !== 'noStrike';
  if (p.hasAttribute('baseline')) o.base = num(p, 'baseline') / 1e5; if (p.hasAttribute('spc')) o.spc = num(p, 'spc') / 100; if (p.hasAttribute('cap')) o.cap = attr(p, 'cap');
  const fill = kid(p, 'solidFill') || kid(p, 'gradFill/gsLst/gs'), c = fill && ctx.color(fill); if (c) o.color = c;
  const mark = kid(p, 'highlight'), mc = mark && ctx.color(mark); if (mc) o.mark = mc;
  const face = attr(kid(p, 'latin'), 'typeface'); if (face) o.font = face;
  const link = kid(p, 'hlinkClick'); if (link) o.link = ctx.link(link);
  return o;
}
function parProps(p, ctx) {
  const o = { r: {} }; if (!p) return o;
  for (const k of ['algn', 'rtl']) if (p.hasAttribute(k)) o[k] = attr(p, k);
  for (const k of ['marL', 'marR', 'indent']) if (p.hasAttribute(k)) o[k] = pt(p, k);
  const space = (name, key) => { const e = kid(p, name); if (!e) return; const a = kid(e, 'spcPct'), b = kid(e, 'spcPts'); o[key] = a ? { pct: num(a, 'val') / 1e5 } : b ? { pts: num(b, 'val') / 100 } : undefined; };
  space('lnSpc', 'line'); space('spcBef', 'before'); space('spcAft', 'after');
  if (kid(p, 'buNone')) o.bu = null;
  const ch = kid(p, 'buChar'), au = kid(p, 'buAutoNum'); if (ch) o.bu = { char: attr(ch, 'char') || '•' }; else if (au) o.bu = { type: attr(au, 'type'), from: num(au, 'startAt', 1) }; else if (kid(p, 'buBlip')) o.bu = { char: '•' };
  const bf = kid(p, 'buFont'); if (bf) o.buFont = attr(bf, 'typeface'); const bc = kid(p, 'buClr'), c = bc && ctx.color(bc); if (c) o.buColor = c;
  const bs = kid(p, 'buSzPct'); if (bs) o.buSize = num(bs, 'val') / 1e5;
  o.r = runProps(kid(p, 'defRPr'), ctx);
  return o;
}
const merge = (...list) => list.reduce((o, p) => p ? { ...o, ...p, r: { ...o.r, ...p.r } } : o, { r: {} });
// The style of each level: `lists` are the list styles from the most general to the shape's own.
export const levels = (lists, ctx, base) => lvl => merge(base, ...lists.filter(Boolean).map(l => l.r ? l : merge(parProps(kid(l, 'defPPr'), ctx), parProps(kid(l, `lvl${lvl + 1}pPr`), ctx))));
export const face = (name, theme) => { const n = /^\+mj/.test(name || '') ? theme.major : /^\+mn/.test(name || '') || !name ? theme.minor : name; return `${n ? `"${n.replace(/["\\;{}]/g, '')}", ` : ''}${/courier|consol|mono|menlo/i.test(n || '') ? 'monospace' : /times|cambria|georgia|garamond|serif(?!.*sans)|roman/i.test(n || '') ? 'serif' : '"Helvetica Neue", Arial, sans-serif'}`; };

export function paragraphs(body, style, ctx, { fit = 1, squeeze = 0 } = {}) {
  const out = [], counts = []; let firstOne = true;
  for (const p of kids(body, 'p')) {
    const pr = kid(p, 'pPr'), lvl = Math.max(0, Math.min(8, Math.floor(num(pr, 'lvl')))), S = merge(style(lvl), parProps(pr, ctx)), el = h('p', 'margin:0');
    const runs = all(p).filter(c => /^(r|br|fld|m|oMath|oMathPara)$/.test(c.localName)), size = r => (r.sz ?? 18) * fit, end = { ...S.r, ...runProps(kid(p, 'endParaRPr'), ctx) };
    const own = runs.map(r => ({ r, R: { ...S.r, ...runProps(kid(r, 'rPr'), ctx) } })), lead = own[0]?.R || end, filled = runs.some(r => r.localName !== 'br' && r.textContent.trim());
    const st = el.style; st.textAlign = { ctr: 'center', r: 'right', just: 'justify', dist: 'justify' }[S.algn] || 'left'; if (S.rtl === '1') st.direction = 'rtl';
    const line = S.line?.pts ? S.line.pts * fit + 'px' : String(+(1.2 * Math.max(.5, (S.line?.pct ?? 1) - squeeze)).toFixed(3)); st.lineHeight = line;
    const gap = q => q ? (q.pts !== undefined ? q.pts * fit : q.pct * size(lead) * 1.2) : 0; if (!firstOne) st.marginTop = gap(S.before) + 'px'; st.marginBottom = gap(S.after) + 'px'; firstOne = false;
    if (S.marL) st.paddingLeft = S.marL + 'px'; if (S.marR) st.paddingRight = S.marR + 'px'; if (S.indent) st.textIndent = S.indent + 'px';
    st.fontSize = size(lead) + 'px'; // an empty line is as high as its text would be
    if (S.bu && filled) {
      const sym = /wingdings|symbol|webdings/i.test(S.buFont || ''); let sign;
      if (S.bu.type) { counts.length = lvl + 1; counts[lvl] = counts[lvl]?.type === S.bu.type ? { type: S.bu.type, n: counts[lvl].n + 1 } : { type: S.bu.type, n: S.bu.from }; sign = counted(counts[lvl].n, S.bu.type); } else { counts.length = lvl; sign = sym ? WING[S.bu.char] || '•' : WING[S.bu.char] && /[\uf000-\uf0ff]/.test(S.bu.char) ? WING[S.bu.char] : S.bu.char; }
      const b = h('span', `display:inline-block;text-indent:0;${S.indent < 0 ? `min-width:${-S.indent}px;` : 'padding-right:.4em;'}font-size:${size(lead) * (S.buSize || 1)}px;line-height:1;color:${css(S.buColor || lead.color) || 'inherit'};font-family:${sym ? 'sans-serif' : face(S.buFont || lead.font, ctx.theme)}`, sym && SOLID[sign] ? h('span', `display:inline-block;overflow:hidden;background:currentColor;${SOLID[sign]}`, h('span', 'font-size:0', sign)) : sign); b.className = 'bu'; el.append(b);
    } else if (filled) counts.length = Math.min(counts.length, lvl);
    for (const { r, R } of own) {
      if (r.localName === 'br') { el.append(h('br')); continue; }
      if (/^(m|oMath|oMathPara)$/.test(r.localName)) { const f = formula(r, !!(r.localName === 'oMathPara' || kid(r, 'oMathPara'))); f.style.cssText = `font-size:${size(R)}px;color:${css(R.color) || 'inherit'}`; el.append(f); continue; }
      let text = kids(r, 't').map(t => t.textContent).join(''); if (r.localName === 'fld' && /^slidenum/.test(attr(r, 'type') || '') && ctx.number) text = String(ctx.number);
      const small = R.base ? .66 : 1, deco = [R.u && 'underline', R.strike && 'line-through'].filter(Boolean).join(' '), link = R.link && /^(https?:|mailto:)/i.test(R.link) ? R.link : '';
      const color = link ? ctx.color.link || R.color : R.color;
      const q = h(link ? 'a' : 'span', `font-size:${size(R) * small}px;font-family:${face(R.font, ctx.theme)};font-weight:${R.b ? 700 : 400};font-style:${R.i ? 'italic' : 'normal'};color:${css(color) || 'inherit'};${deco || link ? `text-decoration:${deco || 'underline'};` : ''}${R.base ? `vertical-align:${(R.base * size(R)).toFixed(2)}px;line-height:0;` : ''}${R.spc ? `letter-spacing:${R.spc}px;` : ''}${R.cap === 'all' ? 'text-transform:uppercase;' : R.cap === 'small' ? 'font-variant-caps:small-caps;' : ''}${R.mark ? `background:${css(R.mark)};` : ''}`, text);
      if (link) { q.href = link; q.target = '_blank'; q.rel = 'noopener noreferrer'; }
      el.append(q);
    }
    if (!filled && !el.querySelector('br')) { el.append('\u00a0'); st.fontSize = size(runs.length ? lead : end) + 'px'; }
    out.push(el);
  }
  return out;
}

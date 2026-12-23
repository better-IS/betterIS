// Formulas of Office (OMML) as MathML, which the browser draws by itself. Used for PowerPoint, and Word.
const NS = 'http://www.w3.org/1998/Math/MathML';
const m = (tag, attrs, ...inside) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v); e.append(...inside.flat().filter(Boolean)); return e; };
const kid = (n, name) => [...(n?.children || [])].find(c => c.localName === name), kids = (n, name) => [...(n?.children || [])].filter(c => c.localName === name);
const val = (n, path, or) => { for (const p of path.split('/')) n = kid(n, p); if (!n) return or; const a = [...n.attributes].find(x => x.localName === 'val'); return a ? a.value : ''; };
const row = n => m('mrow', null, inside(n));
// a run of text is cut into numbers, names and signs
function run(n) {
  const text = kids(n, 't').map(t => t.textContent).join(''), plain = val(n, 'rPr/sty') === 'p' || !!kid(kid(n, 'rPr'), 'nor'), bold = /b/.test(val(n, 'rPr/sty', ''));
  if (kid(kid(n, 'rPr'), 'nor')) return [m('mtext', null, text)];
  return (text.replace(/-/g, '−').match(/\d+(?:[.,]\d+)?|\p{L}\p{M}*|\s+|[^\s]/gu) || []).map(x => /^\s+$/.test(x) ? m('mspace', { width: '.25em' }) : /^\d/.test(x) ? m('mn', null, x) : /^\p{L}/u.test(x) ? m('mi', { mathvariant: plain ? 'normal' : null, style: bold ? 'font-weight:bold' : null }, x) : m('mo', /[()[\]{}|]/.test(x) ? { stretchy: 'false' } : null, x));
}
const fence = (l, r, body) => m('mrow', null, l ? m('mo', { fence: 'true', stretchy: 'true' }, l) : null, body, r ? m('mo', { fence: 'true', stretchy: 'true' }, r) : null);
// Looked up by names from the file, so without a prototype: a <constructor> must not find Object and carry the file's own elements into the page.
const KINDS = { __proto__: null,
  r: run, e: n => inside(n), box: n => [row(kid(n, 'e'))], borderBox: n => [m('mrow', { style: 'border:1px solid;padding:.1em' }, inside(kid(n, 'e')))], phant: n => [m('mphantom', null, row(kid(n, 'e')))],
  f: n => { const t = val(n, 'fPr/type'), a = row(kid(n, 'num')), b = row(kid(n, 'den')); return t === 'lin' ? [a, m('mo', null, '/'), b] : [m('mfrac', { linethickness: t === 'noBar' ? '0' : null }, a, b)]; },
  sSup: n => [m('msup', null, row(kid(n, 'e')), row(kid(n, 'sup')))], sSub: n => [m('msub', null, row(kid(n, 'e')), row(kid(n, 'sub')))], sSubSup: n => [m('msubsup', null, row(kid(n, 'e')), row(kid(n, 'sub')), row(kid(n, 'sup')))],
  sPre: n => [m('mmultiscripts', null, row(kid(n, 'e')), m('mprescripts'), row(kid(n, 'sub')), row(kid(n, 'sup')))],
  rad: n => { const d = kid(n, 'deg'), hide = val(n, 'radPr/degHide'); return [hide === '1' || hide === 'on' || hide === '' || !d?.textContent ? m('msqrt', null, inside(kid(n, 'e'))) : m('mroot', null, row(kid(n, 'e')), row(d))]; },
  nary: n => {
    const ch = val(n, 'naryPr/chr', '∫') || '∫', sub = kid(n, 'sub'), sup = kid(n, 'sup'), has = x => x && x.textContent.trim(), side = val(n, 'naryPr/limLoc', /[∫∬∭∮]/.test(ch) ? 'subSup' : 'undOvr') === 'subSup';
    const op = m('mo', { largeop: 'true', movablelimits: 'false' }, ch), a = has(sub) && row(sub), b = has(sup) && row(sup);
    return [a && b ? m(side ? 'msubsup' : 'munderover', null, op, a, b) : a ? m(side ? 'msub' : 'munder', null, op, a) : b ? m(side ? 'msup' : 'mover', null, op, b) : op, row(kid(n, 'e'))];
  },
  d: n => { const es = kids(n, 'e'), sep = val(n, 'dPr/sepChr', '|'); return [fence(val(n, 'dPr/begChr', '('), val(n, 'dPr/endChr', ')'), es.flatMap((e, i) => i ? [m('mo', null, sep), row(e)] : [row(e)]))]; },
  func: n => [row(kid(n, 'fName')), m('mo', null, '\u2061'), m('mspace', { width: '.17em' }), row(kid(n, 'e'))],
  limLow: n => [m('munder', null, row(kid(n, 'e')), row(kid(n, 'lim')))], limUpp: n => [m('mover', null, row(kid(n, 'e')), row(kid(n, 'lim')))],
  acc: n => [m('mover', { accent: 'true' }, row(kid(n, 'e')), m('mo', null, { '\u0302': '^', '\u0303': '~', '\u0305': '¯', '\u0307': '˙', '\u0308': '¨', '\u20d7': '→' }[val(n, 'accPr/chr', '\u0302')] || val(n, 'accPr/chr', '^')))],
  bar: n => [m(val(n, 'barPr/pos') === 'top' ? 'mover' : 'munder', null, row(kid(n, 'e')), m('mo', { stretchy: 'true' }, val(n, 'barPr/pos') === 'top' ? '‾' : '_'))],
  groupChr: n => [m(val(n, 'groupChrPr/pos') === 'top' ? 'mover' : 'munder', null, row(kid(n, 'e')), m('mo', { stretchy: 'true' }, val(n, 'groupChrPr/chr', '⏟')))],
  m: n => [m('mtable', null, kids(n, 'mr').map(r => m('mtr', null, kids(r, 'e').map(e => m('mtd', null, inside(e))))))], eqArr: n => [m('mtable', { style: 'text-align:left' }, kids(n, 'e').map(e => m('mtr', null, m('mtd', { style: 'text-align:left' }, inside(e)))))],
};
const inside = n => [...(n?.children || [])].flatMap(c => KINDS[c.localName]?.(c) || (/Pr$/.test(c.localName) ? [] : /^(oMath|oMathPara|ins|sdt|sdtContent|num|den|sup|sub|deg|lim|fName)$/.test(c.localName) ? inside(c) : c.textContent.trim() ? [m('mtext', null, c.textContent)] : []));
export const formula = (omml, block) => m('math', { display: block ? 'block' : 'inline' }, m('mrow', null, inside(omml)));

// Tables: cells joined over rows and columns, their own colours and borders, and the style of the whole table.
import { all, attr, h, kid, kids, num, on, pt } from './xml.js';
import { css } from './color.js';
import { levels, paragraphs } from './text.js';
// the usual style of new tables, for a file that names it and does not carry it
const accentOf = { '5C22544A-7EE6-4342-B048-85BDC9FD1C3A': 'accent1', '21E4AEA4-8DFA-4A89-87EB-49C32662AFE0': 'accent2', 'F5AB1C69-6EDB-4FF4-983F-18BD219EF322': 'accent3', '00A15C55-8517-42AA-B614-E9B94910E393': 'accent4', '7DF18680-E054-41AD-8BC1-D1AEF772440D': 'accent5', '93296810-A885-4BE3-A3E7-6D5BEEA58F35': 'accent6', '073A0DAA-6AF3-43AB-8588-CEC1D06C72B9': 'dk1' };
export function table(tbl, ctx) {
  const pr = kid(tbl, 'tblPr'), id = kid(pr, 'tableStyleId')?.textContent.trim() || '', own = ctx.tableStyles.get(id), basic = !own && accentOf[id.replace(/[{}]/g, '').toUpperCase()];
  const flag = k => on(pr, k), rows = kids(tbl, 'tr'), cols = kids(kid(tbl, 'tblGrid'), 'gridCol').map(c => pt(c, 'w')), last = cols.length - 1;
  const partsOf = (r, c) => ['wholeTbl', flag('bandRow') && ((r - (flag('firstRow') ? 1 : 0)) % 2 === 0 ? 'band1H' : 'band2H'), flag('bandCol') && ((c - (flag('firstCol') ? 1 : 0)) % 2 === 0 ? 'band1V' : 'band2V'), flag('lastCol') && c === last && 'lastCol', flag('firstCol') && c === 0 && 'firstCol', flag('lastRow') && r === rows.length - 1 && 'lastRow', flag('firstRow') && r === 0 && 'firstRow'].filter(Boolean);
  const styled = (r, c) => {
    const o = {};
    if (basic) { const hex = ctx.color.look(basic) || '4472C4', head = flag('firstRow') && r === 0, band = flag('bandRow') && (r - (flag('firstRow') ? 1 : 0)) % 2 === 0; o.fill = { hex, a: head ? 1 : band ? .4 : .2 }; o.color = head ? { hex: ctx.color.look('lt1') || 'FFFFFF', a: 1 } : { hex: ctx.color.look('dk1') || '000000', a: 1 }; o.b = head; o.lines = { L: '1px solid #fff', R: '1px solid #fff', T: '1px solid #fff', B: head ? '3px solid #fff' : '1px solid #fff' }; }
    for (const name of own ? partsOf(r, c) : []) {
      const p = kid(own, name), tx = kid(p, 'tcTxStyle'), tc = kid(p, 'tcStyle'); if (!p) continue;
      const cl = tx && ctx.color(tx); if (cl) o.color = cl; if (tx?.hasAttribute('b')) o.b = attr(tx, 'b') === 'on';
      const f = kid(tc, 'fill'); if (f) o.fill = kid(f, 'noFill') ? null : ctx.color(kid(f, 'solidFill') || f) || o.fill;
      const ref = kid(tc, 'fillRef'); if (ref && num(ref, 'idx')) o.fill = ctx.color(ref);
      const b = kid(tc, 'tcBdr'), edge = { left: 'L', right: 'R', top: 'T', bottom: 'B' }; o.lines ||= {};
      for (const e of all(b)) { const ln = kid(e, 'ln'), ls = ln && lineCss(ln, ctx), inner = e.localName === 'insideH' ? [r < rows.length - 1 && 'B', r > 0 && 'T'] : e.localName === 'insideV' ? [c < last && 'R', c > 0 && 'L'] : [edge[e.localName]]; if (ls) for (const k of inner) if (k) o.lines[k] = ls; }
    }
    return o;
  };
  const body = h('tbody'), t = h('table', 'border-collapse:collapse;table-layout:fixed;width:' + cols.reduce((a, b) => a + b, 0) + 'px', h('colgroup', '', cols.map(w => h('col', `width:${w}px`))), body);
  rows.forEach((tr, r) => {
    const row = h('tr', `height:${pt(tr, 'h')}px`);
    kids(tr, 'tc').forEach((tc, c) => {
      if (on(tc, 'hMerge') || on(tc, 'vMerge')) return;
      const p = kid(tc, 'tcPr'), S = styled(r, c), solid = kid(p, 'solidFill') || kid(p, 'gradFill/gsLst/gs'), fill = kid(p, 'noFill') ? null : solid ? ctx.color(solid) : S.fill;
      const lines = { ...S.lines }; for (const k of ['L', 'R', 'T', 'B']) { const ln = kid(p, 'ln' + k); if (ln) lines[k] = lineCss(ln, ctx); }
      const td = h('td', `overflow-wrap:anywhere;padding:${pt(p, 'marT', 3.6)}px ${pt(p, 'marR', 7.2)}px ${pt(p, 'marB', 3.6)}px ${pt(p, 'marL', 7.2)}px;vertical-align:${{ ctr: 'middle', b: 'bottom' }[attr(p, 'anchor')] || 'top'};background:${css(fill) || 'none'};${Object.entries(lines).map(([k, v]) => `border-${{ L: 'left', R: 'right', T: 'top', B: 'bottom' }[k]}:${v}`).join(';')}`,
        paragraphs(kid(tc, 'txBody'), levels([ctx.defaults, kid(tc, 'txBody/lstStyle')], ctx, { r: { ...(S.color && { color: S.color }), ...(S.b && { b: true }) } }), { ...ctx, color: ctx.color }, {}));
      if (S.color) td.style.color = css(S.color);
      if (num(tc, 'gridSpan', 1) > 1) td.colSpan = num(tc, 'gridSpan'); if (num(tc, 'rowSpan', 1) > 1) td.rowSpan = num(tc, 'rowSpan');
      row.append(td);
    });
    body.append(row);
  });
  return t;
}
function lineCss(ln, ctx) { if (kid(ln, 'noFill')) return 'none'; const c = ctx.color(kid(ln, 'solidFill')); return c ? `${Math.max(.75, pt(ln, 'w', 1))}px ${/dash|dot/i.test(attr(kid(ln, 'prstDash'), 'val') || '') ? 'dashed' : 'solid'} ${css(c)}` : 'none'; }

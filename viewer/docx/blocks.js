// What a part of the document says, as HTML: paragraphs, tables, pictures, formulas, charts, shapes and text boxes. Each part (the body, a header, the notes) is read with its own links.
// Marks left in the text for pages.js: .cut (a page ends here: data-hard when the author said so, else where Word last broke it), .tab (its width is counted later), .num (page numbers).
import { all, attr, h, kid, kids, num, rid, s } from '../pptx/xml.js';
import { chart } from '../pptx/chart.js';
import { outline } from '../pptx/outline.js';
import { WING } from '../pptx/text.js';
import { formula } from '../math.js';
import { at, border, borders, is, shade, tw, val } from './styles.js';
const spanOf = (v, least) => Math.max(least, Math.min(100, Math.floor(Number(v)) || least)); // columns a cell goes over; Word itself allows 63
const E = 12700, TIGHT = /^(ins|moveTo|smartTag|customXml|sdt|sdtContent|dir|bdo)$/;
const web = to => /^(https?:|mailto:)/i.test(to || '') ? to : null;
const el = (tag, cls, css = '') => { const e = h(tag, css); if (cls) e.className = cls; return e; };

export function reader({ parts, path, rels, L, pal, notes, comments, narrow }) {
  const missing = (what, w, q) => { const e = el('span', 'lost', `width:${Math.max(24, w || 90)}pt;height:${Math.max(16, q || 24)}pt`); e.dataset.missing = what; return e; };
  const link = a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };

  // ---- pictures and shapes ----
  async function picture(pic, w, q) {
    const blip = kid(pic, 'blipFill/blip'), svg = kids(kid(blip, 'extLst'), 'ext').map(e => kid(e, 'svgBlip')).find(Boolean), src = [rels[rid(blip)], svg && rels[rid(svg)]].filter(x => x && !x.out); let href = null; for (const r of src) href ||= await parts.picture(r.path);
    if (!href) return missing(src.some(r => /\.(emf|wmf)$/i.test(r.path)) ? 'emf' : 'picture', w, q);
    const c = kid(pic, 'blipFill/srcRect'), [l, t, r, b] = ['l', 't', 'r', 'b'].map(k => num(c, k) / 1e5), kw = 1 / Math.max(.01, 1 - l - r), kh = 1 / Math.max(.01, 1 - t - b), rot = num(kid(pic, 'spPr/xfrm'), 'rot') / 6e4, img = h('img', `position:absolute;left:${-l * kw * 100}%;top:${-t * kh * 100}%;width:${kw * 100}%;height:${kh * 100}%`); img.src = href; img.alt = '';
    return h('span', `position:absolute;inset:0;overflow:hidden;${rot ? `rotate:${rot}deg;` : ''}`, img);
  }
  async function thing(e, w, q) { // what is inside a frame of the given size
    const n = e.localName;
    if (n === 'pic') return picture(e, w, q);
    if (n === 'chart') { const doc = await parts.doc(rels[rid(e, 'id')]?.path), g = doc && chart(doc, w, q, { color: Object.assign((x, own) => pal.color(x, own), { look: pal.look }) }); return g ? h('span', 'position:absolute;inset:0;background:#fff', s('svg', { viewBox: `0 0 ${w} ${q}`, width: '100%', height: '100%' }, g)) : missing('chart', w, q); }
    if (n === 'wsp' || n === 'cxnSp' || n === 'sp') {
      const o = outline(e, w, q, pal, E), box = h('span', 'position:absolute;inset:0;display:block', o.svg), tx = kid(e, 'txbx/txbxContent'); if (o.odd) box.append(missing('shape', w, q));
      if (tx) { const b = kid(e, 'bodyPr'), side = (k, d) => num(b, k, d * E) / E, [l, t, r, d] = o.text || [0, 0, w, q], ref = pal.color(kid(e, 'style/fontRef')), v = attr(b, 'vert') || '', inner = el('div', 'tbox', `left:${l + side('lIns', 7.2)}pt;top:${t + side('tIns', 3.6)}pt;width:${Math.max(4, r - l - side('lIns', 7.2) - side('rIns', 7.2))}pt;height:${Math.max(4, d - t - side('tIns', 3.6) - side('bIns', 3.6))}pt;justify-content:${{ ctr: 'center', b: 'flex-end' }[attr(b, 'anchor')] || 'flex-start'};${ref ? `color:#${ref.hex};` : ''}${v === 'vert' ? 'writing-mode:vertical-rl;' : v === 'vert270' ? 'writing-mode:vertical-rl;rotate:180deg;' : ''}`); inner.append(h('div', '', (await blocks(tx)).map(x => x.el))); box.append(inner); }
      return box;
    }
    if (n === 'wgp' || n === 'grpSp' || n === 'wpc') { // a group: its parts are placed in its own measure
      const x = kid(e, 'grpSpPr/xfrm'), ce = kid(x, 'chExt'), co = kid(x, 'chOff'), sx = num(ce, 'cx') ? w * E / num(ce, 'cx') : 1, sy = num(ce, 'cy') ? q * E / num(ce, 'cy') : 1, box = h('span', 'position:absolute;inset:0;display:block');
      for (const c of all(e)) { const xf = kid(c, 'spPr/xfrm') || kid(c, 'grpSpPr/xfrm') || kid(c, 'xfrm'), o = kid(xf, 'off'), g = kid(xf, 'ext'); if (!o || !g || c === e) continue; const cw = num(g, 'cx') / E * sx, ch = num(g, 'cy') / E * sy, inner = c.localName === 'graphicFrame' ? kid(c, 'graphic/graphicData/chart') : c; if (!inner) continue; const part = await thing(inner, cw, ch); if (part) box.append(h('span', `position:absolute;display:block;left:${(num(o, 'x') - num(co, 'x')) / E * sx}pt;top:${(num(o, 'y') - num(co, 'y')) / E * sy}pt;width:${cw}pt;height:${ch}pt`, part)); }
      return box;
    }
    if (n === 'relIds') { const dm = await parts.doc(rels[rid(e, 'dm')]?.path), id = dm && [...dm.getElementsByTagName('*')].find(x => x.localName === 'dataModelExt')?.getAttribute('relId'), r = rels[id] || Object.values(rels).find(x => x.type === 'diagramDrawing'), tree = kid(await parts.doc(r?.path), 'spTree'); if (!tree) return missing('diagram', w, q);
      const box = h('span', 'position:absolute;inset:0;display:block'); for (const c of kids(tree, 'sp')) { const xf = kid(c, 'spPr/xfrm'), o = kid(xf, 'off'), g = kid(xf, 'ext'); if (!o || !g) continue; const cw = num(g, 'cx') / E, ch = num(g, 'cy') / E, u = outline(c, cw, ch, pal, E), ps = kids(kid(c, 'txBody'), 'p'), ink = pal.color(kid(c, 'style/fontRef')), part = h('span', `position:absolute;display:block;left:${num(o, 'x') / E}pt;top:${num(o, 'y') / E}pt;width:${cw}pt;height:${ch}pt`, u.svg, h('span', `position:absolute;inset:2pt;display:flex;flex-direction:column;justify-content:center;text-align:center;line-height:1.1;color:#${ink?.hex || '000000'}`, ps.map(p => h('span', `font-size:${(num(kid(p, 'r/rPr'), 'sz', 1200) / 100).toFixed(1)}pt`, kids(p, 'r').map(x => kid(x, 't')?.textContent || '').join(''))))); box.append(part); } return box; }
    return missing('object', w, q);
  }
  async function drawing(d) {
    const f = kid(d, 'inline') || kid(d, 'anchor'); if (!f) return null; const x = kid(f, 'extent'), w = num(x, 'cx') / E, q = num(x, 'cy') / E, data = kid(f, 'graphic/graphicData'), it = all(data)[0]; if (!it || attr(kid(f, 'docPr'), 'hidden') === '1') return null;
    const inner = await thing(it, w, q), box = el('span', 'pict', `width:${w}pt;height:${q}pt`), alt = attr(kid(f, 'docPr'), 'descr'); box.append(inner); const img = box.querySelector('img'); if (img && alt) img.alt = alt;
    if (f.localName === 'inline') return box;
    const dist = k => num(f, k) / E, H = kid(f, 'positionH'), V = kid(f, 'positionV'), hx = Number(kid(H, 'posOffset')?.textContent) / E, vy = Number(kid(V, 'posOffset')?.textContent) / E, ha = kid(H, 'align')?.textContent, va = kid(V, 'align')?.textContent, wrap = all(f).find(e => /^wrap/.test(e.localName))?.localName;
    const place = { w, h: q, hx: Number.isFinite(hx) ? hx : 0, vy: Number.isFinite(vy) ? vy : 0, ha, va, hr: attr(H, 'relativeFrom'), vr: attr(V, 'relativeFrom'), behind: attr(f, 'behindDoc') === '1', wrap, d: [dist('distT'), dist('distR'), dist('distB'), dist('distL')] };
    box.classList.add('loose'); box.dataset.place = JSON.stringify(place); // kept in the element, so that a copied header has it too
    return box;
  }
  async function old(p) { // pictures and text boxes in the way of Word 2003
    const out = []; for (const e of [...p.getElementsByTagName('*')].filter(e => /^(shape|rect|roundrect|oval)$/.test(e.localName) && !e.closest('shapetype'))) {
      const st = Object.fromEntries((attr(e, 'style') || '').split(';').map(x => x.split(':').map(y => y.trim()))), size = v => { const m = /^(-?[\d.]+)(pt|in|cm|mm|px)?$/.exec(v || ''); return m ? Number(m[1]) * ({ pt: 1, in: 72, cm: 28.35, mm: 2.835, px: .75 }[m[2]] || 1) : 0; }, w = size(st.width), q = size(st.height), im = kid(e, 'imagedata'), tx = kid(e, 'textbox/txbxContent');
      if (im) { const r = rels[rid(im, 'id')], href = r && !r.out && await parts.picture(r.path); if (!href) { out.push(missing(/\.(emf|wmf)$/i.test(r?.path || '') ? 'emf' : 'picture', w, q)); continue; } const img = h('img', 'position:absolute;inset:0;width:100%;height:100%'); img.src = href; img.alt = attr(e, 'alt') || ''; const box = el('span', 'pict', w ? `width:${w}pt;height:${q}pt` : ''); if (!w) img.style.cssText = ''; box.append(img); out.push(box); }
      else if (tx) { const box = el('span', 'pict', `width:${w}pt;min-height:${q}pt;padding:4pt 7pt;${attr(e, 'stroked') === 'f' ? '' : 'border:.75pt solid #000;'}${/^#[0-9a-f]{6}/i.test(attr(e, 'fillcolor') || '') && attr(e, 'filled') !== 'f' ? `background:${attr(e, 'fillcolor').slice(0, 7)};` : ''}`); box.append(...(await blocks(tx)).map(x => x.el)); out.push(box); }
      else if (attr(kid(e, 'textpath'), 'string')) out.push(el('span', '', `font-size:${Math.max(10, q * .7)}pt;color:#999`)), out.at(-1).textContent = attr(kid(e, 'textpath'), 'string');
    }
    return out;
  }

  // ---- text ----
  // `fields` are the open fields of the paragraph: between "begin" and "separate" stands an order, after it the last result
  async function inline(n, into, R, own, fields) {
    const put = (node, r = R) => { // neighbours that look the same are one piece, so that a word cut by Word can be found
      const css = L.css(r), base = r.base === 'superscript' ? 'sup' : r.base === 'subscript' ? 'sub' : '', plain = css === own && !base;
      if (typeof node === 'string') { const last = into.lastChild; if (plain) { if (last?.nodeType === 3) last.data += node; else into.append(node); return; } if (last?.look === css + base && last.lastChild?.nodeType === 3) { last.lastChild.data += node; return; } }
      if (plain) { into.append(node); return; } const e = el('span', base, css); e.look = css + base; e.append(node); into.append(e);
    };
    for (const e of all(n)) {
      const k = e.localName;
      if (k === 'r') {
        const rp = kid(e, 'rPr'), cs = val(rp, 'rStyle'), r = { ...R, ...(cs ? L.style(cs).r : {}), ...L.run(rp) }; if (r.hide) { for (const f of kids(e, 'fldChar')) field(f, fields); continue; }
        for (const c of all(e)) {
          const t = c.localName, top = fields.at(-1);
          if (t === 'fldChar') { field(c, fields, into, x => put(x, r)); continue; }
          if (t === 'instrText') { if (top?.at === 0) top.say += c.textContent; continue; }
          if (fields.some(f => f.at === 0 || f.mute)) continue;
          if (t === 't') put(c.textContent, r); else if (t === 'tab' || t === 'ptab') { const x = el('span', 'tab'); if (t === 'ptab') x.dataset.to = at(c, 'alignment'); put(x, r); }
          else if (t === 'br' || t === 'cr') { const ty = at(c, 'type'); if (ty === 'page' || ty === 'column') { const x = el('i', 'cut'); x.dataset.hard = ty; into.append(x); } else put(document.createElement('br'), r); }
          else if (t === 'lastRenderedPageBreak') into.append(el('i', 'cut')); else if (t === 'noBreakHyphen') put('\u2011', r); else if (t === 'softHyphen') put('\u00ad', r);
          else if (t === 'sym') { const ch = String.fromCharCode(parseInt(at(c, 'char') || '0', 16)); put(WING[ch] || WING[String.fromCharCode(ch.charCodeAt(0) & 0xff)] || '•', { ...r, font: undefined }); }
          else if (t === 'drawing') { const x = await drawing(c); if (x) into.append(x); } else if (t === 'pict') into.append(...await old(c));
          else if (t === 'object') { const x = await old(c); into.append(...(x.length ? x : [missing('object')])); }
          else if (t === 'footnoteReference' || t === 'endnoteReference') { const x = notes?.use(t.slice(0, -9), at(c, 'id')); if (x) put(x, { ...r, base: 'superscript' }); } else if (t === 'footnoteRef' || t === 'endnoteRef') put(notes?.now || '', { ...r, base: 'superscript' });
          else if (t === 'commentReference') { const say = comments?.get(at(c, 'id')); if (say) { const x = el('span', 'remark'); x.title = say; x.textContent = '✎'; into.append(x); } }
        }
      } else if (k === 'hyperlink') { const to = rels[rid(e, 'id')], a = document.createElement('a'), href = web(to?.path); if (href) link(a).href = href; else if (at(e, 'anchor')) a.dataset.go = at(e, 'anchor'); await inline(e, a, R, own, fields); into.append(a); }
      else if (k === 'fldSimple') { const f = { say: at(e, 'instr') || '', at: 1 }; const x = numberOf(f.say); if (x) put(x); else await inline(e, into, R, own, fields); }
      else if (k === 'oMath' || k === 'oMathPara') { if (!fields.some(f => f.at === 0)) into.append(formula(e, k === 'oMathPara')); }
      else if (k === 'bookmarkStart') { const nm = at(e, 'name'); if (nm && nm !== '_GoBack') { const x = el('i', 'spot'); x.dataset.name = nm; into.append(x); } }
      else if (TIGHT.test(k)) await inline(e, into, R, own, fields);
    }
  }
  const numberOf = say => { const k = /^\s*(PAGE|NUMPAGES|SECTIONPAGES)\b/i.exec(say || '')?.[1].toUpperCase(); if (!k) return null; const x = el('span', 'num'); x.dataset.of = k === 'PAGE' ? 'page' : 'all'; x.textContent = '1'; return x; };
  function field(c, fields, into, put) {
    const t = at(c, 'fldCharType'); if (t === 'begin') fields.push({ say: '', at: 0, from: into }); else if (t === 'separate' && fields.length) { const f = fields.at(-1); f.at = 1; const x = numberOf(f.say); if (x && put) { put(x); f.mute = true; } else { f.href = web(/^\s*HYPERLINK\s+"([^"]+)"/i.exec(f.say)?.[1]); f.mark = into?.appendChild(el('i', 'spot')); } }
    else if (t === 'end' && fields.length) { const f = fields.pop(); if (f.at === 0) { const x = numberOf(f.say); if (x && put) put(x); } else if (f.href && f.mark?.parentNode === into) { const a = link(document.createElement('a')); a.href = f.href; while (f.mark.nextSibling) a.append(f.mark.nextSibling); f.mark.replaceWith(a); } else f.mark?.remove(); }
  }
  const fields = []; // a table of contents is one field over many paragraphs
  async function paragraph(p, under, before) {
    const pp = kid(p, 'pPr'), sid = val(pp, 'pStyle') || L.usual.paragraph, st = L.style(sid), direct = L.par(pp), nq = { ...st.p.num, ...direct.num }; let P = L.join(L.join(L.join(L.base.p, under?.p || {}), st.p), {}), mark = null;
    const R = { ...L.base.r, ...under?.r, ...st.r }; // direct looks belong to the pieces of text
    if (under?.r) for (const k of ['sz', 'font']) if (st.r[k] !== undefined && sid === L.usual.paragraph && under.r[k] !== undefined) R[k] = under.r[k];
    if (nq.id && nq.id !== '0') { mark = L.next(nq.id, Math.max(0, Math.min(8, Number(nq.lvl) || 0))); if (mark) P = direct.num ? L.join(P, mark.p) : L.join(L.join(P, mark.p), { ...(st.p.left !== undefined ? { left: st.p.left } : {}), ...(st.p.first !== undefined ? { first: st.p.first } : {}) }); } P = L.join(P, direct);
    const end = { ...R, ...L.run(kid(pp, 'rPr')) }, own = L.css(R), out = el('p', ''), first = P.first || 0, left = P.left || 0;
    if (mark?.sign) { const m = el('span', 'mk', L.css({ ...R, u: undefined, ...L.run(kid(pp, 'rPr')), u: undefined, ...mark.r, font: mark.r.font || R.font }) + `${mark.after === 'tab' ? `min-width:${first < 0 ? -first : 18}pt;` : ''}${mark.after === 'nothing' ? '' : 'padding-right:.3em;'}`); m.textContent = mark.sign; out.append(m); }
    await inline(p, out, R, own, fields);
    if (!out.textContent && !out.querySelector('.pict,.lost,math,br')) { out.append(document.createElement('br')); out.style.fontSize = ''; }
    const near = before && before.sid === sid, gap = (P.same && near ? 0 : P.before || 0) + (before ? before.P.same && near ? 0 : before.P.after || 0 : 0), jc = { center: 'center', right: 'right', end: 'right', both: 'justify', distribute: 'justify' }[P.jc] || 'left';
    let css = `${own}${out.textContent.trim() || !end.sz ? '' : `font-size:${end.sz}pt;`}line-height:${L.lineOf(P.line, R)};margin:${gap}pt ${P.right || 0}pt 0 ${left}pt;text-indent:${first}pt;text-align:${jc};`;
    if (P.shade) css += `background:#${P.shade};`; if (P.bidi) css += 'direction:rtl;';
    if (P.borders) { const joined = near && JSON.stringify(before.P.borders) === JSON.stringify(P.borders); for (const k of ['top', 'bottom', 'left', 'right']) { const b = P.borders[k]; if (!b || b === 'none' || k === 'top' && joined) continue; css += `border-${k}:${b};padding-${k}:${k === 'left' || k === 'right' ? 4 : 1}pt;`; } if (joined) before.el.style.borderBottom = 'none'; }
    out.style.cssText = css; const drop = at(kid(pp, 'framePr'), 'dropCap'); if (drop && drop !== 'none') { out.style.float = 'left'; out.style.marginRight = '4pt'; out.style.lineHeight = '1'; }
    out.stops = P.tabs?.filter(t => t.kind !== 'clear' && t.at !== undefined).sort((a, b) => a.at - b.at) || []; out.hang = first < 0 ? left : 0; out.shift = left;
    return { el: out, P, sid, keep: P.keep, page: P.page, sect: kid(pp, 'sectPr') };
  }

  // ---- tables ----
  async function table(t, under) {
    const tp = kid(t, 'tblPr'), sid = val(tp, 'tblStyle') || L.usual.table, S = L.table(sid), own = borders(kid(tp, 'tblBorders')), B = { ...S.all?.borders, ...own }, lk = kid(tp, 'tblLook'), bits = parseInt(at(lk, 'val') || '04A0', 16), look = (name, bit) => { const v = at(lk, name); return v !== null ? v === '1' || v === 'true' : !!(bits & bit); };
    const F = { first: look('firstRow', 32), last: look('lastRow', 64), left: look('firstColumn', 128), right: look('lastColumn', 256), rows: !look('noHBand', 512), cols: !look('noVBand', 1024) };
    const grid = kids(kid(t, 'tblGrid'), 'gridCol').map(c => tw(c, 'w') || 0), mar = (n, k, or) => tw(kid(n, k) || kid(n, { left: 'start', right: 'end' }[k] || k), 'w') ?? or, tm = kid(tp, 'tblCellMar'), M = {}; for (const [k, d] of [['top', 0], ['right', 5.4], ['bottom', 0], ['left', 5.4]]) M[k] = mar(tm, k, mar(S.all?.mar, k, d));
    const rows = all(t).flatMap(r => r.localName === 'tr' ? [r] : TIGHT.test(r.localName) ? kids(kid(r, 'sdtContent') || r, 'tr') : []), out = el('table', ''), sum = grid.reduce((a, b) => a + b, 0), W = kid(tp, 'tblW'), wt = at(W, 'type'), pc = String(at(W, 'w') || '').endsWith('%') ? parseFloat(at(W, 'w')) : wt === 'pct' ? Number(at(W, 'w')) / 50 : 0, jc = val(tp, 'jc'), ind = wt !== undefined ? tw(kid(tp, 'tblInd'), 'w') || 0 : 0;
    out.style.cssText = `${sum ? `table-layout:fixed;width:${narrow ? `min(100%,${sum}pt)` : pc ? pc + '%' : sum + 'pt'};` : ''}${jc === 'center' ? 'margin-left:auto;margin-right:auto;' : /right|end/.test(jc || '') ? 'margin-left:auto;' : `margin-left:${ind}pt;`}`; if (sum) out.append(h('colgroup', '', grid.map(w => h('col', `width:${pc || narrow ? w / sum * 100 + '%' : w + 'pt'}`))));
    const float = kid(tp, 'tblpPr'); if (float && !narrow) { out.style.float = /right|outside/.test(at(float, 'tblpXSpec') || '') ? 'right' : ''; }
    const body = document.createElement('tbody'), open = new Map(), many = Math.max(grid.length, ...rows.map(r => kids(r, 'tc').reduce((a, c) => a + spanOf(val(c, 'tcPr/gridSpan'), 1), 0)));
    for (const [i, r] of rows.entries()) {
      const rp = kid(r, 'trPr'), tr = document.createElement('tr'), hgt = kid(rp, 'trHeight'); if (hgt) tr.style.height = tw(hgt, 'val') + 'pt'; if (is(rp, 'tblHeader')) tr.className = 'again'; if (kid(rp, 'del')) continue;
      let col = spanOf(val(rp, 'gridBefore'), 0); if (col) { const e = h('td', 'border:0'); e.colSpan = col; tr.append(e); }
      for (const c of all(r).flatMap(x => x.localName === 'tc' ? [x] : TIGHT.test(x.localName) ? kids(kid(x, 'sdtContent') || x, 'tc') : [])) {
        const cp = kid(c, 'tcPr'), span = spanOf(val(cp, 'gridSpan'), 1), vm = kid(cp, 'vMerge'), from = col; col += span;
        if (vm && at(vm, 'val') !== 'restart') { const o = open.get(from); if (o) { o.rowSpan++; if (i === rows.length - 1 && B.bottom) o.style.borderBottom = B.bottom; const x = borders(kid(cp, 'tcBorders')).bottom; if (x) o.style.borderBottom = x; continue; } }
        const td = document.createElement('td'); if (span > 1) td.colSpan = span; if (vm) open.set(from, td); else open.delete(from);
        // the parts of the style this cell belongs to, the more exact ones last
        const lastRow = i === rows.length - 1, lastCol = col >= many, band = i - (F.first && S.firstRow ? 1 : 0), size = S.all?.rows || 1, on = ['all']; if (F.cols) on.push((from - (F.left ? 1 : 0)) % 2 === 0 ? 'band1Vert' : 'band2Vert'); if (F.rows && band >= 0) on.push(Math.floor(band / size) % 2 === 0 ? 'band1Horz' : 'band2Horz'); if (F.right && lastCol) on.push('lastCol'); if (F.left && !from) on.push('firstCol'); if (F.last && lastRow) on.push('lastRow'); if (F.first && !i) on.push('firstRow');
        const mine = { p: under?.p || {}, r: { ...under?.r } }, edge = { top: i ? B.insideH : B.top, bottom: lastRow ? B.bottom : B.insideH, left: from ? B.insideV : B.left, right: lastCol ? B.right : B.insideV }; let bg;
        for (const k of on) { const x = S[k]; if (!x) continue; mine.p = L.join(mine.p, x.p); Object.assign(mine.r, x.r); if (x.shade !== undefined) bg = x.shade; if (k !== 'all') { const y = { ...x.borders, ...x.cell }; for (const q of ['top', 'bottom', 'left', 'right']) if (y[q]) edge[q] = y[q]; if (y.insideV) { if (from) edge.left = y.insideV; if (!lastCol) edge.right = y.insideV; } if (y.insideH && !/Row/.test(k)) { if (i) edge.top = y.insideH; if (!lastRow) edge.bottom = y.insideH; } } }
        Object.assign(edge, borders(kid(cp, 'tcBorders'))); const f = shade(cp); if (f !== undefined) bg = f; const cm = kid(cp, 'tcMar'), dir = val(cp, 'textDirection');
        td.style.cssText = `${['top', 'right', 'bottom', 'left'].map(k => edge[k] && edge[k] !== 'none' ? `border-${k}:${edge[k]};` : '').join('')}${bg ? `background:#${bg};` : ''}padding:${['top', 'right', 'bottom', 'left'].map(k => mar(cm, k, M[k]) + 'pt').join(' ')};vertical-align:${{ center: 'middle', bottom: 'bottom' }[val(cp, 'vAlign')] || 'top'};${/^(tbRl|btLr)/.test(dir || '') ? `writing-mode:vertical-rl;${dir[0] === 'b' ? 'rotate:180deg;' : ''}` : ''}`;
        const list = await blocks(c, mine), last = list.at(-1); td.append(...list.map(x => x.el)); if (last?.P?.after) td.append(h('div', `height:${last.P.after}pt`)); tr.append(td);
      }
      body.append(tr);
    }
    out.append(body); return { el: out, table: true, P: {} };
  }

  // everything in a container, one after another; the space between two paragraphs stands above the second one
  async function blocks(n, under) {
    const out = []; let before = null;
    for (const e of all(n)) {
      const k = e.localName; let b = null;
      if (k === 'p') { b = await paragraph(e, under, before); } else if (k === 'tbl') { b = await table(e, under); if (before?.P.after) b.el.style.marginTop = before.P.after + 'pt'; }
      else if (k === 'oMathPara' || k === 'oMath') b = { el: h('p', '', formula(e, true)), P: {} }; else if (k === 'altChunk') b = { el: h('p', '', missing('object')), P: {} };
      else if (TIGHT.test(k)) { const list = await blocks(k === 'sdt' ? kid(e, 'sdtContent') : e, under); if (list.length) { const f = list[0]; if (before?.P.after && f.el.style) f.el.style.marginTop = (f.P.before || 0) + before.P.after + 'pt'; out.push(...list); before = list.at(-1); } continue; }
      if (b) { out.push(b); before = b; }
    }
    return out;
  }
  return { blocks };
}

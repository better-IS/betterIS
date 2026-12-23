// One slide as a picture (SVG, in points): what the master and the layout put behind it, then its own shapes, pictures, tables, charts and diagrams.
// What cannot be drawn is written down in `missing`, so that the page can say so; nothing disappears quietly.
import { all, attr, h, kid, kids, newId, num, on, pt, rid, s } from './xml.js';
import { css, palette, stopsOf } from './color.js';
import { custom, known, preset } from './shapes.js';
import { levels, paragraphs } from './text.js';
import { table } from './table.js';
import { chart } from './chart.js';
const FILLS = ['noFill', 'solidFill', 'gradFill', 'blipFill', 'pattFill', 'grpFill'], fillOf = n => n && all(n).find(c => FILLS.includes(c.localName)) || null;
const DASH = { dash: [4, 3], sysDash: [3, 1], sysDot: [1, 1], dot: [1, 3], lgDash: [8, 3], dashDot: [4, 3, 1, 3], lgDashDot: [8, 3, 1, 3], lgDashDotDot: [8, 3, 1, 3, 1, 3], sysDashDot: [3, 1, 1, 1], sysDashDotDot: [3, 1, 1, 1, 1, 1] };
const placeholder = sp => { const p = [...(sp.children || [])].map(c => kid(c, 'nvPr/ph')).find(Boolean); return p ? { type: attr(p, 'type') || 'obj', idx: attr(p, 'idx') } : null; };
const kind = t => t === 'ctrTitle' ? 'title' : /^(subTitle|obj)$/.test(t) ? 'body' : t;
// the same placeholder on the layout or the master: by its number, else by its kind
function same(ph, root) {
  const list = root ? kids(kid(root, 'cSld/spTree'), 'sp').map(sp => [sp, placeholder(sp)]).filter(x => x[1]) : [];
  return (ph.idx && list.find(([, p]) => p.idx === ph.idx) || list.find(([, p]) => p.type === ph.type) || list.find(([, p]) => kind(p.type) === kind(ph.type)))?.[0] || null;
}
const boxOf = x => { const o = kid(x, 'off'), e = kid(x, 'ext'); return o && e ? { x: pt(o, 'x'), y: pt(o, 'y'), w: pt(e, 'cx'), h: pt(e, 'cy'), rot: num(x, 'rot') / 6e4, fx: on(x, 'flipH'), fy: on(x, 'flipV') } : null; };

export async function drawSlide({ parts, path, W, H, number, defaults, tableStyles }) {
  const slide = await parts.doc(path); if (!slide) throw new Error('slide');
  const rels = await parts.relsOf(path), up = async (r, type) => { const x = Object.values(r).find(q => q.type === type); return x ? { doc: await parts.doc(x.path), rels: await parts.relsOf(x.path), path: x.path } : { doc: null, rels: {} }; };
  const layout = await up(rels, 'slideLayout'), master = await up(layout.rels, 'slideMaster'), theme = await up(master.rels, 'theme'), themeEl = theme.doc;
  const over = r => kid(r, 'clrMapOvr/overrideClrMapping'), pal = palette(themeEl, kid(master.doc, 'clrMap'), over(slide) || over(layout.doc));
  const color = Object.assign((el, own) => pal.color(el, own), { look: pal.look, link: pal.look('hlink') ? { hex: pal.look('hlink'), a: 1 } : null });
  const font = k => attr(kid(themeEl, `themeElements/fontScheme/${k}/latin`), 'typeface') || '', fmt = kid(themeEl, 'themeElements/fmtScheme');
  const missing = new Set(), defs = s('defs'), out = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'sheet' }, defs), later = [];
  const base = { color, theme: { major: font('majorFont'), minor: font('minorFont') }, defaults, tableStyles, number };
  const ink = pal.look('tx1') || '000000';

  // ---- paint ----
  const paint = async (f, box, own, rl, group) => { // the value of `fill` for an element that says how to fill
    if (!f || f.localName === 'noFill') return 'none';
    if (f.localName === 'solidFill') return css(color(f, own)) || 'none';
    if (f.localName === 'grpFill') return group || 'none';
    if (f.localName === 'gradFill') {
      const stops = stopsOf(f, color, own); if (stops.length < 2) return css(stops[0]?.c) || 'none';
      const id = newId(), p = kid(f, 'path'), marks = stops.map(q => s('stop', { offset: q.at, 'stop-color': '#' + q.c.hex, 'stop-opacity': q.c.a }));
      if (p) { const r = kid(p, 'fillToRect'), l = num(r, 'l') / 1e5, t = num(r, 't') / 1e5, cx = box.x + box.w * (l + 1 - num(r, 'r') / 1e5) / 2, cy = box.y + box.h * (t + 1 - num(r, 'b') / 1e5) / 2; defs.append(s('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx, cy, r: Math.hypot(Math.max(cx - box.x, box.x + box.w - cx), Math.max(cy - box.y, box.y + box.h - cy)) || 1 }, marks)); }
      else { const a = num(kid(f, 'lin'), 'ang') / 6e4 * Math.PI / 180, L = (Math.abs(box.w * Math.cos(a)) + Math.abs(box.h * Math.sin(a))) / 2, cx = box.x + box.w / 2, cy = box.y + box.h / 2; defs.append(s('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: cx - L * Math.cos(a), y1: cy - L * Math.sin(a), x2: cx + L * Math.cos(a), y2: cy + L * Math.sin(a) }, marks)); }
      return `url(#${id})`;
    }
    if (f.localName === 'pattFill') {
      const fg = css(color(kid(f, 'fgClr'), own)) || '#000', bg = css(color(kid(f, 'bgClr'), own)) || '#fff', kindOf = attr(f, 'prst') || '', id = newId(), pct = /^pct(\d+)/.exec(kindOf);
      defs.append(s('pattern', { id, width: 6, height: 6, patternUnits: 'userSpaceOnUse' }, s('rect', { width: 6, height: 6, fill: bg }), pct ? s('rect', { width: 6, height: 6, fill: fg, 'fill-opacity': pct[1] / 100 }) : s('path', { d: /horz/i.test(kindOf) ? 'M0 3H6' : /vert/i.test(kindOf) ? 'M3 0V6' : /cross|grid/i.test(kindOf) ? 'M0 3H6M3 0V6' : /dn/i.test(kindOf) ? 'M-1 -1L7 7M-1 5L1 7M5 -1L7 1' : 'M-1 7L7 -1M-1 1L1 -1M5 7L7 5', stroke: fg, 'stroke-width': 1 })));
      return `url(#${id})`;
    }
    const id = newId(), img = await image(f, { x: 0, y: 0, w: box.w, h: box.h }, rl); if (!img) return 'none';
    defs.append(s('pattern', { id, patternUnits: 'userSpaceOnUse', x: box.x, y: box.y, width: box.w || 1, height: box.h || 1 }, img)); return `url(#${id})`;
  };
  async function image(fill, b, rl) { // a picture in its box, cut as the file says; null when the browser cannot show it
    const blip = kid(fill, 'blip'), svg = kids(kid(blip, 'extLst'), 'ext').map(e => kid(e, 'svgBlip')).find(Boolean), src = [rl[rid(blip)], svg && rl[rid(svg)]].filter(x => x && !x.out);
    let href = null; for (const r of src) href ||= await parts.picture(r.path);
    if (!href) { if (blip) missing.add(src.some(r => /\.(emf|wmf)$/i.test(r.path)) ? 'emf' : 'picture'); return null; }
    const c = kid(fill, 'srcRect'), [l, t, r, bt] = ['l', 't', 'r', 'b'].map(k => num(c, k) / 1e5), w = b.w / Math.max(.001, 1 - l - r), hh = b.h / Math.max(.001, 1 - t - bt), a = kid(blip, 'alphaModFix');
    return s('image', { href, x: b.x - l * w, y: b.y - t * hh, width: w, height: hh, preserveAspectRatio: 'none', opacity: a ? num(a, 'amt', 1e5) / 1e5 : null });
  }
  const lineOf = async (sources, style, box, rl) => { // the outline: said by the shape, or by the style of the theme
    const ref = kid(style, 'lnRef'), own = ref && color(ref), def = ref && num(ref, 'idx') ? all(kid(fmt, 'lnStyleLst'))[num(ref, 'idx') - 1] : null, list = [...sources.map(x => kid(x, 'ln')), def].filter(Boolean), f = list.map(fillOf).find(Boolean);
    if (!f || f.localName === 'noFill') return null;
    const get = k => list.map(l => kid(l, k)).find(Boolean), w = Math.max(.5, pt(list.find(l => l.hasAttribute('w')), 'w', .75)), dash = DASH[attr(get('prstDash'), 'val')], cap = attr(list[0], 'cap');
    return { stroke: await paint(f, box, own, rl), 'stroke-width': w, 'stroke-dasharray': dash ? dash.map(d => d * w).join(' ') : null, 'stroke-linecap': cap === 'rnd' || attr(get('prstDash'), 'val') === 'sysDot' && cap === 'rnd' ? 'round' : cap === 'sq' ? 'square' : null, 'stroke-linejoin': get('round') ? 'round' : get('bevel') ? 'bevel' : 'miter', head: get('headEnd'), tail: get('tailEnd') };
  };
  const marker = (end, line) => { // an arrowhead, as big as the line is thick
    const type = attr(end, 'type'); if (!type || type === 'none') return null;
    const size = k => ({ sm: 2, lg: 5 })[attr(end, k)] || 3, k = Math.max(1, 2 / line['stroke-width']), id = newId(), d = { triangle: 'M0 0L10 5L0 10Z', stealth: 'M0 0L10 5L0 10L3.500 5Z', diamond: 'M0 5L5 0L10 5L5 10Z', oval: 'M0 5A5 5 0 0 1 10 5A5 5 0 0 1 0 5Z', arrow: 'M1 0.500L9 5L1 9.500' }[type] || 'M0 0L10 5L0 10Z', mid = /diamond|oval/.test(type);
    defs.append(s('marker', { id, viewBox: '0 0 10 10', refX: mid ? 5 : 9, refY: 5, markerWidth: size('len') * k, markerHeight: size('w') * k, orient: 'auto-start-reverse', preserveAspectRatio: 'none' }, s('path', type === 'arrow' ? { d, fill: 'none', stroke: line.stroke, 'stroke-width': 1.6 } : { d, fill: line.stroke })));
    return `url(#${id})`;
  };

  // ---- text ----
  function writing(tx, box, { chain, ph, style, geo, flipped, rl, textBox }) {
    const bodies = chain.map(c => kid(c, 'txBody/bodyPr')).filter(Boolean), get = k => attr(bodies.find(q => q.hasAttribute(k)), k), side = (k, or) => { const v = get(k); return v === null ? or : Number(v) / 12700; };
    const [l, t, r, b] = textBox || geo.text || [0, 0, box.w, box.h], vert = get('vert') || 'horz', turn = /^(vert|eaVert|wordArtVert|mongolianVert)$/.test(vert) ? 90 : vert === 'vert270' ? -90 : 0;
    const X = box.x + l + side('lIns', 7.2), Y = box.y + t + side('tIns', 3.6), Wt = Math.max(1, r - l - side('lIns', 7.2) - side('rIns', 7.2)), Ht = Math.max(1, b - t - side('tIns', 3.6) - side('bIns', 3.6)), fit = kid(bodies[0], 'normAutofit') || null;
    const txStyles = kid(master.doc, 'txStyles'), group = !ph ? null : /^(title|ctrTitle)$/.test(ph.type) ? 'titleStyle' : /^(dt|ftr|sldNum)$/.test(ph.type) ? 'otherStyle' : 'bodyStyle', fr = kid(style, 'fontRef'), fc = fr && color(fr);
    const lists = [defaults, group && kid(txStyles, group), fc && { r: { color: fc } }, ...[...chain].reverse().map(c => kid(c, 'txBody/lstStyle'))];
    const ctx = { ...base, link: e => { const x = rl[rid(e, 'id')]; return x?.out ? x.path : ''; } }, pars = paragraphs(tx, levels(lists, ctx), ctx, { fit: num(fit, 'fontScale', 1e5) / 1e5, squeeze: num(fit, 'lnSpcReduction') / 1e5 });
    const free = get('wrap') === 'none', cols = Number(get('numCol')) || 1, [w, hh] = turn ? [Ht, Wt] : [Wt, Ht], anchor = get('anchor'), al = pars[0]?.style.textAlign;
    const div = h('div', `display:flex;flex-direction:column;width:${w}px;height:${hh}px;justify-content:${{ ctr: 'center', b: 'flex-end' }[anchor] || 'flex-start'};${get('anchorCtr') === '1' ? 'align-items:center;' : free ? `align-items:${{ center: 'center', right: 'flex-end' }[al] || 'flex-start'};` : ''}${free ? 'white-space:pre;' : ''}color:#${ink}`, cols > 1 ? h('div', `column-count:${cols};column-gap:${side('spcCol', 0)}px;height:100%;column-fill:auto`, pars) : pars); div.className = 't';
    const holder = s('foreignObject', { x: X + (Wt - w) / 2, y: Y + (Ht - hh) / 2, width: w, height: hh }, div), spin = turn + (flipped ? 180 : 0);
    return spin ? s('g', { transform: `rotate(${spin} ${X + Wt / 2} ${Y + Ht / 2})` }, holder) : holder;
  }

  // ---- shapes ----
  const turned = (b, inner, flip = true) => { const cx = b.x + b.w / 2, cy = b.y + b.h / 2, t = [b.rot && `rotate(${+b.rot.toFixed(3)} ${cx.toFixed(3)} ${cy.toFixed(3)})`, flip && (b.fx || b.fy) && `translate(${b.fx ? 2 * cx : 0} ${b.fy ? 2 * cy : 0}) scale(${b.fx ? -1 : 1} ${b.fy ? -1 : 1})`].filter(Boolean).join(' '); return t ? s('g', { transform: t }, inner) : s('g', {}, inner); };
  async function shape(sp, map, rl, group) {
    if (on([...sp.children].map(c => kid(c, 'cNvPr')).find(Boolean), 'hidden')) return null;
    const ph = placeholder(sp), chain = [sp, ...(ph ? [same(ph, layout.doc), same(ph, master.doc)] : [])].filter(Boolean), prs = chain.map(c => kid(c, 'spPr')).filter(Boolean), b0 = prs.map(p => boxOf(kid(p, 'xfrm'))).find(Boolean); if (!b0) return null;
    const box = map(b0), style = kid(sp, 'style'), geomEl = prs.map(p => kid(p, 'prstGeom') || kid(p, 'custGeom')).find(Boolean), name = geomEl?.localName === 'prstGeom' ? attr(geomEl, 'prst') : geomEl ? '' : sp.localName === 'cxnSp' ? 'line' : 'rect';
    if (name && !known(name)) missing.add('shape');
    const geo = name ? preset(name, box.w, box.h, kid(geomEl, 'avLst')) : custom(geomEl, box.w, box.h), local = { x: 0, y: 0, w: box.w, h: box.h };
    const ref = kid(style, 'fillRef'), own = ref && color(ref), said = prs.map(fillOf).find(Boolean), themed = ref && num(ref, 'idx') ? all(kid(fmt, 'fillStyleLst'))[num(ref, 'idx') - 1] : null;
    const isPic = sp.localName === 'pic', fill = isPic ? 'none' : await paint(said || themed, local, said ? null : own, rl, group), line = await lineOf(prs, style, local, rl), g = s('g', {});
    const strokeOf = (l, open) => { if (!l) return { stroke: 'none' }; const { head, tail, ...rest } = l; return open ? { ...rest, 'marker-start': marker(head, l), 'marker-end': marker(tail, l) } : rest; };
    const inner = s('g', {});
    if (isPic) {
      const bf = kid(sp, 'blipFill'), img = await image(bf, local, rl);
      if (img) { if (name !== 'rect' || kid(bf, 'srcRect')?.attributes.length) { const id = newId(); defs.append(s('clipPath', { id }, geo.paths.filter(p => p.fill !== 'no').map(p => s('path', { d: p.d })))); inner.append(s('g', { 'clip-path': `url(#${id})` }, img)); } else inner.append(img); }
      else inner.append(blank(box, missing.has('emf') ? 'emf' : 'picture'));
    }
    const bubble = geo.paths.some(p => p.cut) || name === 'mathMultiply', body = geo.paths[0];
    if (bubble && line) inner.append(s('path', { d: body.d, ...strokeOf({ ...line, 'stroke-width': line['stroke-width'] * 2 }), fill: 'none' })); // two joined outlines: stroked behind, filled in front, so the seam is hidden
    for (const p of bubble ? [body] : geo.paths) {
      const st = !bubble && p.stroke ? strokeOf(line, p.line) : { stroke: 'none' }; if (p.fill === 'no' && st.stroke === 'none') continue;
      inner.append(s('path', { d: p.d, fill: p.fill === 'no' ? 'none' : fill, 'fill-rule': p.even ? 'evenodd' : null, ...st }));
      if (fill !== 'none' && (p.fill === 'dark' || p.fill === 'light')) inner.append(s('path', { d: p.d, fill: p.fill === 'dark' ? '#000' : '#fff', 'fill-opacity': p.fill === 'dark' ? .22 : .35 }));
    }
    const shadow = prs.map(p => kid(p, 'effectLst')).find(Boolean), sh = kid(shadow, 'outerShdw'), sc = sh && color(sh); if (sc && (fill !== 'none' || isPic)) { const a = num(sh, 'dir') / 6e4 * Math.PI / 180, d = pt(sh, 'dist'); inner.style.filter = `drop-shadow(${(d * Math.cos(a)).toFixed(2)}px ${(d * Math.sin(a)).toFixed(2)}px ${(pt(sh, 'blurRad') / 2).toFixed(2)}px ${css(sc)})`; }
    if (inner.childNodes.length) {
      const flips = geo.mirrorX || geo.mirrorY ? `translate(${geo.mirrorX ? box.w : 0} ${geo.mirrorY ? box.h : 0}) scale(${geo.mirrorX ? -1 : 1} ${geo.mirrorY ? -1 : 1})` : geo.turn === 'down' ? 'matrix(0 1 1 0 0 0)' : geo.turn === 'up' ? `matrix(0 -1 1 0 0 ${box.h})` : '';
      g.append(turned(box, s('g', { transform: `translate(${box.x} ${box.y})${flips ? ' ' + flips : ''}` }, inner)));
    }
    const tx = kid(sp, 'txBody'); if (tx && (tx.textContent.trim() || tx.getElementsByTagName('a:fld').length)) { const tb = boxOf(kid(sp, 'txXfrm')), t = tb && [tb.x - b0.x, tb.y - b0.y, tb.x - b0.x + tb.w, tb.y - b0.y + tb.h]; g.append(turned({ ...box, rot: box.rot + (tb && tb.rot ? tb.rot - b0.rot : 0) }, writing(tx, box, { chain, ph, style, geo, flipped: box.fy, rl, textBox: t }), false)); }
    return g;
  }
  async function frame(gf, map, rl) { // a table, a chart, a diagram or an object from another program
    const b0 = boxOf(kid(gf, 'xfrm')), data = kid(gf, 'graphic/graphicData'); if (!b0 || !data) return null;
    const box = map(b0), at = x => s('g', { transform: `translate(${box.x} ${box.y})` }, x), tbl = kid(data, 'tbl');
    if (tbl) { const ctx = { ...base, link: e => rl[rid(e, 'id')]?.path || '' }, t = table(tbl, ctx), holder = s('foreignObject', { x: box.x, y: box.y, width: box.w, height: box.h }, h('div', `color:#${ink}`, t)); return holder; }
    const ch = kid(data, 'chart'); if (ch) { const r = rl[rid(ch, 'id')], doc = r && await parts.doc(r.path), c = doc && chart(doc, box.w, box.h, base); if (c) return at(c); missing.add('chart'); return at(blank(box, 'chart')); }
    const dg = kid(data, 'relIds');
    if (dg) {
      const dm = rl[rid(dg, 'dm')], model = dm && await parts.doc(dm.path), id = model && [...model.getElementsByTagName('*')].find(e => e.localName === 'dataModelExt')?.getAttribute('relId'), r = rl[id] || Object.values(rl).find(x => x.type === 'diagramDrawing'), doc = r && await parts.doc(r.path), tree = kid(doc, 'spTree');
      if (!tree) { missing.add('diagram'); return at(blank(box, 'diagram')); }
      const inside = await parts.relsOf(r.path); return s('g', {}, await each(tree, q => { const m = { ...q, x: q.x + b0.x, y: q.y + b0.y }; return map(m); }, inside));
    }
    const ole = kid(data, 'oleObj/pic'); if (ole) return shape(ole, map, rl);
    missing.add('object'); return at(blank(box, 'object'));
  }
  const blank = (b, what) => s('g', {}, s('rect', { width: b.w, height: b.h, fill: '#f1eef6', stroke: '#8a8199', 'stroke-dasharray': '4 3' }), s('text', { x: b.w / 2, y: b.h / 2, 'text-anchor': 'middle', 'font-size': 12, 'font-family': 'sans-serif', fill: '#5a5368', 'data-missing': what }));
  async function each(tree, map, rl, group, own = true) {
    const list = [];
    for (const e of all(tree)) {
      const n = e.localName; let g = null;
      if (!own && placeholder(e)) continue; // the texts of a template are not shown
      if (n === 'sp' || n === 'cxnSp' || n === 'pic') g = await shape(e, map, rl, group);
      else if (n === 'graphicFrame') g = await frame(e, map, rl);
      else if (n === 'contentPart') missing.add('ink');
      else if (n === 'grpSp') {
        const pr = kid(e, 'grpSpPr'), x = kid(pr, 'xfrm'), b0 = boxOf(x), co = kid(x, 'chOff'), ce = kid(x, 'chExt'), f = fillOf(pr); if (on(kid(e, 'nvGrpSpPr/cNvPr'), 'hidden')) continue;
        if (!b0) { g = s('g', {}, await each(e, map, rl, group, own)); } else {
          const b = map(b0), kx = co ? pt(co, 'x') : b0.x, ky = co ? pt(co, 'y') : b0.y, sx = pt(ce, 'cx') ? b.w / pt(ce, 'cx') : 1, sy = pt(ce, 'cy') ? b.h / pt(ce, 'cy') : 1;
          g = turned(b, await each(e, q => ({ ...q, x: b.x + (q.x - kx) * sx, y: b.y + (q.y - ky) * sy, w: q.w * sx, h: q.h * sy }), rl, f ? await paint(f, b, null, rl, group) : group, own));
        }
      }
      if (g) list.push(g);
    }
    return list;
  }

  // ---- the slide ----
  const full = { x: 0, y: 0, w: W, h: H };
  for (const [d, rl] of [[slide, rels], [layout.doc, layout.rels], [master.doc, master.rels]]) {
    const bg = kid(d, 'cSld/bg'); if (!bg) continue;
    const pr = kid(bg, 'bgPr'), ref = kid(bg, 'bgRef'), i = num(ref, 'idx'), f = pr ? fillOf(pr) : all(kid(fmt, i > 1000 ? 'bgFillStyleLst' : 'fillStyleLst'))[i > 1000 ? i - 1001 : i - 1], v = await paint(f, full, ref && color(ref), pr ? rl : theme.rels);
    out.append(s('rect', { width: W, height: H, fill: v === 'none' && ref ? css(color(ref)) || '#fff' : v, class: 'back' })); break;
  }
  const show = d => attr(d, 'showMasterSp') !== '0', self = q => q, treeOf = d => kid(d, 'cSld/spTree');
  if (show(slide) && layout.doc) { if (show(layout.doc) && master.doc) out.append(...await each(treeOf(master.doc), self, master.rels, null, false)); out.append(...await each(treeOf(layout.doc), self, layout.rels, null, false)); }
  out.append(...await each(treeOf(slide), self, rels));
  const nr = Object.values(rels).find(r => r.type === 'notesSlide'), nd = nr && await parts.doc(nr.path);
  const notes = nd ? kids(treeOf(nd), 'sp').filter(sp => placeholder(sp)?.type === 'body').map(sp => kids(kid(sp, 'txBody'), 'p').map(p => p.textContent).join('\n')).join('\n').trim() : '';
  return { svg: out, notes, missing: [...missing], hidden: attr(slide, 'show') === '0' };
}

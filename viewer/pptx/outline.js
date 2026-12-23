// A single shape outside a presentation (in a sheet or a document): its outline and colours, without gradients and effects.
import { attr, kid, num, on, s } from './xml.js';
import { custom, known, preset } from './shapes.js';
export function outline(e, w, h, pal, emu) { // `emu`: how many EMU are in the unit of w and h
  const pr = kid(e, 'spPr'), g = kid(pr, 'prstGeom'), own = kid(pr, 'custGeom'), st = kid(e, 'style'), ln = kid(pr, 'ln'), xf = kid(pr, 'xfrm'), name = attr(g, 'prst') || (e.localName === 'cxnSp' ? 'line' : 'rect'), hex = c => c ? '#' + c.hex : 'none', theme = ref => num(kid(st, ref), 'idx') ? pal.color(kid(st, ref)) : null;
  const fill = kid(pr, 'noFill') ? 'none' : hex(pal.color(kid(pr, 'solidFill')) || pal.color(kid(pr, 'gradFill/gsLst/gs')) || theme('fillRef')), stroke = kid(ln, 'noFill') ? 'none' : hex(pal.color(kid(ln, 'solidFill')) || theme('lnRef')), pt = 12700 / emu; // shapes count in points
  const geo = own ? custom(own, w / pt, h / pt) : preset(name, w / pt, h / pt, kid(g, 'avLst')), wide = Math.max(.75, num(ln, 'w', 9525) / 12700), svg = s('svg', { viewBox: `0 0 ${w / pt || 1} ${h / pt || 1}`, width: '100%', height: '100%', preserveAspectRatio: 'none' }, geo.paths.map(p => s('path', { d: p.d, fill: p.fill === 'no' ? 'none' : fill, stroke: p.stroke ? stroke : 'none', 'stroke-width': wide })));
  const line = geo.paths[0], end = (k, at) => { const t = attr(kid(ln, k), 'type'); if (!t || t === 'none' || !line || stroke === 'none') return; const id = 'ol' + Math.random().toString(36).slice(2); svg.prepend(s('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto-start-reverse' }, s('path', { d: 'M0 0L10 5L0 10Z', fill: stroke }))); svg.querySelector('svg>path')?.setAttribute(at, `url(#${id})`); }; end('headEnd', 'marker-start'); end('tailEnd', 'marker-end');
  svg.style.cssText = `position:absolute;inset:0;overflow:visible;rotate:${num(xf, 'rot') / 6e4}deg;scale:${on(xf, 'flipH') ? -1 : 1} ${on(xf, 'flipV') ? -1 : 1}`;
  return { svg, odd: !own && !known(name), text: geo.text ? geo.text.map(v => v * pt) : null };
}

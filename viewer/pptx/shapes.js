// The shapes of PowerPoint. Each is drawn into a box w × h and returns what to draw: a list of paths { d, fill, stroke } and where text goes.
// `fill`: '' as the shape, 'no' none, 'dark' / 'light' a shade of it. Adjustments come in thousandths of a percent, as in the file.
import { all, attr, kid, kids, num } from './xml.js';
const { PI, sin, cos, min, max, abs, sqrt, atan2 } = Math;
const f = v => +v.toFixed(2), P = (...pts) => pts.map(([x, y], i) => (i ? 'L' : 'M') + f(x) + ' ' + f(y)).join('') + 'Z', open = (...pts) => P(...pts).slice(0, -1);
const one = (d, text) => ({ paths: [{ d, fill: '', stroke: true }], text });
// an arc of an ellipse from one angle to another (degrees, clockwise from the right), as the start point and the command
const pos = (cx, cy, rx, ry, deg) => [cx + rx * cos(deg * PI / 180), cy + ry * sin(deg * PI / 180)];
const arc = (cx, cy, rx, ry, from, sweep, cmd = 'M') => {
  const [x, y] = pos(cx, cy, rx, ry, from); let d = `${cmd}${f(x)} ${f(y)}`;
  for (let left = max(-360, min(360, sweep || 0)), at = from; abs(left) > .001;) { const step = max(-180, min(180, left)); at += step; left -= step; const [a, b] = pos(cx, cy, rx, ry, at); d += `A${f(rx)} ${f(ry)} 0 0 ${sweep > 0 ? 1 : 0} ${f(a)} ${f(b)}`; }
  return d;
};
const oval = (cx, cy, rx, ry) => arc(cx, cy, rx, ry, 0, 360) + 'Z';
// a rectangle whose corners are round (+), cut (−) or plain (0): top left, top right, bottom right, bottom left
const corners = (w, h, [a, b, c, d]) => {
  const q = (r, x, y) => r > 0 ? `A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y)}` : `L${f(x)} ${f(y)}`;
  const [A, B, C, D] = [a, b, c, d].map(abs);
  return `M${f(A)} 0L${f(w - B)} 0${q(b, w, B)}L${f(w)} ${f(h - C)}${q(c, w - C, h)}L${f(D)} ${f(h)}${q(d, 0, h - D)}L0 ${f(A)}${q(a, A, 0)}Z`;
};
const polygon = (w, h, n, turn = -90) => {
  const pts = Array.from({ length: n }, (_, i) => pos(0, 0, 1, 1, turn + i * 360 / n)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = min(...xs), y0 = min(...ys), sx = w / (max(...xs) - x0), sy = h / (max(...ys) - y0);
  return P(...pts.map(([x, y]) => [(x - x0) * sx, (y - y0) * sy]));
};
const star = (w, h, n, inner) => P(...Array.from({ length: n * 2 }, (_, i) => pos(w / 2, h / 2, w / 2 * (i % 2 ? inner : 1), h / 2 * (i % 2 ? inner : 1), -90 + i * 180 / n)));
const starFit = (w, h, n, inner) => { // stars with an odd number of points fill the box
  const pts = Array.from({ length: n * 2 }, (_, i) => pos(0, 0, i % 2 ? inner : 1, i % 2 ? inner : 1, -90 + i * 180 / n)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = min(...xs), y0 = min(...ys);
  return P(...pts.map(([x, y]) => [(x - x0) * w / (max(...xs) - x0), (y - y0) * h / (max(...ys) - y0)]));
};
const turnPath = (pts, k, w, h) => pts.map(([x, y]) => k === 'left' ? [w - x, y] : k === 'down' ? [x, h - y] : [x, y]);
const arrowR = (w, h, a1, a2, tail = 0) => { const s = min(w, h), dx = min(w, s * a2), t = h * a1 / 2, m = h / 2; return [[0, m - t], [w - dx, m - t], [w - dx, 0], [w, m], [w - dx, h], [w - dx, m + t], [0, m + t], ...(tail ? [[dx * a1, m]] : [])]; };
const swap = pts => pts.map(([x, y]) => [y, x]);
const seal = (w, h, r) => P(...r.map(([x, y]) => [x * w / 21600, y * h / 21600]));
const cloud = (w, h) => {
  const b = [[.10, .36, .13, .20], [.25, .16, .15, .17], [.44, .11, .12, .14], [.61, .10, .12, .13], [.79, .16, .13, .16], [.90, .36, .11, .17], [.88, .62, .13, .20], [.70, .82, .13, .16], [.50, .88, .14, .14], [.28, .84, .14, .16], [.12, .66, .12, .17]];
  // the outline of overlapping circles: from one crossing with the neighbour to the next
  const cut = b.map(([x, y, rx, ry], i) => { const [X, Y, RX, RY] = b[(i + 1) % b.length]; let best = null; for (let t = 0; t < 360; t += 3) { const [px, py] = pos(x, y, rx, ry, t), q = abs(((px - X) / RX) ** 2 + ((py - Y) / RY) ** 2 - 1), out = (px - .5) ** 2 + (py - .5) ** 2; if (q < .16 && (!best || out > best[2])) best = [px, py, out]; } return best || [(x + X) / 2, (y + Y) / 2]; });
  return `M${f(cut.at(-1)[0] * w)} ${f(cut.at(-1)[1] * h)}` + b.map(([, , rx, ry], i) => `A${f(rx * w)} ${f(ry * h)} 0 ${0} 1 ${f(cut[i][0] * w)} ${f(cut[i][1] * h)}`).join('') + 'Z';
};
const brace = (w, h, r, mid, flip) => { // } from the top left to the bottom left with its tip on the right
  const x = v => f(flip ? w - v : v), sw = flip ? 0 : 1, no = flip ? 1 : 0, c = w / 2;
  return `M${x(0)} 0A${f(c)} ${f(r)} 0 0 ${sw} ${x(c)} ${f(r)}L${x(c)} ${f(mid - r)}A${f(c)} ${f(r)} 0 0 ${no} ${x(w)} ${f(mid)}A${f(c)} ${f(r)} 0 0 ${no} ${x(c)} ${f(mid + r)}L${x(c)} ${f(h - r)}A${f(c)} ${f(r)} 0 0 ${sw} ${x(0)} ${f(h)}`;
};
const bracket = (w, h, r, flip) => { const x = v => f(flip ? w - v : v), sw = flip ? 0 : 1; return `M${x(0)} 0A${f(w)} ${f(r)} 0 0 ${sw} ${x(w)} ${f(r)}L${x(w)} ${f(h - r)}A${f(w)} ${f(r)} 0 0 ${sw} ${x(0)} ${f(h)}`; };
const wavy = (w, h, a, n) => { const y = h * a, k = w / n; let d = `M0 ${f(y)}`; for (let i = 0; i < n; i++) d += `C${f((i + 1 / 3) * k)} ${f(y - y * 10 / 3)} ${f((i + 2 / 3) * k)} ${f(y + y * 10 / 3)} ${f((i + 1) * k)} ${f(y)}`; d += `L${f(w)} ${f(h - y)}`; for (let i = n - 1; i >= 0; i--) d += `C${f((i + 2 / 3) * k)} ${f(h - y + y * 10 / 3)} ${f((i + 1 / 3) * k)} ${f(h - y - y * 10 / 3)} ${f(i * k)} ${f(h - y)}`; return d + 'Z'; };
const drum = (w, h, ry) => ({ paths: [{ d: `M0 ${f(ry)}A${f(w / 2)} ${f(ry)} 0 0 0 ${f(w)} ${f(ry)}L${f(w)} ${f(h - ry)}A${f(w / 2)} ${f(ry)} 0 0 1 0 ${f(h - ry)}Z`, fill: '', stroke: true }, { d: oval(w / 2, ry, w / 2, ry), fill: 'light', stroke: true }], text: [0, ry * 2, w, h - ry] });
const plus = (w, h, x, y) => P([x, 0], [w - x, 0], [w - x, y], [w, y], [w, h - y], [w - x, h - y], [w - x, h], [x, h], [x, h - y], [0, h - y], [0, y], [x, y]);
const callout = (w, h, a, body, text) => { // a speech bubble: the tip is joined to the nearest side of the body
  const tx = w / 2 + w * a[0], ty = h / 2 + h * a[1], dx = tx - w / 2, dy = ty - h / 2;
  if (abs(dx) * h > abs(dy) * w) { const y = dy > 0 ? 7 / 12 : 1 / 6, X = dx > 0 ? w : 0; return { paths: [{ d: body + P([X, h * y], [tx, ty], [X, h * (y + .25)]), fill: '', stroke: false }, { d: body, fill: 'no', stroke: true, cut: [X, h * y, X, h * (y + .25), tx, ty] }], text }; }
  const x = dx > 0 ? 7 / 12 : 1 / 6, Y = dy > 0 ? h : 0; return { paths: [{ d: body + P([w * x, Y], [tx, ty], [w * (x + .25), Y]), fill: '', stroke: false }, { d: body, fill: 'no', stroke: true, cut: [w * x, Y, w * (x + .25), Y, tx, ty] }], text };
};
const lines = (d, ...more) => ({ paths: [{ d, fill: '', stroke: true }, ...more.map(x => ({ d: x, fill: 'no', stroke: true }))] });

const SHAPES = { __proto__: null,
  rect: (w, h) => one(P([0, 0], [w, 0], [w, h], [0, h])),
  roundRect: (w, h, a) => { const r = min(w, h) * min(.5, a(0, 16667)), i = r * .29289; return one(corners(w, h, [r, r, r, r]), [i, i, w - i, h - i]); },
  ellipse: (w, h) => one(oval(w / 2, h / 2, w / 2, h / 2), [w * .1464, h * .1464, w * .8536, h * .8536]),
  triangle: (w, h, a) => { const x = w * a(0, 50000); return one(P([0, h], [x, 0], [w, h]), [x / 2, h / 2, (x + w) / 2, h]); },
  rtTriangle: (w, h) => one(P([0, 0], [w, h], [0, h]), [w / 12, h * 7 / 12, w * 7 / 12, h * 11 / 12]),
  parallelogram: (w, h, a) => { const x = min(w, min(w, h) * a(0, 25000)); return one(P([0, h], [x, 0], [w, 0], [w - x, h]), [x * .7, h * .1, w - x * .7, h * .9]); },
  trapezoid: (w, h, a) => { const x = min(w / 2, min(w, h) * a(0, 25000)); return one(P([0, h], [x, 0], [w - x, 0], [w, h]), [x * .67, h * .1, w - x * .67, h]); },
  diamond: (w, h) => one(P([0, h / 2], [w / 2, 0], [w, h / 2], [w / 2, h]), [w / 4, h / 4, w * .75, h * .75]),
  pentagon: (w, h) => one(polygon(w, h, 5), [w * .19, h * .24, w * .81, h]),
  hexagon: (w, h, a) => { const x = min(w / 2, min(w, h) * a(0, 25000)); return one(P([0, h / 2], [x, 0], [w - x, 0], [w, h / 2], [w - x, h], [x, h]), [x * .7, h * .12, w - x * .7, h * .88]); },
  heptagon: (w, h) => one(polygon(w, h, 7), [w * .1, h * .2, w * .9, h * .8]),
  octagon: (w, h, a) => { const x = min(w, h) * min(.5, a(0, 29289)); return one(corners(w, h, [-x, -x, -x, -x]), [x / 2, x / 2, w - x / 2, h - x / 2]); },
  decagon: (w, h) => one(polygon(w, h, 10, 0), [w * .1, h * .1, w * .9, h * .9]), dodecagon: (w, h) => one(polygon(w, h, 12, 15), [w * .13, h * .13, w * .87, h * .87]),
  pie: (w, h, a) => { const s = a.deg(0, 0), e = a.deg(1, 270); return one(arc(w / 2, h / 2, w / 2, h / 2, s, ((e - s) % 360 + 360) % 360 || 360) + `L${f(w / 2)} ${f(h / 2)}Z`); },
  chord: (w, h, a) => { const s = a.deg(0, 45), e = a.deg(1, 270); return one(arc(w / 2, h / 2, w / 2, h / 2, s, ((e - s) % 360 + 360) % 360) + 'Z'); },
  arc: (w, h, a) => { const s = a.deg(0, 270), e = a.deg(1, 0), c = arc(w / 2, h / 2, w / 2, h / 2, s, ((e - s) % 360 + 360) % 360); return { paths: [{ d: c + `L${f(w / 2)} ${f(h / 2)}Z`, fill: '', stroke: false }, { d: c, fill: 'no', stroke: true }] }; },
  teardrop: (w, h, a) => { const k = a(0, 100000); return one(`M0 ${f(h / 2)}A${f(w / 2)} ${f(h / 2)} 0 0 1 ${f(w / 2)} 0Q${f(w / 2 + w * k / 4)} 0 ${f(w / 2 + w * k / 2)} ${f(h / 2 - h * k / 2)}Q${f(w)} ${f(h / 2 - h * k / 4)} ${f(w)} ${f(h / 2)}A${f(w / 2)} ${f(h / 2)} 0 0 1 0 ${f(h / 2)}Z`, [w * .146, h * .146, w * .854, h * .854]); },
  frame: (w, h, a) => { const x = min(w, h) * min(.5, a(0, 12500)); return one(P([0, 0], [w, 0], [w, h], [0, h]) + P([x, x], [x, h - x], [w - x, h - x], [w - x, x]), [x, x, w - x, h - x]); },
  halfFrame: (w, h, a) => { const s = min(w, h), y = s * a(0, 33333), x = s * a(1, 33333); return one(P([0, 0], [w, 0], [w - y * w / h, y], [x, y], [x, h - x * h / w], [0, h])); },
  corner: (w, h, a) => { const s = min(w, h), y = s * a(0, 50000), x = s * a(1, 50000); return one(P([0, 0], [x, 0], [x, h - y], [w, h - y], [w, h], [0, h]), [0, h - y, w, h]); },
  diagStripe: (w, h, a) => { const k = a(0, 50000); return one(P([0, h * k], [w * k, 0], [w, 0], [0, h])); },
  plus: (w, h, a) => { const x = min(w, h) * min(.5, a(0, 25000)); return one(plus(w, h, x, x), w > h ? [0, x, w, h - x] : [x, 0, w - x, h]); },
  plaque: (w, h, a) => { const r = min(w, h) * min(.5, a(0, 16667)), q = (x, y) => `A${f(r)} ${f(r)} 0 0 0 ${f(x)} ${f(y)}`; return one(`M${f(r)} 0L${f(w - r)} 0${q(w, r)}L${f(w)} ${f(h - r)}${q(w - r, h)}L${f(r)} ${f(h)}${q(0, h - r)}L0 ${f(r)}${q(r, 0)}Z`, [r * .7, r * .7, w - r * .7, h - r * .7]); },
  can: (w, h, a) => drum(w, h, min(h / 2, min(w, h) * a(0, 25000)) / 2),
  cube: (w, h, a) => { const y = min(w, h) * a(0, 25000), x = w - y; return { paths: [{ d: P([0, y], [x, y], [x, h], [0, h]), fill: '', stroke: true }, { d: P([0, y], [y, 0], [w, 0], [x, y]), fill: 'light', stroke: true }, { d: P([x, y], [w, 0], [w, h - y], [x, h]), fill: 'dark', stroke: true }], text: [0, y, x, h] }; },
  bevel: (w, h, a) => { const x = min(w, h) * min(.5, a(0, 12500)); return { paths: [{ d: P([x, x], [w - x, x], [w - x, h - x], [x, h - x]), fill: '', stroke: true }, { d: P([0, 0], [w, 0], [w - x, x], [x, x]), fill: 'light', stroke: true }, { d: P([0, 0], [x, x], [x, h - x], [0, h]), fill: 'light', stroke: true }, { d: P([w, 0], [w, h], [w - x, h - x], [w - x, x]), fill: 'dark', stroke: true }, { d: P([0, h], [x, h - x], [w - x, h - x], [w, h]), fill: 'dark', stroke: true }], text: [x, x, w - x, h - x] }; },
  donut: (w, h, a) => { const x = min(w, h) * min(.5, a(0, 25000)); return one(oval(w / 2, h / 2, w / 2, h / 2) + arc(w / 2, h / 2, w / 2 - x, h / 2 - x, 0, -360) + 'Z', [w * .146, h * .146, w * .854, h * .854]); },
  noSmoking: (w, h, a) => { const x = min(w, h) * min(.5, a(0, 18750)), rx = w / 2 - x, ry = h / 2 - x, t = atan2(h, w) * 180 / PI, g = Math.asin(min(1, x / 2 / min(rx, ry))) * 180 / PI; const seg = o => arc(w / 2, h / 2, rx, ry, o + t + g, 180 - 2 * g) + 'Z'; return { paths: [{ d: oval(w / 2, h / 2, w / 2, h / 2) + seg(0) + seg(180), fill: '', stroke: true, even: true }] }; },
  blockArc: (w, h, a) => { const s = a.deg(0, 180), e = a.deg(1, 0), x = min(w, h) * min(.5, a(2, 25000)), k = ((e - s) % 360 + 360) % 360; return one(arc(w / 2, h / 2, w / 2, h / 2, s, k) + arc(w / 2, h / 2, w / 2 - x, h / 2 - x, s + k, -k, 'L') + 'Z'); },
  foldedCorner: (w, h, a) => { const x = min(w, h) * a(0, 16667); return { paths: [{ d: P([0, 0], [w, 0], [w, h - x], [w - x, h], [0, h]), fill: '', stroke: true }, { d: P([w - x, h], [w - x * .8, h - x * .8], [w, h - x]), fill: 'dark', stroke: true }], text: [0, 0, w, h - x] }; },
  smileyFace: (w, h, a) => { const y = h * a(0, 4653), eye = x => oval(w * x, h * .35, w * .052, h * .052); return { paths: [{ d: oval(w / 2, h / 2, w / 2, h / 2), fill: '', stroke: true }, { d: eye(.34) + eye(.66), fill: 'dark', stroke: true }, { d: `M${f(w * .23)} ${f(h * .77 - y)}Q${f(w / 2)} ${f(h * .77 + y * 3)} ${f(w * .77)} ${f(h * .77 - y)}`, fill: 'no', stroke: true }], text: [w * .146, h * .146, w * .854, h * .854] }; },
  heart: (w, h) => one(`M${f(w / 2)} ${f(h / 4)}C${f(w * .708)} ${f(-h / 3)} ${f(w * 1.521)} ${f(h / 4)} ${f(w / 2)} ${f(h)}C${f(-w * .521)} ${f(h / 4)} ${f(w * .292)} ${f(-h / 3)} ${f(w / 2)} ${f(h / 4)}Z`, [w / 6, h / 4, w * 5 / 6, h * 2 / 3]),
  lightningBolt: (w, h) => one(seal(w, h, [[8472, 0], [12860, 6080], [11050, 6797], [16577, 12007], [14767, 12877], [21600, 21600], [10012, 14915], [12222, 13987], [5022, 9705], [7602, 8382], [0, 3890]])),
  sun: (w, h, a) => { const k = a(0, 25000), r = .5 - k; return { paths: [{ d: oval(w / 2, h / 2, w * r, h * r) + Array.from({ length: 8 }, (_, i) => { const t = i * 45, g = r + (.5 - r) * .25; return P(pos(w / 2, h / 2, w / 2, h / 2, t), pos(w / 2, h / 2, w * g, h * g, t + 13), pos(w / 2, h / 2, w * g, h * g, t - 13)); }).join(''), fill: '', stroke: true }], text: [w * (.5 - r * .7), h * (.5 - r * .7), w * (.5 + r * .7), h * (.5 + r * .7)] }; },
  moon: (w, h, a) => { const x = w * a(0, 50000), c = f((x - w / 4) / .75); return one(`M${f(w)} 0A${f(w)} ${f(h / 2)} 0 0 0 ${f(w)} ${f(h)}C${c} ${f(h * .8)} ${c} ${f(h * .2)} ${f(w)} 0Z`, [w * .12, h * .2, x, h * .8]); },
  cloud: (w, h) => one(cloud(w, h), [w * .14, h * .15, w * .8, h * .8]),
  leftBracket: (w, h, a) => ({ paths: [{ d: bracket(w, h, min(h / 2, min(w, h) * a(0, 8333)), true), fill: '', stroke: true }] }),
  rightBracket: (w, h, a) => ({ paths: [{ d: bracket(w, h, min(h / 2, min(w, h) * a(0, 8333)), false), fill: '', stroke: true }] }),
  leftBrace: (w, h, a) => ({ paths: [{ d: brace(w, h, min(h / 4, min(w, h) * a(0, 8333)), h * a(1, 50000), true), fill: '', stroke: true }] }),
  rightBrace: (w, h, a) => ({ paths: [{ d: brace(w, h, min(h / 4, min(w, h) * a(0, 8333)), h * a(1, 50000), false), fill: '', stroke: true }] }),
  bracketPair: (w, h, a) => { const r = min(w, h) * min(.5, a(0, 16667)); return { paths: [{ d: corners(w, h, [r, r, r, r]), fill: '', stroke: false }, { d: `M${f(r)} ${f(h)}A${f(r)} ${f(r)} 0 0 1 0 ${f(h - r)}L0 ${f(r)}A${f(r)} ${f(r)} 0 0 1 ${f(r)} 0M${f(w - r)} 0A${f(r)} ${f(r)} 0 0 1 ${f(w)} ${f(r)}L${f(w)} ${f(h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(w - r)} ${f(h)}`, fill: 'no', stroke: true }] }; },
  bracePair: (w, h, a) => { const r = min(w, h) * min(.25, a(0, 8333)), c = (sw, x, y) => `A${f(r)} ${f(r)} 0 0 ${sw} ${f(x)} ${f(y)}`, m = h / 2; const L = `M${f(r * 2)} ${f(h)}${c(1, r, h - r)}L${f(r)} ${f(m + r)}${c(0, 0, m)}${c(0, r, m - r)}L${f(r)} ${f(r)}${c(1, r * 2, 0)}`, R = `${f(w - r * 2)} 0${c(1, w - r, r)}L${f(w - r)} ${f(m - r)}${c(0, w, m)}${c(0, w - r, m + r)}L${f(w - r)} ${f(h - r)}${c(1, w - r * 2, h)}`; return { paths: [{ d: L + 'L' + R + 'Z', fill: '', stroke: false }, { d: L + 'M' + R, fill: 'no', stroke: true }], text: [r * 1.3, r * .3, w - r * 1.3, h - r * .3] }; },
  rightArrow: (w, h, a) => one(P(...arrowR(w, h, a(0, 50000), a(1, 50000))), [0, h * (1 - a(0, 50000)) / 2, w - min(w, h) * a(1, 50000) * (1 - a(0, 50000)), h * (1 + a(0, 50000)) / 2]),
  leftArrow: (w, h, a) => one(P(...turnPath(arrowR(w, h, a(0, 50000), a(1, 50000)), 'left', w, h)), [min(w, h) * a(1, 50000) * (1 - a(0, 50000)), h * (1 - a(0, 50000)) / 2, w, h * (1 + a(0, 50000)) / 2]),
  downArrow: (w, h, a) => one(P(...swap(arrowR(h, w, a(0, 50000), a(1, 50000)))), [w * (1 - a(0, 50000)) / 2, 0, w * (1 + a(0, 50000)) / 2, h - min(w, h) * a(1, 50000) * (1 - a(0, 50000))]),
  upArrow: (w, h, a) => one(P(...turnPath(swap(arrowR(h, w, a(0, 50000), a(1, 50000))), 'down', w, h)), [w * (1 - a(0, 50000)) / 2, min(w, h) * a(1, 50000) * (1 - a(0, 50000)), w * (1 + a(0, 50000)) / 2, h]),
  leftRightArrow: (w, h, a) => { const x = min(w / 2, min(w, h) * a(1, 50000)), t = h * a(0, 50000) / 2, m = h / 2; return one(P([0, m], [x, 0], [x, m - t], [w - x, m - t], [w - x, 0], [w, m], [w - x, h], [w - x, m + t], [x, m + t], [x, h]), [x / 2, m - t, w - x / 2, m + t]); },
  upDownArrow: (w, h, a) => { const y = min(h / 2, min(w, h) * a(1, 50000)), t = w * a(0, 50000) / 2, m = w / 2; return one(P([m, 0], [w, y], [m + t, y], [m + t, h - y], [w, h - y], [m, h], [0, h - y], [m - t, h - y], [m - t, y], [0, y]), [m - t, y / 2, m + t, h - y / 2]); },
  quadArrow: (w, h, a) => { const s = min(w, h), t = s * a(0, 22500) / 2, k = s * a(1, 22500), l = s * a(2, 22500), x = w / 2, y = h / 2; return one(P([0, y], [l, y - k], [l, y - t], [x - t, y - t], [x - t, l], [x - k, l], [x, 0], [x + k, l], [x + t, l], [x + t, y - t], [w - l, y - t], [w - l, y - k], [w, y], [w - l, y + k], [w - l, y + t], [x + t, y + t], [x + t, h - l], [x + k, h - l], [x, h], [x - k, h - l], [x - t, h - l], [x - t, y + t], [l, y + t], [l, y + k])); },
  bentArrow: (w, h, a) => { const s = min(w, h), t = s * a(0, 25000), k = s * a(1, 25000), l = s * a(2, 25000), r = min(s * a(3, 43750), w - l, h), i = max(0, r - t), y = k - t / 2; return one(`M0 ${f(h)}L0 ${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(y)}L${f(w - l)} ${f(y)}L${f(w - l)} 0L${f(w)} ${f(k)}L${f(w - l)} ${f(k * 2)}L${f(w - l)} ${f(y + t)}L${f(t + i)} ${f(y + t)}A${f(i)} ${f(i)} 0 0 0 ${f(t)} ${f(y + t + i)}L${f(t)} ${f(h)}Z`); },
  uturnArrow: (w, h, a) => { const s = min(w, h), t = s * a(0, 25000), k = s * a(1, 25000), l = s * a(2, 25000), b = h * a(4, 75000), R = w - k + t / 2, r = min(s * a(3, 43750), R / 2, b - l), i = max(0, r - t); return one(`M0 ${f(h)}L0 ${f(r)}A${f(r)} ${f(r)} 0 0 1 ${f(r)} 0L${f(R - r)} 0A${f(r)} ${f(r)} 0 0 1 ${f(R)} ${f(r)}L${f(R)} ${f(b - l)}L${f(w)} ${f(b - l)}L${f(w - k)} ${f(b)}L${f(w - 2 * k)} ${f(b - l)}L${f(R - t)} ${f(b - l)}L${f(R - t)} ${f(t + i)}A${f(i)} ${f(i)} 0 0 0 ${f(R - t - i)} ${f(t)}L${f(t + i)} ${f(t)}A${f(i)} ${f(i)} 0 0 0 ${f(t)} ${f(t + i)}L${f(t)} ${f(h)}Z`); },
  bentUpArrow: (w, h, a) => { const s = min(w, h), t = s * a(0, 25000), k = s * a(1, 25000), l = s * a(2, 25000), x = w - k; return one(P([0, h - t], [x - t / 2, h - t], [x - t / 2, l], [w - 2 * k, l], [x, 0], [w, l], [x + t / 2, l], [x + t / 2, h], [0, h])); },
  leftUpArrow: (w, h, a) => { const s = min(w, h), t = s * a(0, 25000), k = s * a(1, 25000), l = s * a(2, 25000), x = w - k, y = h - k; return one(P([0, y], [l, h - 2 * k], [l, y - t / 2], [x - t / 2, y - t / 2], [x - t / 2, l], [w - 2 * k, l], [x, 0], [w, l], [x + t / 2, l], [x + t / 2, y + t / 2], [l, y + t / 2], [l, h])); },
  leftRightUpArrow: (w, h, a) => { const s = min(w, h), t = s * a(0, 25000), k = s * a(1, 25000), l = s * a(2, 25000), x = w / 2, y = h - k; return one(P([0, y], [l, h - 2 * k], [l, y - t / 2], [x - t / 2, y - t / 2], [x - t / 2, l], [x - k, l], [x, 0], [x + k, l], [x + t / 2, l], [x + t / 2, y - t / 2], [w - l, y - t / 2], [w - l, h - 2 * k], [w, y], [w - l, h], [w - l, y + t / 2], [l, y + t / 2], [l, h])); },
  curvedRightArrow: (w, h, a) => { const s = min(w, h), t = s * a(0, 25000), k = s * a(1, 50000), l = min(w, s * a(2, 25000)), y = (h - k / 2 - t / 2) / 2, e = h - k / 2; return { paths: [{ d: `M${f(w)} 0A${f(w)} ${f(y)} 0 0 0 ${f(w * .02)} ${f(y + t / 2)}A${f(w)} ${f(y)} 0 0 1 ${f(w)} ${f(t)}Z`, fill: 'dark', stroke: true }, { d: `M0 ${f(y)}A${f(w)} ${f(y)} 0 0 0 ${f(w - l)} ${f(e - t / 2)}L${f(w - l)} ${f(h - k)}L${f(w)} ${f(e)}L${f(w - l)} ${f(h)}L${f(w - l)} ${f(e + t / 2)}A${f(w)} ${f(y)} 0 0 1 0 ${f(y + t)}Z`, fill: '', stroke: true }] }; },
  stripedRightArrow: (w, h, a) => { const s = min(w, h), dx = s * a(1, 50000), t = h * a(0, 50000) / 2, m = h / 2, q = (x, y) => P([x, m - t], [y, m - t], [y, m + t], [x, m + t]); return one(q(0, s / 32) + q(s / 16, s / 8) + P([s * 5 / 32, m - t], [w - dx, m - t], [w - dx, 0], [w, m], [w - dx, h], [w - dx, m + t], [s * 5 / 32, m + t]), [s * 5 / 32, m - t, w - dx / 2, m + t]); },
  notchedRightArrow: (w, h, a) => one(P(...arrowR(w, h, a(0, 50000), a(1, 50000), 1)), [min(w, h) * .25, h * (1 - a(0, 50000)) / 2, w - min(w, h) * .25, h * (1 + a(0, 50000)) / 2]),
  homePlate: (w, h, a) => { const x = min(w, min(w, h) * a(0, 50000)); return one(P([0, 0], [w - x, 0], [w, h / 2], [w - x, h], [0, h]), [0, 0, w - x / 2, h]); },
  chevron: (w, h, a) => { const x = min(w, min(w, h) * a(0, 50000)); return one(P([0, 0], [w - x, 0], [w, h / 2], [w - x, h], [0, h], [x, h / 2]), [x, 0, w - x, h]); },
  rightArrowCallout: (w, h, a) => { const s = min(w, h), t = s * a(0, 25000) / 2, k = s * a(1, 25000), l = s * a(2, 25000), x = w * a(3, 64977), m = h / 2; return one(P([0, 0], [x, 0], [x, m - t], [w - l, m - t], [w - l, m - k], [w, m], [w - l, m + k], [w - l, m + t], [x, m + t], [x, h], [0, h]), [0, 0, x, h]); },
  leftArrowCallout: (w, h, a) => { const r = SHAPES.rightArrowCallout(w, h, a); return { ...r, mirrorX: true, text: [w - r.text[2], 0, w, h] }; },
  downArrowCallout: (w, h, a) => { const s = min(w, h), t = s * a(0, 25000) / 2, k = s * a(1, 25000), l = s * a(2, 25000), y = h * a(3, 64977), m = w / 2; return one(P([0, 0], [w, 0], [w, y], [m + t, y], [m + t, h - l], [m + k, h - l], [m, h], [m - k, h - l], [m - t, h - l], [m - t, y], [0, y]), [0, 0, w, y]); },
  upArrowCallout: (w, h, a) => { const r = SHAPES.downArrowCallout(w, h, a); return { ...r, mirrorY: true, text: [0, h - r.text[3], w, h] }; },
  circularArrow: (w, h, a) => { const s = min(w, h), t = s * a(0, 12500), from = a.deg(3, 180), to = a.deg(2, 340.75), R = [w / 2 - t / 2 - t * .3, h / 2 - t / 2 - t * .3], o = t / 2, k = ((to - from) % 360 + 360) % 360, end = from + k - 14, c = [w / 2, h / 2]; return one(arc(...c, R[0] + o, R[1] + o, from, k - 14) + `L${pos(...c, R[0] + o * 2, R[1] + o * 2, end).map(f).join(' ')}L${pos(...c, R[0], R[1], end + 16).map(f).join(' ')}L${pos(...c, R[0] - o * 2, R[1] - o * 2, end).map(f).join(' ')}` + arc(...c, R[0] - o, R[1] - o, end, -(k - 14), 'L') + 'Z'); },
  mathPlus: (w, h, a) => { const t = min(w, h) * a(0, 23520) / 2, x = w * .1325, y = h * .1325, X = w / 2, Y = h / 2; return one(P([x, Y - t], [X - t, Y - t], [X - t, y], [X + t, y], [X + t, Y - t], [w - x, Y - t], [w - x, Y + t], [X + t, Y + t], [X + t, h - y], [X - t, h - y], [X - t, Y + t], [x, Y + t])); },
  mathMinus: (w, h, a) => { const t = h * a(0, 23520) / 2, x = w * .1325; return one(P([x, h / 2 - t], [w - x, h / 2 - t], [w - x, h / 2 + t], [x, h / 2 + t])); },
  mathMultiply: (w, h, a) => { const t = min(w, h) * a(0, 23520) / 2, g = atan2(h, w), L = sqrt(w * w + h * h) * .26, u = [cos(g), sin(g)], v = [-sin(g), cos(g)], X = w / 2, Y = h / 2, at = (p, q) => [X + u[0] * p + v[0] * q, Y + u[1] * p + v[1] * q], bar = sx => { const q = [[-L, -t], [L, -t], [L, t], [-L, t]].map(p => at(...p)); return P(...(sx ? q.map(([x, y]) => [w - x, y]).reverse() : q)); }; return { paths: [{ d: bar(0) + bar(1), fill: '', stroke: false }] }; },
  mathDivide: (w, h, a) => { const t = h * a(0, 23520) / 2, r = h * a(2, 11760), g = h * a(1, 5880), x = w * .1325; return one(P([x, h / 2 - t], [w - x, h / 2 - t], [w - x, h / 2 + t], [x, h / 2 + t]) + oval(w / 2, h / 2 - t - g - r, r, r) + oval(w / 2, h / 2 + t + g + r, r, r)); },
  mathEqual: (w, h, a) => { const t = h * a(0, 23520), g = h * a(1, 11760) / 2, x = w * .1325, m = h / 2; return one(P([x, m - g - t], [w - x, m - g - t], [w - x, m - g], [x, m - g]) + P([x, m + g], [w - x, m + g], [w - x, m + g + t], [x, m + g + t])); },
  mathNotEqual: (w, h, a) => { const e = SHAPES.mathEqual(w, h, (i, d) => a(i === 1 ? 2 : i, d)).paths[0].d, t = h * a(0, 23520) / 2, k = h * .17; return { paths: [{ d: e, fill: '', stroke: true }, { d: P([w / 2 + k - t, h * .1], [w / 2 + k + t, h * .1], [w / 2 - k + t, h * .9], [w / 2 - k - t, h * .9]), fill: '', stroke: true }] }; },
  irregularSeal1: (w, h) => one(seal(w, h, [[10800, 5800], [14522, 0], [14155, 5325], [18380, 4457], [16702, 7315], [21097, 8137], [17607, 10475], [21600, 13290], [16837, 12942], [18145, 18095], [14020, 14457], [13247, 19737], [10532, 14935], [8485, 21600], [7715, 15627], [4762, 17617], [5667, 13937], [135, 14587], [3722, 11775], [0, 8615], [4627, 7617], [370, 2295], [7312, 6320], [8352, 2295]]), [w * .22, h * .29, w * .76, h * .62]),
  irregularSeal2: (w, h) => one(seal(w, h, [[11462, 4342], [14790, 0], [14525, 5777], [18007, 3172], [16380, 6532], [21600, 6645], [16985, 9402], [18270, 11290], [16380, 12310], [18877, 15632], [14640, 14350], [14942, 17370], [12180, 15935], [11612, 18842], [9872, 17370], [8700, 19712], [7527, 18125], [4917, 21600], [4805, 18240], [1285, 17825], [3330, 15370], [0, 12877], [3935, 11592], [1172, 8270], [5372, 7817], [4502, 3625], [8550, 6382], [9722, 1887]]), [w * .25, h * .3, w * .72, h * .7]),
  ribbon2: (w, h, a) => { const y = h * a(0, 16667), x = w * a(1, 50000) / 2, m = w / 2, e = w / 8; return { paths: [{ d: P([0, y], [m - x + e * .5, y], [m - x + e * .5, h], [0, h], [e, (y + h) / 2]) + P([w, y], [m + x - e * .5, y], [m + x - e * .5, h], [w, h], [w - e, (y + h) / 2]), fill: '', stroke: true }, { d: P([m - x, h - y], [m - x + e * .5, h], [m - x + e * .5, h - y]) + P([m + x, h - y], [m + x - e * .5, h], [m + x - e * .5, h - y]), fill: 'dark', stroke: true }, { d: P([m - x, 0], [m + x, 0], [m + x, h - y], [m - x, h - y]), fill: '', stroke: true }], text: [m - x, 0, m + x, h - y] }; },
  ribbon: (w, h, a) => { const r = SHAPES.ribbon2(w, h, a); return { ...r, mirrorY: true, text: [r.text[0], h - r.text[3], r.text[2], h] }; },
  wave: (w, h, a) => one(wavy(w, h, a(0, 12500), 1), [0, h * .25, w, h * .75]), doubleWave: (w, h, a) => one(wavy(w, h, a(0, 6250), 2), [0, h * .15, w, h * .85]),
  snip1Rect: (w, h, a) => one(corners(w, h, [0, -min(w, h) * a(0, 16667), 0, 0])), snip2SameRect: (w, h, a) => { const s = min(w, h), t = s * a(0, 16667), b = s * a(1, 0); return one(corners(w, h, [-t, -t, -b, -b])); },
  snip2DiagRect: (w, h, a) => { const s = min(w, h), t = s * a(0, 0), b = s * a(1, 16667); return one(corners(w, h, [-t, -b, -t, -b])); }, snipRoundRect: (w, h, a) => { const s = min(w, h); return one(corners(w, h, [s * a(0, 16667), -s * a(1, 16667), 0, 0])); },
  round1Rect: (w, h, a) => one(corners(w, h, [0, min(w, h) * a(0, 16667), 0, 0])), round2SameRect: (w, h, a) => { const s = min(w, h), t = s * a(0, 16667), b = s * a(1, 0); return one(corners(w, h, [t, t, b, b])); },
  round2DiagRect: (w, h, a) => { const s = min(w, h), t = s * a(0, 16667), b = s * a(1, 0); return one(corners(w, h, [t, b, t, b])); },
  flowChartInputOutput: (w, h) => one(P([0, h], [w / 5, 0], [w, 0], [w * .8, h]), [w / 5, 0, w * .8, h]),
  flowChartPredefinedProcess: (w, h) => ({ ...lines(P([0, 0], [w, 0], [w, h], [0, h]), `M${f(w / 8)} 0V${f(h)}M${f(w * 7 / 8)} 0V${f(h)}`), text: [w / 8, 0, w * 7 / 8, h] }),
  flowChartInternalStorage: (w, h) => ({ ...lines(P([0, 0], [w, 0], [w, h], [0, h]), `M${f(w / 8)} 0V${f(h)}M0 ${f(h / 8)}H${f(w)}`), text: [w / 8, h / 8, w, h] }),
  flowChartDocument: (w, h) => one(`M0 0H${f(w)}V${f(h * .802)}C${f(w / 2)} ${f(h * .802)} ${f(w / 2)} ${f(h * 1.108)} 0 ${f(h * .934)}Z`, [0, 0, w, h * .8]),
  flowChartMultidocument: (w, h) => { const page = (x, y) => { const W = w * .861, H = h * .846; return `M${f(x)} ${f(y)}H${f(x + W)}V${f(y + H * .82)}C${f(x + W / 2)} ${f(y + H * .82)} ${f(x + W / 2)} ${f(y + H * 1.1)} ${f(x)} ${f(y + H * .94)}Z`; }; return { paths: [page(w * .139, 0), page(w * .07, h * .084), page(0, h * .168)].map(d => ({ d, fill: '', stroke: true })), text: [0, h * .17, w * .86, h * .85] }; },
  flowChartTerminator: (w, h) => { const r = min(h / 2, w / 2); return one(corners(w, h, [r, r, r, r]), [r * .3, h * .146, w - r * .3, h * .854]); },
  flowChartPreparation: (w, h) => one(P([0, h / 2], [w / 5, 0], [w * .8, 0], [w, h / 2], [w * .8, h], [w / 5, h]), [w / 5, 0, w * .8, h]),
  flowChartManualInput: (w, h) => one(P([0, h / 5], [w, 0], [w, h], [0, h]), [0, h / 5, w, h]), flowChartManualOperation: (w, h) => one(P([0, 0], [w, 0], [w * .8, h], [w / 5, h]), [w / 5, 0, w * .8, h]),
  flowChartOffpageConnector: (w, h) => one(P([0, 0], [w, 0], [w, h * .8], [w / 2, h], [0, h * .8]), [0, 0, w, h * .8]), flowChartPunchedCard: (w, h) => one(P([w / 5, 0], [w, 0], [w, h], [0, h], [0, h / 5]), [0, h / 5, w, h]),
  flowChartPunchedTape: (w, h) => one(wavy(w, h, .1, 1), [0, h / 5, w, h * .8]),
  flowChartSummingJunction: (w, h) => lines(oval(w / 2, h / 2, w / 2, h / 2), `M${f(w * .146)} ${f(h * .146)}L${f(w * .854)} ${f(h * .854)}M${f(w * .854)} ${f(h * .146)}L${f(w * .146)} ${f(h * .854)}`), flowChartOr: (w, h) => lines(oval(w / 2, h / 2, w / 2, h / 2), `M${f(w / 2)} 0V${f(h)}M0 ${f(h / 2)}H${f(w)}`),
  flowChartCollate: (w, h) => one(P([0, 0], [w, 0], [w / 2, h / 2]) + P([w / 2, h / 2], [w, h], [0, h])), flowChartSort: (w, h) => lines(P([0, h / 2], [w / 2, 0], [w, h / 2], [w / 2, h]), `M0 ${f(h / 2)}H${f(w)}`),
  flowChartExtract: (w, h) => one(P([0, h], [w / 2, 0], [w, h]), [w / 4, h / 2, w * .75, h]), flowChartMerge: (w, h) => one(P([0, 0], [w, 0], [w / 2, h]), [w / 4, 0, w * .75, h / 2]),
  flowChartOnlineStorage: (w, h) => one(`M${f(w / 6)} 0H${f(w)}A${f(w / 6)} ${f(h / 2)} 0 0 0 ${f(w)} ${f(h)}H${f(w / 6)}A${f(w / 6)} ${f(h / 2)} 0 0 1 ${f(w / 6)} 0Z`, [w / 6, 0, w * 5 / 6, h]), flowChartDelay: (w, h) => one(`M0 0H${f(w / 2)}A${f(w / 2)} ${f(h / 2)} 0 0 1 ${f(w / 2)} ${f(h)}H0Z`, [0, h * .146, w * .854, h * .854]),
  flowChartMagneticTape: (w, h) => one(arc(w / 2, h / 2, w / 2, h / 2, 90, 315) + `L${f(w)} ${f(h * .854)}V${f(h)}Z`, [w * .146, h * .146, w * .854, h * .854]), flowChartMagneticDisk: (w, h) => drum(w, h, h / 6),
  flowChartMagneticDrum: (w, h) => ({ paths: [{ d: `M${f(w / 6)} 0H${f(w * 5 / 6)}A${f(w / 6)} ${f(h / 2)} 0 0 1 ${f(w * 5 / 6)} ${f(h)}H${f(w / 6)}A${f(w / 6)} ${f(h / 2)} 0 0 1 ${f(w / 6)} 0Z`, fill: '', stroke: true }, { d: `M${f(w * 5 / 6)} 0A${f(w / 6)} ${f(h / 2)} 0 0 0 ${f(w * 5 / 6)} ${f(h)}`, fill: 'no', stroke: true }], text: [w / 6, 0, w * 2 / 3, h] }),
  flowChartDisplay: (w, h) => one(`M0 ${f(h / 2)}L${f(w / 6)} 0H${f(w * 5 / 6)}A${f(w / 6)} ${f(h / 2)} 0 0 1 ${f(w * 5 / 6)} ${f(h)}H${f(w / 6)}Z`, [w / 6, 0, w * 5 / 6, h]),
  wedgeRectCallout: (w, h, a) => callout(w, h, [a(0, -20833), a(1, 62500)], P([0, 0], [w, 0], [w, h], [0, h])),
  wedgeRoundRectCallout: (w, h, a) => { const r = min(w, h) * a(2, 16667); return callout(w, h, [a(0, -20833), a(1, 62500)], corners(w, h, [r, r, r, r])); },
  wedgeEllipseCallout: (w, h, a) => { const tx = w / 2 + w * a(0, -20833), ty = h / 2 + h * a(1, 62500), t = atan2((ty - h / 2) * w, (tx - w / 2) * h) * 180 / PI; return one(arc(w / 2, h / 2, w / 2, h / 2, t + 11, 338) + `L${f(tx)} ${f(ty)}Z`, [w * .146, h * .146, w * .854, h * .854]); },
  cloudCallout: (w, h, a) => { const tx = w / 2 + w * a(0, -20833), ty = h / 2 + h * a(1, 62500), s = min(w, h), k = t => [w / 2 + (tx - w / 2) * t, h / 2 + (ty - h / 2) * t]; return { paths: [{ d: cloud(w, h), fill: '', stroke: true }, ...[[1, .028], [.9, .05], [.8, .075]].map(([t, r]) => ({ d: oval(...k(t), s * r, s * r), fill: '', stroke: true }))], text: [w * .14, h * .15, w * .8, h * .8] }; },
  borderCallout1: (w, h, a) => ({ ...lines(P([0, 0], [w, 0], [w, h], [0, h]), `M${f(w * a(1, -8333))} ${f(h * a(0, 18750))}L${f(w * a(3, -38333))} ${f(h * a(2, 112500))}`) }),
  line: (w, h) => ({ paths: [{ d: open([0, 0], [w, h]), fill: 'no', stroke: true, line: true }] }),
  bentConnector2: (w, h) => ({ paths: [{ d: open([0, 0], [w, 0], [w, h]), fill: 'no', stroke: true, line: true }] }),
  bentConnector3: (w, h, a) => { const x = w * a(0, 50000); return { paths: [{ d: open([0, 0], [x, 0], [x, h], [w, h]), fill: 'no', stroke: true, line: true }] }; },
  bentConnector4: (w, h, a) => { const x = w * a(0, 50000), y = h * a(1, 50000); return { paths: [{ d: open([0, 0], [x, 0], [x, y], [w, y], [w, h]), fill: 'no', stroke: true, line: true }] }; },
  bentConnector5: (w, h, a) => { const x = w * a(0, 50000), y = h * a(1, 50000), z = w * a(2, 50000); return { paths: [{ d: open([0, 0], [x, 0], [x, y], [z, y], [z, h], [w, h]), fill: 'no', stroke: true, line: true }] }; },
  curvedConnector2: (w, h) => ({ paths: [{ d: `M0 0C${f(w / 2)} 0 ${f(w)} ${f(h / 2)} ${f(w)} ${f(h)}`, fill: 'no', stroke: true, line: true }] }),
  curvedConnector3: (w, h, a) => { const x = w * a(0, 50000); return { paths: [{ d: `M0 0C${f(x / 2)} 0 ${f(x)} ${f(h / 4)} ${f(x)} ${f(h / 2)}C${f(x)} ${f(h * .75)} ${f((x + w) / 2)} ${f(h)} ${f(w)} ${f(h)}`, fill: 'no', stroke: true, line: true }] }; },
};
for (const [n, k, d] of [[4, 4, 12500 / 50000], [6, 6, .577], [8, 8, .75], [12, 12, .75], [16, 16, .75], [24, 24, .75], [32, 32, .75]]) SHAPES['star' + n] = (w, h, a) => one(star(w, h, k, min(1, a(0, d * 50000) * 2)), [w * .25, h * .25, w * .75, h * .75]);
SHAPES.star5 = (w, h) => one(starFit(w, h, 5, .382), [w * .31, h * .38, w * .69, h * .76]); SHAPES.star7 = (w, h) => one(starFit(w, h, 7, .692), [w * .2, h * .25, w * .8, h * .8]); SHAPES.star10 = (w, h) => one(star(w, h, 10, .85), [w * .2, h * .2, w * .8, h * .8]);
Object.assign(SHAPES, { flowChartProcess: SHAPES.rect, flowChartAlternateProcess: SHAPES.roundRect, flowChartDecision: SHAPES.diamond, flowChartConnector: SHAPES.ellipse, straightConnector1: SHAPES.line, lineInv: (w, h) => ({ paths: [{ d: open([0, h], [w, 0]), fill: 'no', stroke: true, line: true }] }) });
for (const [k, like] of [['curvedLeftArrow', 'curvedRightArrow']]) SHAPES[k] = (w, h, a) => ({ ...SHAPES[like](w, h, a), mirrorX: true });
// the arrows bent upwards and downwards are the one to the right, turned
const turned = (w, h, a, up) => { const r = SHAPES.curvedRightArrow(h, w, a); return { ...r, turn: up ? 'up' : 'down' }; };
SHAPES.curvedDownArrow = (w, h, a) => turned(w, h, a, false); SHAPES.curvedUpArrow = (w, h, a) => turned(w, h, a, true);
for (const k of ['accentCallout1', 'callout1', 'accentBorderCallout1', 'borderCallout2', 'borderCallout3', 'callout2', 'callout3', 'accentCallout2', 'accentCallout3', 'accentBorderCallout2', 'accentBorderCallout3']) SHAPES[k] = SHAPES.borderCallout1;

export const known = name => name in SHAPES;
export const NAMES = Object.keys(SHAPES);
export function preset(name, w, h, avLst) {
  const given = {}; let i = 0;
  for (const g of kids(avLst, 'gd')) { const v = Number((attr(g, 'fmla') || '').split(' ').pop()), n = attr(g, 'name') || '', k = /\d+$/.test(n) ? Number(/\d+$/.exec(n)[0]) - 1 : i; if (Number.isFinite(v)) given[k] = v; i++; }
  const a = (k, d) => (given[k] ?? d) / 1e5; a.deg = (k, d) => given[k] !== undefined ? given[k] / 6e4 : d;
  return (SHAPES[name] || SHAPES.rect)(w, h, a);
}

// A shape drawn by hand: points given by formulas ("*/ w 1 2" is w × 1 / 2).
export function custom(geom, W, H) { // the size in points; the formulas count in EMU
  const PT = 12700, w = W * PT, h = H * PT;
  const v = { w, h, l: 0, t: 0, r: w, b: h, hc: w / 2, vc: h / 2, ss: min(w, h), ls: max(w, h), cd2: 108e5, cd4: 54e5, cd8: 27e5, '3cd4': 162e5, '3cd8': 81e5, '5cd8': 135e5, '7cd8': 189e5 };
  for (const n of [2, 3, 4, 5, 6, 8, 10, 12, 16, 32]) { v['wd' + n] = w / n; v['hd' + n] = h / n; v['ssd' + n] = v.ss / n; }
  const val = x => { const n = Number(x); return Number.isFinite(n) && x !== '' ? n : v[x] ?? 0; }, rad = x => x / 6e4 * PI / 180;
  const OPS = { __proto__: null, val: x => x, '*/': (x, y, z) => z ? x * y / z : 0, '+-': (x, y, z) => x + y - z, '+/': (x, y, z) => z ? (x + y) / z : 0, '?:': (x, y, z) => x > 0 ? y : z, abs, max, min, sqrt, pin: (x, y, z) => max(x, min(y, z)), sin: (x, y) => x * sin(rad(y)), cos: (x, y) => x * cos(rad(y)), tan: (x, y) => x * Math.tan(rad(y)), at2: (x, y) => atan2(y, x) * 180 / PI * 6e4, mod: (x, y, z) => sqrt(x * x + y * y + z * z), cat2: (x, y, z) => x * cos(atan2(z, y)), sat2: (x, y, z) => x * sin(atan2(z, y)) };
  for (const g of [...kids(kid(geom, 'avLst'), 'gd'), ...kids(kid(geom, 'gdLst'), 'gd')]) { const [op, ...x] = (attr(g, 'fmla') || '').trim().split(/\s+/); v[attr(g, 'name')] = OPS[op] ? OPS[op](...x.map(val)) : 0; }
  const paths = kids(kid(geom, 'pathLst'), 'path').map(p => {
    const sx = num(p, 'w') ? W / num(p, 'w') : 1 / PT, sy = num(p, 'h') ? H / num(p, 'h') : 1 / PT; let d = '', x = 0, y = 0;
    const at = e => [val(attr(e, 'x')) * sx, val(attr(e, 'y')) * sy];
    for (const c of all(p)) {
      const pts = kids(c, 'pt').map(at);
      if (pts.length) [x, y] = pts.at(-1);
      if (c.localName === 'moveTo') d += `M${f(x)} ${f(y)}`; else if (c.localName === 'lnTo') d += `L${f(x)} ${f(y)}`;
      else if (c.localName === 'cubicBezTo' && pts.length === 3) d += 'C' + pts.map(q => q.map(f).join(' ')).join(' '); else if (c.localName === 'quadBezTo' && pts.length === 2) d += 'Q' + pts.map(q => q.map(f).join(' ')).join(' ');
      else if (c.localName === 'close') d += 'Z';
      else if (c.localName === 'arcTo') { const rx = val(attr(c, 'wR')) * sx, ry = val(attr(c, 'hR')) * sy, st = val(attr(c, 'stAng')) / 6e4, sw = val(attr(c, 'swAng')) / 6e4, cx = x - rx * cos(st * PI / 180), cy = y - ry * sin(st * PI / 180); d += arc(cx, cy, rx, ry, st, sw, 'L'); [x, y] = pos(cx, cy, rx, ry, st + sw); }
    }
    const fill = attr(p, 'fill') || 'norm';
    return { d, fill: fill === 'none' ? 'no' : /dark/i.test(fill) ? 'dark' : /light/i.test(fill) ? 'light' : '', stroke: attr(p, 'stroke') !== '0' && attr(p, 'stroke') !== 'false', line: !/Z/.test(d) };
  });
  const r = kid(geom, 'rect');
  return { paths, text: r && attr(r, 'l') ? ['l', 't', 'r', 'b'].map(k => val(attr(r, k)) / PT) : undefined };
}

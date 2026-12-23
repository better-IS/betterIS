// Colours: named directly, by a preset name, or through the theme (bg1, tx1, accent1…), and then made lighter, darker or transparent.
import { all, attr, kid, kids, num } from './xml.js';
const PRESET = { __proto__: null, black: '000000', white: 'FFFFFF', red: 'FF0000', green: '008000', blue: '0000FF', yellow: 'FFFF00', gray: '808080', grey: '808080', orange: 'FFA500', purple: '800080', cyan: '00FFFF', magenta: 'FF00FF', lime: '00FF00', navy: '000080', teal: '008080', maroon: '800000', olive: '808000', silver: 'C0C0C0', brown: 'A52A2A', pink: 'FFC0CB', gold: 'FFD700', darkBlue: '00008B', dkBlue: '00008B', darkRed: '8B0000', dkRed: '8B0000', darkGreen: '006400', dkGreen: '006400', lightGray: 'D3D3D3', ltGray: 'D3D3D3', darkGray: 'A9A9A9', dkGray: 'A9A9A9', lightBlue: 'ADD8E6', ltBlue: 'ADD8E6', lightGreen: '90EE90', ltGreen: '90EE90', lightYellow: 'FFFFE0', ltYellow: 'FFFFE0' };
const HEX = /^[0-9a-f]{6}$/i, unit = v => Math.max(0, Math.min(1, v));
const toRgb = hex => [0, 2, 4].map(k => parseInt(hex.slice(k, k + 2), 16) / 255), toHex = c => c.map(v => Math.round(unit(v) * 255).toString(16).padStart(2, '0')).join('');
function toHsl([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  if (!d) return [0, 0, l];
  return [(mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6, d / (1 - Math.abs(2 * l - 1)), l];
}
function fromHsl([hue, sat, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * sat, k = hue * 6, x = c * (1 - Math.abs(k % 2 - 1)), m = l - c / 2;
  return [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(k) % 6].map(v => v + m);
}
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
// what a colour element says: { hex, a }, or null. `look` finds a theme colour by its name; `own` stands for phClr, the colour a style is applied with.
function read(c, look, own) {
  let hex = null, a = 1;
  const v = attr(c, 'val');
  if (c.localName === 'srgbClr') hex = v;
  else if (c.localName === 'schemeClr') { if (v === 'phClr') { hex = own?.hex; a = own?.a ?? 1; } else hex = look(v); }
  else if (c.localName === 'sysClr') hex = attr(c, 'lastClr') || (v === 'window' ? 'FFFFFF' : '000000');
  else if (c.localName === 'prstClr') hex = PRESET[v] || '808080';
  else if (c.localName === 'scrgbClr') hex = toHex(['r', 'g', 'b'].map(k => gam(num(c, k) / 1e5)));
  else if (c.localName === 'hslClr') hex = toHex(fromHsl([num(c, 'hue') / 216e5 % 1, num(c, 'sat') / 1e5, num(c, 'lum') / 1e5]));
  if (!hex || !HEX.test(hex)) return null;
  let rgb = toRgb(hex);
  const hsl = f => { const x = toHsl(rgb); f(x); rgb = fromHsl([x[0], unit(x[1]), unit(x[2])]); };
  for (const m of all(c)) {
    const k = num(m, 'val') / 1e5;
    if (m.localName === 'alpha') a = k; else if (m.localName === 'alphaMod') a *= k; else if (m.localName === 'alphaOff') a += k;
    else if (m.localName === 'lumMod') hsl(x => { x[2] *= k; }); else if (m.localName === 'lumOff') hsl(x => { x[2] += k; });
    else if (m.localName === 'satMod') hsl(x => { x[1] *= k; }); else if (m.localName === 'satOff') hsl(x => { x[1] += k; });
    else if (m.localName === 'hueOff') hsl(x => { x[0] = (x[0] + num(m, 'val') / 216e5 + 1) % 1; });
    else if (m.localName === 'shade') rgb = rgb.map(q => gam(lin(q) * k));
    else if (m.localName === 'tint') rgb = rgb.map(q => gam(lin(q) * k + 1 - k));
    else if (m.localName === 'inv') rgb = rgb.map(q => 1 - q);
    else if (m.localName === 'gray') { const g = rgb[0] * .3 + rgb[1] * .59 + rgb[2] * .11; rgb = [g, g, g]; }
  }
  return { hex: toHex(rgb), a: unit(a) };
}
const COLORS = /^(srgbClr|schemeClr|sysClr|prstClr|scrgbClr|hslClr)$/;
// a colour of Excel made lighter (above zero) or darker (below)
export const tinted = (hex, t) => { if (!t) return hex; const x = toHsl(toRgb(hex)); x[2] = t < 0 ? x[2] * (1 + t) : x[2] * (1 - t) + t; return toHex(fromHsl(x)); };
export const css = c => c && (c.a < 1 ? '#' + c.hex + Math.round(c.a * 255).toString(16).padStart(2, '0') : '#' + c.hex);

// The theme with the colour map of a slide: `color(element)` reads the first colour inside an element.
export function palette(theme, ...maps) {
  const scheme = {}, map = {};
  for (const c of all(kid(theme, 'themeElements/clrScheme'))) { const e = all(c)[0], v = attr(e, 'val'), l = attr(e, 'lastClr'); scheme[c.localName] = HEX.test(v || '') ? v : HEX.test(l || '') ? l : '000000'; }
  for (const m of maps) for (const a of m ? [...m.attributes] : []) map[a.name] = a.value;
  const usual = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' }, look = n => scheme[map[n] || usual[n] || n] || null;
  return { look, color: (el, own) => { const c = el && (COLORS.test(el.localName) ? el : all(el).find(x => COLORS.test(x.localName))); return c ? read(c, look, own) : null; } };
}
export const stopsOf = (grad, color, own) => kids(kid(grad, 'gsLst'), 'gs').map(g => ({ at: num(g, 'pos') / 1e5, c: color(g, own) })).filter(x => x.c).sort((x, y) => x.at - y.at);

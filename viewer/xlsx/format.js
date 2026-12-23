// How a number is written: the format codes of Excel (thousands, decimals, percent, dates, times, fractions, exponents, text around the number).
// The codes are the same in every language; the decimal comma and the names of days and months follow the language of betterIS.
const BUILT = { 0: 'General', 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 5: '#,##0\\ "Kč"', 6: '#,##0\\ "Kč"', 7: '#,##0.00\\ "Kč"', 8: '#,##0.00\\ "Kč"', 9: '0%', 10: '0.00%', 11: '0.00E+00', 12: '# ?/?', 13: '# ??/??', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 37: '#,##0;-#,##0', 38: '#,##0;-#,##0', 39: '#,##0.00;-#,##0.00', 40: '#,##0.00;-#,##0.00', 41: '#,##0', 42: '#,##0\\ "Kč"', 43: '#,##0.00', 44: '#,##0.00\\ "Kč"', 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss.0', 48: '##0.0E+0', 49: '@' };
export const builtin = (id, loc) => id === 14 ? (loc === 'cs-CZ' ? 'dd.mm.yyyy' : 'dd/mm/yyyy') : id === 22 ? (loc === 'cs-CZ' ? 'dd.mm.yyyy h:mm' : 'dd/mm/yyyy h:mm') : BUILT[id] || 'General';
const COLORS = { black: '000000', white: 'FFFFFF', red: 'FF0000', green: '00FF00', blue: '0000FF', yellow: 'FFFF00', magenta: 'FF00FF', cyan: '00FFFF' };
const TOKEN = /"([^"]*)"|\\(.)|_.|\*.|\[([^\]]*)\]|General|AM\/PM|A\/P|y+|m+|d+|h+|s+(?:\.0+)?|E[+-]|[0#?]|./gis;
// a code cut into its parts (positive; negative; zero; text), each a list of tokens
const cache = new Map();
function parse(code) {
  if (cache.has(code)) return cache.get(code);
  const out = [], raw = code.match(/(?:"[^"]*"|\\.|\[[^\]]*\]|[^;])+|(?<=;|^)(?=;|$)/gs) || ['General'];
  for (const part of raw) {
    const sec = { t: [], color: null, when: null, date: false };
    for (const m of part.matchAll(TOKEN)) {
      const q = m[0];
      if (m[1] !== undefined) sec.t.push({ k: 'lit', v: m[1] });
      else if (m[2] !== undefined) sec.t.push({ k: 'lit', v: m[2] });
      else if (q[0] === '_' && q.length > 1) sec.t.push({ k: 'lit', v: ' ' });
      else if (q[0] === '*' && q.length > 1) continue; // a filler as wide as the cell
      else if (m[3] !== undefined) {
        const b = m[3], c = /^(<=|>=|<>|<|>|=)\s*(-?[\d.]+)$/.exec(b);
        if (COLORS[b.toLowerCase()]) sec.color = COLORS[b.toLowerCase()];
        else if (c) sec.when = [c[1], Number(c[2])];
        else if (b[0] === '$') { const cur = b.slice(1).split('-')[0]; if (cur) sec.t.push({ k: 'lit', v: cur }); }
        else if (/^(h+|m+|s+)$/i.test(b)) { sec.t.push({ k: 'all', v: b.toLowerCase() }); sec.date = true; }
      }
      else if (/^general$/i.test(q)) sec.t.push({ k: 'general' });
      else if (/^(am\/pm|a\/p)$/i.test(q)) { sec.t.push({ k: 'ampm' }); sec.date = true; }
      else if (/^[ymdhs]/i.test(q)) { sec.t.push({ k: 'd', v: q.toLowerCase() }); sec.date = true; }
      else if (/^E[+-]$/i.test(q)) sec.t.push({ k: 'exp', v: q });
      else if (/^[0#?]$/.test(q)) sec.t.push({ k: 'n', v: q });
      else if (/^[.,%/@]$/.test(q)) sec.t.push({ k: q });
      else sec.t.push({ k: 'lit', v: q });
    }
    out.push(sec);
  }
  cache.set(code, out); return out;
}
const fixed = (x, d) => { const e = x.toExponential().split('e'), r = Math.round(Number(e[0] + 'e' + (Number(e[1]) + d))); return r < 1e21 && d <= 15 ? Number(r + 'e-' + d).toFixed(d) : x.toFixed(Math.min(d, 20)); }; // 1.005 is 1.01 for a person, though not for a computer
export const point = loc => loc === 'cs-CZ' ? ',' : '.';
// a number without a format; `room` is how many characters fit in the cell: decimals are dropped, whole digits never
export function general(n, loc, room = 11) {
  const a = Math.abs(n); let s;
  if (a !== 0 && (a >= 1e11 || a < 1e-9)) s = n.toExponential(5).replace(/\.?0+e/, 'e').replace(/e([+-])(\d)$/, 'e$10$2').replace('e', 'E');
  else { const whole = String(Math.trunc(a)).length + (n < 0 ? 1 : 0), d = Math.max(0, Math.min(10 - String(Math.trunc(a)).length + (a < 1 ? 1 : 0), Math.max(room, 1) - whole - 1)); s = fixed(n, d); if (s.includes('.')) s = s.replace(/\.?0+$/, ''); if (s === '-0') s = '0'; }
  return s.replace('.', point(loc));
}
const groups = (s, sep) => s.replace(/\B(?=(\d{3})+(?!\d))/g, sep);

function date(sec, n, loc, y1904) {
  if (n < 0 || n > 2958465.99999) return null; // Excel has no such day either
  const days = Math.floor(n) + (y1904 ? 1462 : 0), parts = sec.t.find(t => t.k === 'd' && t.v[0] === 's' && t.v.includes('.')), dec = parts ? parts.v.split('.')[1].length : 0, unit = 10 ** dec;
  const total = Math.round((n - Math.floor(n)) * 86400 * unit) / unit, day = new Date(Date.UTC(1899, 11, 30) + (days + (days < 60 && !y1904 ? 1 : 0) + Math.floor(total / 86400)) * 864e5), sec0 = total % 86400;
  const h = Math.floor(sec0 / 3600), mi = Math.floor(sec0 / 60) % 60, s = sec0 % 60, half = sec.t.some(t => t.k === 'ampm'), z = (v, l) => String(v).padStart(l, '0'), name = o => day.toLocaleDateString(loc, { timeZone: 'UTC', ...o });
  const units = sec.t.filter(t => t.k === 'd' || t.k === 'all');
  return sec.t.map(t => {
    if (t.k === 'lit') return t.v; if (t.k === '.') return '.'; if (t.k === ',') return ','; if (t.k === '/') return '/';
    if (t.k === 'ampm') return h < 12 ? 'AM' : 'PM';
    if (t.k === 'all') { const f = { h: 24, m: 1440, s: 86400 }[t.v[0]]; return z(Math.floor(n * f + 1e-7), t.v.length); }
    if (t.k !== 'd') return '';
    const l = t.v.length, i = units.indexOf(t), minute = t.v[0] === 'm' && l < 3 && (units[i - 1]?.v[0] === 'h' || units[i + 1]?.v[0] === 's');
    if (minute) return z(mi, l);
    if (t.v[0] === 'y') return l > 2 ? day.getUTCFullYear() : z(day.getUTCFullYear() % 100, 2);
    if (t.v[0] === 'm') return l < 3 ? z(day.getUTCMonth() + 1, l) : l === 5 ? name({ month: 'long' })[0].toUpperCase() : l === 3 ? name({ month: 'short' }) : units.some(q => /^d{1,2}$/.test(q.v)) ? new Intl.DateTimeFormat(loc, { timeZone: 'UTC', day: 'numeric', month: 'long' }).formatToParts(day).find(q => q.type === 'month').value : name({ month: 'long' }); // beside a day the month is in the genitive
    if (t.v[0] === 'd') return l < 3 ? z(day.getUTCDate(), l) : name({ weekday: l === 3 ? 'short' : 'long' });
    if (t.v[0] === 'h') return z(half ? h % 12 || 12 : h, l);
    const w = t.v.split('.')[0].length; return dec && t.v.includes('.') ? s.toFixed(dec).padStart(w + 1 + dec, '0').replace('.', point(loc)) : z(Math.floor(s), w);
  }).join('');
}
function fraction(sec, n) {
  const at = sec.t.findIndex(t => t.k === '/'), after = sec.t.slice(at + 1), wanted = Number(after.filter(t => t.k === 'lit' || t.k === 'n').map(t => t.v).join('').match(/^\d+/)?.[0]) || 0, places = Math.min(4, after.filter(t => t.k === 'n').length || 1), before = sec.t.slice(0, at), whole = before.some((t, i) => t.k === 'n' && before.slice(i).some(q => q.k === 'lit' && q.v === ' '));
  const w = whole ? Math.floor(n) : 0, r = n - w; let best = [0, 1, r];
  for (let d = wanted || 1; d <= (wanted || 10 ** places - 1); d++) { const p = Math.round(r * d), e = Math.abs(r - p / d); if (e < best[2] - 1e-12 || d === wanted) best = [p, d, e]; }
  if (best[0] === best[1] && whole) return String(w + 1);
  return best[0] === 0 && whole ? String(w) : (w ? w + ' ' : '') + best[0] + '/' + best[1];
}
function number(sec, n, loc) {
  const T = sec.t, percent = T.filter(t => t.k === '%').length, slash = T.findIndex(t => t.k === '/');
  if (slash > 0 && T[slash - 1].k === 'n') return fraction(sec, n);
  let x = n * 100 ** percent; const isN = t => t?.k === 'n', last = T.findLastIndex(isN), ex = T.findIndex(t => t.k === 'exp');
  for (let i = last + 1; T[i]?.k === ','; i++) x /= 1000;
  const dot = T.findIndex(t => t.k === '.'), stop = ex >= 0 ? ex : T.length, comma = T.some((t, i) => t.k === ',' && i < last && T.slice(0, i).some(isN)), whole = T.slice(0, dot >= 0 ? dot : stop).filter(isN), decs = dot >= 0 ? T.slice(dot, stop).filter(isN) : [];
  let power = 0;
  if (ex >= 0) { const step = whole.length || 1; if (x) { power = Math.floor(Math.log10(x)); power = step > 1 ? Math.floor(power / step) * step : power; if (Number(fixed(x / 10 ** power, decs.length)) >= 10 ** step) power += step; x /= 10 ** power; } }
  let [w, f = ''] = fixed(x, decs.length).split('.'); if (w === '0' && !whole.some(t => t.v === '0')) w = '';
  while (f && decs[f.length - 1].v === '#' && f.at(-1) === '0') f = f.slice(0, -1);
  const least = whole.length - Math.max(0, whole.findIndex(t => t.v === '0')); if (whole.some(t => t.v === '0')) w = w.padStart(least, '0');
  // the digits go to their places from the right; the first place takes all that are left
  const holes = new Map(); let rest = w; for (let i = whole.length - 1; i >= 0; i--) { holes.set(whole[i], i ? rest.slice(-1) : rest); rest = i ? rest.slice(0, -1) : ''; }
  const plain = !T.some((t, i) => t.k === 'lit' && T.slice(0, i).includes(whole[0]) && T.slice(i, dot >= 0 ? dot : stop).some(isN)); // nothing is written between the digits
  const e = ex >= 0 ? T.slice(ex + 1).filter(isN).length : 0; let d = 0, out = '';
  T.forEach((t, i) => {
    if (t.k === 'lit') out += t.v; else if (t.k === '%') out += '%'; else if (t.k === 'general') out += general(n, loc);
    else if (t.k === 'exp') out += 'E' + (power < 0 ? '-' : t.v[1] === '+' ? '+' : '') + String(Math.abs(power)).padStart(e, '0');
    else if (t.k === '.' && i === dot) { if (f || decs.some(q => q.v !== '#') || !decs.length) out += point(loc); }
    else if (isN(t) && (ex < 0 || i < ex)) { if (holes.has(t)) { if (!plain) out += holes.get(t); else if (t === whole[0]) out += comma ? groups(w, loc === 'cs-CZ' ? '\u00a0' : ',') : w; } else { out += f[d] ?? ''; d++; } }
  });
  return out;
}
const TEST = { '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b, '=': (a, b) => a === b, '<>': (a, b) => a !== b };
// what stands in the cell: { text, color }; text is null when the value cannot be written this way
export function written(v, code, loc, { y1904 = false, room } = {}) {
  const secs = parse(code || 'General');
  if (typeof v === 'string') { const sec = secs[3] || (secs.length === 1 && secs[0].t.some(t => t.k === '@') ? secs[0] : null); return sec ? { text: sec.t.map(t => t.k === '@' ? v : t.k === 'lit' ? t.v : '').join(''), color: sec.color } : { text: v, color: null }; }
  const nums = secs.slice(0, 3); let sec, n = v;
  if (nums.some(q => q.when)) { sec = nums.find(q => q.when && TEST[q.when[0]](v, q.when[1])) || nums.find((q, i) => !q.when && i) || nums.find(q => !q.when) || nums[0]; if (v < 0 && sec.when && /</.test(sec.when[0])) n = -v; }
  else { sec = v < 0 && nums[1] ? nums[1] : v === 0 && nums[2] ? nums[2] : nums[0]; if (v < 0 && nums[1]) n = -v; }
  if (sec.t.some(t => t.k === '@')) return { text: sec.t.map(t => t.k === '@' ? general(v, loc) : t.k === 'lit' ? t.v : '').join(''), color: sec.color };
  if (sec.t.length === 1 && sec.t[0].k === 'general') return { text: general(n, loc, room), color: sec.color, general: true };
  if (sec.date) return { text: date(sec, n, loc, y1904), color: sec.color };
  const s = number(sec, Math.abs(n), loc); return { text: (n < 0 && /[1-9]/.test(s) ? '-' : '') + s, color: sec.color };
}

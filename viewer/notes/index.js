// The student's own marks in a file: highlighted and underlined text, notes, drawing. One module for every kind of file: the viewer hands over its sheets
// (a page, a slide, a table) and this lays a transparent layer over each of them. A mark on a text also remembers the text, and finds it when the lines break elsewhere.
import { $, aside } from '../page.js';
import { txt } from '../../core/i18n.js';
import { vault } from './vault.js';
import { curve, cut, find, light, spot, stripes, thin, touches, unit } from './shape.js';
const SVG = 'http://www.w3.org/2000/svg', INKS = ['y', 'g', 'b', 'r', 'v', 'k'];
const TONE = { y: '#ffe14d', g: '#94e67a', b: '#8ccfff', r: '#ffa1b0', v: '#cdb8ff', k: '#d4d0da' }, INK = { y: '#f5b700', g: '#16a34a', b: '#2563eb', r: '#e5383b', v: '#7c3aed', k: '#1d1a22' };
const ICON = { mark: 'M9 11l-6 6v3h9l3-3M22 12l-4.600 4.600a2 2 0 0 1-2.800 0l-5.200-5.200a2 2 0 0 1 0-2.800L14 4', line: 'M6 4v6a6 6 0 0 0 12 0V4M4 20h16', pen: 'M21.170 6.830a2.820 2.820 0 0 0-4-4L4 16l-1 5 5-1zM15 5l4 4', note: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 8h8M8 12h5', erase: 'M7 21l-4.300-4.300a2 2 0 0 1 0-2.800l9.600-9.600a2 2 0 0 1 2.800 0l5.600 5.600a2 2 0 0 1 0 2.800L13 21M22 21H7M5 11l9 9', undo: 'M9 14L4 9l5-5M4 9h10.500a5.500 5.500 0 0 1 0 11H11', redo: 'M15 14l5-5-5-5M20 9H9.500a5.500 5.500 0 0 0 0 11H13', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', bin: 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' };
const icon = k => { const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[k]); s.append(p); return s; };
const shape = (tag, a) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
const make = (tag, cls, ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside); return e; };
const button = (name, look, act) => { const b = make('button', '', look); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.onclick = act; return b; };
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.nodeName);

export async function annotator({ doc, dok, stamp }) {
  const safe = vault(dok), saved = await safe.read(), map = new Map(saved.list.map(x => [x.id, x])), sheets = new Map(); // key → { el, flow }
  let tool = '', reveal = null, still = true, past = [], next = []; const colour = { mark: localStorage.getItem('betteris-mark') || 'y', pen: localStorage.getItem('betteris-pen') || 'r' };
  const on = key => [...map.values()].filter(x => home(x) === key), homes = new Map();
  // the sheet a mark belongs to: its own, or in a text that has moved the one where the same words stand
  function home(x) { if (homes.has(x.id)) return homes.get(x.id); const s = sheets.get(x.p); let k = x.p; if (x.raw && !(s && (!s.flow || find(s.el, x)))) for (const [q, o] of sheets) if (o.flow && find(o.el, x)) { k = q; break; } if (sheets.size) homes.set(x.id, k); return k; }

  // ---- drawing the layer ----
  const placeOf = (s, x) => { if (x.raw && (s.flow || s.el.divs)) { // a page of a PDF has its text only when it is drawn
      const f = find(s.el, x), q = f && stripes(s.el, ...f).rects; if (q?.length) return q; } return x.r || []; };
  function draw(key) {
    const s = sheets.get(key); if (!s) return; const l = on(key).filter(x => still || x.raw); for (const e of s.el.querySelectorAll(':scope>.own')) { if (e.classList.contains('pins')) peek.hidden = true; e.remove(); } s.seen = []; if (!l.length) return;
    const { b, k } = unit(s.el); if (!b.width) { s.late = true; return; } const high = b.height / k, layer = cls => { const e = shape('svg', { viewBox: `0 0 1000 ${high}`, preserveAspectRatio: 'none', class: 'own ' + cls }); return e; }, under = layer('soft'), over = layer('ink'), pins = make('div', 'own pins');
    for (const x of l) {
      const r = x.k === 'mark' || x.k === 'line' ? placeOf(s, x) : null; s.seen.push(r ? { ...x, r } : x);
      if (x.k === 'mark') for (const [a, t, w, h] of r) (x.d ? over : under).append(shape('rect', { x: a, y: t, width: w, height: h, rx: Math.min(3, h / 5), fill: (x.d ? INK : TONE)[x.c], 'fill-opacity': x.d ? .55 : 1 }));
      else if (x.k === 'line') for (const [a, t, w, h] of r) over.append(h > w * 2 ? shape('rect', { x: a, y: t, width: h / 1e9 + Math.max(1, w * .08), height: h, fill: INK[x.c] }) : shape('rect', { x: a, y: t + h * .94, width: w, height: Math.max(1.2, h * .085), rx: .6, fill: INK[x.c] }));
      else if (x.pts) (x.k === 'glow' ? under : over).append(shape('path', { d: curve(x.pts), fill: 'none', stroke: (x.k === 'glow' ? TONE : INK)[x.c], 'stroke-width': x.w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      if (x.k === 'note' || x.t) { const last = r?.at(-1), [px, py] = last ? [last[0] + last[2], last[1]] : [x.x, x.y], p = button(x.t || txt('note.one'), icon('note'), e => { e.stopPropagation(); card(x.id, p); }); p.className = 'pin'; p.dataset.id = x.id; p.title = ''; p.onpointerenter = p.onfocus = () => glance(x.t, p); p.onpointerleave = p.onblur = () => { peek.hidden = true; }; p.style.cssText = `left:${Math.min(97, px / 10)}%;top:${py / high * 100}%;background:${TONE[x.c]}`; pins.append(p); }
    }
    s.el.append(...[under, over, pins].filter(e => e.childNodes.length));
  }
  const drawAll = () => { homes.clear(); for (const k of sheets.keys()) draw(k); listing(); };

  // ---- changes, with a way back ----
  let writing = Promise.resolve();
  function put(changes, remember = true) { // [[id, record or null]]
    const back = changes.map(([id]) => [id, map.get(id) || null]), touched = new Set(back.map(([, x]) => x && home(x))); for (const [id, x] of changes) { if (x) map.set(id, x); else map.delete(id); homes.delete(id); if (x) touched.add(home(x)); }
    if (remember) { past.push([back, changes]); if (past.length > 200) past.shift(); next = []; } for (const k of touched) if (k) draw(k); listing(); state();
    writing = safe.change(changes, stamp).catch(() => say(txt('note.full'))); return writing;
  }
  const undo = () => { const x = past.pop(); if (x) { next.push(x); shut(); put(x[0], false); } state(); }, redo = () => { const x = next.pop(); if (x) { past.push(x); shut(); put(x[1], false); } state(); };
  const fresh = x => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: Date.now(), ...x });
  safe.watch(l => { if (JSON.stringify(l.map(x => [x.id, x.at]).sort()) === JSON.stringify([...map.values()].map(x => [x.id, x.at]).sort())) return; map.clear(); for (const x of l) map.set(x.id, x); drawAll(); }); // changed in another tab

  // ---- text ----
  function chosen() { // the selected text, sheet by sheet
    const sel = getSelection(); if (!sel.rangeCount || sel.isCollapsed) return []; const r = sel.getRangeAt(0); if (!doc.contains(r.commonAncestorContainer)) return [];
    return [...sheets].flatMap(([p, s]) => { if (!r.intersectsNode(s.el) || s.el.nodeName !== 'THEAD' && s.el.querySelector('thead') && r.startContainer.parentElement?.closest('thead')) return []; const c = cut(s.el, r); if (!c) return []; const { rects, of } = stripes(s.el, c.s, c.e); return rects.length ? [{ p, ...c, r: rects, ...(dark(s.el, rects[0], of) ? { d: 1 } : {}) }] : []; });
  }
  function dark(el, [x, y], of) { // light letters: the colour must not darken what is dark already
    const c = el.querySelector(':scope>canvas'); if (!c) return light(getComputedStyle(of).color) > .6; const k = c.width / 1000; try { const d = c.getContext('2d').getImageData(Math.max(0, x * k - 2), Math.max(0, y * k + 1), 1, 1).data; return light(`rgb(${d[0]},${d[1]},${d[2]})`) < .45; } catch { return false; }
  }
  function mark(k, c = colour.mark) { const l = chosen().map(x => fresh({ k, c, ...x })); if (l.length) put(l.map(x => [x.id, x])); getSelection().removeAllRanges(); return l; }

  // ---- the little window over a selected text or a mark ----
  const bubble = make('div', '', ''); bubble.id = 'bubble'; bubble.hidden = true; bubble.setAttribute('role', 'toolbar'); const dots = (set, now, list = INKS) => list.map(c => { const b = button(txt('note.c.' + c), '', () => set(c)); b.className = 'dot'; b.style.setProperty('--c', TONE[c]); b.setAttribute('aria-pressed', c === now); return b; });
  function at(e, l, t, b) { e.hidden = false; const w = e.offsetWidth, h = e.offsetHeight, low = $('.bar').offsetHeight; e.style.left = Math.max(8, Math.min(innerWidth - w - 8, l - w / 2)) + 'px'; e.style.top = (t - h - 10 > low ? t - h - 10 : Math.min(innerHeight - h - 8, b + 10)) + 'px'; }
  function offer() { const l = chosen(); if (!l.length) { bubble.hidden = true; return; } const b = getSelection().getRangeAt(0).getBoundingClientRect(); bubble.replaceChildren(...dots(c => { keep('mark', c); mark('mark', c); shut(); }, '', INKS.slice(0, 5)), button(txt('note.line'), icon('line'), () => { mark('line', colour.pen); shut(); }), button(txt('note.add'), icon('note'), () => { const [x] = mark('mark'); shut(); if (x) card(x.id); })); at(bubble, b.left + b.width / 2, Math.max(b.top, 0), Math.min(b.bottom, innerHeight - 80)); }
  function about(id, x, y) { const m = map.get(id); if (!m) return; bubble.replaceChildren(...dots(c => { put([[id, { ...map.get(id), c, at: Date.now() }]]); shut(); }, m.c, m.k === 'mark' || m.k === 'glow' ? INKS.slice(0, 5) : INKS), ...(m.pts ? [] : [button(txt('note.add'), icon('note'), () => { shut(); card(id); })]), button(txt('note.remove'), icon('bin'), () => { put([[id, null]]); shut(); })); at(bubble, x, y - 8, y + 8); }

  // ---- a note ----
  const peek = make('div', ''); peek.id = 'peek'; peek.hidden = true; // what the note says, at once when the mouse comes to its pin
  const glance = (t, pin) => { if (!t || open || stroke || wiped) return; const b = pin.getBoundingClientRect(); peek.textContent = t; at(peek, b.left + b.width / 2, b.top, b.bottom); };
  const box = make('div', ''), field = make('textarea', ''); box.id = 'card'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', txt('note.one')); field.placeholder = txt('note.write'); field.maxLength = 5000; let open = null;
  const quote = make('p', ''), foot = make('div', 'foot', button(txt('note.remove'), icon('bin'), () => { const id = open.id; open = null; box.hidden = true; const m = map.get(id); if (m) put([[id, m.k === 'note' ? null : { ...m, t: undefined, at: Date.now() }]]); }), make('span', 'grow'), Object.assign(button(txt('note.done'), txt('note.done'), () => shut()), { className: 'done' })); box.append(quote, field, foot);
  function card(id, by = doc.querySelector(`.pin[data-id="${id}"]`)) { shut(); peek.hidden = true; const m = map.get(id); if (!m) return; open = { id, was: m.t || '', fresh: m.k === 'note' && !m.t }; quote.textContent = m.q || ''; quote.hidden = !m.q; field.value = m.t || ''; box.style.setProperty('--c', TONE[m.c]); const s = sheets.get(home(m)), r = placeSeen(s, id)?.r?.at(-1), { b, k } = s ? unit(s.el) : { b: { left: innerWidth / 2, top: 100 }, k: 1 }, x = by?.getBoundingClientRect(), l = x ? x.left + 13 : b.left + (r ? r[0] + r[2] / 2 : 500) * k, t = x ? x.top : b.top + (r ? r[1] : 0) * k; at(box, l, t, x ? x.bottom : t + (r ? r[3] * k : 20)); grow(); field.focus(); }
  const placeSeen = (s, id) => s?.seen?.find(x => x.id === id), grow = () => { field.style.height = 'auto'; field.style.height = Math.min(260, Math.max(84, field.scrollHeight)) + 'px'; }; field.oninput = grow;
  function close() { if (!open) return; const { id, was } = open, m = map.get(id), t = field.value.trim(); open = null; box.hidden = true; if (!m) return; if (t !== was) put([[id, m.k === 'note' && !t ? null : { ...m, t: t || undefined, at: Date.now() }]]); else if (m.k === 'note' && !t) { put([[id, null]], false); past.pop(); state(); } }
  const shut = () => { bubble.hidden = true; close(); };
  addEventListener('pagehide', close); document.addEventListener('visibilitychange', () => { if (document.hidden && open) { const m = map.get(open.id), t = field.value.trim(); if (m && t && t !== m.t) { put([[open.id, { ...m, t, at: Date.now() }]]); open.was = t; } } }); // what is being written is not lost with the tab

  // ---- the tools ----
  const pill = make('div', ''), tools = {}; pill.id = 'inkbar'; pill.hidden = true; pill.setAttribute('role', 'toolbar'); pill.setAttribute('aria-label', txt('note.tools')); const paints = make('span', 'paints'), back = button(txt('note.undo'), icon('undo'), undo), forth = button(txt('note.redo'), icon('redo'), redo), all = button(txt('note.mine'), icon('list'), () => panel(mine.hidden));
  for (const k of ['mark', 'line', 'pen', 'note', 'erase']) tools[k] = button(txt('note.' + k), icon(k), () => take(tool === k ? '' : k)); pill.append(...Object.values(tools), make('i', ''), paints, make('i', ''), back, forth, all);
  const mine = make('nav', ''); mine.id = 'mine'; mine.hidden = true; mine.setAttribute('aria-label', txt('note.mine'));
  const panel = on => { if (mine.hidden === !on) return; mine.hidden = !on; aside('aside', on); if (on) dispatchEvent(new CustomEvent('panel', { detail: 'mine' })); state(); }; addEventListener('panel', e => { if (e.detail !== 'mine' && doc.isConnected) panel(false); });
  const keep = (what, c) => { colour[what] = c; try { localStorage.setItem('betteris-' + what, c); } catch { /* only a habit */ } state(); }, soft = () => tool === 'mark' || tool === 'note' || !tool;
  function state() { for (const [k, b] of Object.entries(tools)) b.setAttribute('aria-pressed', k === tool); back.disabled = !past.length; forth.disabled = !next.length; all.setAttribute('aria-expanded', String(!mine.hidden)); const what = soft() ? 'mark' : 'pen'; paints.replaceChildren(...dots(c => keep(what, c), colour[what], soft() ? INKS.slice(0, 5) : INKS).map((b, i) => { b.style.setProperty('--c', (soft() ? TONE : INK)[INKS[i]]); return b; })); paints.classList.toggle('off', tool === 'erase'); tools.pen.hidden = tools.note.hidden = !still; doc.dataset.tool = pill.hidden ? '' : tool; toggle.setAttribute('aria-expanded', String(!pill.hidden)); }
  const take = k => { shut(); tool = k; getSelection().removeAllRanges(); state(); }, toggle = $('#ann'); toggle.onclick = () => { pill.hidden = !pill.hidden; shut(); if (pill.hidden) { tool = ''; panel(false); } state(); }; toggle.hidden = false;
  document.body.classList.remove('aside'); document.querySelectorAll('#bubble,#peek,#card,#inkbar,#mine,#moved').forEach(e => e.remove()); document.body.append(bubble, peek, box, pill, mine);
  const say = t => { const e = make('div', 'gap', t); e.id = 'moved'; e.append(Object.assign(button(txt('note.ok'), txt('note.ok'), () => e.remove()), { className: 'done' })); $('#moved')?.remove(); doc.before(e); return e; };

  // ---- the list ----
  function listing() {
    const order = [...sheets.keys()], l = [...map.values()].map(x => ({ x, p: home(x) })).sort((a, b) => order.indexOf(a.p) - order.indexOf(b.p) || (a.x.r?.[0]?.[1] ?? a.x.y ?? a.x.pts?.[0]?.[1] ?? 0) - (b.x.r?.[0]?.[1] ?? b.x.y ?? b.x.pts?.[0]?.[1] ?? 0)); toggle.classList.toggle('has', !!l.length); const drawn = new Set();
    const rows = l.flatMap(({ x, p }) => { if (x.pts) { if (drawn.has(p)) return []; drawn.add(p); } const b = make('button', '', make('i', ''), make('span', 'what', ...(x.q ? [make('span', x.t ? 'q' : '', x.q)] : []), ...(x.t ? [make('b', '', x.t)] : x.q ? [] : [txt(!still && x.p ? 'note.wide' : x.pts ? 'note.drawing' : 'note.one')])), make('span', 'pg', p.replace('^', ''))); b.type = 'button'; b.firstChild.style.background = TONE[x.c]; b.onclick = () => go(x); return [b]; });
    const wipe = button(txt('note.wipe'), txt('note.wipe'), () => { if (!wipe.dataset.sure) { wipe.dataset.sure = 1; wipe.textContent = txt('note.sure'); return; } shut(); put([...map.keys()].map(id => [id, null])); }); wipe.className = 'wipe'; mine.replaceChildren(make('h2', '', txt('note.mine')), ...(rows.length ? [...rows, wipe] : [make('p', '', txt('note.none'))]));
  }
  async function go(x) { const p = home(x); await reveal?.(p.replace('^', '')); const s = sheets.get(p); if (!s || !still && !x.raw) return; draw(p); const y = placeSeen(s, x.id)?.r?.[0]?.[1] ?? x.y ?? x.pts?.[0]?.[1] ?? 0, a = make('i', 'own aim'), { b, k } = unit(s.el); a.style.top = y * k / b.height * 100 + '%'; s.el.append(a); a.scrollIntoView({ block: 'center', inline: 'nearest' }); a.remove(); if (innerWidth < 1100) panel(false); }

  // ---- mouse, finger and pen ----
  const sheetAt = t => { for (let e = t; e && e !== doc; e = e.parentElement) for (const [k, s] of sheets) if (s.el === e) return [k, s]; return null; };
  const overText = (x, y) => { const r = document.caretRangeFromPoint?.(x, y), n = r?.startContainer; if (n?.nodeType !== 3) return false; const q = document.createRange(), i = Math.min(r.startOffset, n.length - 1); q.setStart(n, Math.max(0, i - 1)); q.setEnd(n, Math.min(n.length, i + 1)); const b = q.getBoundingClientRect(); return x > b.left - 8 && x < b.right + 8 && y > b.top - 3 && y < b.bottom + 3; };
  let stroke = null, wiped = null; const free = e => tool === 'pen' || tool === 'erase' || tool === 'note' || (tool === 'mark' && still && !overText(e.clientX, e.clientY));
  const rub = e => { for (const [key, s] of sheets) { const b = s.el.getBoundingClientRect(); if (!b.width || e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) continue; const p = spot(s.el, e.clientX, e.clientY), near = 7 / unit(s.el).k; for (const x of s.seen || []) if (!wiped.has(x.id) && (x.k === 'note' ? Math.hypot(p[0] - x.x, p[1] - x.y) < near * 2 : touches(x, p, near))) { wiped.set(x.id, map.get(x.id)); map.delete(x.id); draw(key); } } };
  doc.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('.pin') || pill.hidden || !free(e)) return; const at1 = sheetAt(e.target); shut(); if (!at1) return; e.preventDefault(); getSelection().removeAllRanges(); const [p, s] = at1;
    if (tool === 'note') { const [x, y] = spot(s.el, e.clientX, e.clientY), n = fresh({ k: 'note', c: colour.mark, p, x, y }); put([[n.id, n]]); addEventListener('click', () => setTimeout(() => card(n.id)), { once: true, capture: true }); return; }
    try { doc.setPointerCapture(e.pointerId); } catch { /* the pointer is gone already */ } if (tool === 'erase') { wiped = new Map(); rub(e); return; }
    const glow = tool === 'mark', k = unit(s.el).k, w = Math.round((glow ? 16 : 2.6) / k * 10) / 10, c = glow ? colour.mark : colour.pen, svg = shape('svg', { class: 'own ' + (glow ? 'soft' : 'ink'), viewBox: `0 0 1000 ${s.el.getBoundingClientRect().height / k}`, preserveAspectRatio: 'none' }), line = shape('path', { fill: 'none', stroke: (glow ? TONE : INK)[c], 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }); svg.append(line); s.el.append(svg); stroke = { p, s, svg, line, w, c, k: glow ? 'glow' : 'pen', pts: [spot(s.el, e.clientX, e.clientY)] }; line.setAttribute('d', curve(stroke.pts));
  });
  doc.addEventListener('pointermove', e => { if (wiped) rub(e); if (!stroke) return; const all = e.getCoalescedEvents?.() || []; for (const q of all.length ? all : [e]) stroke.pts.push(spot(stroke.s.el, q.clientX, q.clientY)); stroke.line.setAttribute('d', curve(stroke.pts)); });
  const lift = () => {
    if (wiped) { const l = [...wiped]; wiped = null; for (const [id, x] of l) map.set(id, x); if (l.length) put(l.map(([id]) => [id, null])); }
    if (stroke) { const { p, svg, w, c, k, pts } = stroke; stroke = null; svg.remove(); if (k === 'glow' && pts.length < 3) return; const x = fresh({ k, c, p, w, pts: thin(pts, .35) }); put([[x.id, x]]); }
  };
  doc.addEventListener('pointerup', lift); doc.addEventListener('pointercancel', lift);
  doc.addEventListener('mousedown', e => { if (!pill.hidden && free(e) && sheetAt(e.target) && !e.target.closest('.pin')) e.preventDefault(); });
  doc.addEventListener('click', e => { if (!pill.hidden && tool && tool !== 'line' && !e.target.closest('.pin')) { if (e.target.closest('a,.lnk')) { e.preventDefault(); e.stopPropagation(); } } }, true); // drawing over a link does not follow it
  document.addEventListener('pointerup', e => { if (e.target.closest?.('#bubble,#card,#inkbar,#mine,.bar,.pin')) return; setTimeout(() => {
    if (!doc.isConnected || stroke) return; if (getSelection().isCollapsed) { bubble.hidden = true; if (open && !box.contains(e.target) && Date.now() - (open.t ||= Date.now()) > 0) close(); if (tool || !doc.contains(e.target) || e.target.closest('a,.lnk')) return; const s = sheetAt(e.target); if (!s) return; const p = spot(s[1].el, e.clientX, e.clientY), x = [...(s[1].seen || [])].reverse().find(q => q.k !== 'note' && touches(q, p, 5 / unit(s[1].el).k)); if (x) about(x.id, e.clientX, e.clientY); return; }
    if (tool === 'mark' || tool === 'line') mark(tool, tool === 'mark' ? colour.mark : colour.pen); else if (!tool) offer(); }); });
  document.addEventListener('keyup', e => { if (e.shiftKey || e.key === 'Shift') { if (!tool && !typing() && !getSelection().isCollapsed) offer(); } });
  addEventListener('keydown', e => {
    if (!doc.isConnected) return;
    if (e.key === 'Escape') { if (!bubble.hidden || open) { shut(); getSelection().removeAllRanges(); } else if (tool && !typing()) take(''); else if (typing()) return; else if (!mine.hidden) panel(false); else if (!pill.hidden) toggle.click(); return; }
    if ((e.metaKey || e.ctrlKey) && !typing() && !e.altKey && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
  });
  addEventListener('scroll', () => { bubble.hidden = peek.hidden = true; }, { passive: true, capture: true });
  if (saved.list.length && saved.stamp && saved.stamp !== stamp) say(txt('note.changed'));
  state(); listing();

  return {
    // a sheet of the document. flow: its text is in the page (not only in a picture), so marks can follow it
    add(el, key, { flow = true } = {}) { sheets.set(String(key), { el, flow }); if (map.size) { homes.clear(); draw(String(key)); if (flow) for (const x of map.values()) if (x.p === String(key) && home(x) !== x.p) draw(home(x)); } },
    refresh(el) { for (const [k, s] of sheets) if (s.el === el) draw(k); },
    done() { drawAll(); }, set reveal(f) { reveal = f; }, set still(v) { still = v; state(); }, // still: the sheets keep their shape; in a narrow Word text they do not, and nothing can be drawn there
    settled: () => writing,
  };
}

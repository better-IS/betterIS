// The document cut into sheets of paper. When Word saved the file it left marks where its pages ended, and those are kept; without them the text is measured here:
// a paragraph may be cut between lines, a table between rows. Headers, footers, page numbers and notes under the line belong to the pages.
import { h } from '../pptx/xml.js';
import { counted } from '../pptx/text.js';
const PX = 4 / 3, div = (cls, css = '') => { const e = h('div', css); e.className = cls; return e; };

// the width of every tab: up to the next stop, or so that the text behind it ends (or has its middle) at the stop
export function tabs(root, narrow) {
  for (const t of root.querySelectorAll('.tab')) {
    const p = t.closest('p'); if (!p) continue; const base = p.getBoundingClientRect().left - (p.shift || 0) * PX, x = (t.getBoundingClientRect().left - base) / PX, own = p.stops || [], next = own.find(s => s.at > x + .5) || (p.hang > x + .5 ? { at: p.hang } : { at: (Math.floor((x + .5) / 36) + 1) * 36 }), stop = p.hang > x + .5 && p.hang < next.at ? { at: p.hang } : t.dataset.to ? { at: p.parentElement.clientWidth / PX, kind: t.dataset.to } : next; const room = p.clientWidth / PX + (p.shift || 0); let w = (narrow ? Math.min(stop.at, room) : stop.at) - x;
    if (/right|end|center|decimal/.test(stop.kind || '')) { const r = document.createRange(), rest = [...p.querySelectorAll('.tab,br')].find(e => t.compareDocumentPosition(e) & 4); r.setStartAfter(t); if (rest) r.setEndBefore(rest); else r.setEndAfter(p.lastChild); const b = r.getBoundingClientRect().width / PX; w -= stop.kind === 'center' ? b / 2 : b; }
    const over = stop.at - room; if (!narrow && over > .5 && stop.kind && stop.kind !== 'left') p.style.marginRight = (parseFloat(p.style.marginRight) || 0) - over - 1 + 'pt'; // a stop in the margin: the line may go there
    t.style.width = Math.max(1, w) + 'pt'; const lead = { dot: 'dotted', middleDot: 'dotted', hyphen: 'dashed', underscore: 'solid' }[stop.lead]; if (lead) t.style.borderBottom = `1px ${lead}`;
  }
}
// pictures that do not stand in a line: beside the text, between paragraphs, or free on the page
function settle(root, sec, narrow) {
  for (const e of root.querySelectorAll('.loose')) {
    const q = JSON.parse(e.dataset.place), p = e.closest('p') || e.parentElement, W = sec.w, x = q.ha ? { center: (W - q.w) / 2, right: W - q.w, outside: W - q.w }[q.ha] ?? 0 : q.hr === 'page' ? q.hx - sec.left : q.hr === 'rightMargin' ? W + q.hx : q.hx;
    if (narrow || /TopAndBottom/.test(q.wrap || '')) { e.style.display = 'block'; e.style.textIndent = 0; e.style.margin = `6pt 0 6pt ${narrow ? 0 : Math.max(0, x)}pt`; continue; }
    if (/Square|Tight|Through/.test(q.wrap || '') && q.w < W * .92) { const right = x + q.w / 2 > W / 2; e.style.cssText += `;float:${right ? 'right' : 'left'};margin:${/paragraph|line/.test(q.vr || '') ? Math.max(0, Math.min(q.vy, 60)) : 0}pt ${right ? Math.max(0, W - x - q.w) : Math.max(q.d[1], 6)}pt ${q.d[2]}pt ${right ? Math.max(q.d[3], 6) : Math.max(0, x)}pt;text-indent:0`; const m = p.querySelector(':scope>.mk'); if (m) m.after(e); else p.prepend(e); continue; }
    e.style.position = 'absolute'; e.style.zIndex = q.behind ? -1 : 1; e.style.textIndent = 0;
    if (/^(page|margin|topMargin|bottomMargin)$/.test(q.vr || '') || q.va) { e.dataset.free = `${sec.left + x},${q.va ? { center: 'c', bottom: 'b' }[q.va] || 't' : q.vy},${q.vr || ''}`; } else { p.style.position = 'relative'; e.style.left = x - (p.shift || 0) + 'pt'; e.style.top = q.vy + 'pt'; }
  }
}

// ---- cutting ----
function cutBefore(p, node) { // the rest of a paragraph from `node` on, as a new one
  const r = document.createRange(), next = p.cloneNode(false); r.setStartBefore(node); r.setEndAfter(p.lastChild); next.append(r.extractContents()); next.style.textIndent = 0; next.style.marginTop = 0; next.style.borderTop = p.style.borderBottom = ''; if (p.style.textAlign === 'justify') p.style.textAlignLast = 'justify'; p.after(next); return next;
}
function cutRows(t, i) { // the rows from the i-th on, under a copy of the repeated head
  const body = t.tBodies[0], rows = [...body.rows], next = t.cloneNode(false), into = document.createElement('tbody'), cols = t.querySelector('colgroup'); if (cols) next.append(cols.cloneNode(true)); next.append(into); next.style.marginTop = 0;
  const taken = []; rows.slice(0, i).forEach((r, y) => { let x = 0; for (const c of r.cells) { while (taken[y]?.[x]) x++; for (let a = 0; a < c.rowSpan; a++) for (let b = 0; b < c.colSpan; b++) (taken[y + a] ||= [])[x + b] = c; c.at = x; x += c.colSpan; } }); // a cell over the edge goes on below, empty
  const over = [...new Set(taken[i] || [])].filter(Boolean); let x = 0; const first = rows[i], cells = [...first.cells]; let done = 0;
  for (const c of over) { const more = c.cloneNode(false), left = c.at; more.rowSpan = rows.indexOf(c.parentElement) + c.rowSpan - i; c.rowSpan = i - rows.indexOf(c.parentElement); x = 0; let before = null; for (const q of cells) { while (over.some(o => o.at <= x && x < o.at + o.colSpan)) x++; if (x > left) { before = q; break; } x += q.colSpan; } first.insertBefore(more, before); done++; }
  for (const r of rows) if (r.className === 'again' && rows.indexOf(r) < i) into.append(r.cloneNode(true)); else if (rows.indexOf(r) >= i) into.append(r); else continue; t.after(next); return next;
}
const full = e => !!(e.textContent.trim() || e.querySelector?.('img,svg,math,.lost,table'));
function atMarks(els) { // the blocks in groups, one for each page
  const out = [[]], queue = [...els]; let any = false;
  const page = () => { out.push([]); any = false; };
  while (queue.length) {
    const e = queue.shift(); if (e.dataset.page && any) page(); delete e.dataset.page;
    const m = e.querySelector('.cut');
    if (!m) { out.at(-1).push(e); any ||= full(e); continue; }
    const hard = !!m.dataset.hard, row = m.closest('tr');
    if (row) { let t = row.closest('table'), r = row; while (t.parentElement.closest('table')) { r = t.closest('tr'); t = r.closest('table'); } const i = [...t.tBodies[0].rows].indexOf(r); for (const x of r.querySelectorAll('.cut')) x.remove(); if (i > 0) { const next = cutRows(t, i); out.at(-1).push(t); page(); queue.unshift(next); } else { if (any) page(); queue.unshift(e); } continue; }
    if (e.nodeName !== 'P') { m.remove(); queue.unshift(e); continue; }
    const r = document.createRange(); r.setStart(e, 0); r.setEndBefore(m); const f = r.cloneContents(), before = !!(f.textContent.trim() || f.querySelector('img,svg,math,.lost'));
    if (!before && !hard) { m.remove(); if (any) page(); queue.unshift(e); continue; } // nothing of the paragraph was on the page before
    if (!before && !any && !hard) { m.remove(); queue.unshift(e); continue; }
    const next = cutBefore(e, m); m.remove(); out.at(-1).push(e); page(); if (full(next)) queue.unshift(next); else if (hard) { next.remove(); }
  }
  return out;
}
function byHeight(els, room, cost) { // `cost`: the height of the notes an element brings with it
  const out = [], queue = [...els]; let page = [], used = 0, last = null;
  const turn = () => { let back = []; while (page.length > 1 && page.at(-1).dataset.keep) back.unshift(page.pop()); if (page.length === 1 && page[0].dataset.keep && back.length) { page.push(...back); back = []; } out.push(page); page = []; used = 0; last = null; if (back.length) queue.unshift(...back); return back.length; };
  while (queue.length) {
    const e = queue.shift(), b = e.getBoundingClientRect(), high = (last ? b.bottom - last.getBoundingClientRect().bottom : b.height + (out.length ? 0 : parseFloat(getComputedStyle(e).marginTop) || 0)) + cost(e), left = room() - used;
    if (high <= left + 1) { if (!last && out.length) e.style.marginTop = 0; page.push(e); used += high; last = e; continue; }
    let next = null; const limit = b.bottom - high + cost(e) + left - cost(e);
    if (e.nodeName === 'TABLE') { const rows = [...e.tBodies[0].rows], head = rows.filter(r => r.className === 'again').length; let i = rows.findIndex(r => r.getBoundingClientRect().bottom > limit); if (i > head) next = cutRows(e, i); }
    else if (e.nodeName === 'P' && !e.querySelector('.loose')) {
      const lines = []; const r = document.createRange(); r.selectNodeContents(e); for (const q of r.getClientRects()) if (q.width && (!lines.length || q.top > lines.at(-1) - 3)) lines.push(q.bottom); const fit = lines.filter(y => y <= limit).length;
      if (fit >= 2 && lines.length - fit >= 2) { const at = findLine(e, limit); if (at) next = cutBefore(e, at); if (at) at.remove(); }
    }
    if (next) { if (!last && out.length) e.style.marginTop = 0; page.push(e); queue.unshift(next); out.push(page); page = []; used = 0; last = null; continue; }
    if (!page.length) { page.push(e); used = high; last = e; continue; } // too big for any page
    queue.unshift(e); turn();
  }
  if (page.length) out.push(page); return out;
}
function findLine(p, limit) { // a mark before the first letter under the limit
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), r = document.createRange(), low = (n, i) => { r.setStart(n, i); r.setEnd(n, i + 1); const b = [...r.getClientRects()].at(-1); return b && b.bottom > limit; };
  while (w.nextNode()) { const n = w.currentNode; r.selectNodeContents(n); const all = [...r.getClientRects()]; if (!all.length || all.at(-1).bottom <= limit) continue; let a = 0, b = n.length - 1; while (a < b) { const m = a + b >> 1; if (low(n, m)) b = m; else a = m + 1; } const m = document.createElement('i'); (a ? n.splitText(a) : n).before(m); return m; }
  return null;
}

// ---- the paper ----
export function paper(box, sections, { notes, ends, marked, evenOdd, narrow }) {
  const flow = div('flow'); box.append(flow); const pages = [], under = new Map();
  const onto = (sec, els) => { flow.replaceChildren(...els); flow.style.width = narrow ? '' : (sec.colW || sec.w) + 'pt'; settle(flow, { ...sec, w: sec.colW || sec.w }, narrow); tabs(flow, narrow); };
  if (narrow) { // a narrow window: the text in one piece, as wide as the window
    const one = div('paper narrow'); for (const sec of sections) { onto(sec, sec.blocks.map(b => b.el)); for (const c of flow.querySelectorAll('.cut')) { if (c.dataset.hard === 'page') c.className = 'leaf'; else c.remove(); } one.append(...flow.childNodes); }
    const l = [...notes.values()].map(n => n.el); if (l.length) one.append(h('hr', ''), ...l); one.append(...ends); flow.remove(); box.append(one); return [one];
  }
  let W = sections[0].w; flow.style.width = W + 'pt'; for (const [k, n] of notes) { flow.replaceChildren(n.el); tabs(flow); under.set(k, flow.getBoundingClientRect().height); }
  let number = 0;
  sections.forEach((sec, si) => {
    const marks = {}; for (const [k, l] of Object.entries(sec.marks)) { flow.style.width = sec.w + 'pt'; const d = div(''); d.append(...l.map(b => b.el)); flow.replaceChildren(d); settle(flow, sec); tabs(flow); marks[k] = { el: d, high: flow.getBoundingClientRect().height / PX }; }
    const els = sec.blocks.map(b => { if (b.page) b.el.dataset.page = 1; if (b.keep) b.el.dataset.keep = 1; return b.el; }); if (si === sections.length - 1) els.push(...ends); onto(sec, els); if (sec.start !== undefined && sec.type !== 'continuous') number = sec.start - 1;
    const more = sec.type === 'continuous' && pages.length && pages.at(-1).sec.W === sec.W && pages.at(-1).sec.H === sec.H, n = sec.cols, room = first => { const hd = marks[sec.title && first ? 'firstHeader' : 'defaultHeader'], ft = marks[sec.title && first ? 'firstFooter' : 'defaultFooter']; return (sec.H - Math.max(sec.top, sec.head + (hd?.high || 0)) - Math.max(sec.bottom, sec.foot + (ft?.high || 0))) * PX; };
    const seen = new Set(), cost = e => { let c = 0; for (const r of e.querySelectorAll('.ref[data-note]')) if (!seen.has(r.dataset.note)) c += under.get(r.dataset.note) || 0; return c + (c ? 10 : 0); };
    let groups = atMarks(els); if (!marked) { let first = !more; groups = groups.flatMap((g, gi) => byHeight(g, () => { const f = first && gi === 0; return Math.max(80, (room(f) - (more && gi === 0 ? pages.at(-1).used || 0 : 0)) * n); }, cost).concat(g.length ? [] : [[]])); }
    groups.forEach((g, gi) => {
      const high = g.length && g[0].isConnected ? (g.at(-1).getBoundingClientRect().bottom - g[0].getBoundingClientRect().top) / n : 0;
      if (gi === 0 && more) { const p = pages.at(-1); p.parts.push({ sec, els: g }); p.used = (p.used || 0) + high; return; }
      if (gi && !g.length && gi === groups.length - 1) return; number++; pages.push({ sec, marks, number, first: gi === 0, parts: [{ sec, els: g }], used: high });
    });
  });
  flow.remove();
  const out = pages.map(p => {
    const { sec } = p, el = div('paper', `width:${sec.W}pt;min-height:${sec.H}pt`), kind = sec.title && p.first ? 'first' : evenOdd && p.number % 2 === 0 ? 'even' : 'default', part = k => p.marks[kind + k]?.el.cloneNode(true) || '', body = div('pbody', `padding:0 ${sec.right}pt 0 ${sec.left}pt`);
    const head = div('phead', `padding:${sec.head}pt ${sec.right}pt 0 ${sec.left}pt;min-height:${sec.top}pt`), foot = div('pfoot', `padding:0 ${sec.right}pt ${sec.foot}pt ${sec.left}pt;min-height:${sec.bottom}pt`); head.append(part('Header')); foot.append(part('Footer'));
    for (const q of p.parts) { const d = div('part', q.sec.cols > 1 ? `column-count:${q.sec.cols};column-gap:${q.sec.gap}pt` : ''); d.append(...q.els); body.append(d); }
    const l = [...new Set([...body.querySelectorAll('.ref[data-note]')].map(r => r.dataset.note))].map(k => notes.get(k)?.el).filter(Boolean), low = div('pnotes', `padding:0 ${sec.right}pt 0 ${sec.left}pt`); if (l.length) low.append(h('hr', ''), ...l);
    el.append(head, body, low, foot); for (const x of el.querySelectorAll('[data-free]')) { const [a, b, r] = x.dataset.free.split(','), high = JSON.parse(x.dataset.place).h; x.style.left = a + 'pt'; x.style.top = (b === 't' ? r === 'page' ? 0 : sec.top : b === 'c' ? (sec.H - high) / 2 : b === 'b' ? sec.H - high - (r === 'page' ? 0 : sec.bottom) : r === 'margin' ? sec.top + Number(b) : r === 'bottomMargin' ? sec.H - sec.bottom + Number(b) : Number(b)) + 'pt'; el.append(x); }
    const say = sec.style ? counted(p.number, sec.style) : p.number; for (const x of el.querySelectorAll('.num')) x.textContent = x.dataset.of === 'page' ? say : pages.length; return el;
  });
  box.append(...out); return out;
}

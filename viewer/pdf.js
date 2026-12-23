// PDF: the pages are drawn by pdf.js when they come near the window. The search, the contents and the way around the document are here.
import { $, contents, pager, room } from './page.js';
import { searchBox } from './search.js';
import { fold, places } from './find.js';
import { align, tight } from './letters.js';
import { chapters } from './chapters.js';
import { txt } from '../core/i18n.js';
import * as pdfjs from '../vendor/pdf.min.mjs';
const LOW = 0.4, TOP = 4;

export async function showPdf(buf, { doc, dok, notes }) {
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(buf), isEvalSupported: false, enableScripting: false,
    standardFontDataUrl: new URL('../vendor/standard_fonts/', import.meta.url).href, wasmUrl: new URL('../vendor/wasm/', import.meta.url).href,
  }).promise;
  const POS = 'pos:' + dok, all = Array.from({ length: pdf.numPages }, (_, i) => i), sizes = await Promise.all(all.map(async i => { const v = (await pdf.getPage(i + 1)).getViewport({ scale: 1 }); return { w: v.width, h: v.height, v }; }));
  const usual = [...sizes].sort((a, b) => a.w - b.w)[sizes.length >> 1].w, best = () => Math.max(LOW, Math.min(2.5, (Math.min(room(), 1100) - (innerWidth < 760 ? 12 : 40)) / usual)); // most pages fit the window
  let fit = best(), scale = fit, zoomed = false;
  const holder = document.createElement('div'); holder.id = 'pdfpages';
  const slots = all.map(i => { const d = holder.appendChild(document.createElement('div')); d.className = 'page'; d.dataset.n = i + 1; return d; });
  doc.replaceChildren(holder);

  // ---- drawing ----
  const tasks = new Map(); // pictures being drawn, so a zoom or a scroll away can stop them
  const stop = el => { tasks.get(el)?.cancel(); tasks.delete(el); }, release = el => { stop(el); el.dataset.done = ''; el.dataset.ready = ''; el.divs = null; el.replaceChildren(); };
  const content = new Map(), textOf = i => { if (!content.has(i)) content.set(i, pdf.getPage(i + 1).then(p => p.getTextContent())); return content.get(i); };
  async function paint(el) {
    const n = +el.dataset.n, mine = String(scale); if (el.dataset.done === mine) return; stop(el); el.dataset.done = mine; el.dataset.ready = '';
    const page = await pdf.getPage(n), vp = page.getViewport({ scale }); if (el.dataset.done !== mine) return; // released or zoomed while the page was being fetched
    let dpr = devicePixelRatio || 1; const most = 16e6 / (vp.width * vp.height); if (dpr * dpr > most) dpr = Math.sqrt(most); // a page may not take more than about 64 MB
    const c = document.createElement('canvas'); c.width = Math.floor(vp.width * dpr); c.height = Math.floor(vp.height * dpr);
    if (!el.firstChild) el.append(c); // a page seen for the first time shows up as it is drawn; after a zoom the old picture stays until the new one is ready
    const task = page.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }); tasks.set(el, task);
    try { await task.promise; } catch (e) { if (e?.name === 'RenderingCancelledException') return; throw e; } finally { if (tasks.get(el) === task) tasks.delete(el); }
    if (el.dataset.done !== mine) return;
    const tl = document.createElement('div'); tl.className = 'textLayer'; tl.style.setProperty('--scale-factor', scale); tl.style.setProperty('--total-scale-factor', scale); el.replaceChildren(c, tl); notes.refresh(el);
    const said = await textOf(n - 1), layer = new pdfjs.TextLayer({ textContentSource: said, container: tl, viewport: vp }); await layer.render(); if (el.dataset.done === mine) align(layer.textDivs, said.items, said.styles);
    if (el.dataset.done !== mine) return; // zoomed meanwhile: this layer belongs to the old picture
    el.divs = layer.textDivs; el.dataset.ready = mine; notes.refresh(el); highlight(el);
    if (!el.dataset.vis) { release(el); return; } // scrolled away while it was being drawn: give the picture back at once
    page.getAnnotations({ intent: 'display' }).then(list => { if (el.dataset.done === mine) addLinks(list, vp, el); }).catch(() => { /* links are a bonus: the page is shown without them */ });
  }
  // links inside the PDF: web addresses, and jumps to another page (a table of contents)
  function addLinks(list, vp, el) {
    for (const a of list) {
      if (a.subtype !== 'Link') continue;
      const [x1, y1] = vp.convertToViewportPoint(a.rect[0], a.rect[1]), [x2, y2] = vp.convertToViewportPoint(a.rect[2], a.rect[3]), l = document.createElement(a.url ? 'a' : 'span');
      l.className = 'lnk'; l.style.left = Math.min(x1, x2) + 'px'; l.style.top = Math.min(y1, y2) + 'px'; l.style.width = Math.abs(x2 - x1) + 'px'; l.style.height = Math.abs(y2 - y1) + 'px';
      if (a.url && /^(https?:|mailto:)/i.test(a.url)) { l.href = a.url; l.target = '_blank'; l.rel = 'noopener noreferrer'; }
      else if (a.dest) { l.style.cursor = 'pointer'; l.setAttribute('role', 'link'); l.tabIndex = 0; const jump = async () => { const to = await target(a.dest); if (to) goto(to.page, to.y); }; l.onclick = jump; l.onkeydown = e => { if (e.key === 'Enter') jump(); }; }
      else continue;
      el.appendChild(l);
    }
  }
  // pages far from the screen give their picture back, so a long script does not eat the memory
  const seen = new IntersectionObserver(es => { for (const e of es) { e.target.dataset.vis = e.isIntersecting ? '1' : ''; if (e.isIntersecting) paint(e.target).catch(() => {}); else if (e.target.firstChild || tasks.has(e.target)) release(e.target); } }, { rootMargin: '1400px 0px' });

  // ---- moving around ----
  const bar = () => $('.bar').offsetHeight, current = () => { let n = 1; for (const d of slots) { if (d.getBoundingClientRect().top < innerHeight * 0.4) n = +d.dataset.n; else break; } return n; };
  const goto = (n, y = 0, from = bar() - 6) => { const d = slots[Math.max(1, Math.min(slots.length, n)) - 1]; scrollTo(scrollX, scrollY + d.getBoundingClientRect().top + y * scale - from); }; // y: in the page, at the size of the paper
  async function target(dest) { // where a link or a chapter leads
    try { const d = typeof dest === 'string' ? await pdf.getDestination(dest) : dest; if (!d) return null; const i = typeof d[0] === 'number' ? d[0] : await pdf.getPageIndex(d[0]), kind = d[1]?.name, v = kind === 'XYZ' ? d[3] : /^FitB?H$/.test(kind) ? d[2] : null, y = typeof v === 'number' ? Math.max(0, sizes[i].v.convertToViewportPoint(0, v)[1] - 8) : 0; return { page: i + 1, y: Math.min(y, sizes[i].h) }; } catch { return null; } // a broken link in the file
  }
  const size = () => { slots.forEach((d, i) => { d.style.width = sizes[i].w * scale + 'px'; d.style.height = sizes[i].h * scale + 'px'; for (const x of d.querySelectorAll('.textLayer,.lnk,.hl')) x.remove(); d.divs = null; }); $('#zoom').textContent = Math.round(scale / fit * 100) + txt('stats.pct'); $('#in').disabled = scale >= TOP; $('#out').disabled = scale <= LOW; };
  let later = 0; const redraw = wait => { clearTimeout(later); later = setTimeout(() => { for (const d of slots) if (d.dataset.vis) paint(d).catch(() => {}); }, wait); };
  // the point under the mouse (or in the middle of the window) stays where it is
  const resize = (to, x = innerWidth / 2, y = innerHeight / 2, wait = 0) => {
    const d = slots.find(q => q.getBoundingClientRect().bottom > y) || slots.at(-1), a = d.getBoundingClientRect(), px = (x - a.left) / a.width, py = (y - a.top) / a.height; scale = Math.max(LOW, Math.min(TOP, to)); size();
    const b = d.getBoundingClientRect(); scrollBy(b.left + px * b.width - x, b.top + py * b.height - y); redraw(wait); };
  $('#zoomgrp').hidden = false; $('#in').onclick = () => { zoomed = true; resize(scale * 1.2); }; $('#out').onclick = () => { zoomed = true; resize(scale / 1.2); }; $('#zoom').onclick = () => { zoomed = false; resize(fit); };
  doc.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomed = true; resize(scale * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 120), e.clientX, e.clientY, 160); }, { passive: false }); // two fingers on a touchpad
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!holder.isConnected) return; const now = best(); if (Math.abs(now - fit) < 0.02) return; const same = !zoomed; fit = now; if (same) resize(fit, innerWidth / 2, bar()); else size(), redraw(0); }, 200); });
  const tell = pager(slots.length, n => goto(n)); let inside = () => {}, t = 0;
  const where = () => { tell(current()); chapter(); }, chapter = () => { const line = bar() + 40, d = slots.find(q => q.getBoundingClientRect().bottom > line) || slots[0]; inside(+d.dataset.n, (line - d.getBoundingClientRect().top) / scale, (innerHeight * .4 - d.getBoundingClientRect().top) / scale); }; // the chapter under the bar, the page in the middle
  addEventListener('scroll', () => { where(); clearTimeout(t); t = setTimeout(() => { if (!holder.isConnected) return; const d = slots.find(q => q.getBoundingClientRect().bottom > bar()) || slots[0], b = d.getBoundingClientRect(); try { localStorage.setItem(POS, (+d.dataset.n + Math.max(0, Math.min(.99, (bar() - b.top) / b.height))).toFixed(3)); } catch { /* full storage: not important */ } }, 400); }, { passive: true });
  size(); const saved = Number(localStorage.getItem(POS)); if (saved > 1 && saved < slots.length + 1) { const n = Math.floor(saved); goto(n, (saved - n) * sizes[n - 1].h, saved === n ? undefined : bar()); }
  for (const d of slots) { notes.add(d, d.dataset.n, { flow: false }); seen.observe(d); } where();

  // ---- search ----
  let texts = null, hits = [], now = null; const read = () => texts ||= Promise.all(all.map(async i => fold((await textOf(i)).items.map(x => ({ text: x.str, end: x.hasEOL })))));
  function highlight(el) { // the found letters are covered by a colour; the pieces of one word on one line make one stripe
    for (const x of el.querySelectorAll('.hl')) x.remove(); if (!el.divs) return; const box = el.getBoundingClientRect(), r = document.createRange();
    for (const h of hits.filter(q => q.page === +el.dataset.n)) {
      const lines = []; for (const [i, a, b] of h.parts) { const n = el.divs[i]?.firstChild; if (!n || n.length < b) continue; r.setStart(n, a); r.setEnd(n, b); const q = tight(r.getBoundingClientRect(), el.divs[i]), last = lines.at(-1); if (!q.width) continue; if (last && Math.abs(q.top + q.height / 2 - (last.t + last.b) / 2) < q.height * .6 && q.left - last.r < q.height) { last.r = Math.max(last.r, q.right); last.t = Math.min(last.t, q.top); last.b = Math.max(last.b, q.bottom); } else lines.push({ l: q.left, r: q.right, t: q.top, b: q.bottom }); }
      for (const q of lines) { const e = document.createElement('div'); e.className = 'hl' + (h === now ? ' cur' : ''); e.style.cssText = `left:${q.l - box.left}px;top:${q.t - box.top}px;width:${q.r - q.l}px;height:${q.b - q.t}px`; el.append(e); }
    }
  }
  const again = () => { for (const d of slots) if (d.divs) highlight(d); };
  searchBox({
    async look(rule) { const l = rule ? (await read()).flatMap((x, i) => places(x, rule).map(h => ({ ...h, page: i + 1 }))) : []; hits = l; now = null; again(); return l; },
    start: l => { const n = current(); return Math.max(0, l.findIndex(h => h.page >= n)); },
    async show(h) { now = h; again(); const it = (await textOf(h.page - 1)).items[h.parts[0]?.[0]]; if (now !== h) return; const s = sizes[h.page - 1], [x, y] = it ? s.v.convertToViewportPoint(it.transform[4], it.transform[5]) : [0, 0], top = slots[h.page - 1].getBoundingClientRect().top + y * scale; if (top < bar() + 30 || top > innerHeight - 60) goto(h.page, y, innerHeight * .4); const left = slots[h.page - 1].getBoundingClientRect().left + x * scale; if (left < 0 || left > innerWidth - 60) scrollBy(left - innerWidth / 3, 0); }, // a hit that can be seen already does not move the page
  });

  // ---- contents: from the file, else from the numbered headings in the text ----
  const flat = (l, depth = 0) => (l || []).flatMap(x => [{ title: x.title.replace(/\s+/g, ' ').trim(), depth, dest: x.dest }, ...flat(x.items, depth + 1)]), given = flat(await pdf.getOutline()).filter(x => x.title && x.dest);
  const list = given.length > 1 ? (await Promise.all(given.slice(0, 2000).map(async x => ({ ...x, ...(await target(x.dest)) })))).filter(x => x.page) : slots.length > 9 ? chapters((await Promise.all(all.map(textOf))).map(c => c.items), sizes) : [];
  if (!holder.isConnected) return; const mark = contents(list, x => goto(x.page, x.y)); inside = mark; chapter();
}

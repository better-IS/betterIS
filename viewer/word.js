// Word: the document on sheets of paper, as Word shows it. The reading and drawing itself is in docx/.
import { $, pager, room } from './page.js';
import { textSearch } from './search.js';
import { palette } from './pptx/color.js';
import { all, kid, kids, parts, rid } from './pptx/xml.js';
import { at, is, looks, tw, val } from './docx/styles.js';
import { reader } from './docx/blocks.js';
import { paper } from './docx/pages.js';
import { counted } from './pptx/text.js';
import { txt } from '../core/i18n.js';
const FORMS = { lowerRoman: 'romanLc', upperRoman: 'romanUc', lowerLetter: 'alphaLc', upperLetter: 'alphaUc' };

export async function showDocx(zip, { doc, say, notes: own }) {
  const P = parts(zip), path = 'word/document.xml', root = await P.doc(path), body = kid(root, 'body'), rels = await P.relsOf(path), of = type => Object.values(rels).find(r => r.type === type)?.path, read = async type => P.doc(of(type)); if (!body) throw new Error('body');
  const theme = await read('theme'), settings = await read('settings'), L = looks(await read('styles'), theme, await read('numbering')), pal = palette(theme), narrow = innerWidth < 700;
  // notes are numbered in the order they are mentioned; what they say is read afterwards
  const used = new Map(), count = { footnote: 0, endnote: 0 }, texts = {}; for (const k of ['footnote', 'endnote']) texts[k] = new Map(kids(await read(k + 's'), k).map(n => [at(n, 'id'), n]));
  const notes = { now: '', use(kind, id) { if (!texts[kind].has(id)) return null; const key = kind + id; if (!used.has(key)) used.set(key, { kind, id, n: ++count[kind] }); const e = document.createElement('span'), n = used.get(key).n; e.className = 'ref'; if (kind === 'footnote') e.dataset.note = key; e.textContent = kind === 'endnote' ? counted(n, 'romanLc') : n; return e; } };
  const comments = new Map(kids(await read('comments'), 'comment').map(c => [at(c, 'id'), [at(c, 'author'), kids(c, 'p').map(p => p.textContent).join('\n')].filter(Boolean).join(': ')])), common = { parts: P, L, pal, notes, comments, narrow };
  const list = await reader({ ...common, path, rels }).blocks(body), partOf = async (p, n) => reader({ ...common, path: p, rels: await P.relsOf(p) }).blocks(n);
  const under = new Map(), ends = []; for (const [key, u] of used) { notes.now = u.kind === 'endnote' ? counted(u.n, 'romanLc') : String(u.n); const e = document.createElement('div'); e.className = 'note'; e.append(...(await partOf(of(u.kind + 's'), texts[u.kind].get(u.id))).map(b => b.el)); if (u.kind === 'footnote') under.set(key, { el: e }); else ends.push(e); }

  // sections: each has its paper, margins, columns, headers and footers; what it does not say about the headers it has from the one before
  const sections = []; let blocks = [], marks = {};
  const close = async pr => {
    const sz = kid(pr, 'pgSz'), mg = kid(pr, 'pgMar'), co = kid(pr, 'cols'), nt = kid(pr, 'pgNumType'), m = (k, d) => Math.abs(tw(mg, k) ?? d), W = tw(sz, 'w') || 595.3, H = tw(sz, 'h') || 841.9, left = m('left', 72) + m('gutter', 0), right = m('right', 72), cols = kids(co, 'col').length || Number(at(co, 'num')) || 1, gap = tw(co, 'space') ?? 36, w = Math.max(60, W - left - right);
    marks = { ...marks }; if (!narrow) for (const r of all(pr)) { const k = /^(header|footer)Reference$/.exec(r.localName)?.[1], p = k && rels[rid(r, 'id')]?.path; if (p) marks[(at(r, 'type') || 'default') + (k === 'header' ? 'Header' : 'Footer')] = { p, n: await P.doc(p) }; }
    const own = {}; for (const [k, x] of Object.entries(marks)) if (x.n) own[k] = await partOf(x.p, x.n);
    sections.push({ blocks, marks: own, W, H, left, right, top: m('top', 72), bottom: m('bottom', 72), head: m('header', 36), foot: m('footer', 36), w, cols, gap, colW: cols > 1 ? (w - gap * (cols - 1)) / cols : w, type: val(pr, 'type') || 'nextPage', title: is(pr, 'titlePg'), start: at(nt, 'start') !== null ? Number(at(nt, 'start')) : undefined, style: FORMS[at(nt, 'fmt')] }); blocks = [];
  };
  for (const b of list) { blocks.push(b); if (b.sect) await close(b.sect); } if (blocks.length || !sections.length) await close(kids(body, 'sectPr').at(-1) || null);

  const box = document.createElement('article'); box.className = 'word'; doc.replaceChildren(box);
  const sheets = paper(box, sections, { notes: under, ends, marked: !!root.getElementsByTagName('w:lastRenderedPageBreak').length, evenOdd: is(settings, 'evenAndOddHeaders'), narrow });
  if (!box.textContent.trim() && !box.querySelector('img,svg,.lost')) return say(txt('viewer.emptyDoc'));
  for (const s of sheets) { const kinds = [...new Set([...s.querySelectorAll('[data-missing]')].map(e => { e.textContent = txt('viewer.m.' + e.dataset.missing); return e.dataset.missing; }))]; if (kinds.length) { const g = document.createElement('div'); g.className = 'gap'; g.textContent = txt('viewer.wordMissing', { what: kinds.map(k => txt('viewer.m.' + k)).join(', ') }); s.after(g); } }
  const spots = new Map([...box.querySelectorAll('.spot[data-name]')].map(e => [e.dataset.name, e])); // links inside the document
  for (const a of box.querySelectorAll('a[data-go]')) { const to = spots.get(a.dataset.go); if (!to) continue; a.href = '#'; a.addEventListener('click', e => { e.preventDefault(); (to.closest('p,td') || to).scrollIntoView({ block: 'center' }); }); }

  // ---- size and page number ----
  let scale = 1, fit = 1, touched = false; const widest = Math.max(...sections.map(s => s.W)) * 4 / 3, best = () => narrow ? 1 : Math.max(.3, Math.min(1.35, (Math.min(room(), 1100) - 40) / widest));
  const current = () => { let i = 0; sheets.forEach((s, j) => { if (s.getBoundingClientRect().top < innerHeight / 2) i = j; }); return i; }, say1 = pager(sheets.length, n => scrollTo(0, scrollY + sheets[n - 1].getBoundingClientRect().top - $('.bar').offsetHeight + 8)), tell = () => say1(current() + 1);
  const size = v => { const s = sheets[current()], b = s.getBoundingClientRect(), part = (innerHeight / 3 - b.top) / b.height, at = scrollY > 5; scale = Math.max(.3, Math.min(3, v)); box.style.zoom = scale; if (at) { const n = s.getBoundingClientRect(); scrollBy(0, n.top + n.height * part - innerHeight / 3); } $('#zoom').textContent = Math.round(scale / fit * 100) + txt('stats.pct'); $('#in').disabled = scale >= 3; $('#out').disabled = scale <= .3; tell(); };
  $('#zoomgrp').hidden = false; $('#in').onclick = () => { touched = true; size(scale * 1.2); }; $('#out').onclick = () => { touched = true; size(scale / 1.2); };
  fit = best(); size(fit); own.still = !narrow; sheets.forEach((s, i) => own.add(s, i + 1)); own.done(); addEventListener('scroll', tell, { passive: true }); addEventListener('resize', () => { if (!touched && box.isConnected) { fit = best(); size(fit); } }); textSearch(box);
}

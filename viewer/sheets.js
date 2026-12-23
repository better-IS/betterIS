// Excel: one sheet at a time, with the names of the sheets above it. The drawing itself is in xlsx/.
import { $ } from './page.js';
import { textSearch } from './search.js';
import { attr, kid, kids, on, parts, rid } from './pptx/xml.js';
import { looks } from './xlsx/styles.js';
import { drawSheet, richText } from './xlsx/sheet.js';
import { loc, txt } from '../core/i18n.js';
const div = (cls, text = '') => { const d = document.createElement('div'); d.className = cls; d.textContent = text; return d; };
const AHEAD = 60000; // cells drawn before anybody opens their sheet, so that the search finds them

export async function showXlsx(zip, { doc, say, notes }) {
  const P = parts(zip), main = 'xl/workbook.xml', book = await P.doc(main), rels = await P.relsOf(main), of = type => Object.values(rels).find(r => r.type === type)?.path;
  const L = looks(await P.doc(of('styles')), await P.doc(of('theme')), loc()), strings = kids(await P.doc(of('sharedStrings')), 'si').map(x => richText(x, L)), y1904 = on(kid(book, 'workbookPr'), 'date1904');
  const list = kids(kid(book, 'sheets'), 'sheet'), open = Number(attr(kid(book, 'bookViews/workbookView'), 'activeTab')) || 0;
  const sheets = list.map((x, i) => ({ name: attr(x, 'name') || String(i + 1), path: rels[rid(x, 'id')]?.path, hidden: (attr(x, 'state') || 'visible') !== 'visible', first: i === open })).filter(x => !x.hidden && zip.file(x.path || '') && !/chartsheets/.test(x.path));
  if (!sheets.length) return say(txt('viewer.emptyDoc'));
  const sheetOf = name => P.doc(rels[rid(list.find(x => attr(x, 'name') === name), 'id')]?.path);
  const box = div('xl'), tabs = div('tabs'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', txt('viewer.sheets')); if (sheets.length > 1) box.append(tabs);
  let now = null, scale = 1;
  const zoom = f => { scale = Math.max(.4, Math.min(3, f ? scale * f : 1)); if (Math.abs(scale - 1) < .02) scale = 1; $('#zoom').textContent = Math.round(scale * 100) + txt('stats.pct'); $('#in').disabled = scale >= 3; $('#out').disabled = scale <= .4; for (const x of sheets) size(x); };
  // the frozen part must leave room for the rest, or nothing could be scrolled to
  const size = x => { const g = x.el?.querySelector('.grid'); if (!g) return; g.style.zoom = scale; const p = g.parentElement; if (!p.clientHeight) return; g.classList.toggle('loose', g.dataset.held * scale > innerHeight * .5); g.classList.toggle('slack', g.dataset.side * scale > p.clientWidth * .6); };
  const draw = x => x.work ||= (async () => {
    x.el = div('sheetwrap'); x.el.hidden = true; box.append(x.el);
    try {
      const r = await drawSheet({ parts: P, path: x.path, L, strings, loc: loc(), y1904, sheetOf, words: { yes: txt('viewer.true'), no: txt('viewer.false') } });
      if (!r.el) { x.el.append(div('gap', txt('viewer.emptySheet'))); return; }
      const hold = div('hold-all'); hold.tabIndex = 0; hold.setAttribute('role', 'region'); hold.setAttribute('aria-label', x.name); hold.append(r.el); x.el.append(hold); r.el.style.zoom = scale; notes.add(r.el, x.name); const top = r.el.querySelector('thead'); if (top.rows.length > 1) notes.add(top, x.name + '^');
      if (r.cut) x.el.append(div('gap', txt('viewer.sheetCut'))); if (r.missing.length) x.el.append(div('gap', txt('viewer.sheetMissing', { what: r.missing.map(k => txt('viewer.m.' + k)).join(', ') })));
    } catch { x.el.append(div('gap', txt('viewer.sheetFail'))); }
  })();
  const show = x => { now = x; for (const q of sheets) { q.tab.setAttribute('aria-pressed', q === x); if (q.el) q.el.hidden = q !== x; } size(x); x.tab.scrollIntoView({ block: 'nearest', inline: 'nearest' }); for (const e of x.el.querySelectorAll('.grid,.grid thead')) notes.refresh(e); };
  const pick = async x => { now = x; await draw(x); if (now === x) show(x); };
  for (const x of sheets) { x.tab = document.createElement('button'); x.tab.textContent = x.name; x.tab.onclick = () => pick(x); tabs.append(x.tab); }
  await draw(sheets.find(x => x.first) || sheets[0]); doc.replaceChildren(box); show(sheets.find(x => x.first) || sheets[0]);
  $('#zoomgrp').hidden = false; $('#in').onclick = () => zoom(1.2); $('#out').onclick = () => zoom(1 / 1.2); zoom(0); addEventListener('resize', () => now && size(now));
  notes.reveal = name => { const x = sheets.find(q => q.name === name); return x && x !== now ? pick(x) : null; };
  textSearch(box, mark => { const x = sheets.find(q => q.el?.contains(mark)); if (x && x !== now) show(x); });
  for (const x of sheets) { if (box.getElementsByTagName('td').length > AHEAD) break; await new Promise(ok => setTimeout(ok)); await draw(x); if (x !== now) x.el.hidden = true; }
}

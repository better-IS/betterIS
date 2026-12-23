import { $ } from './page.js';
import { fold, places, wanted } from './find.js';
import { txt } from '../core/i18n.js';
// ---- the search field: `look(rule)` gives the hits, `show(hit, old)` goes to one of them ----
export function searchBox({ look, show, start = () => 0 }) {
  let list = [], at = -1, turn = 0;
  const tell = () => { $('#hits').textContent = list.length ? `${at + 1} / ${list.length}` : (wanted($('#find').value) ? txt('viewer.none') : ''); $('#next').disabled = $('#prev').disabled = !list.length; };
  const go = to => { if (!list.length) return; const old = list[at]; at = (to + list.length) % list.length; show(list[at], old); tell(); };
  $('#find').disabled = false;
  $('#find').oninput = async () => { const mine = ++turn, rule = wanted($('#find').value), seen = look(rule), found = seen.then ? await seen : seen; if (mine !== turn) return; list = found; at = -1; if (list.length) go(start(list)); else tell(); };
  $('#find').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(at + (e.shiftKey ? -1 : 1)); } };
  $('#next').onclick = () => go(at + 1); $('#prev').onclick = () => go(at - 1); tell();
}
// ---- search in the formats that are plain HTML here (Word, PowerPoint, Excel) ----
const BLOCK = 'p,td,th,li,div,h1,h2,h3';
function markText(rootEl, rule) {
  for (const m of rootEl.querySelectorAll('mark')) { const up = m.parentNode; m.replaceWith(...m.childNodes); up.normalize(); }
  if (!rule) return [];
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT), groups = []; let block = null;
  while (walker.nextNode()) { const n = walker.currentNode, up = n.parentNode; if (!(up instanceof HTMLElement)) continue; if (up.closest('.own')) continue; const b = up.closest(BLOCK); if (b !== block) { groups.push([]); block = b; } groups.at(-1).push(n); } // a <mark> cannot stand in a drawing or a formula
  const hits = [];
  for (const nodes of groups) {
    const found = places(fold(nodes.map(n => ({ text: n.data }))), rule).map(h => ({ ...h, marks: [] })); hits.push(...found);
    // from the end, so that the positions before stay true
    for (const h of [...found].reverse()) for (const [i, a, b] of [...h.parts].reverse()) { const r = nodes[i], rest = r.splitText(a); rest.splitText(b - a); const m = document.createElement('mark'); rest.replaceWith(m); m.append(rest); h.marks.unshift(m); }
  }
  return hits.filter(h => h.marks.length);
}
export function textSearch(rootEl, reveal) { // `reveal` opens the part of the document a hit is in
  searchBox({ look: rule => markText(rootEl, rule), show(hit, old) { for (const m of old?.marks || []) m.classList.remove('cur'); for (const m of hit.marks) m.classList.add('cur'); reveal?.(hit.marks[0]); hit.marks[0].scrollIntoView({ block: 'center', inline: 'nearest' }); } });
}

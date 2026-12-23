// Small things that every kind of file needs. Nothing about the opened document is kept here: each viewer is given the page
// it draws into ({ doc, dok, say }), so opening another one starts clean.
import { txt } from '../core/i18n.js';
export const $ = s => document.querySelector(s);
export const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// a sentence instead of the document
export const sayIn = doc => (msg, spin) => { doc.replaceChildren(); const d = doc.appendChild(document.createElement('div')); d.className = 'status'; d.setAttribute('role', 'status'); if (spin) d.appendChild(document.createElement('span')).className = 'ring'; d.appendChild(document.createElement('span')).textContent = msg; };

// the number of the page: it says where the reader is, and a number typed into it goes there
export function pager(count, go) {
  const box = $('#pages'), field = document.createElement('input'), all = document.createElement('span'); field.id = 'pageno'; field.inputMode = 'numeric'; field.autocomplete = 'off'; field.value = '1'; field.setAttribute('aria-label', txt('viewer.goPage')); field.title = txt('viewer.goPage'); field.style.width = `calc(${String(count).length}ch + 18px)`; all.textContent = `/ ${count}`;
  box.replaceChildren(field, all); box.hidden = count < 2; let now = 1;
  field.onfocus = () => field.select(); field.onblur = () => { field.value = now; };
  field.onkeydown = e => { if (e.key === 'Escape') field.blur(); if (e.key !== 'Enter') return; const n = parseInt(field.value, 10); if (n >= 1) go(Math.min(count, n)); field.blur(); };
  return n => { now = n; if (document.activeElement !== field) field.value = n; };
}
// a panel beside the document: in a wide window the document moves aside, in a narrow one the panel lies over it. Only one is open at a time.
export const aside = (side, on) => { document.body.classList.toggle(side, on && innerWidth >= 1100); dispatchEvent(new Event('resize')); };
export const room = () => innerWidth - (/\b(side|aside)\b/.test(document.body.className) ? 356 : 0);
// where the document can be entered: a panel with its chapters. `list`: [{ title, depth, page }]
export function contents(list, go) {
  const open = $('#toc'), panel = $('#chapters'); open.hidden = list.length < 2; panel.hidden = true; panel.replaceChildren(); document.body.classList.remove('side'); if (open.hidden) return () => {};
  const low = Math.min(...list.map(x => x.depth)), rows = list.map(x => { const b = document.createElement('button'), t = document.createElement('span'), n = document.createElement('span'); b.style.paddingLeft = 16 + Math.min(4, x.depth - low) * 16 + 'px'; if (x.depth === low) b.className = 'top'; t.textContent = x.title.replace(/[\ue000-\uf8ff]/g, '').trim(); n.className = 'pg'; n.textContent = x.page || ''; b.append(t, n); b.onclick = () => { go(x); if (!document.body.classList.contains('side')) shut(); }; return b; }); panel.append(...rows);
  const beside = () => aside('side', !panel.hidden), shut = () => { panel.hidden = true; open.setAttribute('aria-expanded', 'false'); beside(); }; let now = null;
  open.onclick = () => { panel.hidden = !panel.hidden; open.setAttribute('aria-expanded', String(!panel.hidden)); beside(); if (!panel.hidden) dispatchEvent(new CustomEvent('panel', { detail: 'toc' })); if (!panel.hidden) now?.scrollIntoView({ block: 'center' }); }; panel.onkeydown = open.onkeydown = e => { if (e.key === 'Escape' && !panel.hidden) { shut(); open.focus(); } };
  addEventListener('panel', e => { if (e.detail !== 'toc' && panel.isConnected && !panel.hidden) shut(); });
  return (page, y = Infinity, below = y) => { let i = list.findLastIndex(x => x.page && (x.page < page || x.page === page && (x.y || 0) <= y)); const n = list[i + 1]; if (n?.page === page && list[i]?.page !== page && (n.y || 0) <= below) i++; const b = rows[i] || null; if (b === now) return; now?.removeAttribute('aria-current'); now = b; if (b) { b.setAttribute('aria-current', 'true'); if (!panel.hidden) b.scrollIntoView({ block: 'nearest' }); } };
}

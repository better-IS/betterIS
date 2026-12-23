// The templates of lit-html: html`` for a piece of a page, part`` for a piece of a drawing (inside <svg>), put() draws it.
// Whatever is put into a template is text, never markup, so nothing that comes from IS needs escaping.
// Drawing again changes only what is different, so the scroll, the focus and what the student has opened stay.
import { html } from '../vendor/lit-html/lit-html.js';
import { repeat } from '../vendor/lit-html/directives/repeat.js';
import { txt } from '../core/i18n.js';
export { html, svg as part, render as put, nothing } from '../vendor/lit-html/lit-html.js';
export { keyed } from '../vendor/lit-html/directives/keyed.js';
// a list in which every item keeps its own elements when others come or go, so a button never turns into the button of something else
export const each = (list, key, draw) => { const all = [...list], seen = new Map(); return !all.length ? '' : repeat(all, x => { const k = key(x), n = seen.get(k) || 0; seen.set(k, n + 1); return n ? k + '#' + n : k; }, draw); };
// a text of the app with <b> in it, or with {places} for pieces of a page
export const rich = (key, parts = {}) => txt(key).split(/(<b>.*?<\/b>|\{\w+\})/).map(x => x.startsWith('<b>') ? html`<b>${x.slice(3, -4)}</b>` : x[0] === '{' ? parts[x.slice(1, -1)] ?? x : x);

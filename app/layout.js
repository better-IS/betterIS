// Two ways to lay out the dates and the week.
import { html } from './html.js';
import { I } from './icons.js';
import { render } from './render.js';
import { state } from './state.js';
import { now } from './time.js';
import { svg } from './ui.js';
import { txt } from '../core/i18n.js';
// still possible to hand in
export const isOpen=h=>h.state==='open'&&(!h.d||h.d>now);
// Two ways to lay out the dates and the week; the choice stays in this browser.
export const LAYOUT='betteris-layout-',DEFAULT={terms:'rows',week:'cols',subjects:'now'},layout=what=>localStorage.getItem(LAYOUT+what)||DEFAULT[what];
export const viewSeg=(what,opts)=>html`<div class="vbar"><div class="seg" role="group" aria-label="${txt('view.aria')}">${opts.map(v=>html`<button data-layout="${what}:${v}" aria-pressed="${layout(what)===v}">${layout(what)===v?svg(I.check):''}${txt('view.'+what+'.'+v)}</button>`)}</div></div>`;
// the page of tests has two halves with addresses of their own; how much is to be handed in is seen from the other one
export const testSeg=on=>{const n=state.handins.filter(isOpen).length;return html`<div class="vbar"><div class="seg" role="group" aria-label="${txt('view.aria')}">${[['testy',txt('nav.tests')],['odevzdavarna',txt('hand.title')+(n?txt('week.sep')+n:'')]].map(([h,t])=>html`<button data-go="${h}" aria-pressed="${h===on}">${h===on?svg(I.check):''}${t}</button>`)}</div></div>`};
addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)location.hash='#'+b.dataset.go});
addEventListener('click',e=>{const b=e.target.closest('[data-layout]');if(!b)return;const [what,v]=b.dataset.layout.split(':');localStorage.setItem(LAYOUT+what,v);render()});

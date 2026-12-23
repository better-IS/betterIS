// Small pieces of the interface that every page uses.
import { html } from './html.js';
import { I } from './icons.js';
import { state } from './state.js';
import { left, rel } from './time.js';
import { plu, txt } from '../core/i18n.js';
export const $=s=>document.querySelector(s);
export const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export const svg=p=>html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;

export const ic=(s,c='')=>html`<span class="ic ${s} ${c}"><svg viewBox="0 0 24 24"><path d="${state.icons[s]}"/></svg></span>`;
export const AUTH='https://is.mendelu.cz/auth/';
export const link=(href,text,cls='btn')=>html`<a class="${cls}" href="${href}" target="_blank" rel="noopener">${text}</a>`;
export const head=(t,s)=>html`<div class="head"><h1>${t}</h1><p>${s}</p></div>`;
export const files=n=>plu('plu.file',n);
export const some=x=>Array.isArray(x)?x.length>0:!!x;
export const card=(t,body,extra='')=>html`<section class="card"><div class="ch"><h2>${t}</h2>${extra}</div>${some(body)?body:html`<div class="empty">${txt('empty.nothing')}</div>`}</section>`;
export const more=h=>html`<a href="#${h}">${txt('more.all')}</a>`;
export const badge=d=>html`<span class="badge ${left(d)<8?'hot':''}">${rel(left(d))}</span>`;
export const masonry=cards=>html`<div class="masonry">${cards}</div>`;
export const banner=(title,text,acts='')=>html`<div class="todo" role="alert">${svg(I.warn)}<div class="grow"><div class="t">${title}</div><div class="s">${text}</div></div>${acts}</div>`;
export const note=(text,acts='',kind='info',icon=kind==='warn'?I.warn:I.info,title='')=>html`<div class="note${kind==='warn'?' warn':''}" role="status">${svg(icon)}<span class="grow">${title?html`<b>${title}</b>`:''}${text}</span>${acts}</div>`,retry=()=>html`<button data-retry="1">${txt('load.retry')}</button>`;
export const pct=(a,b)=>Math.round(a/b*100);
export function snack(msg,act){$('.snack')?.remove();const el=document.body.appendChild(document.createElement('div'));el.className='snack';el.role='status';el.textContent=msg;setTimeout(()=>el.remove(),6000);if(act){const b=el.appendChild(document.createElement('button'));b.textContent=act[0];b.onclick=()=>{el.remove();act[1]()}}}
export const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

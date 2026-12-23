// Page: files.
import { html } from '../html.js';
import { I } from '../icons.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { dm } from '../time.js';
import { $, AUTH, card, head, norm, snack, svg } from '../ui.js';
import { views } from '../views.js';
import { disk } from '../../core/download.js';
import { isLogin } from '../../core/errors.js';
import { noted } from '../../core/store.js';
import { loc, txt } from '../../core/i18n.js';
// PDF, Word, PowerPoint and Excel open in betterIS's own viewer; the arrow still downloads them
// a file whose type is not known yet (saved before the types were read) goes to the viewer too: it tells by the content
export const VIEWABLE={has:t=>!t||['pdf','docx','pptx','xlsx','xlsm'].includes(t)};
export const viewUrl=f=>`viewer.html?d=${f.dok}&f=${f.folder}&n=${encodeURIComponent(f.name)}`,dlUrl=f=>`${AUTH}dok_server/slozka.pl?download=${f.dok};id=${f.folder};z=1`;
// which files have the student's notes: read once, and again when the student comes back from the viewer
let withNotes=new Set;const lookNotes=()=>noted().then(s=>{if([...s].join()!==[...withNotes].join()){withNotes=s;render()}}).catch(()=>{});lookNotes();addEventListener('visibilitychange',()=>{if(!document.hidden)lookNotes()},true);
export const file=(f,own)=>{const info=html`<span class="ext ${f.s}">${svg(state.icons[f.s])}</span><div class="grow"><div class="t">${f.name}</div><div class="s">${own===true?'':state.names[f.s]+txt('week.sep')}${/^[a-z0-9]{2,5}$/.test(f.type||'')?f.type.toUpperCase()+txt('week.sep'):''}${dm(f.d)}${withNotes.has(String(f.dok))?txt('week.sep')+txt('file.noted'):''}</div></div>`;
if(!VIEWABLE.has(f.type))return html`<a class="row" href="${dlUrl(f)}" data-dl="${f.dok};${f.folder}" data-n="${encodeURIComponent(f.name)}" rel="noopener">${info}${svg(I.down)}</a>`;
return html`<div class="row frow"><a class="fmain" href="${viewUrl(f)}" target="_blank" rel="noopener" title="${txt('file.open')}">${info}</a><a class="fdl" href="${dlUrl(f)}" data-dl="${f.dok};${f.folder}" data-n="${encodeURIComponent(f.name)}" rel="noopener" aria-label="${txt('file.download')}" title="${txt('file.download')}">${svg(I.down)}</a></div>`};
views.soubory=()=>{const v=norm(state.fileQuery),l=state.files.filter(f=>(!state.fileFilter||f.s===state.fileFilter)&&norm(f.name+' '+f.s+' '+state.names[f.s]).includes(v));const G={};for(const f of l)(G[f.d.toLocaleDateString(loc(),{month:'long',year:'numeric'})]??=[]).push(f);
return html`${head(txt('nav.files'),l.length+txt('files.open')+state.files.length)}<div class="chips">${state.fileQuery?html`<button class="chip" data-clearq="1" aria-label="${txt('search.clear')}">${txt('search.searched')}${state.fileQuery} ✕</button>`:''}${['',...Object.keys(state.names)].map(s=>html`<button class="chip" data-s="${s}" aria-pressed="${s===state.fileFilter}">${s?html`<span class="${s}"><svg viewBox="0 0 24 24"><path d="${state.icons[s]}"/></svg></span>`:''}${s?state.names[s]:txt('files.all')}</button>`)}</div>${l.length?Object.entries(G).map(([m,a])=>html`<div class="group">${card(m.replace(/^./,c=>c.toUpperCase()),a.map(f=>file(f)),html`<span>${a.length}</span>`)}</div>`):html`<div class="card empty">${txt(state.files.length?'files.none':'files.empty')}</div>`}`};
$('#view').onclick=e=>{const b=e.target.closest('.chip[data-s]');if(b){state.fileFilter=b.dataset.s;render()}};
// a file of IS is saved right here, without a tab opening and closing again; a double click starts it once
const downloading=new Set();
addEventListener('click',async e=>{const l=e.target.closest('[data-dl]');if(!l||e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;e.preventDefault();
const key=l.dataset.dl,name=l.dataset.n,[d,f]=key.split(';');if(downloading.has(key))return;downloading.add(key);snack(txt('load.download'));try{await disk.saveFromIS(d,f,decodeURIComponent(name||txt('dl.fallback')));snack(txt('load.downloaded'))}catch(x){snack(isLogin(x)?txt('err.login'):txt('load.downloadFail'))}finally{downloading.delete(key)}});

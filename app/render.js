// Draws the page that the address asks for.
import { html, keyed, nothing, put } from './html.js';
import { editButton, pack } from './board.js';
import { I } from './icons.js';
import { bar, loader, paint } from './loading.js';
import { blank, extNote, signIn, stale } from './notices.js';
import { kCard, lowNote } from './pages/konto.js';
import { subject } from './pages/subjects.js';
import { closeFind, find } from './search.js';
import { state } from './state.js';
import { tick } from './time.js';
import { $, AUTH, ic, svg } from './ui.js';
import { views } from './views.js';
import { txt } from '../core/i18n.js';
export const NAV=()=>[['',txt('nav.home'),'home'],['terminy',txt('nav.terms'),'terms'],['testy',txt('nav.tests'),'tests'],['rozvrh',txt('nav.timetable'),'week'],['predmety',txt('nav.subjects'),'subj'],['znamky',txt('nav.grades'),'grades'],['soubory',txt('nav.files'),'files']];
// A button that was clicked stays where it is under the finger, even when something above it appears or disappears.
let pressed=null;
addEventListener('click',e=>{const el=e.target.closest('#view button');pressed=el&&{el,top:el.getBoundingClientRect().top,at:Date.now()}},true);
export function render(){if(state.drag)return;tick();const h=location.hash.slice(1),k=Object.hasOwn(state.names,h)||Object.hasOwn(views,h)?h:'';
const active=k==='odevzdavarna'?'testy':k;// the other half of the page of tests
editButton(k==='');
put(html`<a class="brand" href="#" aria-label="betterIS"><svg class="logo" viewBox="0 0 8 8" aria-hidden="true"><rect class="bg" width="8" height="8" rx="1.6"/><path class="b" d="M1 1h1v1h-1zM1 2h1v1h-1zM1 3h3v1h-3zM1 4h1v1h-1zM4 4h1v1h-1zM1 5h1v1h-1zM4 5h1v1h-1zM1 6h3v1h-3z"/><path class="dot" d="M6 6h1v1h-1z"/></svg><svg class="word" viewBox="0 0 43 7" aria-hidden="true"><path d="M0 0h1v1h-1zM0 1h1v1h-1zM0 2h4v1h-4zM0 3h1v1h-1zM4 3h1v1h-1zM0 4h1v1h-1zM4 4h1v1h-1zM0 5h1v1h-1zM4 5h1v1h-1zM0 6h4v1h-4zM7 2h3v1h-3zM6 3h1v1h-1zM10 3h1v1h-1zM6 4h5v1h-5zM6 5h1v1h-1zM7 6h4v1h-4zM13 0h1v1h-1zM13 1h1v1h-1zM12 2h4v1h-4zM13 3h1v1h-1zM13 4h1v1h-1zM13 5h1v1h-1zM14 6h2v1h-2zM18 0h1v1h-1zM18 1h1v1h-1zM17 2h4v1h-4zM18 3h1v1h-1zM18 4h1v1h-1zM18 5h1v1h-1zM19 6h2v1h-2zM23 2h3v1h-3zM22 3h1v1h-1zM26 3h1v1h-1zM22 4h5v1h-5zM22 5h1v1h-1zM23 6h4v1h-4zM28 2h1v1h-1zM30 2h2v1h-2zM28 3h2v1h-2zM32 3h1v1h-1zM28 4h1v1h-1zM28 5h1v1h-1zM28 6h1v1h-1zM34 0h3v1h-3zM35 1h1v1h-1zM35 2h1v1h-1zM35 3h1v1h-1zM35 4h1v1h-1zM35 5h1v1h-1zM34 6h3v1h-3zM39 0h4v1h-4zM38 1h1v1h-1zM38 2h1v1h-1zM39 3h3v1h-3zM42 4h1v1h-1zM42 5h1v1h-1zM38 6h4v1h-4z"/></svg></a>${NAV().map(([i,l,ic])=>html`<a class="nav ${active===i?'on':i==='predmety'&&state.names[k]?'parent':''}" href="#${i}" aria-current=${active===i?'page':nothing}>${svg(I[ic])}${l}</a>`)}${Object.keys(state.names).length?html`<div class="cap">${txt('side.mine')}</div>`:''}${Object.keys(state.names).map(s=>html`<a class="nav subnav ${s} ${k===s?'on':''}" href="#${s}">${ic(s,'sm2')}${state.names[s]}</a>`)}${kCard(active)}<div class="who"><span id="st" role="status"></span></div>`,$('#side'));
const show=page=>put(page,$('#view'));
if(!state.data&&state.busy){show(loader());bar();return}
document.body.classList.toggle('busy',state.busy);
// another page starts afresh; the same one keeps its elements
show(state.data?keyed(k,html`${stale()}${k===''?extNote():''}${k===''?lowNote():''}${state.names[k]?subject(k):views[k]()}<div class="mfoot"><span class="st"></span></div>`):state.offline==='login'?signIn():state.offline==='error'?blank(I.warn,state.status.replace(/\.$/,''),txt('load.betterWait'),html`<button class="btn" data-retry="1">${txt('load.retry')}</button><a class="btn tonal" target="_blank" rel="noopener" href="${AUTH}">${txt('menu.openIS')}</a>`)
:!state.busy&&state.status===txt('load.deleted')?blank(I.check,state.status,'',html`<button class="btn" data-retry="1">${txt('load.again')}</button>`):html`<div class="card empty"><h2>${state.status||txt('load.dots')}</h2></div>`);
pack();paint();
if(pressed?.el.isConnected&&Date.now()-pressed.at<2000)scrollBy(0,pressed.el.getBoundingClientRect().top-pressed.top);pressed=null;
if(!$('#found').hidden)find()}
onhashchange=()=>{state.editing=false;state.drag=null;closeFind();if(location.hash!=='#rozvrh')state.weekOffset=0;if(location.hash!=='#soubory'){state.fileQuery='';state.fileFilter=''}render();scrollTo(0,0)};
addEventListener('hashchange',()=>{const v=$('#view');v.classList.remove('in');void v.offsetWidth;v.classList.add('in')});

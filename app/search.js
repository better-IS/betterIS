// Search in the top bar.
import { APPS } from './menu.js';
import { html, nothing, put } from './html.js';
import { PEOPLE, openPerson } from './details.js';
import { I, PIN, WIFI } from './icons.js';
import { refresh, wake } from './load.js';
import { CARD } from './pages/konto.js';
import { VIEWABLE, dlUrl, viewUrl } from './pages/files.js';
import { NAV, render } from './render.js';
import { state } from './state.js';
import { root } from './theme.js';
import { dm, hm, opened } from './time.js';
import { $, norm, svg } from './ui.js';
import { is } from '../core/data.js';
import { txt } from '../core/i18n.js';
// Search over what betterIS already has: subjects, pages, exam dates and files. It sends nothing to IS,
// and it only leads to a term; signing up always happens on the page itself.
let matches=[],sel=0;
const PAGES=()=>[...NAV().map(([h,t,i])=>({t,icon:I[i],href:'#'+h,x:''})),
...APPS.map(x=>({t:x.t,icon:x.icon,file:x.href,x:x.x})),
{t:txt('hand.title'),icon:I.upload,href:'#odevzdavarna',x:'odevzdat projekt úkol práce hand in homework'},
{t:txt('home.campus'),icon:PIN,href:'#kampus',x:'mapa budova učebna místnost map building room'},
{t:txt('konto.menu'),icon:CARD,href:'#konto',x:'oběd jídlo jídelníček menza iskam kredit zůstatek canteen lunch menu food'},
{t:txt('eduroam.title'),icon:WIFI,href:'#eduroam',x:'wifi wi-fi internet certifikát certificate'},
{t:root.dataset.theme==='dark'?txt('search.themeLight'):txt('search.themeDark'),icon:'M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401',x:'motiv téma vzhled tmavý světlý režim theme dark light mode',run:()=>$('#theme').click()},
{t:txt('search.refresh'),icon:'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5',x:'aktualizovat načíst sync refresh update reload',run:()=>refresh(true)}];
function searchGroups(q){const words=norm(q).split(/\s+/).filter(Boolean);if(!state.data||!words.length)return[];
const has=i=>{const all=norm([i.t,i.s,i.x].join(' '));return words.every(w=>all.includes(w))};
const starts=i=>norm(i.t).startsWith(words[0])?0:1,pick=list=>list.filter(has).sort((a,b)=>starts(a)-starts(b));
const exam=(t,mine)=>({t:state.names[t.s],s:t.k+txt('week.sep')+dm(t.d)+txt('week.at')+hm(t.d)+(mine?txt('search.myTerm'):txt('search.freeTerm')),x:state.subjects[t.s].code+' '+t.w+' '+t.d.getDate()+'.'+(t.d.getMonth()+1)+'.',icon:I.terms,href:'#terminy',
run:()=>{state.termFilter=mine?'':t.s;if(location.hash!=='#terminy')history.pushState(null,'','#terminy');state.fileQuery='';render();if(!mine)$('[data-t]')?.closest('.chips').scrollIntoView()}});
const files=pick(state.files.map(f=>({t:f.name,s:state.names[f.s]+txt('week.sep')+dm(f.d),x:f.s,icon:I.down,file:VIEWABLE.has(f.type)?viewUrl(f):dlUrl(f)})));
if(files.length>5)files.splice(5,files.length,{t:txt('search.allFilesN',{n:files.length}),icon:I.files,href:'#soubory',run:()=>{state.fileQuery=q.trim();state.fileFilter='';if(location.hash!=='#soubory')history.pushState(null,'','#soubory');render()}});
const guys=peopleFor(q);
return [[txt('nav.subjects'),pick(Object.keys(state.names).map(s=>({t:state.names[s],s:state.subjects[s].code,x:s,icon:state.icons[s],href:'#'+s}))).slice(0,5)],
[txt('search.pages'),pick(PAGES()).slice(0,4)],
[txt('nav.terms'),pick([...state.terms.map(t=>exam(t,true)),...state.open.map(t=>exam(t,false))]).slice(0,5)],
[txt('nav.files'),files],[txt('search.people'),guys]].filter(g=>g[1].length)}
// teachers and staff of MENDELU: asked from IS half a second after typing stops, three letters at least
export const guysFound=new Map();
let guysTimer=0,guysNow='';
const guyKey=q=>norm(q).trim();
const peopleFor=q=>{const v=guysFound.get(guyKey(q));return Array.isArray(v)?v.map(p=>({t:p.name,s:p.unit,icon:PEOPLE,href:'#',run:()=>openPerson(p.id,p.name)})):[]};
const peopleState=q=>{const k=guyKey(q),v=guysFound.get(k);if(k.length<3||Array.isArray(v))return'';
return v==='fail'?html`<div class="none">${txt('search.peopleFail')}</div>`:html`<div class="none wait"><span class="ring"></span>${txt('search.peopleWait')}</div>`};
function askPeople(q){const k=guyKey(q);clearTimeout(guysTimer);if(k.length<3||guysFound.has(k))return;
guysTimer=setTimeout(async()=>{guysNow=k;try{guysFound.set(k,await is.searchPeople(q))}catch(e){guysFound.set(k,'fail')}
if(guyKey($('#q').value)===k&&!$('#found').hidden)find()},500)}
export function closeFind(clear=true){const box=$('#found'),q=$('#q');box.hidden=true;put(nothing,box);matches=[];q.setAttribute('aria-expanded','false');q.removeAttribute('aria-activedescendant');if(clear)q.value=''}
function mark(i){const all=[...$('#found').querySelectorAll('a')];if(!all.length)return;sel=(i+all.length)%all.length;all.forEach((a,n)=>a.setAttribute('aria-selected',n===sel));all[sel].scrollIntoView({block:'nearest'});$('#q').setAttribute('aria-activedescendant','hit'+sel)}
export function find(){const q=$('#q').value,box=$('#found');if(!q.trim()||!state.data)return closeFind(false);
const groups=searchGroups(q),keep=box.hidden?0:sel;matches=[];askPeople(q);
const pend=peopleState(q);
put(html`${groups.length?groups.map(([name,list])=>html`<div class="cap" role="presentation">${name}</div>${list.map(i=>{const n=matches.push(i)-1;return html`<a id="hit${n}" role="option" tabindex="-1" data-hit="${n}" href="${i.file||i.href||'#'}" target=${i.file?'_blank':nothing} rel=${i.file?'noopener':nothing}>${svg(i.icon)}<div class="grow"><div class="t">${i.t}</div>${i.s?html`<div class="s">${i.s}</div>`:''}</div></a>`})}`):html`<div class="none">${txt('search.none')}</div>`}${pend}`,box);
box.hidden=false;$('#q').setAttribute('aria-expanded','true');mark(Math.min(keep,matches.length-1))}
$('#q').oninput=()=>{sel=0;$('#found').hidden=true;find()};
$('#q').onfocus=()=>find();
$('#q').onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();mark(sel+(e.key==='ArrowDown'?1:-1))}
else if(e.key==='Enter'){e.preventDefault();$('#found').querySelector('[aria-selected=true]')?.click()}
else if(e.key==='Escape'){e.preventDefault();closeFind()}};
$('#found').onclick=e=>{const a=e.target.closest('[data-hit]');if(!a)return;const i=matches[a.dataset.hit];if(i.run){e.preventDefault();i.run()}closeFind();$('#q').blur()};
$('#found').onpointermove=e=>{const a=e.target.closest('[data-hit]');if(a&&+a.dataset.hit!==sel)mark(+a.dataset.hit)};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))closeFind(false)});
$('.finder').addEventListener('focusout',e=>{if(e.relatedTarget&&!e.relatedTarget.closest('.finder'))closeFind(false)});
addEventListener('click',e=>{if(e.target.closest('[data-clearq]')){state.fileQuery='';render()}});
onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();$('#q').focus()}};
setInterval(()=>{if(new Date().toDateString()!==opened)wake();
// the line of the current time in the timetable
else if(location.hash==='#rozvrh'&&!document.hidden)render()},60000);

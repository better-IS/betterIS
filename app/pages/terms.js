// Page: exam dates.
import { each, html, nothing } from '../html.js';
import { I } from '../icons.js';
import { layout, viewSeg } from '../layout.js';
import { state } from '../state.js';
import { dm, hm, now, when } from '../time.js';
import { todo } from '../todo.js';
import { badge, card, head, ic, snack, svg } from '../ui.js';
import { views } from '../views.js';
import { dshort, loc, mon, plu, txt } from '../../core/i18n.js';
function months(){const list=[...new Set(state.terms.map(t=>t.d.getFullYear()*12+t.d.getMonth()))];
return html`<div class="cals">${list.map(k=>{const y=Math.floor(k/12),m=k%12,first=(new Date(y,m,1).getDay()+6)%7,len=new Date(y,m+1,0).getDate();
return html`<section class="card mcal"><h2>${new Date(y,m).toLocaleDateString(loc(),{month:'long',year:'numeric'}).replace(/^./,c=>c.toUpperCase())}</h2><div class="mg">${[0,1,2,3,4,5,6].map(i=>html`<small>${dshort(i)}</small>`)}${Array.from({length:first},()=>html`<span></span>`)}${Array.from({length:len},(_,i)=>{const d=new Date(y,m,i+1),same=state.terms.filter(x=>x.d.toDateString()===d.toDateString()),t=same[0],td=d.toDateString()===now.toDateString();return t?html`<a class="md hit ${t.s} ${td?'td':''}" href="#${t.s}" title="${same.map(x=>state.names[x.s]+': '+x.k+', '+hm(x.d)).join('\n')}">${i+1}</a>`:html`<span class="md ${td?'td':''}">${i+1}</span>`})}</div></section>`})}</div>`}
export const idOf=t=>t.id||t.s+t.d.getTime()+t.k;
const full=t=>{const [a,b]=(t.taken||'').split('/').map(Number);return b>0&&a>=b};
const moreBtn=t=>t.info&&t.id?html`<button class="more" data-info="${t.id}">${txt('term.details')}</button>`:'';
// IS's own watchdog: it mails the student when a place frees up, so betterIS asks IS for nothing repeatedly; it only switches it on or off (after a confirmation)
export const watchBtn=t=>t.canRegister?'':t.watched?html`<button class="btn" data-act="nehlidat" aria-pressed="true" data-id="${t.id}" title="${txt('term.watchedTitle')}">${svg(I.bellRing)}${txt('term.watched')}</button>`:t.canWatch&&t.id?html`<button class="btn tonal" data-act="hlidat" aria-pressed="false" data-id="${t.id}" title="${txt('term.watchTitle')}">${svg(I.bell)}${txt('term.watch')}</button>`:'';
export function actionRow(t,mine,own){const past=iso=>iso&&new Date(iso)<now;
let btn='',note='';
if(mine){note=t.cancelUntil?txt('term.signOutUntil')+when(t.cancelUntil):'';btn=t.canCancel&&t.id?html`<button class="btn text" data-act="odhlasit" data-id="${t.id}">${txt('term.signOut')}</button>`:badge(t.d)}
else{note=(t.taken?txt('term.taken')+t.taken:'')+(t.regUntil?txt('term.signUpUntil')+when(t.regUntil):'');
btn=t.canRegister&&t.id?html`<button class="btn" data-act="prihlasit" data-id="${t.id}">${txt('term.signUp')}</button>`:watchBtn(t)||html`<span class="badge">${full(t)?txt('term.full'):t.from&&!past(t.from)?txt('term.from')+when(t.from):txt('term.notPossible')}</span>`}
return html`<div class="row term"><div class="date ${t.s}"><b>${t.d.getDate()}</b><small>${mon(t.d.getMonth())}</small></div><div class="grow"><div class="t">${own?t.k:state.names[t.s]}</div><div class="s">${own?'':t.k+txt('week.sep')}${hm(t.d)}${t.min?txt('week.sep')+t.min+' min':''}${t.handin?'':' · '+t.w}</div><div class="s">${note}</div>${moreBtn(t)}</div>${btn}</div>`}
export function termCard(s){const a=state.terms.filter(t=>t.s===s),groups=new Map();
for(const t of state.open.filter(t=>t.s===s))(groups.get(t.k)||groups.set(t.k,[]).get(t.k)).push(t);
return html`${card(txt('term.mine'),each(a,idOf,t=>actionRow(t,true,true)))}${each(groups,([k])=>k,([k,l])=>slotCard({key:s+'|'+k,s,k,l},txt('term.free'),3))}`}
// Free dates, grouped by what is being sat: one heading for the subject and kind, then only the slots.
export const major=k=>/zkouška|zápočet|exam|course credit/i.test(k)&&!/průběžn|midterm/i.test(k);
export const openFull=new Set();
document.addEventListener('toggle',e=>{const k=e.target.dataset?.full;if(k===undefined)return;e.target.open?openFull.add(k):openFull.delete(k)},true);
function slotRow(t){const [a,b]=(t.taken||'').split('/').map(Number),spare=b>0?Math.max(0,b-a):null;
const places=spare===null?'':spare===0?'':html`<span class="spare${spare<=3?' low':''}">${plu('plu.place',spare)}</span>`;
const later=t.from&&new Date(t.from)>now,note=later?txt('term.signUpFrom')+when(t.from):t.regUntil?txt('term.signUpTo')+when(t.regUntil):'';
const act=t.canRegister&&t.id?html`<button class="btn" data-act="prihlasit" data-id="${t.id}">${txt('term.signUp')}</button>`:watchBtn(t)||html`<span class="badge">${full(t)?txt('term.full'):later?txt('term.notYet'):txt('term.notPossible')}</span>`;
return html`<div class="row term slot"><div class="date ${t.s}"><b>${t.d.getDate()}</b><small>${mon(t.d.getMonth())}</small></div><div class="grow"><div class="t">${t.d.toLocaleDateString(loc(),{weekday:'short'})} ${hm(t.d)} · ${t.w}</div><div class="s">${note}</div>${places?html`<div class="s">${places}</div>`:''}${moreBtn(t)}</div><div class="end">${act}</div></div>`}
// One day is one row and one date is one small button: it asks to sign up (or to watch a full one); details are in that question.
function pick(t,own){const [a,b]=(t.taken||'').split('/').map(Number),spare=b>0?Math.max(0,b-a):null,later=t.from&&new Date(t.from)>now;
const act=t.canRegister&&t.id?'prihlasit':t.watched?'nehlidat':t.canWatch&&t.id?'hlidat':'';
let sub=spare?html`<span class=${spare<=3?'low':nothing}>${plu('plu.place',spare)}</span>`:'';
if(act==='nehlidat')sub=html`<span>${svg(I.bellRing)}${txt('term.watched')}</span>`;else if(act==='hlidat')sub=html`<span>${svg(I.bell)}${txt('term.watch')}</span>`;
else if(!act)sub=html`<span>${full(t)?txt('term.full'):later?txt('term.from')+when(t.from):txt('term.notPossible')}</span>`;
const body=html`<b>${hm(t.d)} · ${t.w}</b>${sub}${own&&t.regUntil?html`<span>${txt('term.signUpTo')}${when(t.regUntil)}</span>`:''}`;
return act?html`<button class="slot pick${act==='prihlasit'?'':' quiet'}" data-act="${act}" data-id="${t.id}" aria-pressed=${act==='nehlidat'?'true':nothing}>${body}</button>`:t.info&&t.id?html`<button class="slot pick quiet" data-info="${t.id}">${body}</button>`:html`<div class="slot pick quiet off">${body}</div>`}
function dayRows(list){const days=new Map();for(const t of [...list].sort((a,b)=>a.d-b.d)){const k=t.d.toDateString();(days.get(k)||days.set(k,[]).get(k)).push(t)}
return each([...days.values()],l=>l[0].d.toDateString(),l=>{const same=l.every(t=>t.regUntil===l[0].regUntil),d=l[0].d;
return html`<div class="dayrow"><div><b>${d.toLocaleDateString(loc(),{weekday:'short'})} ${dm(d)}</b>${same&&l[0].regUntil?html`<small>${txt('term.signUpTo')}${when(l[0].regUntil)}</small>`:''}</div><div class="picks">${each(l,idOf,t=>pick(t,!same))}</div></div>`})}
export function slotGroups(list,extra=''){const groups=new Map();for(const t of list){const key=t.s+'|'+t.k;(groups.get(key)||groups.set(key,[]).get(key)).push(t)}
const all=[...groups].map(([key,l])=>({key,s:l[0].s,k:l[0].k,l})).sort((a,b)=>a.l[0].d-b.l[0].d);
return [[txt('slots.exams'),all.filter(g=>major(g.k))],[txt('slots.other'),all.filter(g=>!major(g.k))]].filter(x=>x[1].length)
.map(([title,l],i)=>html`<div class="secth"><h2 class="sect">${title}</h2>${i?'':extra}</div>${each(l,g=>g.key,g=>slotCard(g,state.names[g.s],Infinity,layout('terms')==='rows'))}`)}
// one group of free dates; on the subject page only the first few are listed
function slotCard(g,sub,limit=Infinity,byDay=false){const rows=l=>byDay?dayRows(l):each(l,idOf,slotRow);const open=g.l.filter(t=>!full(t)),gone=g.l.filter(full),mine=state.terms.filter(t=>t.s===g.s&&t.k===g.k);
return html`<section class="card slots"><div class="ch"><div class="who2">${ic(g.s)}<div><h2>${g.k.replace(/(\S)\(/,'$1 (').replace('e-test','e\u2011test')}</h2><div class="s">${sub}</div></div></div><span>${g.l.length}</span></div>${mine.length?html`<p class="have">${svg(I.check)}${txt('term.signedAlready')}${mine.map(t=>when(t.d.toISOString())+txt('week.sep')+t.w).join(', ')}</p>`:''}<div class="strip">${rows(open.slice(0,limit))}</div>${open.length>limit?html`<a class="all" href="#terminy" data-subject="${g.s}">${txt('term.allFreeCount',{n:open.length})}</a>`:''}${gone.length?html`<details data-full="${g.key}" ?open=${openFull.has(g.key)}><summary>${txt('term.fullN',{n:gone.length})}</summary><div class="strip">${rows(gone)}</div></details>`:''}</section>`}
views.terminy=()=>{const open=state.open.filter(t=>!state.termFilter||t.s===state.termFilter),subs=Object.keys(state.names).filter(s=>state.open.some(t=>t.s===s));
return html`${head(txt('nav.terms'),txt('term.pageSub'))}${todo()}<div class="col">${card(txt('term.myReg'),each(state.terms,idOf,t=>actionRow(t,true)),state.terms.length?html`<button class="chip" data-ics="1">${txt('term.addCal')}</button>`:'')}${layout('terms')==='rows'?'':months()}
<div class="chips">${['',...subs].map(s=>html`<button class="chip" data-t="${s}" aria-pressed="${s===state.termFilter}">${s?state.names[s]:txt('term.allFree')}</button>`)}</div><div class="col${layout('terms')==='rows'?' byrow':''}">${open.length?slotGroups(open,viewSeg('terms',['rows','list'])):card(txt('term.free'),'')}</div>${layout('terms')==='rows'?months():''}</div>`};
export function ics(){const z=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d+/,''),line=s=>s.replace(/[\r\n]+/g,' ').replace(/[\\,;]/g,'\\$&');
const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//betterIS//CS',...state.terms.flatMap((t,i)=>['BEGIN:VEVENT','UID:'+(t.id||i)+'@betteris','DTSTAMP:'+z(new Date()),'DTSTART:'+z(t.d),'DURATION:PT'+(t.min||90)+'M','SUMMARY:'+line(state.names[t.s]+' – '+t.k),'LOCATION:'+line(t.w),'END:VEVENT']),'END:VCALENDAR'].join('\r\n');
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'text/calendar'}));a.download=txt('ics.name');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);snack(txt('term.calSaved'))}

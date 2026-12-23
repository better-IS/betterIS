// Page: the overview.
import { html, keyed, nothing } from '../html.js';
import { savedOrder } from '../board.js';
import { cookie } from '../icons.js';
import { inTerm, lessonTile, live } from '../lesson.js';
import { certNote } from './eduroam.js';
import { file } from './files.js';
import { lunchTile } from './menza.js';
import { pointRow } from './subjects.js';
import { quizCard } from './tests.js';
import { state } from '../state.js';
import { closed, dm, hm, left, now, offWeek } from '../time.js';
import { todo } from '../todo.js';
import { badge, card, files, head, ic, more, note } from '../ui.js';
import { views } from '../views.js';
import { LANG, dlong, dshort, lecOf, loc, mon, plu, txt } from '../../core/i18n.js';
const to=t=>'#'+(t.handin?'odevzdavarna':t.s);
const term=t=>html`<a class="row" href="${to(t)}"><div class="date ${t.s}"><b>${t.d.getDate()}</b><small>${mon(t.d.getMonth())}</small></div><div class="grow"><div class="t">${state.names[t.s]}</div><div class="s">${t.k} · ${hm(t.d)}${t.handin?'':' · '+t.w}</div></div>${badge(t.d)}</a>`;
const ring=(s,v,m)=>html`<a class="ring ${s}" href="#${s}"><svg viewBox="0 0 100 100" role="img" aria-label="${txt('ring.aria',{name:state.names[s],v,m})}"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${v/m*100} 100" transform="rotate(-90 50 50)"/><text x="50" y="54" text-anchor="middle">${v}</text><text x="50" y="70" text-anchor="middle">${txt('ring.of',{m})}</text></svg><span class="short">${s}</span><span class="long">${state.names[s]}</span></a>`;
function tiles(){const counts=Object.keys(state.names).map(s=>[s,state.files.filter(f=>f.s===s).length]).filter(c=>c[1]),mx=Math.max(...counts.map(c=>c[1]));
const rings=Object.keys(state.names).flatMap(s=>state.subjects[s].t.filter(x=>/^Zápočet/.test(x[0])).slice(-1).map(x=>ring(s,x[1],x[2])));
return [rings.length&&html`<section class="card"><h2>${txt('tile.rings')}</h2><div class="rings">${rings}</div></section>`,html`<section class="card"><h2>${txt('tile.week')}</h2><div class="bars">${state.week.map(([d,n,l0],i,_,l=live(l0,i))=>i>4&&!l.length?'':html`<div class="${l.length?'':'off'} ${i===(now.getDay()+6)%7?'now':''}" title="${dlong(i)}: ${l.length} ${plu('plu.block',l.length)}">${l.length}<i style="height:${l.length*24}px"></i><span>${dshort(i)}</span></div>`)}</div></section>`,counts.length?html`<section class="card"><h2>${txt('tile.mat')}</h2>${counts.map(([s,c])=>html`<div class="hbar" title="${state.names[s]}: ${c} ${files(c)}"><span>${s}</span><div><i style="width:${c/mx*100}%"></i></div><span>${c}</span></div>`)}</section>`:'']}
// what is over today is no longer the next one
const ahead=()=>state.terms.filter(t=>+t.d+(t.handin?0:t.min??90)*6e4>+now);
function next(){const terms=ahead(),t=terms[0];if(!t)return lessonTile();const end=new Date(terms.at(-1).d),span=Math.max(1,left(end));
// dates too close to each other share one mark, or their labels would print over one another
const groups=[];for(const x of terms){const at=left(x.d)/span*100,g=groups.at(-1);g&&at-g.at<17?g.list.push(x):groups.push({at,list:[x]})}
const marks=groups.map(({at,list})=>{const subs=[...new Set(list.map(x=>x.s))],a=list[0].d,z=list.at(-1).d;
const label=subs.length<3?subs.join(txt('week.sep')):list.length+' '+plu('plu.term',list.length);
const date=a.toDateString()===z.toDateString()?dm(a):a.getMonth()===z.getMonth()?a.getDate()+(LANG==='en'?'–':'.–')+dm(z):dm(a)+'–'+dm(z);
return html`<div class="mark ${list[0].s}" style="left:${at}%" title="${list.map(x=>state.names[x.s]+': '+x.k+', '+dm(x.d)+' '+hm(x.d)).join('\n')}"><i></i><b>${label}</b>${date}</div>`});
if(!(groups[0].at<17))marks.unshift(html`<div class="mark" style="left:0"><i></i><b>${txt('next.today')}</b>${dm(now)}</div>`);
const n=left(t.d);return html`<section class="card next"><div class="lead"><div class="cookie"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${cookie}"/></svg><div><b>${n}</b><small>${plu('plu.day',n)}</small></div></div><div class="info"><div class="s">${txt('next.term')}</div><div class="big">${state.names[t.s]}</div><div class="s">${t.k} · ${txt('next.at',{date:dm(t.d),time:hm(t.d)})}${t.handin?'':html`<br>${t.w}`}</div></div><a class="btn" href="${to(t)}">${txt('next.open')}</a></div><div class="line">${marks}</div></section>`}
const cls=(h,s,k,r,from)=>html`<a class="row" href="#${s}">${ic(s)}<div class="grow"><div class="t">${state.names[s]}</div><div class="s">${lecOf(k)} · ${r}</div></div><span class="s">${from}</span></a>`;
export const today=()=>{const d=state.week[(now.getDay()+6)%7];return d&&inTerm()&&!closed()?d[2].filter(e=>!offWeek(e[2])).map(e=>cls(...e)):[]};
// the first rows, and a few more that the board shows only when there is an empty place under them (board.js)
const listOf=(l,n)=>l.slice(0,n+3).map((row,i)=>i<n?row():html`<div class="morerow" data-more hidden>${row()}</div>`);
function home(){const[rings,week,mat]=tiles(),o=savedOrder(),third=['','w6','w3','w2'][[rings,week,mat].filter(Boolean).length]+' tile';
const list=[['next',txt('next.term'),'w4',next()],['today',today().length?txt('home.todayTeaching'):txt('home.newFiles'),'w2',today().length?card(txt('home.todayTeaching'),today(),more('rozvrh')):card(txt('home.newFiles'),listOf(state.files.map(f=>()=>file(f)),3),more('soubory'))],
['lunch',txt('menza.lunch'),'w2',lunchTile()],['rings',txt('tile.rings'),third,rings],['week',txt('tile.week'),third,week],['mat',txt('tile.mat'),third,mat],
['terms',txt('home.upcoming'),'w4',card(txt('home.upcoming'),listOf(ahead().slice(1).map(t=>()=>term(t)),4),more('terminy'))],
['quizzes',txt('home.online'),'w3',quizCard(state.quizzes)],
['points',txt('home.points'),'w2',card(txt('home.points'),Object.keys(state.names).map(pointRow),more('predmety'))],
['files',txt('home.newFiles'),'w3',card(txt('home.newFiles'),listOf(state.files.map(f=>()=>file(f)),4),more('soubory'))]].filter(w=>w[3]&&(w[0]!=='files'||today().length));
// tiles are moved in the page itself (board.js), so another order draws the board anew
const at=id=>{const i=o.indexOf(id);return i<0?99:i};list.sort((a,b)=>at(a[0])-at(b[0]));
return html`${head(txt('nav.home'),now.toLocaleDateString(loc(),{weekday:'long',day:'numeric',month:'long'}).replace(/^./,c=>c.toUpperCase()))}${state.editing?html`<div class="boardbar"><p class="hint">${txt('home.hint')}</p>${o.length?html`<button class="chip" data-board="reset">${txt('home.defaultOrder')}</button>`:''}</div>`:''}${Object.keys(state.names).length?'':note(txt('subjects.none'))}${certNote()}${todo()}${keyed(list.map(w=>w[0]).join(' '),html`<div class="board ${state.editing?'editing':''}">${list.map(([id,name,size,tile])=>html`<div class="w ${size}" data-w="${id}" tabindex=${state.editing?'0':nothing} role=${state.editing?'group':nothing} aria-label=${state.editing?`${name}${txt('home.moveArrows')}`:nothing}>${tile}</div>`)}</div>`)}`}
views['']=()=>home();

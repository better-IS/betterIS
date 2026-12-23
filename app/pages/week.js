// Page: the timetable.
import { html } from '../html.js';
import { layout, viewSeg } from '../layout.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { closed, day0, dm, hm, isoWeek, now, offWeek } from '../time.js';
import { banner, card, head, ic, svg } from '../ui.js';
import { views } from '../views.js';
import { LANG, dlong, lecOf, plu, txt } from '../../core/i18n.js';
// lessons that overlap share the width of the day
export function lanes(list){const at=new Map();let group=[],ends=[],until=0;const close=()=>{for(const e of group)at.get(e).n=ends.length;group=[];ends=[]};
for(const e of [...list].sort((a,b)=>a[0]-b[0])){if(e[0]>=until)close();let i=ends.findIndex(x=>x<=e[0]+.001);if(i<0)i=ends.length;ends[i]=e[0]+e[5];until=Math.max(until,ends[i]);at.set(e,{i});group.push(e)}
close();return at}
// timetable: full names, only days with lessons, lectures filled and seminars outlined
views.rozvrh=()=>{const monday=new Date(day0.getFullYear(),day0.getMonth(),day0.getDate()-(now.getDay()+6)%7+state.weekOffset*7);
const dayOf=i=>new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+i),at=s=>s&&new Date(s+'T00:00');
const since=at(state.data.since),until=at(state.data.valid),old=until&&day0>until,held=date=>(!since||date>=since)&&(!until||date<=until);
const lec=k=>/^Přednáška/.test(k),end=(h,len)=>{const m=Math.round((h+len)*60);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')};
// a day of the shown week: its lessons while the timetable holds, and the exams on that date.
// IS gives no length for an exam, so its block has a fixed height and shows the start only.
const days=[0,1,2,3,4,5,6].map(i=>{const name=dlong(i);const date=dayOf(i),base=state.week[i]?state.week[i][2]:[];
const lessons=held(date)?base.map(([h,s,k,r,from,len])=>({h,s,k,r,from,len,off:closed(date)||offWeek(k,date),free:closed(date)})):[];
const exams=state.exams.filter(x=>x.d.toDateString()===date.toDateString()).map(x=>({h:x.d.getHours()+x.d.getMinutes()/60,s:x.s,k:x.k,r:x.w,from:hm(x.d),len:x.min?Math.max(x.min/60,1.1):1.5,to:x.min?hm(new Date(x.d.getTime()+x.min*6e4)):'',exam:true}));
return{name,date,list:[...lessons,...exams].sort((a,b)=>a.h-b.h),show:base.length>0||exams.length>0}}).filter(d=>d.show);
const last7=dayOf(6),range=(monday.getMonth()===last7.getMonth()?monday.getDate()+(LANG==='cs'?'.':''):dm(monday))+'–'+dm(last7),odd=isoWeek(monday)%2===1;
const nav=html`<div class="weeknav"><button class="chip" data-week="-1" aria-label="${txt('week.prev')}">${svg('m15 18-6-6 6-6')}</button><b>${range}</b><button class="chip" data-week="1" aria-label="${txt('week.next')}">${svg('m9 18 6-6-6-6')}</button>${state.weekOffset?html`<button class="chip" data-week="0">${txt('week.this')}</button>`:''}${viewSeg('week',['cols','rows'])}</div>`;
const sinceMon=since&&new Date(since.getFullYear(),since.getMonth(),since.getDate()-(since.getDay()+6)%7),nth=sinceMon&&Math.round((monday-sinceMon)/(7*864e5))+1,
term=nth>=1&&(!until||monday<=until)?txt('week.nth',{n:nth}):'';
const title=html`${head(txt('nav.timetable'),`${state.weekOffset?txt(odd?'week.weekOdd':'week.weekEven'):txt('week.thisIs')+txt(odd?'week.oddLc':'week.evenLc')}${term}${until&&!old?txt('week.validTo')+dm(until):''}`)}${nextUp()}${nav}${old&&!state.weekOffset?banner(txt('week.validEnded')+dm(until),txt('week.notShown')):''}`;
const all=days.flatMap(d=>d.list);
function nextUp(){if(state.weekOffset||old)return'';const td=days.find(d=>d.date.toDateString()===now.toDateString()),m=now.getHours()+now.getMinutes()/60,ls=td?td.list.filter(e=>!e.exam&&!e.off):[],cur=ls.find(e=>e.h<=m&&m<e.h+e.len),nxt=ls.find(e=>e.h>m);
const line=cur?html`${txt('week.now')}<b>${state.names[cur.s]}</b>${txt('week.sep')}${cur.r}${txt('week.until')}${end(cur.h,cur.len)}${nxt?txt('week.then')+state.names[nxt.s]+txt('week.at')+nxt.from:''}`:nxt?(ls.some(e=>e.h<m)?html`${txt('week.freeUntil')}${nxt.from}${txt('week.then')}<b>${state.names[nxt.s]}</b>${txt('week.sep')}${nxt.r}`:html`${txt('week.startAt')}${nxt.from}: <b>${state.names[nxt.s]}</b>${txt('week.sep')}${nxt.r}`):ls.length?txt('week.ended'):txt('week.noToday');
return html`<p class="upnext">${line}</p>`}
if(!all.length)return html`${title}<div class="card empty">${txt('week.nothing')}</div>`;
const first=Math.floor(Math.min(...all.map(e=>e.h))),last=Math.ceil(Math.max(...all.map(e=>e.h+e.len))),H=all.some(e=>e.exam)?84:64,mins=now.getHours()+now.getMinutes()/60;
const isToday=d=>d.date.toDateString()===now.toDateString();
const block=(e,style,name)=>html`<a class="tt ${e.s} ${e.exam?'exam':lec(e.k)?'lec':'sem'} ${e.off?'off':''}" href="#${e.exam?'terminy':e.s}" title="${state.names[e.s]} · ${lecOf(e.k)} · ${e.r}" style="${style}"><span class="time">${e.from}<span class="to">${e.exam?(e.to?'–'+e.to:''):'–'+end(e.h,e.len)}</span></span><b>${name}</b>${e.exam?html`<span class="meta"><strong>${e.r}</strong> · ${e.k}</span>`:html`<span class="foot"><span class="room">${e.r}</span>${e.off?html`<span class="kind">${txt(e.free?'week.free':'week.off')}</span>`:''}</span>`}</a>`;
const ev=(e,{i,n})=>block(e,`top:${(e.h-first)*H+3}px;height:${e.len*H-6}px${n>1?`;left:calc(${i/n*100}% + 3px);right:auto;width:calc(${100/n}% - 6px)`:''}`,state.names[e.s]);
const count=d=>{const n=d.list.length;return n+' '+plu('plu.block',n)};
const sides=days.map(d=>lanes(d.list.map(e=>Object.assign([e.h,0,0,0,0,e.len],{e}))));
const columns=sides.map(l=>[...l.values()].some(p=>p.n>1)?'minmax(0,2fr)':'minmax(0,1fr)').join(' ');
const legend=html`<div class="legend"><span><i class="lec"></i>${txt('week.lecture')}</span><span><i class="sem"></i>${txt('week.seminar')}</span>${all.some(e=>e.exam)?html`<span><i class="exam"></i>${txt('grades.legendExam')}</span>`:''}</div>`;
// as on the school's own timetable: a day is a row, the hours run across; a short block shows the subject's short name
const span=last-first,across=h=>(h-first)/span*100;
const wrows=()=>html`<div class="card scrollcal wrows"><div class="wgrid" style="min-width:${104+span*74}px"><div></div><div class="whours">${Array.from({length:span+1},(_,i)=>html`<span style="left:${i/span*100}%">${first+i}:00</span>`)}</div>${days.map((d,i)=>{const l=sides[i],high=Math.max(1,...[...l.values()].map(p=>p.n))*96;
return html`<div class="dh ${isToday(d)?'now':''}">${d.name}<small>${dm(d.date)}</small></div><div class="wday ${isToday(d)?'now':''}" style="height:${high}px;--w:${100/span}%">${[...l].map(([x,{i,n}])=>block(x.e,`left:calc(${across(x.e.h)}% + 2px);width:calc(${x.e.len/span*100}% - 4px);top:${i*high/n+3}px;height:${high/n-6}px`,html`<span class="full">${state.names[x.e.s]}</span><span class="short">${x.e.s}</span>`))}${isToday(d)&&mins>first&&mins<last?html`<i class="nowline" style="left:${across(mins)}%"></i>`:''}</div>`})}</div></div>`;
const wcols=()=>html`<div class="card scrollcal"><div class="tgrid" style="grid-template-columns:52px ${columns}"><div></div>${days.map(d=>html`<div class="dh ${isToday(d)?'now':''}">${d.name} ${dm(d.date)}<small>${count(d)}</small></div>`)}
<div class="thours" style="height:${(last-first)*H}px">${Array.from({length:last-first+1},(_,i)=>html`<span style="top:${i*H}px">${first+i}:00</span>`)}</div>
${days.map((d,i)=>{const l=sides[i];return html`<div class="tday ${isToday(d)?'now':''}" style="height:${(last-first)*H}px;--h:${H}px">${[...l].map(([x,pos])=>ev(x.e,pos))}${isToday(d)&&mins>first&&mins<last?html`<i class="nowline" style="top:${(mins-first)*H}px"></i>`:''}</div>`})}</div></div>`;
return html`${title}${legend}${layout('week')==='rows'?wrows():wcols()}<div class="agenda col">${days.filter(d=>d.list.length).map(d=>card(d.name+' '+dm(d.date),d.list.map(e=>html`<a class="row ${e.off?'off':''} ${e.exam?'isexam':''}" href="#${e.exam?'terminy':e.s}">${ic(e.s)}<div class="grow"><div class="t">${state.names[e.s]}</div><div class="s">${lecOf(e.k)} · ${e.r}</div></div><div class="when"><b>${e.from}</b>${e.exam?(e.to?html`<span class="s">${e.to}</span>`:''):html`<span class="s">${end(e.h,e.len)}</span>`}</div></a>`)))}</div>`};
addEventListener('click',e=>{const b=e.target.closest('[data-week]');if(!b)return;const step=+b.dataset.week;state.weekOffset=step?state.weekOffset+step:0;render()});

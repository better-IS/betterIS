// The lesson that is on or comes next.
import { html } from './html.js';
import { cookie } from './icons.js';
import { render } from './render.js';
import { state } from './state.js';
import { closed, day0, dm, now, offWeek } from './time.js';
import { $ } from './ui.js';
import { dshort, lecOf, txt } from '../core/i18n.js';
// With no date signed up for, the big tile shows the lesson that is on or comes next, and how far that day has got.
// Looks two weeks ahead, only while the timetable holds; a week that does not take place is skipped.
export function lessonAhead(){const since=state.data.since&&new Date(state.data.since+'T00:00'),until=state.data.valid&&new Date(state.data.valid+'T00:00'),clock=now.getHours()+now.getMinutes()/60;
for(let i=0;i<14;i++){const date=new Date(day0.getFullYear(),day0.getMonth(),day0.getDate()+i);if((since&&date<since)||(until&&date>until)||closed(date))continue;
const day=state.week[(date.getDay()+6)%7],list=day?day[2].filter(e=>!offWeek(e[2],date)).sort((a,b)=>a[0]-b[0]):[];
const e=list.find(e=>i>0||e[0]+e[5]>clock);if(e)return{e,list,date,i,clock}}
return null}
export function lessonTile(){const x=state.data&&lessonAhead();if(!x)return'';const{e:[h,s,k,r,from,len],list,date,i,clock}=x,on=i===0&&h<=clock;
const till=v=>{const m=Math.round(v*60);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')},mins=Math.max(1,Math.round(((on?h+len:h)-clock)*60));
const [big,small]=i?[dshort((date.getDay()+6)%7),dm(date)]:mins<100?[mins,txt(on?'lesson.minLeft':'lesson.min')]:[Math.round(mins/60),txt(on?'lesson.hLeft':'lesson.h')];
const past=([a,,,,,l])=>i?0:Math.round(Math.max(0,Math.min(1,(clock-a)/l))*100);
return html`<section class="card next lesson"><div class="lead"><div class="cookie"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${cookie}"/></svg><div><b>${big}</b><small>${small}</small></div></div><div class="info"><div class="s">${txt(on?'lesson.now':'lesson.next')}</div><div class="big">${state.names[s]}</div><div class="s">${lecOf(k)} · ${from}–${till(h+len)}<br>${r}</div></div><a class="btn" href="#rozvrh">${txt('nav.timetable')}</a></div><div class="dayline">${list.map(l=>html`<div class="${l[1]}" style="flex-grow:${l[5]}" title="${state.names[l[1]]} · ${l[4]}–${till(l[0]+l[5])} · ${l[3]}"><i><b style="width:${past(l)}%"></b></i><span><strong>${l[1]}</strong> ${l[4]}</span></div>`)}</div></section>`}
function tickLesson(){if(!$('.card.lesson')||document.hidden||state.drag)return;render()}
setInterval(tickLesson,3e4);
export const inTerm=()=>(!state.data.valid||day0<=new Date(state.data.valid+'T00:00'))&&(!state.data.since||day0>=new Date(state.data.since+'T00:00'));
export const live=(l,i)=>inTerm()&&!closed(new Date(day0.getFullYear(),day0.getMonth(),day0.getDate()-(now.getDay()+6)%7+i))?l.filter(e=>!offWeek(e[2])):[];

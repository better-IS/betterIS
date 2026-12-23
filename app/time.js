// The clock of the interface, dates in words, weeks and days without teaching.
import { LANG, loc, mon, plu, txt } from '../core/i18n.js';
export let now,day0;
export const opened=new Date().toDateString();
export const tick=()=>{now=new Date();day0=new Date(now.getFullYear(),now.getMonth(),now.getDate())};
tick();
export const left=d=>Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-day0)/864e5);
export const rel=n=>n===0?txt('rel.today'):n===1?txt('rel.tomorrow'):plu('plu.rel',n);
export const dm=d=>LANG==='en'?d.getDate()+' '+mon(d.getMonth()):d.getDate()+'. '+(d.getMonth()+1)+'.',hm=d=>d.getHours()+':'+String(d.getMinutes()).padStart(2,'0');
// No teaching: public holidays, Easter, and the days between Christmas and New Year.
const easter=y=>{const a=y%19,b=Math.floor(y/100),c=y%100,h=(19*a+b-Math.floor(b/4)-Math.floor((b-Math.floor((b+8)/25)+1)/3)+15)%30,l=(32+2*(b%4)+2*Math.floor(c/4)-h-c%4)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;return new Date(y,Math.floor(n/31)-1,n%31+1)};
const HOLIDAYS=new Set(['1.1','1.5','8.5','5.7','6.7','28.9','28.10','17.11','24.12','25.12','26.12','27.12','28.12','29.12','30.12','31.12']);
export const closed=(date=now)=>{const e=easter(date.getFullYear()),at=n=>new Date(e.getFullYear(),e.getMonth(),e.getDate()+n).toDateString();return HOLIDAYS.has(date.getDate()+'.'+(date.getMonth()+1))||date.toDateString()===at(-2)||date.toDateString()===at(1)};
// a lesson held every other week is off in the wrong one
export const offWeek=(k,date=now)=>{const odd=isoWeek(date)%2===1;return /lich/.test(k)&&!odd||/sud/.test(k)&&odd};
export const when=iso=>{const d=new Date(iso);return dm(d)+' '+hm(d)};
export const isoWeek=d=>{const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));t.setUTCDate(t.getUTCDate()+4-(t.getUTCDay()||7));return Math.ceil(((t-Date.UTC(t.getUTCFullYear(),0,1))/864e5+1)/7)};
export const hour=s=>{const [h,m]=s.split(':').map(Number);return h+m/60};
// the date only when the data is not from today
export const stamp=d=>{const t=new Date(d);return txt('stamp.updated')+t.toLocaleString(loc(),{...(t.toDateString()!==new Date().toDateString()&&{day:'numeric',month:'numeric'}),hour:'2-digit',minute:'2-digit'})};

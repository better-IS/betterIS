// Makes what the pages show (state) out of the data that was read.
import { account } from './menu.js';
import { state } from './state.js';
import { hour, left } from './time.js';
import { views } from './views.js';
import { isHandin } from '../core/data.js';
import { fmtNum, kindOf, txt, whereOf } from '../core/i18n.js';
const ICONS=['M5 3h4a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-4a2 2 0 0 1 2 -2zM7 11v4a2 2 0 0 0 2 2h4M15 13h4a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-4a2 2 0 0 1 2 -2z','M12 20v2M12 2v2M17 20v2M17 2v2M2 12h2M2 17h2M2 7h2M20 12h2M20 17h2M20 7h2M7 20v2M7 2v2M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2zM9 8h6a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-6a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1z','M17 16h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1zM3 16h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1zM10 2h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1zM5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 12V8','M18 7V5a1 1 0 0 0-1-1H6.5a.5.5 0 0 0-.4.8l4.5 6a2 2 0 0 1 0 2.4l-4.5 6a.5.5 0 0 0 .4.8H17a1 1 0 0 0 1-1v-2','M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2zM8 21L16 21M12 17L12 21'];
const COLORS=[['#6750c9','#cabeff'],['#a35a00','#ffb86b'],['#00699e','#84d0ff'],['#a8246a','#ffaed3'],['#00714a','#6fdbac']];
const styles=document.head.appendChild(document.createElement('style'));
export function apply(raw){
// an exam of a subject that is not in the list is shown at least by its code
const known=new Set(raw.subjects.map(s=>s.code)),extra=[...new Set(raw.terms.map(t=>t.code).filter(c=>c&&!known.has(c)))].map(code=>({code,name:code,points:null,tests:[]}));
state.data=extra.length?{...raw,subjects:[...raw.subjects,...extra]}:raw;account();state.names={};state.subjects={};state.icons={};const key={};
state.data.subjects.forEach((s,i)=>{let k=s.code.split('-').pop().replace(/\W/g,'');if(!/^[a-z_]/i.test(k)||state.names[k]||Object.hasOwn(views,k)){k='s'+i;while(state.names[k])k+='x'}key[s.code]=k;state.names[k]=s.name;state.icons[k]=ICONS[i%5];
state.subjects[k]={code:s.code,p:s.points===null?null:fmtNum(String(Math.round(s.points*100)/100)),n:s.points===null?txt('points.notYet'):txt('points.fromIS'),t:s.tests.map(t=>[t.n,t.v,t.m])}});
styles.textContent=Object.values(key).map((k,i)=>`.${k}{--c:${COLORS[i%5][0]}}:root[data-theme=dark] .${k}{--c:${COLORS[i%5][1]}}`).join('');
const at=t=>({d:new Date(t.iso),handin:isHandin(t),min:t.min,info:t.info,s:key[t.code],k:kindOf((t.kind||'').replace(/^./,c=>c.toUpperCase())),w:whereOf(t.where),id:t.id,taken:t.taken,from:t.from,regUntil:t.regUntil,cancelUntil:t.cancelUntil,canRegister:t.canRegister,canCancel:t.canCancel,canWatch:t.canWatch,watched:t.watched});
state.open=state.data.open.filter(t=>key[t.code]&&!state.data.terms.some(x=>x.id&&x.id===t.id)).map(at).filter(t=>left(t.d)>=0).sort((a,b)=>a.d-b.d);
state.data.subjects.forEach(s=>Object.assign(state.subjects[key[s.code]],{ending:s.ending,grade:s.grade,credits:s.credits,rating:s.rating||[],stats:s.stats}));
state.terms=state.data.terms.filter(t=>key[t.code]).map(t=>({...at(t),d:new Date(t.iso),s:key[t.code],k:kindOf((t.kind||'').replace(/^./,c=>c.toUpperCase())),w:whereOf(t.where)})).filter(t=>left(t.d)>=0);
state.exams=state.data.terms.filter(t=>key[t.code]&&!isHandin(t)).map(t=>({d:new Date(t.iso),min:t.min,s:key[t.code],k:kindOf((t.kind||'').replace(/^./,c=>c.toUpperCase())),w:whereOf(t.where)}));
state.week=[['Po','Pondělí'],['Út','Úterý'],['St','Středa'],['Čt','Čtvrtek'],['Pá','Pátek'],['So','Sobota'],['Ne','Neděle']].map(([d,n])=>[d,n,state.data.week.filter(w=>w.d===d&&key[w.code]).map(w=>[hour(w.from),key[w.code],w.type+(w.note?', '+w.note.replace(/ \(.*?\)/g,'').toLowerCase():''),w.room,w.from,hour(w.to)-hour(w.from)])]);
state.quizzes=(state.data.quizzes||[]).map(q=>({...q,s:key[q.code]||''}));
state.done=(state.data.done||[]).map(x=>({...x,s:key[x.code]||''})).sort((a,b)=>b.when.localeCompare(a.when));
state.outlines=(state.data.outlines||[]).map(x=>({...x,s:key[x.code]||''}));
// by the deadline: what is open from the nearest, what is over from the latest
state.handins=(state.data.handins||[]).map(h=>({...h,s:key[h.code]||'',subject:state.names[key[h.code]]||h.subject,d:h.iso?new Date(h.iso):null})).sort((a,b)=>{const x=(a.iso||'9').localeCompare(b.iso||'9');return a.state==='open'?x:-x});
state.files=state.data.files.filter(f=>key[f.code]).map(f=>({s:key[f.code],folder:f.folder,dok:f.dok,name:f.name,type:f.type,d:new Date(f.date+'T00:00')})).sort((a,b)=>b.d-a.d)}

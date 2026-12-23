// Windows with details: a date, a syllabus, classmates, a person.
import { html, put } from './html.js';
import { state } from './state.js';
import { when } from './time.js';
import { AUTH, some } from './ui.js';
import { is } from '../core/data.js';
import { isLogin } from '../core/errors.js';
import { plu, txt } from '../core/i18n.js';
// the photo comes after the card, so the card does not wait for it; without one the card stays as it was
async function showFace(body,id){const img=body.querySelector('.face img'),g=state.generation;try{const key='f'+id,src=memo.has(key)?memo.get(key):await is.loadPhoto(id);if(g!==state.generation||!src)return;memo.set(key,src);img.onload=()=>img.hidden=false;img.src=src}catch{}}
export async function openPerson(id,name){const body=sheet(name,txt('search.people'));
try{const key='p'+id,x=memo.get(key)||await is.loadPerson(id);memo.set(key,x);
const rows=[...(x.email?[['E-mail',html`<a href="mailto:${x.email}">${x.email}</a>`]]:[]),...x.fields.map(([k,v])=>[k,/^Telefon/.test(k)&&/^[+\d ]+$/.test(v)?html`<a href="tel:${v.replace(/ /g,'')}">${v}</a>`:v])];
put(html`<div class="face"><img alt="" hidden>${x.role?html`<p class="s">${x.role}</p>`:''}</div><dl class="facts">${rows.map(([k,v])=>html`<dt>${k}</dt><dd>${v}</dd>`)}</dl><p><a class="btn tonal" target="_blank" rel="noopener" href="${AUTH}lide/clovek.pl?id=${id}">${txt('person.card')}</a></p>`,body);showFace(body,id)}
catch(e){put(html`<p>${said(e)}</p>`,body)}}
// ---- what IS says in detail: a term, a syllabus, the people of a subject. Read when asked, kept only until the page closes.
export const memo=new Map(),BOOK='M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20',PEOPLE='M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z';
const said=e=>isLogin(e)?txt('err.login'):e.message;
const peopleList=(l,extra='')=>l.length?html`<p class="s">${l.length} ${plu('plu.person',l.length)}${extra}</p><ul class="people">${l.map(p=>html`<li><b>${p.name}</b><span class="s">${p.study}</span></li>`)}</ul>`:html`<p class="s">${txt('people.none')}</p>`;
export function sheet(title,sub){document.querySelector('dialog.sheet')?.close();const dlg=document.body.appendChild(document.createElement('dialog'));dlg.className='sheet';dlg.tabIndex=-1;dlg.setAttribute('autofocus','');
dlg.setAttribute('aria-labelledby','dlgt');put(html`<h2 id="dlgt">${title}</h2>${sub?html`<p class="s">${sub}</p>`:''}<div class="sbody"></div><div class="acts"><button class="btn tonal" data-no="1">${txt('act.close')}</button></div>`,dlg);
dlg.addEventListener('close',()=>dlg.remove());dlg.addEventListener('click',e=>{if(e.target.closest('[data-no]'))dlg.close()});const body=dlg.querySelector('.sbody');put(html`<p class="s wait"><span class="ring"></span>${txt('load.fromIS')}</p>`,body);dlg.showModal();return body}
export async function openTerm(id){const t=[...state.terms,...state.open].find(x=>x.id===id);if(!t||!t.info)return;
const body=sheet(state.names[t.s]+txt('week.sep')+t.k,when(t.d.toISOString())+txt('week.sep')+t.w);
try{const x=memo.get(t.info)||await is.loadTermDetail(t.info);memo.set(t.info,x);
const draw=mates=>put(html`<dl class="facts">${x.fields.map(([k,v])=>html`<dt>${k}</dt><dd>${v}</dd>`)}</dl><div class="mates">${mates}</div>`,body);
const button=wait=>html`<button class="btn tonal" ?disabled=${wait} @click="${whoElse}">${wait?txt('load.dots'):txt('term.whoElse')}</button>`;
const whoElse=async()=>{draw(button(true));try{const y=await is.loadTermDetail(t.info,true);draw(y.people?peopleList(y.people):html`<p class="s">${txt('term.noList')}</p>`)}catch(e){draw(html`<p class="s">${said(e)}</p>`)}};
draw(button(false))}
catch(e){put(html`<p>${said(e)}</p>`,body)}}
// the syllabus of a subject, all of it: facts, goal, how it is graded, the time it takes, topics and literature
const tone=i=>`color-mix(in srgb,var(--brand) ${Math.max(30,100-i*22)}%,var(--brand-soft))`;
export function syllabusHtml(x,id){
const bars=(list,unit)=>{const sum=list.reduce((n,[,v])=>n+v,0)||1;return html`<div class="stack" role="img" aria-label="${list.map(([k,v])=>k+' '+v+unit).join(', ')}">${list.map(([k,v],i)=>html`<span style="flex:${v};background:${tone(i)}" title="${k}: ${v}${unit}"></span>`)}</div><ul class="legend">${list.map(([k,v],i)=>html`<li><i style="background:${tone(i)}"></i><span>${k}</span><b>${v}${unit}</b></li>`)}</ul>`};
const sec=(h,body)=>some(body)?html`<h3>${h}</h3>${body}`:'';
const grade=x.rules&&x.rules.parts.length?bars(x.rules.parts,txt('stats.pct')):'';
const rule=x.rules&&x.rules.text?html`<p class="rules">${x.rules.text}</p>`:'';
const time=x.hours&&x.hours.rows.length?html`<div class="hrs">${x.hours.rows.map(([k,v])=>html`<div class="hr"><span>${k}</span><span class="bar"><i style="width:${Math.max(3,Math.round(v/(Math.max(...x.hours.rows.map(r=>r[1]))||1)*100))}%"></i></span><b>${v} h</b></div>`)}</div>${x.hours.total?html`<p class="s">${txt('syl.total',{n:x.hours.total})}</p>`:''}`:'';
const open=x.topics.length<=6;
const nr=t=>/^\d+\./.test(t.t)?'':html`<span class="no">${t.n||''}</span>`; // IS often names a topic "1. týden" already: no second number then
const topics=x.topics.length?html`<ol class="topics">${x.topics.map(t=>t.sub.length?html`<li><details ?open=${open}><summary>${nr(t)}<span class="tn">${t.t}</span>${t.h?html`<small title="${txt('syl.hoursTitle')}">${t.h} h</small>`:''}</summary><ul>${t.sub.map(u=>html`<li>${u}</li>`)}</ul></details></li>`:html`<li class="flat">${nr(t)}<span class="tn">${t.t}</span>${t.h?html`<small title="${txt('syl.hoursTitle')}">${t.h} h</small>`:''}</li>`)}</ol>${x.topics.some(t=>t.h)?html`<p class="s">${txt('syl.hoursNote')}</p>`:''}`:'';
const lit=(x.lit||[]).map(g=>html`${g.h?html`<h4>${g.h}</h4>`:''}<ul class="lit">${g.items.map(u=>html`<li>${u}</li>`)}</ul>`);
return html`${x.fields.length?html`<dl class="facts">${x.fields.map(([k,v])=>html`<dt>${k}</dt><dd>${k==='Vyučující'?v.split(txt('week.sep')).map((p,i)=>i?html`<br>${p}`:p):v}</dd>`)}</dl>`:''}${sec(txt('syl.goal'),x.goal?html`<p>${x.goal}</p>`:'')}${sec(txt('syl.grading'),[grade,rule].filter(Boolean))}${sec(txt('syl.workload'),time)}${sec(txt('syl.content'),topics)}${sec(txt('syl.lit'),lit)}<p><a class="btn tonal" target="_blank" rel="noopener" href="${AUTH}katalog/syllabus.pl?predmet=${id};lang=cz">${txt('syl.full')}</a></p>`}
export const openSyllabus=s=>openSyllabusOf(state.names[s],state.data.subjects.find(x=>x.code===state.subjects[s].code)?.predmet);
export async function openSyllabusOf(name,id){const body=sheet(name,txt('syllabus'));if(!id)return;
try{const key='syl'+id,x=memo.get(key)||await is.loadSyllabus(id,state.data.program);memo.set(key,x);
put(syllabusHtml(x,id),body)}
catch(e){put(html`<p>${said(e)}</p>`,body)}}
export async function openMates(s,group=true){const body=sheet(state.names[s],txt('classmates'));
const show=(g,list)=>put(html`<div class="chips"><button class="chip" aria-pressed="${g}" data-g="1" @click="${()=>draw(true)}">${txt('group.mine')}</button><button class="chip" aria-pressed="${!g}" data-g="0" @click="${()=>draw(false)}">${txt('group.all')}</button></div><div class="plist">${list}</div>`,body);
let asked=0;const draw=async g=>{const turn=++asked,mine=list=>{if(turn===asked)show(g,list)};mine(html`<p class="s">${txt('load.fromIS')}</p>`);
try{const key='mates'+state.subjects[s].code+g,x=memo.get(key)||await is.loadClassmates(state.data.studium,state.data.obdobi,state.subjects[s].code,g);memo.set(key,x);
mine(html`${peopleList(x.people,x.more?txt('people.first'):'')}${x.more?html`<p><a class="btn tonal" target="_blank" rel="noopener" href="${x.link}">${txt('rest.inIS')}</a></p>`:''}`)}
catch(e){mine(html`<p class="s">${said(e)}</p>`)}};
draw(group)}

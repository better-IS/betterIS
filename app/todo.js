// The reminder of a subject without an exam date.
import { each, html } from './html.js';
import { I } from './icons.js';
import { passed } from './pages/grades.js';
import { render } from './render.js';
import { state } from './state.js';
import { snack, svg } from './ui.js';
import { txt } from '../core/i18n.js';
// a dismissed warning stays away until IS lists an exam date the student has not seen yet
export const IGNORED='betteris-ignored';
const ignored=()=>{try{return JSON.parse(localStorage.getItem(IGNORED))||{}}catch{return{}}};
const exams=s=>state.data.open.filter(o=>o.code===state.subjects[s].code&&/zkouška/.test(o.kind)).map(o=>o.iso);
const dismissed=s=>{const seen=ignored()[state.subjects[s].code]||[];return exams(s).every(i=>seen.includes(i))};
function dismiss(s){const before=ignored();localStorage.setItem(IGNORED,JSON.stringify({...before,[state.subjects[s].code]:exams(s)}));render();
snack(txt('warn.hidden'),[txt('undo'),()=>{localStorage.setItem(IGNORED,JSON.stringify(before));render()}])}
addEventListener('click',e=>{const b=e.target.closest('[data-ignore]');if(b)dismiss(b.dataset.ignore)});
export const todo=only=>{const miss=state.data?Object.keys(state.names).filter(s=>(!only||s===only)&&!dismissed(s)&&!passed(state.subjects[s].grade)&&state.data.open.some(o=>o.code===state.subjects[s].code&&/zkouška/.test(o.kind))&&!state.data.terms.some(o=>o.code===state.subjects[s].code&&/zkouška/.test(o.kind))):[];
return html`${each(miss,s=>s,s=>html`<div class="todo soft">${svg(I.warn)}<div class="grow"><div class="t">${txt('todo.noExam',{subject:state.names[s]})}</div><div class="s">${txt('todo.listed')}</div></div><a class="btn" href="#terminy" data-subject="${s}">${txt('todo.pick')}</a><button class="close" data-ignore="${s}" title="${txt('todo.hide')}" aria-label="${txt('todo.hideAria',{subject:state.names[s]})}">${svg('M18 6 6 18M6 6l12 12')}</button></div>`)}`};

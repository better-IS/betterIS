// Page: grades.
import { html } from '../html.js';
import { state } from '../state.js';
import { card, head, ic } from '../ui.js';
import { views } from '../views.js';
import { fmtNum, txt } from '../../core/i18n.js';
export const passed=g=>/(^|[\s(])[A-E](?=[\s).,]|$)/.test(g||'');
// a passed credit has no letter
const earned=g=>passed(g)||/(^|[\s(])(zap|započteno|prospěla?)(?=[\s).,\/]|$)/i.test(g||'');
const GRADE={A:1,B:1.5,C:2,D:2.5,E:3};
// the average of the graded subjects, each counted as many times as it has credits
const average=()=>{let w=0,s=0;for(const p of Object.values(state.subjects)){const g=(p.grade||'').match(/\(([A-E])\)/)?.[1],k=+p.credits;if(g&&k){w+=k;s+=GRADE[g]*k}}return w?s/w:null};
views.znamky=()=>{const got=Object.values(state.subjects).filter(p=>earned(p.grade)).reduce((a,p)=>a+(+p.credits||0),0),all=Object.values(state.subjects).reduce((a,p)=>a+(+p.credits||0),0),avg=average();
return html`${head(txt('nav.grades'),txt('grades.title')+(Object.values(state.subjects).some(p=>p.grade)?'':txt('grades.noResults')))}${card(txt('nav.subjects'),Object.keys(state.names).map(s=>html`<a class="row" href="#${s}">${ic(s)}<div class="grow"><div class="t">${state.names[s]}</div><div class="s">${({zk:txt('ending.exam'),zap:txt('ending.credit'),'záp':txt('ending.credit')})[state.subjects[s].ending]||state.subjects[s].ending||''}${state.subjects[s].credits?txt('week.sep')+state.subjects[s].credits+txt('credits.short'):''}</div></div>${state.subjects[s].grade?html`<span class="badge">${state.subjects[s].grade}</span>`:''}</a>`),got||avg?html`<span>${got?got+txt('files.open')+all+txt('credits.earned'):''}${got&&avg?txt('week.sep'):''}${avg?txt('avg.label')+fmtNum(avg.toFixed(2)):''}</span>`:'')}`};

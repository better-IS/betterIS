// The whole study by semesters, the other half of the page of subjects. Signing up for subjects stays in IS: only a link.
import { html } from '../html.js';
import { BOOK, openSyllabusOf } from '../details.js';
import { I } from '../icons.js';
import { state } from '../state.js';
import { AUTH, ic, svg } from '../ui.js';
import { fmtNum, plu, txt } from '../../core/i18n.js';
const ENDING={zk:'ending.exam',zap:'ending.credit','záp':'ending.credit',Bzk:'ending.state'};
const all=b=>b.groups.flatMap(g=>g.subjects),sum=l=>l.reduce((n,s)=>n+s.credits,0),cr=n=>fmtNum(String(n))+'\u00a0'+txt('plan.cr');
const keyOf=code=>Object.keys(state.names).find(k=>state.subjects[k].code===code);
// what IS says of a subject: nothing for one not taken yet, and its own word for what betterIS does not know
const mark=s=>s.state==='done'?html`<span class="okmark" role="img" aria-label="${txt('plan.done')}">${svg(I.check)}</span>`:s.state==='now'?html`<span class="badge">${txt('plan.now')}</span>`:s.state?html`<span class="badge">${s.state}</span>`:'';
function row(s){const k=s.state==='now'&&keyOf(s.code),inner=html`${k?ic(k):html`<span class="ic">${svg(BOOK)}</span>`}<div class="grow"><div class="t">${s.name}</div><div class="s">${[ENDING[s.end]?txt(ENDING[s.end]):s.end,cr(s.credits)].filter(Boolean).join(txt('week.sep'))}</div></div>${mark(s)}`;
return k?html`<a class="row" href="#${k}">${inner}</a>`:s.predmet?html`<button class="row" data-plan="${s.predmet}">${inner}</button>`:html`<div class="row">${inner}</div>`}
addEventListener('click',e=>{const b=e.target.closest('[data-plan]');if(b)openSyllabusOf(b.querySelector('.t').textContent,b.dataset.plan)});
// the semester the student is in: the one of this period, or the one with subjects taken now
const current=p=>{const i=p.blocks.findIndex(b=>b.period&&state.data.program.includes(b.period));return i<0?p.blocks.findIndex(b=>all(b).some(s=>s.state==='now')):i};
const lacks=g=>g.missing?txt(g.unit==='credits'?'plan.lackCr':'plan.lackSub',{n:g.missing,what:g.unit==='credits'?txt('plan.cr'):plu('plu.subject',g.missing)}):'';
// a group of its own name (compulsory optional subjects) says it, the compulsory ones are what a semester is made of
const group=g=>html`${g.kind==='must'?'':html`<p class="s pgroup">${[g.kind==='elective'?txt('plan.elective'):g.name,lacks(g)].filter(Boolean).join(txt('week.sep'))}</p>`}${g.subjects.map(row)}`;
function block(b,open){const l=all(b),only=b.groups.length===1&&b.groups[0].kind==='elective'?b.groups[0]:null,sem=/^(\d+)\. semestr/.exec(b.title);
const title=sem?txt('plan.semester',{n:sem[1]}):only?txt('plan.elective'):b.title;
const sub=only?lacks(only)||txt('plan.enough'):[b.period,l.length+' '+plu('plu.subject',l.length),cr(sum(l))].filter(Boolean).join(txt('week.sep'));
return html`<details class="card sem" ?open=${open}><summary><div class="grow"><h2>${title}</h2><div class="s">${sub}</div></div>${svg('m6 9 6 6 6-6')}</summary>${only?only.subjects.map(row):b.groups.map(group)}</details>`}
export function planView(){const p=state.data.plan,at=current(p),now=sum(p.blocks.flatMap(all).filter(s=>s.state==='now')),of=p.needed||0,part=n=>of?Math.min(100,n/of*100):0;
return html`<div class="col"><section class="card pcard"><div class="grow"><div class="pnum"><b>${fmtNum(String(p.earned))}</b> ${txt('plan.of',{n:of})}</div>
<div class="pbar" role="img" aria-label="${txt('plan.aria',{got:p.earned,now,of})}"><i style="width:${part(p.earned)}%"></i><i class="soon" style="width:${Math.min(part(now),100-part(p.earned))}%"></i></div>${now?html`<div class="s soonkey"><i></i>${plu('plu.possible',now)}</div>`:''}</div>
<a class="btn tonal" href="${AUTH}student/registrace.pl?studium=${state.data.studium};obdobi=${state.data.obdobi};lang=cz" target="_blank" rel="noopener">${txt('plan.signUp')}${svg(I.out)}</a></section>${p.blocks.map((b,i)=>block(b,i===at))}</div>`}

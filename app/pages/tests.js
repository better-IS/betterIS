// Page: online tests, e-outlines and results.
import { each, html } from '../html.js';
import { testSeg } from '../layout.js';
import { apply } from '../model.js';
import { render } from '../render.js';
import { I } from '../icons.js';
import { tests } from './subjects.js';
import { actionRow, idOf } from './terms.js';
import { state } from '../state.js';
import { dm } from '../time.js';
import { AUTH, card, head, ic, masonry, more, snack, svg } from '../ui.js';
import { views } from '../views.js';
import { is, sameQuiz } from '../../core/data.js';
import { isLogin } from '../../core/errors.js';
import { fmtNum, pctS, txt } from '../../core/i18n.js';
import { newer, store } from '../../core/store.js';
// the only link to IS goes to the list of tests, never to a test
export const TESTS=AUTH+'elis/ot/psani_testu.pl?lang=cz';
const quizRow=(q,own)=>{const inner=html`${q.s?ic(q.s):html`<span class="ic">${svg(I.files)}</span>`}<div class="grow"><div class="t">${q.name}</div><div class="s">${q.s&&!own?state.names[q.s]+txt('week.sep'):''}${q.time}</div></div>`;
return q.s&&!own?html`<a href="#${q.s}" class="row">${inner}</a>`:html`<div class="row">${inner}</div>`};
const inIS=()=>html`<a href="${TESTS}" target="_blank" rel="noopener">${txt('subject.quizList')}</a>`;
export const quizCard=(list,own,extra=inIS())=>list.length?card(txt('home.online'),list.map(q=>quizRow(q,own)),extra):'';
// A test in a lecture opens for a few minutes: the button asks IS for the two lists of tests only, which takes a moment. The page also asks by itself when it is
// opened or returned to and the lists are over a minute old, or right after a visit to IS. Nothing is asked repeatedly.
let looking=false,tried=0,visited=false;
export async function lookForTests(byHand=false){if(looking||!state.last)return;const g=state.generation,asked=Date.now();looking=true;tried=asked;visited=false;render();
let say='';try{const {quizzes,done}=await is.loadQuizzes(state.last.subjects);
await store.update(now=>{if(g!==state.generation||!state.last||window.chrome?.storage&&!now)return;// deleted in the meantime
const was=newer(now,state.last)?now:state.last,fresh=(list,old)=>list.find(x=>!(old||[]).some(y=>sameQuiz(x,y))),test=fresh(quizzes,was.quizzes),result=fresh(done,was.done);
const d={...was,quizzes,done,quizAt:asked,warnings:was.warnings.filter(w=>w!=='quizzes')};apply(d);state.last=d;
say=test?txt('tests.new')+test.name:result?txt('tests.newResult')+result.name:byHand?txt('tests.nothingNew'):'';return d})}
catch(e){if(byHand&&g===state.generation)say=isLogin(e)?txt('err.login'):txt('tests.fail')}
looking=false;render();if(say)snack(say)}
const drop=()=>{if(document.hidden||location.hash!=='#testy'||!state.last||state.busy)return;const age=Date.now()-Math.max(Date.parse(state.last.at)||0,state.last.quizAt||0,tried);if(visited||age>60e3)lookForTests()};
addEventListener('hashchange',drop);document.addEventListener('visibilitychange',drop);
addEventListener('click',e=>{if(e.target.closest('[data-quizlook]'))lookForTests(true);else if(e.target.closest(`a[href="${TESTS}"]`))visited=true});
const lookBtn=()=>html`<div class="chx">${inIS()}<button class="chip${looking?' spin':''}" data-quizlook="1" aria-label="${txt('tests.look')}" ?disabled=${looking}>${svg(I.sync)}<b>${txt('tests.look')}</b></button></div>`;
const doneRow=x=>{const pct=x.p!=null?Math.round(x.p):x.v!==null&&x.m>0?Math.round(x.v/x.m*100):null,fmt=n=>fmtNum(String(n));
const inner=html`${x.s?ic(x.s):html`<span class="ic">${svg(I.files)}</span>`}<div class="grow"><div class="t">${x.name}</div><div class="s">${[x.s?state.names[x.s]:'',x.when?dm(new Date(x.when)):''].filter(Boolean).join(txt('week.sep'))}</div></div>${x.v===null?'':html`<div class="when"><b>${fmt(x.v)}${x.m===null?'':' / '+fmt(x.m)}</b>${pct===null?'':html`<span class="s">${pct}${pctS()}</span>`}</div>`}`;
return x.s?html`<a href="#${x.s}" class="row">${inner}</a>`:html`<div class="row">${inner}</div>`};
// the link opens the outline in IS, which lists its activities; nothing in it is started from here
const outlineRow=x=>html`<a class="row" target="_blank" rel="noopener" href="${AUTH}elis/student/seznam_osnov.pl?studium=${state.data.studium};obdobi=${state.data.obdobi};osnova=${x.id};lang=cz">${x.s?ic(x.s):html`<span class="ic">${svg(I.files)}</span>`}<div class="grow"><div class="t">${x.name}</div><div class="s">${x.s?state.names[x.s]:x.subject}</div></div>${svg(I.out)}</a>`;
// Everything that is being tested in one place. Like everywhere else, a test itself is never linked.
views.testy=()=>{const results=Object.keys(state.names).filter(s=>state.subjects[s].t.length);
return html`<div class="headrow">${head(txt('tests.title'),txt('tests.sub'))}${testSeg('testy')}</div><div class="col">${quizCard(state.quizzes,false,lookBtn())||card(txt('home.online'),html`<div class="empty">${txt('tests.none')}</div>`,lookBtn())}${state.outlines.length?card(txt('tests.outlines'),state.outlines.map(outlineRow)):''}${state.done.length?card(txt('tests.done'),state.done.map(doneRow),html`<a href="${TESTS.replace('?','?vysledky=1;')}" target="_blank" rel="noopener">${txt('subject.quizList')}</a>`):''}${card(txt('term.myReg'),each(state.terms,idOf,t=>actionRow(t,true)),more('terminy'))}${results.length?html`<h2 class="sect">${txt('subject.testResults')}</h2>${masonry(results.map(s=>card(state.names[s],html`<div class="col" style="padding:6px 18px 18px;gap:14px">${tests(s)}</div>`,html`<a href="#${s}">${txt('next.open')}</a>`)))}`:''}</div>`};

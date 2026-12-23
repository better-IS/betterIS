// Page: hand-ins. What is to be handed in, what already is and what closed without it.
import { html } from '../html.js';
import { I } from '../icons.js';
import { state } from '../state.js';
import { isOpen, testSeg } from '../layout.js';
import { tray } from '../tray.js';
import { dm, hm, now } from '../time.js';
import { AUTH, badge, card, files, head, ic, svg } from '../ui.js';
import { views } from '../views.js';
import { fmtNum, mon, txt } from '../../core/i18n.js';
// files are put in and confirmed in IS; coming back from there reads the state again (data-away, load.js)
const listUrl=()=>`${AUTH}student/odevzdavarny.pl?studium=${state.data.studium};obdobi=${state.data.obdobi};lang=cz`;
const inIS=(text,cls)=>html`<a class="${cls}" href="${listUrl()}" target="_blank" rel="noopener" data-away="1">${text}${cls?svg(I.out):''}</a>`;
const icon=h=>h.s?ic(h.s):html`<span class="ic">${svg(I.files)}</span>`;
const line=(...parts)=>parts.filter(Boolean).join(txt('week.sep'));
const openRow=h=>html`<div class="row">${h.d?html`<div class="date ${h.s}"><b>${h.d.getDate()}</b><small>${mon(h.d.getMonth())}</small></div>`:icon(h)}<div class="grow"><div class="t">${h.name}</div><div class="s">${line(h.subject,h.d?txt('hand.until')+hm(h.d):'')}</div>${h.files?html`<div class="s hotline">${txt('hand.unconfirmed')}</div>`:''}</div>${h.d?badge(h.d):''}${inIS(txt(h.files?'hand.confirm':'hand.do'),'btn tonal hand')}</div>`;
const doneRow=h=>html`<div class="row">${icon(h)}<div class="grow"><div class="t">${h.name}</div><div class="s">${line(h.subject,h.files?h.files+'\u00a0'+files(h.files):'')}</div></div>${h.points===null?html`<span class="okmark" role="img" aria-label="${txt('hand.done')}">${svg(I.check)}</span>`:html`<div class="when"><b>${fmtNum(String(h.points))}${txt('points.short')}</b></div>`}</div>`;
const shutRow=h=>html`<div class="row">${icon(h)}<div class="grow"><div class="t">${h.name}</div><div class="s">${line(h.subject,!h.d?'':txt(h.d>now?'hand.notNow':'hand.shutOn')+dm(h.d))}</div>${h.files?html`<div class="s">${txt('hand.leftOver')}</div>`:''}</div></div>`;
views.odevzdavarna=()=>{const all=state.handins,open=all.filter(isOpen),done=all.filter(h=>h.state==='done'),shut=all.filter(h=>h.state!=='done'&&!isOpen(h));
if(!all.length)return html`<div class="headrow">${head(txt('hand.title'),txt('hand.sub'))}${testSeg('odevzdavarna')}</div><div class="signin under">${tray()}<h2>${txt('hand.none')}</h2><div class="does">${inIS(txt('subject.quizList'),'btn tonal')}</div></div>`;
return html`<div class="headrow">${head(txt('hand.title'),line(open.length?txt('hand.nOpen',{n:open.length}):'',done.length?txt('hand.nDone',{n:done.length}):'')||txt('hand.nShut',{n:shut.length}))}${testSeg('odevzdavarna')}</div><div class="col">${card(txt('hand.open'),open.length?open.map(openRow):html`<div class="empty">${txt('hand.allDone')}</div>`,inIS(txt('subject.quizList'),''))}${done.length?card(txt('hand.done'),done.map(doneRow)):''}${shut.length?card(txt('hand.shut'),shut.map(shutRow)):''}</div>`};

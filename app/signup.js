// The question before a sign-up or a sign-off, and what follows it.
import { html, put } from './html.js';
import { refresh } from './load.js';
import { apply } from './model.js';
import { render } from './render.js';
import { state } from './state.js';
import { when } from './time.js';
import { AUTH, snack } from './ui.js';
import { is } from '../core/data.js';
import { txt } from '../core/i18n.js';
import { settled, store } from '../core/store.js';
// after a confirmed sign-up or sign-off the saved list already says so, in case the next reading of IS fails
export function settle(kind,id){if(!state.last)return;state.last=settled(state.last,kind,id);apply(state.last);render();store.update(d=>d&&settled(d,kind,id)).catch(()=>{})}
let acting=false;
export function ask(kind,id){const t=(kind==='odhlasit'?state.terms:state.open).find(x=>x.id===id);if(!t||acting)return;
const dlg=document.body.appendChild(document.createElement('dialog')),yes={prihlasit:txt('term.signUp'),odhlasit:txt('term.signOut'),hlidat:txt('term.watch'),nehlidat:txt('term.stopWatch')}[kind];
dlg.setAttribute('aria-labelledby','dlgt');const draw=sending=>put(html`<h2 id="dlgt">${{prihlasit:txt('term.askSignUp'),odhlasit:txt('term.askSignOut'),hlidat:txt('term.askWatch'),nehlidat:txt('term.askStop')}[kind]}</h2><p><b>${state.names[t.s]}</b><br>${t.k}<br>${when(t.d.toISOString())} · ${t.w}</p>${kind==='odhlasit'?html`<p class="s">${txt('term.freeLeft')}</p>`:kind==='hlidat'?html`<p class="s">${txt('term.watchInfo')}</p>`:''}${t.info&&(kind==='prihlasit'||kind==='hlidat')?html`<button class="more" data-info="${t.id}">${txt('term.details')}</button>`:''}<div class="acts"><button class="btn tonal" data-no="1" ?disabled=${sending}>${txt('term.back')}</button><button class="btn" data-yes="1" ?disabled=${sending}>${sending?txt('term.sending'):kind==='hlidat'?txt('term.watchInIS'):yes+(kind==='nehlidat'?'':txt('term.inIS'))}</button></div>`,dlg);draw(false);
dlg.addEventListener('close',()=>dlg.remove());
dlg.addEventListener('cancel',e=>{if(acting)e.preventDefault()});dlg.addEventListener('keydown',e=>{if(acting&&e.key==='Escape')e.preventDefault()});
const done=()=>{dlg.close();dlg.remove()};
dlg.addEventListener('click',async e=>{if(e.target.closest('[data-no],[data-info]'))return done();if(!e.target.closest('[data-yes]')||acting)return;acting=true;draw(true);
try{const ok=await is.actIS(kind,state.data.studium,state.data.obdobi,id);if(ok)settle(kind,id);snack(ok?{prihlasit:txt('term.signedUp'),odhlasit:txt('term.signedOut'),hlidat:txt('term.watching'),nehlidat:txt('term.stopped')}[kind]:txt('term.notDone'))}
catch(err){acting=false;put(html`<h2 id="dlgt">${txt('term.unsure')}</h2><p>${err.message} ${txt('term.checkIS')}</p><div class="acts"><button class="btn tonal" data-no="1">${txt('act.close')}</button><a class="btn" target="_blank" rel="noopener" href="${AUTH}student/terminy_seznam.pl?studium=${state.data.studium};obdobi=${state.data.obdobi};lang=cz">${txt('term.openInIS')}</a></div>`,dlg);return refresh()}
acting=false;done();await refresh()});
dlg.showModal()}

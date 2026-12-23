// Buttons that open something, wherever they are.
import { openMates, openSyllabus, openTerm } from './details.js';
import { ics } from './pages/terms.js';
import { render } from './render.js';
import { closeFind } from './search.js';
import { ask } from './signup.js';
import { state } from './state.js';
import { $ } from './ui.js';
document.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(a)return ask(a.dataset.act,a.dataset.id);
const i=e.target.closest('[data-info]');if(i)return openTerm(i.dataset.info);const sy=e.target.closest('[data-syl]');if(sy)return openSyllabus(sy.dataset.syl);const ma=e.target.closest('[data-mates]');if(ma)return openMates(ma.dataset.mates);
const c=e.target.closest('[data-t]');if(c&&c.matches('.chip')){state.termFilter=c.dataset.t;return render()}
const s=e.target.closest('[data-subject]');if(s){e.preventDefault();state.termFilter=s.dataset.subject;closeFind();if(location.hash!=='#terminy')history.pushState(null,'','#terminy');render();$('[data-t]')?.closest('.chips').scrollIntoView()}
if(e.target.closest('[data-ics]'))ics()});

// The menu under the profile photo, and the language.
import { html, put } from './html.js';
import { memo } from './details.js';
import { I, PIN, TRASH, WIFI } from './icons.js';
import { apply } from './model.js';
import { BUILD } from './notices.js';
import { CARD } from './pages/konto.js';
import { render } from './render.js';
import { state } from './state.js';
import { stamp } from './time.js';
import { $, AUTH, svg } from './ui.js';
import { LANG, setLang, txt } from '../core/i18n.js';
addEventListener('click',e=>{const b=e.target.closest('[data-lang]');if(!b)return;setLang(b.dataset.lang);memo.clear();if(state.last){apply(state.last);state.status=stamp(state.last.at)}render();account()});
addEventListener('langchange',()=>{memo.clear();if(state.last){apply(state.last);state.status=stamp(state.last.at)}render();account()});
export // school mail and Teams, the two places a student keeps open next to IS (Lucide mail, users)
const APPS=[{t:'Outlook',href:'https://outlook.office.com/mail/',x:'pošta mail email e-mail',icon:'m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'},
{t:'Teams',href:'https://teams.microsoft.com/',x:'microsoft chat hovor online výuka',icon:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75'}];
// the menu under the profile photo
export function account(){const me=$('#me'),img=me.querySelector('img');me.hidden=!state.data;if(!state.data)return $('#menu').hidePopover();
img.onerror=()=>img.hidden=true;img.hidden=!state.data.photo;if(state.data.photo)img.src=state.data.photo;
put(html`<p class="prog">${state.data.program}</p><a href="${AUTH}" target="_blank" rel="noopener">${svg(I.out)}${txt('menu.openIS')}</a>${APPS.map(x=>html`<a href="${x.href}" target="_blank" rel="noopener">${svg(x.icon)}${x.t}</a>`)}<a href="#dokumenty">${svg(I.files)}${txt('docs.title')}</a><a href="#konto">${svg(CARD)}${txt('konto.menu')}</a><a href="#kampus">${svg(PIN)}${txt('home.campus')}</a><a href="#eduroam">${svg(WIFI)}${txt('eduroam.title')}</a><button data-forget="1">${svg(TRASH)}${txt('menu.delete')}</button><div class="seg" role="group" aria-label="${txt('lang.aria')}"><button data-lang="cs" aria-pressed="${LANG==='cs'}">${LANG==='cs'?svg(I.check):''}CS</button><button data-lang="en" aria-pressed="${LANG==='en'}">${LANG==='en'?svg(I.check):''}EN</button></div><p class="ver">betterIS ${BUILD}</p>`,$('#menu'))}
// a choice closes the menu; the language does not, so that the student sees it change and can change it back
$('#menu').addEventListener('click',e=>{if(e.target.closest('a,button:not([data-lang])'))$('#menu').hidePopover()});
$('#menu').addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;const r=$('#me').getBoundingClientRect(),m=$('#menu');m.style.top=r.bottom+8+'px';m.style.right=Math.max(12,document.documentElement.clientWidth-r.right)+'px'});

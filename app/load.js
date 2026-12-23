// Reading IS, taking over what other tabs read, and deleting the data.
import { memo } from './details.js';
import { bar, paint } from './loading.js';
import { account } from './menu.js';
import { apply } from './model.js';
import { html, put } from './html.js';
import { kinds } from './notices.js';
import { ISKAM_PERM } from '../core/iskam.js';
import { MENU_KEYS, MENU_PERM } from './pages/menza.js';
import { iskForget, ISK_LAST, ISK_METHOD, ISK_MIN, ISK_ON } from './pages/konto.js';
import { render } from './render.js';
import { guysFound } from './search.js';
import { state } from './state.js';
import { opened, stamp } from './time.js';
import { IGNORED } from './todo.js';
import { $, snack } from './ui.js';
import { is, keepFailed } from '../core/data.js';
import { codeOf, isLogin } from '../core/errors.js';
import { txt } from '../core/i18n.js';
import { keepActed, locked, newer, store, noted } from '../core/store.js';
const HOSTS={origins:['https://is.mendelu.cz/*']};
async function why(e){
if(!window.chrome?.runtime?.id)return txt('load.notExt');
if(chrome.permissions&&!await chrome.permissions.contains(HOSTS))return txt('load.noAccess');
return sorry(e)}
// what went wrong, said so that a student knows what to do
export function sorry(e){if(!navigator.onLine)return txt('load.offlineNet');
const code=codeOf(e);if(code==='timeout')return txt('load.isNoResponse');
if(code==='network')return txt('load.cantConnect');
return code==='http'?txt('load.httpError')+e.status+'.':txt('load.couldNot')+e.message}
document.addEventListener('click',async e=>{if(!e.target.closest('.card.empty h2')||!window.chrome?.permissions)return;if(await chrome.permissions.request(HOSTS))refresh()});
export let running=null,again=false,wantFull=false,wantRetry=false,asked=false,failed=false;
// data that is newer than what this tab shows (another tab read IS or signed up for a date) is taken over
export function adopt(d){if(!newer(d,state.last))return false;try{apply(d)}catch{if(state.last)apply(state.last);return false}state.last=d;state.offline='';state.status=stamp(d.at);return true}
const whole=d=>!d.warnings?.length&&!!d.times?.hourly;
// One tab reads IS at a time. The next one starts from what the one before it saved, and when that was read after it asked, it does not ask IS again.
async function load(full,retry){const g=state.generation,asked=Date.now();failed=false;state.tried=asked;try{await locked('load',async()=>{if(g!==state.generation)return;
const saved=await store.get().catch(()=>null);if(g!==state.generation)return;
if(adopt(saved)&&!full&&!retry&&whole(saved)&&Date.parse(saved.at)>=asked)return;
const read=await is.loadIS((x,n)=>{state.step=x;state.count=n||0;if(!state.data)state.status=txt('load.refresh');state.data?bar():render()},state.last,full,retry);
await store.update(now=>{if(g!==state.generation||saved&&!now)return;// deleted in the meantime, here or in another tab
const d=keepActed(keepFailed(read,state.last),newer(now,state.last)?now:state.last);try{apply(d)}catch(e){if(state.last)apply(state.last);throw e}
const was=(saved||state.last)?.person;if(was&&d.person!==was)iskForget();state.last=d;state.offline='';state.status=stamp(d.at);return d})})}
catch(e){if(g!==state.generation)return;failed=true;state.offline=isLogin(e)?'login':'error';state.status=isLogin(e)?txt('load.noLogin'):await why(e)}}
// a load already under way may have read IS before the latest change, so one more follows it
export function refresh(full){if(full===true)wantFull=asked=true;if(full==='retry')wantRetry=true;if(running){again=true;paint();return running}state.busy=true;
return running=(async()=>{try{do{again=false;const f=wantFull,r=wantRetry;wantFull=wantRetry=false;await load(f,r)}while(again||wantFull||wantRetry)}finally{running=null;state.busy=false;render();if(asked){asked=false;report()}}})()}
// and what they say when done
function report(){snack(failed?(state.offline==='login'?txt('load.reportLogin'):txt('load.stale')):state.last.warnings.length?txt('load.reportPartly')+kinds(state.last.warnings)+'.':txt('load.reportOk'))}
$('#sync').onclick=()=>refresh(true);
// What this tab holds in memory goes; also used when the data was deleted in another tab.
function wipe(){state.generation++;again=wantFull=wantRetry=false;guysFound.clear();memo.clear();state.docs=null;state.konto=null;state.last=state.data=null;state.names={};state.terms=[];state.week=[];state.subjects={};state.files=[];state.quizzes=[];state.done=[];state.outlines=[];state.handins=[];state.open=[];state.exams=[];state.weekOffset=0;state.offline='';account();state.status=txt('load.deleted');render()}
store.watch((d,deleted)=>{if(deleted){if(state.data||state.busy)wipe()}else if(adopt(d))render()});
// deleting also disconnects ISKaM and the menus, so one slip of the mouse is not enough for it
function askForget(){const dlg=document.body.appendChild(document.createElement('dialog'));dlg.setAttribute('aria-labelledby','dlgf');put(html`<h2 id="dlgf">${txt('forget.title')}</h2><p>${txt('forget.text')}</p><div class="acts"><button class="btn tonal" data-no="1">${txt('term.back')}</button><button class="btn" data-yes="1">${txt('forget.yes')}</button></div>`,dlg);
dlg.addEventListener('close',()=>dlg.remove());dlg.addEventListener('click',e=>{const yes=e.target.closest('[data-yes]');if(yes||e.target.closest('[data-no]'))dlg.close();if(yes)forget()});dlg.showModal()}
export async function forget(){if(state.busy)return snack(txt('load.wait'));for(const k of Object.keys(localStorage))if(k.startsWith('pos:'))localStorage.removeItem(k);for(const k of [IGNORED,ISK_ON,ISK_MIN,ISK_METHOD,ISK_LAST,...MENU_KEYS])localStorage.removeItem(k);
wipe();await store.clear();try{await window.chrome?.permissions?.remove({origins:[...ISKAM_PERM.origins,...MENU_PERM.origins]})}catch{}const left=(await noted().catch(()=>new Set)).size;if(left)snack(txt('load.deletedNotes'))}
addEventListener('click',e=>{if(e.target.closest('[data-reload]')){const r=window.chrome?.runtime;if(r?.reload){chrome.tabs?.create?chrome.tabs.create({url:location.href.split('#')[0]}):0;setTimeout(()=>r.reload(),150)}}else if(e.target.closest('[data-forget]'))askForget();else if(e.target.closest('[data-retry]')){asked=true;refresh('retry')}});
// a tab left open: start over on a new day, and load again after the student comes back from signing in
let away=false;addEventListener('click',e=>{if(e.target.closest('[data-away]'))away=true});// gone to IS to change something there
export function wake(){if(document.visibilityState!=='visible'||$('dialog')||state.drag)return;if(new Date().toDateString()!==opened)location.reload();// free seats change by the minute
else if(!state.busy&&(state.offline==='login'||(state.offline?Date.now()-state.tried>2*60e3:state.last&&(away||Date.now()-new Date(state.last.at)>5*60e3)))){away=false;refresh()}}
document.addEventListener('visibilitychange',wake);
addEventListener('online',()=>{if(!state.busy&&(state.offline==='error'||state.last?.warnings?.length)&&!$('dialog')&&!state.drag)refresh('retry')});
// opening the page again soon after a complete reading (coming back from the file viewer, a second tab) does not ask IS again;
// older data, partial data and data saved by an older version are refreshed as before
export const fresh=d=>Date.now()-new Date(d.at)<5*60e3&&whole(d);

// Page: the canteen account, and its card in the side panel.
import { html } from '../html.js';
import { I } from '../icons.js';
import { menuSection } from './menza.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { dm, hm, stamp } from '../time.js';
import { card, head, link, note, snack, svg } from '../ui.js';
import { views } from '../views.js';
import { is } from '../../core/data.js';
import { isLogin } from '../../core/errors.js';
import { loc, plu, txt } from '../../core/i18n.js';
import { ISKAM, ISKAM_PERM, signInTab } from '../../core/iskam.js';
// canteen account (ISKaM): connected on a click, then read only; paying is done by the student on the pages of ISKaM
export const ISK_ON='betteris-iskam',ISK_MIN='betteris-iskam-min',CARD='M2 5h20v14H2zM2 10h20M6 15h4';
export const iskOn=()=>localStorage.getItem(ISK_ON)==='on',iskMin=()=>{const v=localStorage.getItem(ISK_MIN);return v===null?50:+v||0};
const kc=n=>n.toLocaleString(loc(),{minimumFractionDigits:2,maximumFractionDigits:2})+' Kč';
export const timing={relogin:9000,reloginWait:180000,payPause:3000}; // in one place, so that the tests need not wait
// Signing in again when the student wants something now: login.html presses ISKaM's own "Přihlásit" button (it is a POST, an address alone cannot do it).
// The background script renews the sign-in in time (iskam.js); the lock tells it to stay away meanwhile.
const relogins=new Map(); // one sign-in tab at a time, however many ask for it
function reloginIskam(quiet=false){if(!relogins.has(quiet))relogins.set(quiet,signInIskam(quiet).finally(()=>relogins.delete(quiet)));return relogins.get(quiet)}
const signInIskam=quiet=>navigator.locks.request('betteris-iskam',{mode:'shared'},()=>signInTab(window.chrome?.runtime?.getURL?.('login.html')||ISKAM+'/Konta',{quiet,wait:timing.relogin,userWait:timing.reloginWait}));
export async function iskTry(fn,relogin=true,quiet=false){try{return await fn()}catch(e){if(!isLogin(e)||!relogin||!await reloginIskam(quiet))throw e;return await fn()}}
// the last account that was read is kept, so that after a sign-out the page still shows it, with its time
export const ISK_LAST='betteris-iskam-last';
// what is kept of the account goes when another student signs in to IS
export const iskForget=()=>{localStorage.removeItem(ISK_LAST);state.konto=null};
export const iskKeep=d=>{try{localStorage.setItem(ISK_LAST,JSON.stringify({balance:d.balance,history:(d.history||[]).slice(0,40),at:Date.now()}))}catch{}};
const iskLast=()=>{try{const v=JSON.parse(localStorage.getItem(ISK_LAST));return v&&Number.isFinite(v.balance)&&v.at?v:null}catch{return null}};
// while betterIS is open it reads the account now and then; it never asks for anything
async function iskPing(){if(!iskOn()||document.hidden||state.konto?.wait)return;const g=state.generation;try{const data=await iskTry(is.loadIskam,false);if(g!==state.generation||!iskOn())return;const changed=!state.konto?.data||state.konto.data.balance!==data.balance;state.konto={data,at:Date.now()};iskKeep(data);if(changed)render()}catch(e){if(isLogin(e)&&g===state.generation&&state.konto?.data){state.konto={error:'login'};render()}}} // signed out meanwhile: the last balance stays, with its time
setInterval(iskPing,6e5);
async function loadKonto(relogin=true,quiet=false){const g=state.generation;state.konto={...state.konto,wait:true};render();try{const data=await iskTry(is.loadIskam,relogin,quiet);if(g!==state.generation||!iskOn())return;state.konto={data,at:Date.now()};iskKeep(data)}catch(e){if(g!==state.generation)return;state.konto={error:isLogin(e)?'login':'fail'}}render()}
// quick top-up: the address of the payment gateway is asked for as ISKaM does it; if anything is not as expected, the top-up page of ISKaM opens instead
export const ISK_METHOD='betteris-iskam-method',iskMethod=()=>localStorage.getItem(ISK_METHOD)==='GPAY'?'GPAY':'PAYMENT_CARD';
const openTab=url=>window.chrome?.tabs?.create?chrome.tabs.create({url}):window.open(url,'_blank','noopener');
// One press, one gateway: a second click (or another amount) is ignored until the first has opened and a moment after.
let paying=false;
export async function topUp(amount){if(paying)return;paying=true;snack(txt('konto.opening'));try{openTab(await iskTry(()=>is.loadGateway(amount,iskMethod())))}catch{snack(txt('konto.fallback'));openTab(ISKAM+'/Platby/NabitiKonta/0')}finally{timing.payPause?setTimeout(()=>paying=false,timing.payPause):paying=false}}
export async function iskStart(){if(!iskOn())return;if(window.chrome?.permissions&&!await chrome.permissions.contains(ISKAM_PERM)){localStorage.removeItem(ISK_ON);return}loadKonto(true,true)}
// about how many canteen days the balance lasts: the average of the days with a purchase this month
export function kontoStats(d){const sp=d.history.filter(h=>h.kind==='spend'),days=new Set(sp.map(h=>h.iso.slice(0,10)));if(days.size<3)return null;
const avg=sp.reduce((a,h)=>a+h.amount,0)/days.size;return avg>0?{avg,left:Math.max(0,Math.floor(d.balance/avg))}:null}
export const lowNote=()=>{const d=state.konto?.data,min=iskMin();return d&&min>0&&d.balance<min?note(txt('konto.low',{n:kc(d.balance)}),html`<a href="#konto">${txt('konto.go')}</a>`,'warn',CARD,txt('konto.lowTitle')):''};
export function kontoView(before=''){const top=head(txt('konto.title'),txt('konto.sub'));
if(!iskOn())return html`${top}${before}<div class="col">${card(txt('konto.connectTitle'),html`<div class="row"><div class="grow"><div class="s">${txt('konto.connectText')}</div></div><button class="btn" data-iskconnect="1">${txt('konto.connect')}</button></div>`)}</div>`;
if(!state.konto)loadKonto();
const err=state.konto?.error,old=state.konto?.data?null:iskLast();
if(!state.konto?.data&&!old?.history?.length){return html`${top}<div class="col">${card(txt('nav.konto'),err?html`${old?html`<div class="kbody"><div class="kbal old">${kc(old.balance)}</div><div class="s">${stamp(old.at)}</div></div>`:''}<div class="row"><div class="grow"><div class="s">${err==='login'?txt('konto.login'):txt('konto.fail')}</div></div><button class="btn tonal" data-iskrefresh="1">${err==='login'?txt('konto.signInShort'):txt('konto.refresh')}</button></div>`:html`<div class="empty wait" role="status"><span class="ring"></span>${txt('konto.loading')}</div>`)}</div>${before}`}
const d=state.konto?.data||old,at=old?old.at:state.konto.at,st=kontoStats(d);
const row=h=>{const t=new Date(h.iso);return html`<div class="row"><span class="ic">${svg(CARD)}</span><div class="grow"><div class="t">${h.desc||''}</div><div class="s">${dm(t)} ${hm(t)}</div></div><b class="kamt ${h.kind==='top'?'in':'out'}">${h.kind==='top'?'+':'−'}${kc(h.amount)}</b></div>`};
return html`${top}${err?note(err==='login'?txt('konto.oldLogin'):txt('konto.oldFail'),html`<button data-iskrefresh="1">${err==='login'?txt('konto.signInShort'):txt('konto.refresh')}</button>`,'info',CARD):''}<section class="card kslim"><details ?open=${iskMin()>0&&d.balance<iskMin()}><summary><div class="grow"><div class="s">${txt('konto.balance')}${old&&at?' · '+stamp(at):''}</div><div class="kbal${old?' old':''}">${kc(d.balance)}</div></div><button class="icon${state.konto.wait?' spin':''}" data-iskrefresh="1" title="${txt('konto.refresh')}${at?' · '+stamp(at):''}" aria-label="${txt('konto.refresh')}" ?disabled=${state.konto.wait}><svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5"/></svg></button><span class="btn">${txt('konto.topShort')}</span><div class="klast">${st?kGauge(d,st):html`<div class="s">${txt('konto.noStats')}</div>`}</div></summary><div class="kbody"><div class="kamounts">${[100,200,500,1000].map(v=>html`<button class="btn tonal" data-isktop="${v}">${v} Kč</button>`)}</div><div class="kopts"><div class="seg" role="group" aria-label="${txt('konto.method')}">${[['PAYMENT_CARD',txt('konto.card')],['GPAY',txt('konto.gpay')]].map(([m,n])=>html`<button data-iskmethod="${m}" aria-pressed="${iskMethod()===m}">${iskMethod()===m?svg(I.check):''}${n}</button>`)}</div>${link(ISKAM+'/Platby/NabitiKonta/0',html`${txt('konto.top')}${svg(I.out)}`,'btn text')}</div><div class="s">${txt('konto.quickNote')}</div></div></details></section>${before}<div class="col">${card(txt(old?'konto.histOld':'konto.histTitle'),d.history.slice(0,40).map(row))}<section class="card"><div class="ch"><h2>${txt('konto.warnTitle')}</h2></div><div class="kbody"><div class="seg wide" role="group" aria-label="${txt('konto.warnTitle')}">${[50,100,200,0].map(v=>html`<button data-iskmin="${v}" aria-pressed="${iskMin()===v}">${iskMin()===v?svg(I.check):''}${v?v+' Kč':txt('konto.off')}</button>`)}</div><div class="kopts"><span class="s">${txt('konto.warnNote')}</span><button class="btn text" data-iskoff="1">${txt('konto.disconnect')}</button></div></div></section></div>`}
addEventListener('click',async e=>{const c=e.target.closest('[data-iskconnect],[data-iskrefresh],[data-iskmin],[data-iskoff],[data-isktop],[data-iskmethod]');if(!c)return;
if(c.dataset.isktop)return topUp(+c.dataset.isktop);
if(c.dataset.iskmethod){localStorage.setItem(ISK_METHOD,c.dataset.iskmethod);return render()}
if(c.dataset.iskconnect){let ok=true;try{if(window.chrome?.permissions)ok=await chrome.permissions.request(ISKAM_PERM)}catch{ok=false}
if(!ok)return snack(txt('konto.denied'));localStorage.setItem(ISK_ON,'on');state.konto=null;return render()}
if(c.dataset.iskrefresh!==undefined)return loadKonto();
if(c.dataset.iskmin!==undefined){localStorage.setItem(ISK_MIN,c.dataset.iskmin);return render()}
if(c.dataset.iskoff){localStorage.removeItem(ISK_ON);localStorage.removeItem(ISK_LAST);state.konto=null;try{await chrome.permissions?.remove(ISKAM_PERM)}catch{}snack(txt('konto.disconnected'));render()}});
views.konto=()=>kontoView(menuSection());
// How many canteen days the balance covers, at the average of this month: a bar of five days, each day a segment.
const kGauge=(d,st)=>{const days=d.balance/st.avg,pct=Math.round(Math.min(1,days/5)*100),val=st.left>0?st.left+' '+plu('plu.day',st.left):txt('konto.lessDay');
return html`<div class="kgauge${st.left<1?' low':''}" role="img" aria-label="${txt('konto.statLeft')} ${val}"><i style="width:${pct}%"></i></div><div class="kgl"><b>${txt('konto.statLeft')} ${val}</b><span>${txt('konto.avgDay',{avg:kc(st.avg)})}</span></div>`};
// The canteen account sits in the side panel as a card of its own: the balance at a glance and a way to top it up.
export const kCard=active=>{if(!iskOn()||active!=='')return '';const d=state.konto?.data,st=d&&kontoStats(d),low=d&&iskMin()>0&&d.balance<iskMin();
const old=d?null:iskLast();const sub=old?stamp(old.at):!d?(state.konto?.error==='login'?txt('konto.cardLogin'):state.konto?.error?txt('konto.cardFail'):txt('konto.loading')):st&&st.left>0?txt('konto.leftShort',{n:st.left,days:plu('plu.day',st.left)}):txt('konto.noStats');
return html`<a class="kcard${low?' low':''}" href="#konto"><span class="kh">${svg(CARD)}${txt('nav.konto')}</span>${d?html`<span class="kv">${kc(d.balance)}</span>`:old?html`<span class="kv old">${kc(old.balance)}</span>`:''}<span class="ks">${sub}</span><span class="kgo">${d?html`${svg(I.plus)}${txt('konto.topShort')}`:state.konto?.error==='login'?txt('konto.signInShort'):txt('konto.open')}</span></a>`};
addEventListener('visibilitychange',()=>{if(!document.hidden&&iskOn()&&state.konto?.error==='login')loadKonto(false)});

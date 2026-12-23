// The menus of the canteens: the tile on the overview and the upper part of the page Menza. They come from the public site of the canteens, no sign-in needed.
import { html } from '../html.js';
import { I } from '../icons.js';
import { asleep, isSoup, parts, plate, tint, toppings } from '../plates.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { closed, dm, left, now, rel, stamp } from '../time.js';
import { card, link, snack, svg } from '../ui.js';
import { is } from '../../core/data.js';
import { codeOf } from '../../core/errors.js';
import { dlong, dshort, txt } from '../../core/i18n.js';
import { MENU_PAGE, SKM } from '../../core/net.js';
export const MENU_PERM={origins:[SKM+'/*']},MENU_ON='betteris-menza',MENU_SAVED='betteris-menza-menu',MENU_PLACE='betteris-menza-place',MENU_ALG='betteris-menza-alg',MENU_KEYS=[MENU_ON,MENU_SAVED,MENU_PLACE,MENU_ALG];
const FORK='M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7';
export const menuOn=()=>localStorage.getItem(MENU_ON)==='on';
const saved=()=>{try{const m=JSON.parse(localStorage.getItem(MENU_SAVED));return m?.v===2&&Array.isArray(m.places)&&m.places.length?m:null}catch{return null}};
const myAllergens=()=>{try{const a=JSON.parse(localStorage.getItem(MENU_ALG));return Array.isArray(a)?a:[]}catch{return[]}};
// read at most once in three hours, and after a failure not sooner than in ten minutes; the last menu stays
let running=null,failed='',tried=0;
export function loadMenu(force=false){if(!menuOn()||running)return running;const m=saved();
if(!force&&(m&&Date.now()-m.at<3*36e5&&new Date(m.at).toDateString()===new Date().toDateString()||Date.now()-tried<6e5))return null;
tried=Date.now();running=(async()=>{try{const places=await is.loadMenus();if(menuOn())localStorage.setItem(MENU_SAVED,JSON.stringify({v:2,at:Date.now(),places}));failed=''}catch(e){failed=codeOf(e)==='page'?'page':'net'}finally{running=null}render()})();if(force)render();return running}
export async function menuStart(){if(!menuOn())return;if(window.chrome?.permissions&&!await chrome.permissions.contains(MENU_PERM)){localStorage.removeItem(MENU_ON);return render()}loadMenu()}
addEventListener('visibilitychange',()=>{if(!document.hidden)loadMenu()});

const at=iso=>new Date(iso+'T12:00'),isoOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const placeOf=m=>m.places.find(p=>p.id===localStorage.getItem(MENU_PLACE))||m.places.find(p=>p.id==='vydejna-x')||m.places[0];
const shutOn=(p,iso)=>!!p.closed&&iso>=p.closed.from&&iso<=p.closed.to;
const hoursOn=(p,iso)=>{const d=at(iso).getDay();return p.hours.find(h=>h.days==='Pá'?d===5:h.days==='Po-Čt'?d>0&&d<5:d>0&&d<6)};
const over=(p,iso)=>{const h=hoursOn(p,iso);if(iso!==isoOf(now)||!h)return false;const [a,b]=h.to.split(':').map(Number);return now.getHours()*60+now.getMinutes()>=a*60+b};
// the days from today on; a place that offers the same every day gets its next working days made up from it
export function daysOf(p){const today=isoOf(now),dated=p.days.filter(d=>d.iso);
const list=dated.length?dated:p.days.length?Array.from({length:7},(_,i)=>isoOf(new Date(now.getFullYear(),now.getMonth(),now.getDate()+i))).filter(iso=>hoursOn(p,iso)).map(iso=>({...p.days[0],iso})):[];
return list.filter(d=>d.iso>=today).map(d=>shutOn(p,d.iso)?{...d,dishes:[],shut:true}:{...d,dishes:pizzas(d.dishes)})}
// what a hungry student wants to see: the first day with food that is not over yet
export const nextDay=p=>daysOf(p).find(d=>d.dishes.length&&!over(p,d.iso))||null;
const dayName=(iso,name=dlong)=>{const d=at(iso),n=left(d);return n<2?rel(n):name((d.getDay()+6)%7)+' '+dm(d)},big=s=>s.replace(/^./,c=>c.toUpperCase());
// "Výdejna KA - Kolej Akademie": the first half is enough on a button; a sentence shouted in capitals is said calmly
const short=p=>p.name.split(' - ')[0],calmly=s=>s===s.toUpperCase()?big(s.toLowerCase()).replace(/ x$/,' X'):s;
// Why there is nothing to eat, and what is more useful, when there will be: the first working day of the canteen after the last closed one.
const isShut=(p,d)=>{const today=isoOf(now);return !!p.closed&&(d?!!d.shut:p.closed.to>=today&&p.closed.from<=today)};
function opens(p){const d=at(p.closed.to);for(let i=0;i<14;i++){d.setDate(d.getDate()+1);const h=hoursOn(p,isoOf(d));if(h&&!closed(d))return{d:new Date(d),h}}return null}
const nothing=(p,d)=>{const shut=isShut(p,d),next=shut&&opens(p),waiting=!shut&&!d?.note;
const [large,under]=shut?next?[txt('menza.again',{date:dm(next.d)}),dlong((next.d.getDay()+6)%7)+' '+txt('menza.from',{time:next.h.from})+' · '+rel(left(next.d))]:[txt('menza.closedTill',{date:dm(at(p.closed.to))}),'']:waiting?[txt('menza.none'),txt('menza.noneText')]:[calmly(d.note),''];
return html`<div class="nofood">${asleep(waiting)}<div><div class="when2">${large}</div>${under?html`<div class="s">${under}</div>`:''}</div></div>`};
const crowns=n=>n===null?'':html`<b class="kamt">${n.toLocaleString('cs-CZ',{maximumFractionDigits:2,minimumFractionDigits:n%1?2:0})} Kč</b>`;
const warned=d=>d.allergens.filter(a=>myAllergens().includes(a));
// allergens are said only to those who marked their own; for the others they would be in the way
const allergy=d=>{const bad=warned(d);return bad.length?html`<div class="s al">${svg(I.warn)}${txt('menza.contains')} ${bad.map(a=>txt('alg.'+a)).join(', ')}</div>`:myAllergens().length&&!d.allergens.length?html`<div class="s">${txt('menza.unknown')}</div>`:''};
// a dish as a card with its plate; the full name from the menu is in the title
const dish=d=>{const x=d.title?{title:d.title,side:d.side,grams:''}:parts(d.name);return html`<article class="dish" style="--d:${tint(d)}" title="${d.name}"><div class="pic">${plate(d)}${crowns(d.price)}</div><div class="t">${x.title}</div>${x.side||x.grams?html`<div class="s">${[x.side,x.grams].filter(Boolean).join(' · ')}</div>`:''}${d.free!==undefined?html`<div class="s">${txt('menza.free')} ${d.free===null?'':d.free.toLocaleString('cs-CZ')+' Kč'}</div>`:''}${allergy(d)}</article>`};
const small=d=>{const x=parts(d.name);return html`<div class="soup" title="${d.name}">${plate(d)}<div class="grow"><div class="t">${isSoup(d)?d.name:x.title}</div>${!isSoup(d)&&x.grams?html`<div class="s">${x.grams}</div>`:''}${allergy(d)}</div>${crowns(d.price)}</div>`};
// a pizza is offered twice, the second time without gluten ("BZL"): one card with both prices, and under the name what is on it
const pizzas=list=>{const bare=d=>d.name.replace(/^(pizza|bzl)\s+/i,''),isFree=d=>/^bzl\b/i.test(d.name);
return list.flatMap(d=>{if(!/pizza/i.test(d.kind))return[d];const twin=list.find(x=>x!==d&&/pizza/i.test(x.kind)&&bare(x)===bare(d)&&isFree(x)!==isFree(d));if(isFree(d)&&twin)return[];
return[{...d,title:big(bare(d).toLowerCase()),side:toppings(d).map(k=>txt('top.'+k)).join(', '),free:twin?twin.price:isFree(d)?d.price:undefined}]})};
const titleOf=d=>d.title||parts(d.name).title;
const isSide=d=>/příloh/i.test(d.kind),isMain=d=>!isSide(d)&&!isSoup(d);

// the tile on the overview
export function lunchTile(){if(localStorage.getItem(MENU_ON)==='off')return '';
if(!menuOn())return card(txt('menza.askTitle'),html`<div class="kbody"><div class="s">${txt('menza.askText')}</div><div class="kopts"><button class="btn" data-menuon="1">${txt('menza.on')}</button><button class="btn text" data-menuoff="1">${txt('menza.no')}</button></div></div>`);
const m=saved(),all=html`<a href="#konto">${txt('menza.whole')}</a>`;
if(!m)return card(txt('menza.lunch'),failed?html`<div class="empty">${txt('menza.fail')}</div>`:html`<div class="empty wait" role="status"><span class="ring"></span>${txt('menza.loading')}</div>`,all);
const p=placeOf(m),d=nextDay(p);
if(!d)return card(txt('menza.lunch'),html`<p class="s lunchat">${short(p)}</p>${nothing(p,daysOf(p)[0])}`,all);
const main=d.dishes.filter(isMain),list=main.length?main:d.dishes,soup=d.dishes.find(isSoup),h=hoursOn(p,d.iso);
return card(txt('menza.lunchOn',{day:dayName(d.iso)}),html`<p class="s lunchat">${short(p)}${h?' · '+h.from+'–'+h.to:''}</p><a class="plates" href="#konto">${list.slice(0,4).map(x=>html`<div class="bite" style="--d:${tint(x)}" title="${x.name}">${plate(x)}<div class="t">${titleOf(x)}</div>${warned(x).length?allergy(x):''}${crowns(x.price)}</div>`)}</a>${soup?small(soup):''}`,all)}

// the upper part of the page Menza
let settings=false; // are the allergens and the switch open?
export function menuSection(){
if(!menuOn())return html`<div class="col menza">${card(txt('menza.title'),html`<div class="row"><div class="grow"><div class="s">${txt('menza.askText')}</div></div><button class="btn" data-menuon="1">${txt('menza.on')}</button></div>`)}</div>`;
const m=saved();if(!running)loadMenu();
const again=html`<button class="icon${running?' spin':''}" data-menusync="1" title="${txt('menza.refresh')}${m?' · '+stamp(m.at):''}" aria-label="${txt('menza.refresh')}" ?disabled=${!!running}>${svg(I.sync)}</button>`,source=link(MENU_PAGE,html`${txt('menza.source')}${svg(I.out)}`,'btn text');
if(!m)return html`<div class="col menza">${card(txt('menza.title'),running||!failed?html`<div class="empty wait" role="status"><span class="ring"></span>${txt('menza.loading')}</div>`:html`<div class="empty">${txt(failed==='page'?'menza.changed':'menza.fail')}</div><div class="kbody"><div class="kopts">${source}</div></div>`,again)}</div>`;
const p=placeOf(m),days=daysOf(p),next=nextDay(p),d=days.find(x=>x.iso===state.menuDay)||days.find(x=>x.iso===next?.iso)||days[0],kinds=[...new Set(d?.dishes.filter(isMain).map(x=>x.kind)||[])],mine=myAllergens(),h=d&&hoursOn(p,d.iso);
// one row to pick from, the days; the canteen changes seldom, so it is the heading, with a list behind it. Days without food are left out, except today.
const shown=days.filter(x=>x.dishes.length||x.iso===isoOf(now)||x===d);
return html`<div class="col menza"><section class="card"><div class="ch"><div class="grow"><h2 class="canteen"><span aria-hidden="true">${short(p)}</span><select data-menuplace aria-label="${txt('menza.place')}">${m.places.map(x=>html`<option value="${x.id}" ?selected=${x.id===p.id}>${x.name.replace(' - ',' – ')}</option>`)}</select>${svg('m6 9 6 6 6-6')}</h2><div class="s">${[shown.length===1&&d.dishes.length?big(dayName(d.iso)):'',p.name.split(' - ').slice(1).join(' - '),p.address.replace(/, Brno$/,''),h&&!isShut(p,d)?h.from+'–'+h.to:''].filter(Boolean).join(' · ')}</div>${failed?html`<div class="s">${txt(failed==='page'?'menza.changed':'menza.old')} ${stamp(m.at)}</div>`:''}</div>${again}</div>
${shown.length>1?html`<div class="kbody"><div class="chips days" role="group" aria-label="${txt('menza.day')}">${shown.map(x=>html`<button class="chip" data-menuday="${x.iso}" aria-pressed="${x===d}">${big(dayName(x.iso,dshort))}</button>`)}</div></div>`:''}
${d?.dishes.length?html`${d.dishes.some(isSoup)?html`<div class="soups">${d.dishes.filter(isSoup).map(small)}</div>`:''}${kinds.map(k=>html`${kinds.length>1?html`<h3 class="mealkind">${calmly(k)}</h3>`:''}<div class="feast">${d.dishes.filter(x=>x.kind===k&&isMain(x)).map(dish)}</div>`)}${d.dishes.some(isSide)?html`<h3 class="mealkind">${txt('menza.sides')}</h3><div class="soups">${d.dishes.filter(isSide).map(small)}</div>`:''}`:nothing(p,d)}
<div class="mfooter"><span class="s">${d?.dishes.length?[txt('menza.drawn'),d.dishes.every(x=>x.price===null)?txt('menza.noPrice'):''].filter(Boolean).join(' · '):''}</span>${source}<button class="btn text" data-menuset="1" aria-expanded="${settings}">${txt('menza.settings')}</button></div>
${settings?html`<div class="kbody algs"><div class="t">${txt('menza.algs')}</div><div class="s">${txt('menza.algNote')}</div><div class="wraps">${Array.from({length:14},(_,i)=>i+1).map(a=>html`<button class="chip" data-menualg="${a}" aria-pressed="${mine.includes(a)}">${txt('alg.'+a)}</button>`)}</div><div class="kopts"><button class="btn text" data-menuoff="1">${txt('menza.off')}</button></div></div>`:''}</section></div>`}
addEventListener('click',async e=>{const b=e.target.closest('[data-menuon],[data-menuoff],[data-menusync],[data-menuday],[data-menualg],[data-menuset]');if(!b)return;const v=b.dataset;
if(v.menuon){let ok=true;try{if(window.chrome?.permissions)ok=await chrome.permissions.request(MENU_PERM)}catch{ok=false}
if(!ok)return snack(txt('konto.denied'));localStorage.setItem(MENU_ON,'on');failed='';return loadMenu(true)}
if(v.menuoff){settings=false;localStorage.setItem(MENU_ON,'off');localStorage.removeItem(MENU_SAVED);try{await window.chrome?.permissions?.remove(MENU_PERM)}catch{}snack(txt('menza.isOff'));return render()}
if(v.menusync)return loadMenu(true);
if(v.menuset){settings=!settings;return render()}
if(v.menuday){state.menuDay=v.menuday;return render()}
const a=+v.menualg,mine=myAllergens();localStorage.setItem(MENU_ALG,JSON.stringify(mine.includes(a)?mine.filter(x=>x!==a):[...mine,a].sort((x,y)=>x-y)));render()});
// a browser shows the focus of a list after a click as well; here only the keyboard needs it
addEventListener('pointerdown',e=>e.target.closest('.canteen')?.classList.add('byhand'));
addEventListener('keydown',()=>document.querySelector('.canteen.byhand')?.classList.remove('byhand'));
addEventListener('change',e=>{if(!e.target.matches('[data-menuplace]'))return;localStorage.setItem(MENU_PLACE,e.target.value);render()});

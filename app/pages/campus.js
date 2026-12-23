// Page: the campus. The drawing itself is in app/campus.js.
import { html } from '../html.js';
import { I } from '../icons.js';
import { lessonAhead } from '../lesson.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { dm, hm, now } from '../time.js';
import { head, svg } from '../ui.js';
import { views } from '../views.js';
import { campusBuilding, campusSvg, qFloor, qStack, qSvg } from '../campus.js';
import { dshort, txt } from '../../core/i18n.js';
// The campus with the building of whatever comes first lit up: the lesson that is on or next, or a date signed up for.
function campusNext(){const x=lessonAhead(),t=state.terms.find(t=>campusBuilding(t.w)&&t.d>now),list=[];
if(x){const [h,s,,room,from,len]=x.e,at=new Date(x.date.getTime()+h*36e5);if(campusBuilding(room))list.push({at,room,s,when:(x.i?dshort((x.date.getDay()+6)%7)+' ':'')+from})}
if(t)list.push({at:t.d,room:t.w,s:t.s,when:(t.d.toDateString()===now.toDateString()?'':dm(t.d)+' ')+hm(t.d)});
return list.sort((a,b)=>a.at-b.at)[0]}
// floors with halls; the cellars and the top floor of offices are offered only when the room looked for is there
export const floorsShown=(own,floor)=>['-2','-1','0','1','2','3','4','5'].filter(f=>/^[0-4]$/.test(f)||f===own||f===floor);
function campusCard(){const n=campusNext(),own=qFloor(n?.room),view=state.campusView||(own!==null?'q':'all'),floor=state.campusFloor??own??'0';
const pick=(v,text)=>html`<button data-camp="${v}" aria-pressed="${view===v}">${view===v?svg(I.check):''}${text}</button>`,floorName=f=>txt('camp.floor')+' '+f;
return html`<section class="card camp"><div class="camphead">${n?html`<b class="where">${n.room}</b><div class="grow"><h2>${state.names[n.s]}</h2><div class="s">${n.when}${own!==null?txt('week.sep')+floorName(own):''}</div></div>`:''}<div class="seg" role="group" aria-label="${txt('home.campus')}">${pick('all',txt('camp.all'))}${pick('q',txt('camp.q'))}</div></div>
<div class="stage${view==='q'?' qview':''}">${view==='q'?html`${qStack(floorsShown(own,floor),floor,own,n?.room,txt('camp.floor'))}${qSvg(floor,n?.room,floorName(floor),txt('camp.q')+txt('week.sep')+floorName(floor))}`:campusSvg(n&&{letter:campusBuilding(n.room),line:n.room+' · '+n.when,sub:state.names[n.s]})}</div></section>`}
document.addEventListener('click',e=>{const el=e.target.closest('.card.camp [data-camp],.card.camp [data-floor],.card.camp .bld[data-q]');if(!el)return;
if(el.dataset.floor)state.campusFloor=el.dataset.floor;else state.campusView=el.dataset.camp||'q';
render()});
document.addEventListener('keydown',e=>{const el=(e.key==='Enter'||e.key===' ')&&e.target.closest('.qs [data-floor]');if(!el)return;e.preventDefault();el.dispatchEvent(new MouseEvent('click',{bubbles:true}))});
views.kampus=()=>html`${head(txt('home.campus'),'')}${campusCard()}`;

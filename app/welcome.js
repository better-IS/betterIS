// The welcome at the first opening.
import { html, part, put } from './html.js';
import { sheet } from './details.js';
import { I, blob } from './icons.js';
import { calm, svg } from './ui.js';
import { txt } from '../core/i18n.js';
// shown once, at the first opening of the installed extension
export const WELCOMED='betteris-welcome-4';
const HI={start:1900,beat:8000};// when the greeting makes room for the text, and how often the hand waves again
export function welcome(){const body=sheet(txt('welcome.title'),txt('welcome.sub')),dlg=body.closest('dialog');
const shapes=[[21,3,4],[21.5,1.6,8],[21,2.2,6],[21.5,1.3,12]];
put([[I.home,'all'],['M21 21l-4.34-4.34M3 11a8 8 0 1 0 16 0a8 8 0 1 0 -16 0','find'],['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z','own'],['M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7 11V7a5 5 0 0 1 10 0v4','safe']]
.map(([icon,k],n)=>html`<div class="hello"><span><svg class="shape" viewBox="0 0 48 48" aria-hidden="true"><path d="${blob(...shapes[n],24)}"/></svg>${svg(icon)}</span><div><div class="t">${txt('welcome.'+k)}</div><p class="s">${txt('welcome.'+k+'Text')}</p></div></div>`),body);
dlg.classList.add('hi');
const faces=[blob(80,11,4),blob(88,5,12),blob(83,8,6),blob(86,6,8)],finger=(x,y,turn,len,n)=>part`<g transform="translate(${x} ${y}) rotate(${turn})"><path class="finger" style="--n:${n}" d="M0 0V${-len}"/></g>`;
// the arm leans out of the big shape and is cut by its edge; the fingers slide out of the palm
put(html`<div class="hiwash" aria-hidden="true"><svg viewBox="0 0 200 200"><path d="${blob(80,11,4)}"/></svg><svg viewBox="0 0 200 200"><path d="${blob(84,8,8)}"/></svg></div>
<div class="hiart" aria-hidden="true"><svg viewBox="0 0 200 200"><clipPath id="hiclip"><path class="face" d="${faces[1]}"/></clipPath><path class="face" d="${faces[1]}"/>
<g clip-path="url(#hiclip)"><g class="arm"><g class="palm"><path class="wrist" d="M100 130V178"/>${finger(84,106,-19,41,1)}${finger(95,102,-6,49,2)}${finger(107,102,7,46,3)}${finger(118,107,20,35,4)}${finger(91,132,-56,37,0)}
<path class="flesh" d="M76 106Q76 97 85 97H117Q126 97 126 106V122C126 138 117 148 104 148H99C85 148 76 137 76 124Z"/><path class="crease" d="M89 114C99 113 106 120 106 133"/></g><path class="sleeve" d="M82 172H118V260H82Z"/></g></g></svg></div>
<div class="hiword" aria-hidden="true">${[...txt('welcome.hi')].map((c,n)=>html`<b style="--n:${n}">${c}</b>`)}</div>`,dlg,{renderBefore:dlg.firstChild});
const go=dlg.querySelector('[data-no]'),art=dlg.querySelector('.hiart');go.textContent=txt('welcome.go');go.classList.remove('tonal');
dlg.addEventListener('close',()=>{localStorage.setItem(WELCOMED,'1');farewell(dlg)});
// the dialog itself has the focus, so Enter works without a detour to the button
dlg.addEventListener('keydown',e=>{if(e.key==='Tab')hurry();else if(e.key==='Enter'&&e.target===dlg&&!e.repeat&&!hurry())dlg.close()});
dlg.addEventListener('pointerdown',()=>hurry());
if(calm())return;
dlg.focus();
// where things start: the hand in the middle of the empty sheet, the shapes of the rows inside the hand
const mid=art.offsetTop+art.offsetHeight/2;dlg.style.setProperty('--drop',Math.max(0,dlg.clientHeight*.44-mid)+'px');
[...body.children].forEach((row,n)=>{const s=row.firstChild;row.style.setProperty('--n',n);row.style.setProperty('--dx',dlg.clientWidth/2-s.offsetLeft-s.offsetWidth/2+'px');row.style.setProperty('--dy',mid-s.offsetTop-s.offsetHeight/2+'px')});
// with every greeting the big shape snaps into the next one and then rests
const spring='cubic-bezier(.3,1.7,.4,1)',frames=[];
for(let k=0;k<=faces.length;k++){const f={d:`path("${faces[k%faces.length]}")`,transform:`rotate(${k*90}deg)`};if(k)frames.push({...f,offset:(k-1+.2)/faces.length});if(k<faces.length)frames.push({...f,offset:k/faces.length,easing:spring})}
frames.push({...frames.at(-1),offset:1});
dlg.querySelectorAll('.face').forEach(p=>p.animate(frames,{duration:HI.beat*faces.length,delay:800,iterations:Infinity,fill:'backwards'}));
// a click, Tab or Enter during the greeting goes straight to the text
const clock=art.getAnimations()[0];
function hurry(){const left=clock?HI.start-clock.currentTime:0;if(!(left>0))return false;for(const a of dlg.getAnimations({subtree:true}))a.currentTime+=left;return true}}
// the page opens through a growing shape: a copy of the closed dialog and its shade stay for a moment and the shape cuts a hole in them
function farewell(dlg){if(calm()||document.hidden)return;
const over=document.createElement('div');over.className='hibye';over.setAttribute('aria-hidden','true');over.inert=true;
put(html`<div class="shade"><div class="sheet hi"></div></div><svg><path fill-rule="evenodd" d="M0 0"/></svg>`,over);
const copy=over.querySelector('.hi');copy.append(...dlg.childNodes);document.body.append(over);
const w=innerWidth,h=innerHeight,b=copy.querySelector('.hiart').getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2,r0=b.width*.44,far=Math.hypot(Math.max(x,w-x),Math.max(y,h-y))*1.12;
const ring=(r,turn)=>blob(r,r*.05,12,x,y,turn),box=`M0 0H${w}V${h}H0Z`,time={duration:900,easing:'cubic-bezier(.5,0,.25,1)',fill:'both'};
over.querySelector('.shade').animate([{clipPath:`path(evenodd,"${box}${ring(0,0)}")`},{clipPath:`path(evenodd,"${box}${ring(0,.2)}")`,offset:.22},{clipPath:`path(evenodd,"${box}${ring(far,1.2)}")`}],time);
over.querySelector(':scope>svg path').animate([{d:`path("${ring(r0,0)}${ring(0,0)}")`},{d:`path("${ring(r0*1.45,.2)}${ring(0,.2)}")`,offset:.22},{d:`path("${ring(far*1.6,1.2)}${ring(far,1.2)}")`}],time);
over.querySelector(':scope>svg').animate({opacity:[0,1]},120);// the hand does not blink out
setTimeout(()=>over.remove(),time.duration)}

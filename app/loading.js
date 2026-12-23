// What is seen while IS is being read.
import { html, part } from './html.js';
import { state } from './state.js';
import { $, calm } from './ui.js';
import { txt } from '../core/i18n.js';
const STEPS=['study','subjects','terms','files'];
// Material 3 Expressive loading indicator: one shape morphing through several
const shape=(k,a)=>'M'+Array.from({length:120},(_,i)=>{const t=i/120*2*Math.PI,r=38+a*Math.cos(k*t);return (50+r*Math.cos(t)).toFixed(2)+' '+(50+r*Math.sin(t)).toFixed(2)}).join('L')+'Z';
const SHAPES=[shape(12,3),shape(9,5),shape(5,6),shape(2,9),shape(4,7),shape(8,4),shape(12,3)];
export const loader=()=>html`<div class="loading" role="status"><div class="morph"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${SHAPES[0]}">${calm()?'':part`<animate attributeName="d" dur="3.9s" repeatCount="indefinite" calcMode="spline" keySplines="${Array(6).fill('.3 0 .2 1').join(';')}" values="${SHAPES.join(';')}"/>`}</path></svg></div><h2 id="lstep"></h2><p id="lsub"></p><div class="wave"><i id="lbar"><svg aria-hidden="true"><path/></svg></i></div></div>`;
export function bar(){const i=Math.max(0,STEPS.indexOf(state.step));
const l=$('#lstep');if(l){l.textContent=txt('step.'+state.step);$('#lsub').textContent=state.count?txt('load.filesFound')+state.count:txt('load.stepOf')+(i+1)+txt('load.stepOf2')+STEPS.length;$('#lbar').style.width=Math.min(96,12+i*25+(i===3?state.count/4:0))+'%';if(!waving)wave()}
// the wave is drawn point by point, so it keeps its round ends while it flows and grows
var waving;// var: the loader can be drawn before this line is reached
function wave(){const bar=$('#lbar');if(!bar){waving=0;return}const w=bar.clientWidth,t=calm()?0:performance.now()/1000*32;let d='';for(let x=2;x<=w-2;x+=2)d+=(d?'L':'M')+x+' '+(7+3*Math.sin((x-t)*Math.PI/16)).toFixed(2);bar.firstElementChild.firstElementChild.setAttribute('d',d);waving=calm()?0:requestAnimationFrame(wave)}
document.body.classList.toggle('busy',state.busy);paint()}
// what the reload buttons show while loading
export function paint(){const label=state.busy?txt('step.'+state.step)+(state.count?txt('week.sep')+state.count:'')+'…':txt('sync.title');
const b=$('#sync');b.classList.remove('spin');b.disabled=state.busy;b.title=label;b.setAttribute('aria-label',label);
for(const t of document.querySelectorAll('#st,.mfoot .st'))t.textContent=state.busy&&!state.data?label:state.data?state.status:'';
// with saved data on screen the big loader is not shown, so a small pill says that IS is being read
let w=$('.working');if(state.busy&&state.data){if(!w){w=document.body.appendChild(document.createElement('div'));w.className='working';w.setAttribute('role','status');w.innerHTML='<span class="ring"></span><span class="wt"></span>'}w.lastChild.textContent=label}else w?.remove()}

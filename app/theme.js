// Light and dark, and the ripple under a press.
import { $ } from './ui.js';
export const root=document.documentElement;
$('#theme').onclick=()=>localStorage.setItem('betteris-theme',root.dataset.theme=root.dataset.theme==='dark'?'light':'dark');
document.addEventListener('pointerdown',e=>{const el=e.target.closest('.row,.nav,.btn,.chip,.icon,.sub,.ev');if(!el)return;const r=el.getBoundingClientRect(),d=2*Math.max(r.width,r.height),w=document.createElement('span');w.className='rip';w.style.cssText=`width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;el.append(w);setTimeout(()=>w.remove(),550)});

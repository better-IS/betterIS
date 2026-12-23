// The board of tiles on the overview: their places and their order.
import { render } from './render.js';
import { state } from './state.js';
import { $, calm } from './ui.js';
import { txt } from '../core/i18n.js';
// the home page is a board of tiles the student can reorder; the order stays in this browser
const ORDER='betteris-board';
export const savedOrder=()=>{try{const o=JSON.parse(localStorage.getItem(ORDER));return Array.isArray(o)?o:[]}catch{return[]}};
const tilesNow=()=>[...document.querySelectorAll('.board .w')];
// The tiles fit together like stones in a wall. Each of them has a width it likes and others it can do with; out of all the ways to lay them
// in the order the student gave them, the one without big empty places in the middle wins.
// A tile keeps its own height: nothing is pulled apart to fill a place, only a list may show a few more rows. Small differences and an uneven end are all right.
const GAP=16,WIDTHS={2:[2,3,4],3:[3,2,4,6],4:[4,3,6],6:[6,4]},OWN={next:[4,6],lunch:[2,3],points:[2,3,4]},PLACES={2:[0,2,4],3:[0,3],4:[0,2],6:[0]};
const DEAR=9e3; // the price of a width the tile does not like, as empty space
const FEW=12; // so many pixels a tile may grow to end in line with its neighbour: nobody sees them
// `tiles`: [{like, may:[widths], high:{width: height}, spare:{count, high:{width: height of a row}}}] → [{x, n, y, h}], the unit of x and n is a sixth of the board
// `keep`: how they are laid now, [{x, n}]; it stays unless another way is clearly better, so that a line of text more does not turn the board over
export function wall(tiles,wide=1000,keep=null){const unit=wide/6;let ways=[{top:Array(6).fill(0),cost:0,put:[],y:0}];
for(const t of tiles){const next=[];
for(const w of ways)for(const n of t.may)for(const x of PLACES[n]){const cols=w.top.slice(x,x+n),y=Math.max(...cols),h=t.high[n],lost=cols.reduce((a,c)=>a+(y-c)*(1+(y-c)/90),0)*unit,top=[...w.top];top.fill(y+h+GAP,x,x+n);
// a later tile should not stand much higher than the one before it, or the order would not be the student's
next.push({top,put:[...w.put,{x,n,y,h}],y:Math.max(w.y,y),cost:w.cost+lost+Math.abs(n-t.like)*DEAR+Math.max(0,w.y-y)*unit*.6+(y===w.put.at(-1)?.y&&x<w.put.at(-1).x?4e4:0)})}
const rough=w=>w.cost+w.top.reduce((a,c)=>a+Math.max(...w.top)-c,0)*unit*.35;ways=next.map(w=>[rough(w),w]).sort((a,b)=>a[0]-b[0]).slice(0,160).map(x=>x[1])}
const judge=put=>{const f=level(put,tiles);return{put:f.put,bad:f.price*unit+f.end*unit*1.5+put.reduce((a,p,i)=>a+Math.max(0,...put.slice(0,i).map(q=>q.y-p.y)),0)*unit*.3+put.reduce((a,p,i)=>a+Math.abs(p.n-tiles[i].like)*DEAR*.75,0)}};
let best=null;for(const w of ways){const q=judge(w.put);if(!best||q.bad<best.bad)best=q}
if(keep?.length===tiles.length&&tiles.every((t,i)=>t.high[keep[i].n]!==undefined)){const top=Array(6).fill(0),now=judge(tiles.map((t,i)=>{const{x,n}=keep[i],y=Math.max(...top.slice(x,x+n)),h=t.high[n];top.fill(y+h+GAP,x,x+n);return{x,n,y,h}}));if(now.bad<best.bad*1.08+unit*200)return now.put}
return best.put}
// a list shows more rows when there is room under it; a hole costs the more the bigger it is, an uneven end of the board next to nothing
function level(raw,tiles){const over=(a,b)=>a.x<b.x+b.n&&b.x<a.x+a.n,put=raw.map(p=>({...p}));
const end=Math.max(...put.map(p=>p.y+p.h+GAP));let price=0;
const out=put.map(p=>{const low=Math.min(end,...put.filter(q=>q.y>p.y&&over(p,q)).map(q=>q.y)),t=tiles[put.indexOf(p)],row=t.spare?.high[p.n]||0,rows=row&&low<end?Math.min(t.spare.count,Math.floor((low-GAP-p.y-p.h)/row)):0,rest=low-GAP-p.y-p.h-rows*row,more=rest<=FEW?rest:0;price+=rows*row*p.n*.2;return{...p,h:p.h+rows*row+more}});
for(let c=0;c<6;c++){let y=0;for(const p of out.filter(p=>c>=p.x&&c<p.x+p.n).sort((a,b)=>a.y-b.y)){price+=(p.y-y)**2/20;y=p.y+p.h+GAP}price+=(end-y)*.6}
return{put:out,price,end}}

const moving=new Map();let last={wide:0,at:new Map(),ids:'',put:null}; // where the tiles stood, to go on from there
const seenAt=(w,box)=>{const r=w.getBoundingClientRect();return{x:r.left-box.left,y:r.top-box.top,w:r.width,h:r.height}};
export function pack(){const all=tilesNow(),board=all[0]?.parentElement,one=matchMedia('(max-width:1100px)').matches;
if(!all.length)return;const box=board.getBoundingClientRect(),was=new Map(all.map(w=>[w,w.dataset.set&&w!==state.drag?.el?seenAt(w,box):last.at.get(w.dataset.w)]));
for(const a of moving.values())a.cancel();moving.clear();
// without their places the tiles leave a short page, its scrollbar goes and the board would be measured wider than it will be
const wide=Math.round(box.width);board.style.width=box.width+'px';
for(const w of all){w.style.cssText=w.style.transform?'transform:'+w.style.transform:'';delete w.dataset.set}
if(one){board.style.width='';for(const e of board.querySelectorAll('[data-more]'))e.hidden=true;last={wide:0,at:new Map(),ids:'',put:null};return}
const like=all.map(w=>+w.className.match(/\bw(\d)/)[1]),tight=wide/3<300, // in a narrow board the names of files would break into four lines
may=all.map((w,i)=>(OWN[w.dataset.w]||WIDTHS[like[i]]).filter(n=>n>2||!tight||w.dataset.w!=='files')),high=all.map(()=>({})),extra=all.map(w=>[...w.querySelectorAll('[data-more]')]),spare=extra.map(l=>({count:l.length,high:{}}));for(const l of extra)for(const e of l)e.hidden=true;
for(const n of [2,3,4,6]){all.forEach((w,i)=>{if(may[i].includes(n)){w.style.gridColumn='span '+n;w.style.alignSelf='start'}});all.forEach((w,i)=>{if(may[i].includes(n))high[i][n]=w.offsetHeight});
extra.forEach((l,i)=>{if(l.length&&may[i].includes(n))l[0].hidden=false});extra.forEach((l,i)=>{if(l.length&&may[i].includes(n)){spare[i].high[n]=all[i].offsetHeight-high[i][n]}});for(const l of extra)if(l.length)l[0].hidden=true}
const ids=all.map(w=>w.dataset.w).join(' '),put=wall(all.map((w,i)=>({like:like[i],may:may[i],high:high[i],spare:spare[i]})),wide,last.wide===wide&&last.ids===ids?last.put:null),unit=(wide+GAP)/6,at=new Map();
all.forEach((w,i)=>{const{x,n,y}=put[i],base=high[i][n];let h=base;w.style.alignSelf='';w.style.gridColumn=`${x+1} / span ${n}`;
// as many more rows as there is room for; then the tile ends with its neighbour, if it is only a few pixels away
for(const e of extra[i]){e.hidden=false;const row=e.offsetHeight+3;if(h+row>put[i].h+2){e.hidden=true;break}h+=row}
if(put[i].h-h<=FEW)h=Math.max(h,put[i].h);w.style.gridRow=`${Math.round(y)+1} / span ${Math.round(h)+GAP}`;w.dataset.set=1;at.set(w.dataset.w,{x:x*unit,y:Math.round(y),w:n*unit-GAP,h:Math.round(h)})});
board.style.width='';if(last.wide===wide&&!calm())for(const w of all)glide(w,was.get(w),at.get(w.dataset.w));last={wide,at,ids,put}}
// from the old place and size to the new ones; the tile in the hand changes only its size
function glide(w,a,b){const held=w===state.drag?.el;if(!a){moving.set(w,w.animate([{opacity:0},{opacity:1}],{duration:260,easing:'ease-out'}));return}
const same=Math.abs(a.w-b.w)<1&&Math.abs(a.h-b.h)<1;if(same&&(held||Math.abs(a.x-b.x)<1&&Math.abs(a.y-b.y)<1))return;
const from=held?{}:{transform:`translate(${a.x-b.x}px,${a.y-b.y}px)`},to=held?{}:{transform:'none'};if(!same){Object.assign(from,{width:a.w+'px',height:a.h+'px'});Object.assign(to,{width:b.w+'px',height:b.h+'px'})}
w.classList.toggle('glide',!same);const m=w.animate([from,to],{duration:420,easing:'cubic-bezier(.4,0,.2,1)'});moving.set(w,m);m.onfinish=m.oncancel=()=>w.classList.remove('glide')}
addEventListener('resize',()=>{if(!state.drag)pack()});
// a scrollbar that appears makes the page narrower without a resize, and the texts of the tiles break elsewhere
let wide=0;new ResizeObserver(([e])=>{const w=Math.round(e.contentRect.width);if(w!==wide&&!state.drag){wide=w;pack()}}).observe($('#view'));
const keepOrder=()=>localStorage.setItem(ORDER,JSON.stringify(tilesNow().map(w=>w.dataset.w)));
// move a tile before or after another one; the rest makes room for it
function move(el,target){const all=tilesNow(),before=el.offsetWidth;target[all.indexOf(el)<all.indexOf(target)?'after':'before'](el);pack();
if(state.drag?.el===el&&before)state.drag.dx*=el.offsetWidth/before} // a tile that got narrower stays under the finger
const under=(px,py)=>tilesNow().find(w=>{const p=last.at.get(w.dataset.w);return w!==state.drag.el&&(p?px>=p.x&&px<=p.x+p.w&&py>=p.y&&py<=p.y+p.h:px>=w.offsetLeft&&px<=w.offsetLeft+w.offsetWidth&&py>=w.offsetTop&&py<=w.offsetTop+w.offsetHeight)});
function follow(){const{el,x,y,dx,dy}=state.drag,box=el.parentElement.getBoundingClientRect();el.style.transform=`translate(${x-dx-box.left-el.offsetLeft}px,${y-dy-box.top-el.offsetTop}px)`}
addEventListener('pointerdown',e=>{const el=state.editing&&!state.drag&&e.button===0&&e.target.closest('.board .w');if(!el)return;e.preventDefault();const r=el.getBoundingClientRect();
state.drag={el,id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top,last:null};el.classList.add('lift');follow()});
addEventListener('pointermove',e=>{if(!state.drag||e.pointerId!==state.drag.id)return;state.drag.x=e.clientX;state.drag.y=e.clientY;
const box=state.drag.el.parentElement.getBoundingClientRect(),px=e.clientX-box.left,py=e.clientY-box.top;
const over=under(px,py);
// after a move another tile lies under the finger: it has to be left first, or the two would keep changing places
if(over&&over!==state.drag.last){move(state.drag.el,over);state.drag.last=under(px,py)||null}else if(!over)state.drag.last=null;follow();
if(e.clientY>innerHeight-60)scrollBy(0,14);else if(e.clientY<90)scrollBy(0,-14)});
const drop=e=>{if(!state.drag||e.pointerId!==state.drag.id)return;const el0=state.drag.el;if(last.wide)last.at.set(el0.dataset.w,seenAt(el0,el0.parentElement.getBoundingClientRect())); // it glides home from where it was let go
state.drag.el.classList.remove('lift');state.drag.el.style.transform='';state.drag=null;keepOrder();render()};
addEventListener('pointerup',drop);
addEventListener('pointercancel',drop);
addEventListener('keydown',e=>{if(!state.editing)return;if(e.key==='Escape'){state.editing=false;return render()}
const el=e.target.closest?.('.board .w'),step={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(!el||!step)return;e.preventDefault();
const other=tilesNow()[tilesNow().indexOf(el)+step];if(!other)return;move(el,other);keepOrder();el.focus()});
addEventListener('click',e=>{const b=e.target.closest('[data-board]');if(!b)return;if(b.dataset.board==='reset')localStorage.removeItem(ORDER);else state.editing=!state.editing;render()});
const EDIT={off:'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4',on:'M20 6 9 17l-5-5'};
export function editButton(home){const b=$('#edit');b.hidden=!home||!state.data;b.setAttribute('aria-pressed',state.editing);b.title=state.editing?txt('edit.done'):txt('edit.title');b.setAttribute('aria-label',b.title);b.querySelector('path').setAttribute('d',state.editing?EDIT.on:EDIT.off)}

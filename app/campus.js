// The Černá Pole campus, traced by hand from the university's campus plan: footprints in the plan's own pixels.
// Only the layout is taken from the plan; heights are for the look. Orientation, not a survey.
import { html, nothing, part } from './html.js';
import { txt } from '../core/i18n.js';
const CAMPUS=[
// [outline, height, letters with the place of each label]
['38,352 178,262 266,420 130,498',46,{Q:[150,385]}],
['258,200 280,188 292,204 270,216',12,{}],
['262,290 345,243 392,325 310,372',38,{M:[327,305]}],
['355,222 398,198 445,280 402,305',34,{}],
['345,425 378,403 415,412 428,440 444,462 440,478 405,505 372,500 355,470',30,{X:[392,458]}],
['437,368 456,357 472,385 453,396',26,{V:[454,376]}],
['420,418 515,378 545,430 450,480',22,{P:[480,428]}],
['455,505 558,454 590,505 487,560',36,{R:[545,490]}],
['400,535 470,500 502,555 432,595 408,570',30,{O:[444,545]}],
['527,540 542,532 558,562 543,570',12,{}],['580,532 608,520 617,540 588,553',12,{}],['582,572 632,555 640,575 590,592',14,{}],
['222,592 322,540 352,606 262,660',16,{}],
['335,578 372,560 428,665 442,658 468,705 420,734 394,690 352,608',40,{D:[362,590],J:[428,696]}],
['165,580 265,522 298,582 232,622 302,740 386,690 412,730 318,786 215,716 226,696 214,676',42,{A:[246,686]}],
['447,625 492,600 567,720 522,746',28,{}],['545,615 586,596 650,705 604,722',28,{}],
['550,760 780,730 793,764 602,792 566,846 524,815 562,765',34,{C:[579,776]}],
['586,808 605,800 625,808 632,828 622,846 604,853 586,845 578,826',26,{}],
['625,856 650,846 662,875 637,884',14,{L:[643,864]}],['658,815 673,810 696,862 681,867',16,{}],['700,802 726,788 750,836 716,850',20,{}],
['757,804 832,777 845,810 770,836',22,{T:[801,806]}],
['337,870 376,848 446,955 432,963 447,990 572,944 564,925 590,915 603,962 575,972 440,1028 420,1022',40,{B:[437,1003]}],
['442,1114 492,1098 506,1130 481,1139 491,1170 462,1180',28,{E:[470,1133]}]];
export const campusBuilding=room=>{const l=/^([A-Z])\d/.exec(room||'')?.[1];return l&&CAMPUS.some(b=>b[2][l])?l:''};
export function campusSvg(hit){const P=(x,y,z=0)=>[x,Math.round((y*.62-z)*10)/10],pts=l=>l.map(p=>p.join(',')).join(' ');
const flat=(s,cls)=>part`<polygon class="${cls}" points="${pts(s.split(' ').map(p=>P(...p.split(',').map(Number))))}"/>`;
const line=(s,w,cls='road')=>part`<polyline class="${cls}" stroke-width="${w}" points="${pts(s.split(' ').map(p=>P(...p.split(',').map(Number))))}"/>`;
const g=[part`${flat('560,150 850,150 850,640 790,590 700,480 600,360','green')}${line('0,300 418,1165',44)}${line('60,330 200,170',34)}${line('200,1190 860,940',44)}${line('590,330 860,640',40)}${line('100,560 420,380',12)}${line('300,890 812,605',11)}${line('300,450 520,890',11)}${line('180,235 300,460 520,335',10)}${line('590,740 812,715 850,800 640,885',11)}${line('380,730 450,850 470,945',9)}${[[680,330],[716,372],[748,300],[760,420],[800,380],[806,470],[835,520],[700,260],[780,250],[830,330],[660,230],[825,200]].map(([x,y])=>{const [a,b]=P(x,y);return part`<ellipse class="shade" cx="${a+5}" cy="${b+2}" rx="14" ry="7"/><circle class="tree" cx="${a}" cy="${b-13}" r="13"/><circle class="leaf" cx="${a-4}" cy="${b-17}" r="7"/>`})}`];
let pin='';
for(const [outline,h,names] of [...CAMPUS].sort((a,b)=>low(a[0])-low(b[0]))){const at=outline.split(' ').map(p=>p.split(',').map(Number)),on=hit&&names[hit.letter];
const body=[part`<polygon class="shade" points="${pts(at.map(([x,y])=>P(x+14,y+8)))}"/>`];
const walls=at.map((a,i)=>[a,at[(i+1)%at.length]]).sort((a,b)=>a[0][1]+a[1][1]-b[0][1]-b[1][1]);
for(const [a,b] of walls){body.push(part`<polygon class="${b[0]-a[0]>=0===b[1]-a[1]<0?'wall':'side'}" points="${pts([P(...a),P(...b),P(...b,h),P(...a,h)])}"/>`);
for(let z=10;z<h-6;z+=11)body.push(part`<polyline class="win" points="${pts([P(...a,z),P(...b,z)])}"/>`)}
body.push(part`<polygon class="roof" points="${pts(at.map(p=>P(...p,h)))}"/>`);
for(const [letter,p] of Object.entries(names)){const [a,b]=P(...p,h);body.push(part`<text x="${a}" y="${b+9}">${letter}</text>`)}
g.push(part`<g class="bld${on?' on':''}" ?data-q=${names.Q}>${body}</g>`);
if(on){const [a,c]=P(...names[hit.letter],h),b=c-24,w=Math.max(170,hit.sub.length*11+40),x=Math.min(Math.max(a,w/2+4),846-w/2);
pin=part`<g class="pin"><circle class="pulse" cx="${a}" cy="${b}" r="7"/><line x1="${a}" y1="${b-4}" x2="${a}" y2="${b-52}"/><rect x="${x-w/2}" y="${b-112}" width="${w}" height="62" rx="31"/><text x="${x}" y="${b-84}">${hit.line}</text><text class="small" x="${x}" y="${b-63}">${hit.sub}</text></g>`}}
return html`<svg class="campus" viewBox="-24 6 908 756" role="img" aria-label="${hit?hit.line+' · '+hit.sub:''}">${g}${pin}</svg>`}
function low(s){return Math.max(...s.split(' ').map(p=>+p.split(',')[1]))}

// Building Q floor by floor, after the university's campus map app, straightened: the plan's own directions, turned so
// that Zemědělská runs along the front. Orientation, not a survey.
// A block is [name, left, right, back, front]; a name starting with "camp." is a text of the app. Three kinds:
// halls (always named), quiet (low, only what helps to find the way), offices (quiet, named when one is the room looked for).
const stack=(names,u1,u2,v1,v2)=>names.map((n,i)=>[n,u1,u2,v1+i*(v2-v1)/names.length,v1+(i+1)*(v2-v1)/names.length]);
const line=(names,u1,u2,v1,v2)=>names.map((n,i)=>[n,u1+i*(u2-u1)/names.length,u1+(i+1)*(u2-u1)/names.length,v1,v2]);
const Q_RIGHT='17,754 204,754 204,1026 104,1026 104,1060 204,1060 204,1160 -342,1160',Q_LEFT='-342,623 -212,623 -212,1027 -247,1027 -247,1060 80,1060 80,1026 17,1026';
const Q_U=Q_RIGHT+' '+Q_LEFT,Q_FRONT='-342,1060 204,1060 204,1160 -342,1160';
const halls=f=>[[f+4,20,82,757,801],[f+3,20,82,801,888],[f+2,20,82,888,975],[f+1,20,82,975,1023],...stack([5,6,7,8].map(n=>f+n),136,201,757,1023)];
const wing=[['camp.offices',-339,-287,626,985],['',-273,-215,626,1024]];
const front=[['',-232,-48,1064,1106],['',-40,76,1064,1106],['camp.offices',-339,201,1121,1157]];
// the bigger rooms at the ends of the office wings: by the stairs, at the left and at the right end of the front
const office=(a,b,c)=>[a&&[a,-339,-287,985,1024],b&&[b,-339,-270,1064,1108],c&&[c,136,201,1064,1108]].filter(Boolean);
export const Q_FLOORS={
'-2':{shape:'-342,623 204,623 204,1160 -342,1160',quiet:[['camp.garage',-337,199,630,1110]],
halls:[['Q02.21',-339,-276,1116,1157],['Q02.14',-276,-218,1116,1157],['Q02.15',-218,-101,1116,1157],['Q02.16',-101,20,1116,1157],['Q02.17',20,99,1116,1157],['Q02.18',99,201,1116,1157]]},
'-1':{shape:'-278,675 -158,675 -158,627 204,627 204,1160 -342,1160 -342,1036 -278,1036',quiet:[['camp.garage',-274,-62,808,975],['',-272,-168,740,802],['',-215,-120,980,1032],['',-20,12,808,1036],['',-262,-222,1064,1106],['',-80,110,1064,1106],['',-262,-166,1121,1157],['',-60,201,1121,1157]],
halls:[...line(['01','02','03','04','05','06'].map(n=>'Q01.'+n),-155,201,630,690),...stack(['24','39','43','48','53','58','66','70','84'].map(n=>'Q01.'+n),124,201,712,1104),
['Q01.28',-160,-96,740,802],['Q01.29',-96,18,740,802],['Q01.30',18,106,740,802],['Q01.41',18,106,808,1036],['Q01.61',-274,-215,980,1032],['Spatial Hub',-114,-28,980,1032],
['Q01.73',-339,-268,1064,1108],['Q01.91',-339,-268,1114,1157],['Q01.75',-216,-86,1064,1106],['Q01.95',-160,-66,1121,1157]]},
'0':{shape:'-342,623 -213,623 -213,656 -163,656 -163,579 204,579 204,1160 -342,1160',quiet:[['',-154,18,762,1019,0],['camp.study',109,192,775,1020],['camp.offices',-339,-287,626,985],['',-273,-215,640,745],['',-161,-48,1064,1106],...front.slice(1)],
halls:[['Q01',-158,20,583,712],['Q02',20,111,583,712],['Q03',111,200,583,712],...stack(['Q09','Q08','Q07','Q06','Q05'],-254,-168,762,979),['Q04',-254,-168,979,1060]],offices:office('Q1.51','Q1.56')},
'1':{shape:Q_U,quiet:[['',-274,-215,680,795],...front],bridge:[-212,17,898,918],
halls:[['Q112',-339,-287,626,719],['Q111',-339,-287,719,803],['Q110',-339,-287,803,894],['Q19',-339,-287,932,1024],['Q113',-274,-215,626,676],['Q17',-274,-215,804,895],['Q18',-274,-215,932,1024],
['Q13',28,70,757,825],['Q12',28,70,825,905],['Q11',28,70,923,1023],['Q14',125,192,757,846],['Q15',125,192,846,930],['Q16',125,192,930,1023]],offices:office('','Q2.32','Q2.51')},
'2':{shape:Q_U,quiet:[...wing,...front],halls:halls('Q2'),offices:office('Q3.51','Q3.57','Q3.76')},
'3':{shape:Q_U,quiet:[...wing,...front],halls:halls('Q3'),offices:office('Q4.49','Q4.55','Q4.74')},
'4':{shape:Q_RIGHT+' -342,912 -276,912 -276,1060 80,1060 80,1026 17,1026',quiet:[['camp.terrace',-336,-282,918,1024,0],...front],halls:halls('Q4'),offices:office('','Q5.16','Q5.35')},
'5':{shape:Q_FRONT,quiet:front,halls:[],offices:office('','Q6.01','Q6.19')}};
// Q08 → ground floor, Q16 → 1st, Q47 → 4th; Q2.32 → 1st; Q01.06 → 1st below ground
export function qFloor(room){let m;if((m=/^Q0([12])\.\d+/.exec(room||'')))return String(-m[1]);if((m=/^Q([1-6])\.\d+/.exec(room||'')))return String(m[1]-1);return (m=/^Q([0-4])\d{1,2}(?!\d)/.exec(room||''))?m[1]:null}
const qRoom=(floor,room)=>[...Q_FLOORS[floor].halls,...(Q_FLOORS[floor].offices||[])].find(b=>b[0]===room);

// Both drawings of Q look from the same side as the campus: Zemědělská at the lower left.
const ISO=.866,iso=(u,v,z=0)=>[(u-v+938)*ISO,(u+v-802)/2-z].map(n=>Math.round(n*10)/10),isoPts=a=>a.map(p=>iso(...p).join(',')).join(' ');
const corners=([,u1,u2,v1,v2],z)=>[[u1,v1,z],[u2,v1,z],[u2,v2,z],[u1,v2,z]];
const isoShape=(s,z)=>s.split(' ').map(p=>[...p.split(',').map(Number),z]);
function slab(shape,z,h){const top=isoShape(shape,z);return part`${top.map((a,i)=>{const b=top[(i+1)%top.length];
return part`<polygon class="${a[1]===b[1]?'wall':'side'}" points="${isoPts([a,b,[b[0],b[1],z-h],[a[0],a[1],z-h]])}"/>`})}<polygon class="roof" points="${isoPts(top)}"/>`}
// Lettering that lies on the ground, along the front (or along the side wings) of the building.
const lying=(text,u,v,z,side)=>part`<text class="lying" transform="matrix(${side?`${ISO} -.5 ${ISO} .5`:`${ISO} .5 -${ISO} .5`} ${iso(u,v,z).join(' ')})" y="7">${text}</text>`;
// What stands behind is drawn first.
function backFirst(list){const rest=[...list],out=[],behind=(a,b)=>(a[2]<=b[1]&&a[3]<b[4])||(a[4]<=b[3]&&a[1]<b[2]);
while(rest.length)out.push(...rest.splice(Math.max(0,rest.findIndex(b=>!rest.some(a=>a!==b&&behind(a,b)))),1));return out}
export function qSvg(floor,room,title,label){const f=Q_FLOORS[floor],hall=new Set(f.halls);
const block=b=>{const [name,u1,u2,v1,v2,flat]=b,on=name===room,small=name.length>4||Math.min(u2-u1,v2-v1)<52,h=on?(small?21:28):hall.has(b)?18:flat??8,g=2.5,r=['',u1+g,u2-g,v1+g,v2-g],[,a,c,d,e]=r,u=(u1+u2)/2,v=(v1+v2)/2;
const sides=h?part`<polygon class="wall" points="${isoPts([[a,e,h],[c,e,h],[c,e,0],[a,e,0]])}"/><polygon class="side" points="${isoPts([[c,e,h],[c,d,h],[c,d,0],[c,e,0]])}"/>`:'';
const own=name.startsWith('camp.'),[x,y]=iso(u,v,h);
const text=own?lying(txt(name),u,v,h,v2-v1>u2-u1):name&&(on||hall.has(b))?part`<text class=${small?'tiny':nothing} x="${x}" y="${y+(small?6:8)}">${name}</text>`:'';
return part`<g class="${on?'room on':hall.has(b)?'room':'quiet'}">${sides}<polygon class="roof" points="${isoPts(corners(r,h))}"/>${text}</g>`};
const br=f.bridge,span=br?slab(`${br[0]},${br[2]} ${br[1]},${br[2]} ${br[1]},${br[3]} ${br[0]},${br[3]}`,0,10):'';
const road=[[-330,1222],[190,1222]];
return html`<svg class="campus qb" viewBox="-560 -345 1070 690" role="img" aria-label="${label}"><text class="title" x="-545" y="-296">${title}</text>
<polyline class="road" stroke-width="40" points="${isoPts(road)}"/>${lying('Zemědělská',-70,1222,0)}
<polygon class="shade" transform="translate(16 34)" points="${isoPts(isoShape(f.shape,0))}"/><g class="base">${span}${slab(f.shape,0,16)}</g>${backFirst([...f.quiet,...f.halls,...(f.offices||[])]).map(block)}</svg>`}
// The floors as layers of one building: the chooser. The chosen one is coloured,
// and the room looked for is marked in its layer whichever floor is open.
export function qStack(floors,cur,own,room,label){const list=[...floors].sort((a,b)=>a-b),gap=230,all=(list.length-1)*gap; // evenly spaced; choosing a floor moves nothing
const g=list.map((f,i)=>{const y=all-i*gap,spot=f===own&&qRoom(f,room);
return part`<g class="layer${f===cur?' on':''}" data-floor="${f}" role="button" tabindex="0" aria-pressed="${f===cur}" aria-label="${label} ${f}" transform="translate(0 ${y})">${slab(Q_FLOORS[f].shape,0,30)}${spot?part`<polygon class="spot" points="${isoPts(corners(spot,0))}"/>`:''}<circle cx="-590" cy="8" r="52"/><text x="-590" y="27">${f}</text></g>`});
return html`<svg class="campus qs" viewBox="-650 -300 1160 ${all+630}" role="group" aria-label="${label}">${g}</svg>`}

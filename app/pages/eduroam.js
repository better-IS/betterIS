// Page: the eduroam guide.
import { html, rich } from '../html.js';
import { I } from '../icons.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { day0, dm } from '../time.js';
import { $, AUTH, head, link, note, snack, svg } from '../ui.js';
import { views } from '../views.js';
import { is } from '../../core/data.js';
import { isLogin } from '../../core/errors.js';
import { plu, txt } from '../../core/i18n.js';
const CERT=AUTH+'wifi/certifikat.pl?lang=cz',GUIDES='https://eduroam.mendelu.cz/25350-navody-k-instalaci';
let os=/Mac/.test(navigator.userAgent)&&!/iPhone|iPad/.test(navigator.userAgent)?'mac':/Windows/.test(navigator.userAgent)?'win':'other',cert=null;
const get=(what,text)=>link(AUTH+'wifi/certifikat.pl?get='+what+';lang=cz',html`${svg(I.down)}${text}`,'btn tonal');
const copy=()=>html`<button class="btn tonal" data-copypw="1">${txt('eduroam.copy')}</button>`;
// eduroam guide for new students; the steps follow eduroam.mendelu.cz
const GUIDE={
win:()=>[[txt('eduroam.noNet'),rich('eduroam.noNetText')],
[txt('eduroam.dlBoth'),txt('eduroam.rootOnce'),html`${get('root-der',txt('eduroam.root'))}${get('user-p12',txt('eduroam.user'))}`],
[txt('eduroam.instRoot'),rich('eduroam.instRootText')],
[txt('eduroam.instUser'),rich('eduroam.instUserText'),copy()],
[txt('eduroam.connect'),rich('eduroam.connectText')]],
mac:()=>[[txt('eduroam.noNet'),rich('eduroam.noNetText')],
[txt('eduroam.dlBoth'),txt('eduroam.rootUser'),html`${get('root-der',txt('eduroam.root'))}${get('user-p12',txt('eduroam.user'))}`],
[txt('eduroam.macImport'),rich('eduroam.macImportText'),copy()],
[txt('eduroam.macTrust'),rich('eduroam.macTrustText')],
[txt('eduroam.macNet'),rich('eduroam.macNetText')],
[txt('eduroam.macAsk'),rich('eduroam.macAskText')]],
other:()=>[[txt('eduroam.guideOpen'),rich('eduroam.guideText'),link(GUIDES,html`${txt('eduroam.guides')}${svg(I.out)}`)],
[txt('eduroam.dlCert'),rich('eduroam.formatText'),html`${link(CERT,html`${txt('eduroam.certsIS')}${svg(I.out)}`,'btn tonal')}${copy()}`]]};
function certLine(){if(!cert)return txt('cert.checking');
if(cert.error)return cert.error==='login'?txt('cert.loginNeeded'):txt('cert.checkFailed');
if(!cert.date)return txt('cert.notFound');
const end=new Date(cert.date+'T00:00');end.setDate(end.getDate()+366);
return end<day0?txt('cert.expired',{date:dm(end)+' '+end.getFullYear()}):txt('cert.valid',{date:dm(end)+' '+end.getFullYear()})}
async function checkCert(){try{const x=await is.eduroamInfo();cert={date:x.date}}catch(e){cert={error:isLogin(e)?'login':'fail'}}const el=$('#cert');if(el)el.textContent=certLine()}
function eduroamView(){if(!cert||cert.error)checkCert();
return html`${head(txt('eduroam.title'),txt('eduroam.sub'))}<div class="col"><section class="card cert"><div class="grow"><div class="t">${txt('eduroam.certTitle')}</div><div class="s" id="cert" .textContent="${certLine()}"></div></div>${link(CERT,html`${txt('eduroam.openIS')}${svg(I.out)}`,'btn tonal')}</section>
<div class="chips">${[['win','Windows'],['mac','macOS'],['other',txt('eduroam.other')]].map(([k,n])=>html`<button class="chip" data-os="${k}" aria-pressed="${k===os}">${n}</button>`)}</div>
<ol class="steps">${GUIDE[os]().map(([t,text,acts])=>html`<li class="card"><div><div class="t">${t}</div><p>${text}</p>${acts?html`<div class="acts">${acts}</div>`:''}</div></li>`)}</ol>
<p class="s">${rich('cert.help',{helpdesk:link('https://helpdesk.mendelu.cz','helpdesk.mendelu.cz',''),guides:link(GUIDES,txt('eduroam.officialGuides'),'')})}</p></div>`}
addEventListener('click',async e=>{const o=e.target.closest('[data-os]');if(o){os=o.dataset.os;return render()}
if(!e.target.closest('[data-copypw]'))return;try{const x=await is.eduroamInfo();if(!x.password)throw new Error('none');await navigator.clipboard.writeText(x.password);snack(txt('eduroam.copied'))}catch{snack(txt('eduroam.copyFail'))}});
views.eduroam=()=>eduroamView();
export const certNote=()=>{if(!state.data||!state.data.cert)return'';const end=new Date(state.data.cert+'T00:00');end.setDate(end.getDate()+366);const days=Math.ceil((end-day0)/864e5);if(days>30)return'';
return note(days<0?txt('cert.eduExpired',{date:dm(end)}):days===0?txt('cert.eduToday'):txt('cert.eduIn',{n:days,days:plu('plu.day',days)}),html`<a href="#eduroam">${txt('eduroam.renew')}</a>`,days<=0?'warn':'info')};

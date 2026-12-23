// Page: documents.
import { html } from '../html.js';
import { I } from '../icons.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { dm } from '../time.js';
import { AUTH, card, head, link, snack, svg } from '../ui.js';
import { views } from '../views.js';
import { is } from '../../core/data.js';
import { disk } from '../../core/download.js';
import { isLogin } from '../../core/errors.js';
import { txt } from '../../core/i18n.js';
// documents: the ready ones are read once on demand (read only), the instant PDF is saved without opening IS
async function loadDocs(){const g=state.generation;state.docs={wait:true};let got;try{got={list:await is.loadDocuments(state.data.studium)}}catch(e){got={error:isLogin(e)?txt('cert.loginNeeded'):txt('docs.fail')}}if(g!==state.generation)return;state.docs=got;if(location.hash==='#dokumenty')render()}
export function docsView(){if(!state.docs)loadDocs();
const sid=/^\d+$/.test(state.data.studium||'')?state.data.studium:'',tisk=AUTH+'student/tisk_dokumentu.pl?studium='+sid+';lang=cz';
const row=x=>{const d=x.iso?new Date(x.iso):null;return html`<div class="row"><span class="ic">${svg(I.files)}</span><div class="grow"><div class="t">${x.title}</div><div class="s">${[d?dm(d)+' '+d.getFullYear():'',x.size,x.lang,x.confirm?txt('docs.confirm'):''].filter(Boolean).join(txt('week.sep'))}</div></div>${link(AUTH+'uloziste/zobrazeni.pl?dok='+x.id+';studium='+sid+';lang=cz',html`${txt('docs.open')}${svg(I.out)}`,'btn tonal')}</div>`};
const ready=!state.docs||state.docs.wait?html`<div class="empty wait" role="status"><span class="ring"></span>${txt('docs.loading')}</div>`:state.docs.error?html`<div class="empty">${state.docs.error}</div><div class="acts"><button class="btn tonal" data-docsretry="1">${txt('docs.retry')}</button></div>`:state.docs.list.map(row);
return html`${head(txt('docs.title'),txt('docs.sub'))}<div class="col">${card(txt('docs.instantTitle'),html`<div class="row"><div class="grow"><div class="s">${txt('docs.instantText')}</div></div><button class="btn tonal" data-print="cs">${txt('docs.cs')}</button><button class="btn tonal" data-print="en">${txt('docs.en')}</button></div>`)}${card(txt('docs.sealTitle'),html`<div class="row"><div class="grow"><div class="s">${txt('docs.sealText')}</div></div>${link(tisk,html`${txt('docs.sealBtn')}${svg(I.out)}`,'btn tonal')}</div>`)}${card(txt('docs.readyTitle'),ready)}${card(txt('docs.otherTitle'),html`<div class="row"><div class="grow"><div class="t">${txt('docs.regArch')}</div></div>${link(tisk,html`${txt('docs.open')}${svg(I.out)}`,'btn tonal')}</div><div class="row"><div class="grow"><div class="t">${txt('docs.request')}</div></div>${link(tisk,html`${txt('docs.open')}${svg(I.out)}`,'btn tonal')}</div><div class="row"><div class="grow"><div class="t">${txt('docs.iskam')}</div></div>${link('https://webiskam.mendelu.cz',html`${txt('docs.openIskam')}${svg(I.out)}`,'btn tonal')}</div>`)}</div>`}
addEventListener('click',async e=>{const b=e.target.closest('[data-print]');if(b){if(b.disabled)return;b.disabled=true;try{await disk.savePrint(b.dataset.print,state.data.studium);snack(txt('docs.downloaded'))}catch(err){snack(isLogin(err)?txt('cert.loginNeeded'):txt('docs.fail'))}b.disabled=false;return}
if(e.target.closest('[data-docsretry]')){state.docs=null;render()}});
views.dokumenty=()=>docsView();

// What the page says when data is old, missing or not there at all.
import { html } from './html.js';
import { I, cookie } from './icons.js';
import { state } from './state.js';
import { stamp } from './time.js';
import { AUTH, banner, note, retry } from './ui.js';
import { txt } from '../core/i18n.js';
// which kinds of data failed, each named once
export const missing=w=>[...new Set(w.map(x=>txt('warn.'+x.split(' ')[0]).toLowerCase()))],kinds=w=>missing(w).length>3?'':' ('+missing(w).join(', ')+')';
export const stale=()=>state.offline==='login'?banner(txt('load.noLogin'),stamp(state.data.at)+txt('load.noNewer'),
html`<a class="btn" target="_blank" rel="noopener" href="${AUTH}">${txt('load.signIn')}</a>`):state.offline?note(txt('load.offline')+stamp(state.data.at)+'.',retry()):state.data.warnings&&state.data.warnings.length?note((missing(state.data.warnings).length>3?txt('load.badIS'):txt('load.partial')+kinds(state.data.warnings)+'.')+' '+(state.data.kept&&state.data.kept.length?txt('load.lastState'):txt('load.maybeMissing')),retry()):'';
// read from the manifest, so it cannot disagree with what the browser has loaded
export const VERSION=window.chrome?.runtime?.getManifest?.().version||'',BUILD='0.99.12';
// the files are read fresh, the manifest only when the extension is reloaded: say so when they differ
export const extNote=(v=VERSION)=>v&&v!==BUILD?note(`${txt('ext.version')}${v}${txt('ext.new')}${BUILD}.`,html`<button data-reload="1">${txt('ext.reload')}</button>`,'info',I.sync,txt('ext.title')):'';
// a page with nothing to show yet: a picture, what is going on, and the one thing to do
export const blank=(icon,title,text,act)=>html`<div class="signin"><div class="morph"><svg class="turn" viewBox="0 0 100 100" aria-hidden="true"><path d="${cookie}"/></svg><svg class="key" viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg></div><h2>${title}</h2>${text?html`<p>${text}</p>`:''}<div class="does">${act}</div></div>`;
// nothing saved and IS asks for a sign-in
export const signIn=()=>blank('M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3',txt('signin.title'),txt('signin.text'),html`<a class="btn" target="_blank" rel="noopener" href="${AUTH}">${txt('load.openISSignIn')}</a>`);

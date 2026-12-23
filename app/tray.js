// The empty hand-in page: a tray with one sheet. Nothing moves. Colours are in app.html (.tray).
import { html } from './html.js';
import { blob } from './icons.js';
export const tray=()=>html`<svg class="tray" viewBox="0 0 240 216" aria-hidden="true">
<path class="glow" d="${blob(100,4,12,120,108)}"/>
<path class="back" d="M76 96h88a14 14 0 0 1 14 14v34H62v-34a14 14 0 0 1 14-14z"/>
<g class="sheet1"><rect x="82" y="58" width="76" height="96" rx="9"/><path d="M96 76h32M96 90h48"/></g>
<path class="front" d="M52 114h36c5 0 7 3 9 7c3 6 8 9 14 9h18c6 0 11-3 14-9c2-4 4-7 9-7h36a9 9 0 0 1 9 10l-5 32a18 18 0 0 1-18 15H66a18 18 0 0 1-18-15l-5-32a9 9 0 0 1 9-10z"/></svg>`;

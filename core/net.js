// Talking to IS MENDELU and ISKaM: plain GETs with the student's sign-in, a time limit on each, and errors told apart by a code.
import { AppError, codeOf, netError } from './errors.js';
import { txt } from './i18n.js';
import { ISKAM } from './iskam.js';
export const IS = 'https://is.mendelu.cz';
export { ISKAM };
// a request IS does not answer is given up, so loading cannot spin for ever
const TIMEOUT = 20000;
export const ask_is = () => ({ credentials: 'include', signal: AbortSignal.timeout(TIMEOUT) });
export const toDoc = html => new DOMParser().parseFromString(html, 'text/html');
const nap = ms => new Promise(r => setTimeout(r, ms));
// One page of IS as a document. An expired session or an error page never passes for the page that was asked for.
//   again:  a dropped connection gets one quiet second try. Only for reading: what changes something is never sent twice.
//   busy:   so does a short outage of the server (502 to 504)
//   denied: is a 403 a missing sign-in, or only a page this student may not see?
//   told:   what the error says, from what fetch threw
export async function readIS(path, { again = false, busy = false, denied = true, told = e => netError(e, txt('err.noResponse'), e.message + '.') } = {}) {
  let res, html;
  for (let left = again ? 1 : 0; ; left--) {
    try {
      res = await fetch(IS + path, ask_is()); html = await res.text();
      if (!left || !busy || ![502, 503, 504].includes(res.status)) break;
    } catch (e) {
      if (!left || e.name === 'TimeoutError') throw told(e); // a timeout has waited long enough already
    }
    await nap(800);
  }
  const doc = toDoc(html);
  if (res.status === 401 || (res.status === 403 && denied) || doc.querySelector('input[type=password]')) throw new AppError('login', txt('err.login'));
  if (!res.ok) throw new AppError('http', 'IS ' + res.status + '.', res.status);
  return doc;
}
// a detail page, read when the student asks for it
export const readOnce = path => readIS(path, { again: true, told: e => netError(e, txt('err.noResponse'), txt('err.connect')) });
// The reader for a whole load. Easy on IS: two requests at a time, and once it stops answering, it is left alone until the next load.
export function politeReader() {
  let active = 0, silent = 0; const queue = [];
  const where = path => path.split('?')[0] + ')';
  return async path => {
    while (active >= 2) await new Promise(r => queue.push(r));
    active++;
    try {
      if (silent >= 3) throw new AppError('timeout', txt('err.noResponseAt') + where(path));
      const doc = await readIS(path, { again: true, busy: true, denied: path.includes('moje_studium'), told: e => netError(e, txt('err.noResponseAt') + where(path), e.message + ' (' + where(path)) });
      silent = 0;
      return doc;
    } catch (e) {
      silent = ['timeout', 'network'].includes(codeOf(e)) || e.status >= 500 ? silent + 1 : 0;
      throw e;
    } finally { active--; queue.shift()?.(); }
  };
}
// the menus of the canteens: a public page, asked for without any sign-in
export const SKM = 'https://skm.mendelu.cz', MENU_PAGE = SKM + '/stravovani/28603-jidelni-listek';
export async function readMenuPage() {
  let res, html;
  try { res = await fetch(MENU_PAGE, { credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT) }); html = await res.text(); } catch (e) { throw netError(e, txt('err.noResponse'), txt('err.connect')); }
  if (!res.ok) throw new AppError('http', 'SKM ' + res.status, res.status);
  return toDoc(html);
}
// ISKaM: only addresses of its own pages; not signed in shows as a redirect to the university sign-in
export async function readIskam(path, headers = {}) {
  if (!/^\/[\w\/-]*(\?[\w=&.%-]*)?$/.test(path)) throw new AppError('invalid', txt('err.invalidRequest'));
  let res;
  try { res = await fetch(ISKAM + path, { credentials: 'include', redirect: 'manual', headers, signal: AbortSignal.timeout(TIMEOUT) }); } catch (e) {
    throw netError(e, txt('err.noResponse'), txt('err.connect'));
  }
  if (res.type === 'opaqueredirect' || res.status === 401 || res.status === 403) throw new AppError('login'); // not signed in: ISKaM sends the browser to the university sign-in
  if (!res.ok) throw new AppError('http', 'ISKaM ' + res.status, res.status);
  const doc = toDoc(await res.text());
  if (doc.querySelector('input[type=password]')) throw new AppError('login');
  return doc;
}

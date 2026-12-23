// betterIS file viewer: PDF, Word (.docx), PowerPoint (.pptx) and Excel (.xlsx) from IS, shown here without saving a copy to disk.
// Opened as viewer.html?d=<document id>&f=<folder id>&n=<name>. Only numbers are taken from the address;
// the IS address is built here, so the page cannot be made to fetch anything else.
import { disk, parseFilename } from './core/download.js';
import { txt } from './core/i18n.js';
import { $, sayIn } from './viewer/page.js';
import { annotator } from './viewer/notes/index.js';
import { showDocx } from './viewer/word.js';
import { showPdf } from './viewer/pdf.js';
import { showXlsx } from './viewer/sheets.js';
import { showPptx } from './viewer/slides.js';

const root = document.documentElement;
const q = new URLSearchParams(location.search);
const dok = q.get('d') || '', folder = q.get('f') || '', name = (q.get('n') || txt('viewer.file')).slice(0, 200);
const doc = $('#doc'), tell = sayIn(doc), say = (msg, wait) => { tell(msg, wait); $('.pill.tools').hidden = !wait; if (!wait) $('#ann').hidden = $('#toc').hidden = true; }, page = { doc, dok, say };
root.dataset.theme = localStorage.getItem('betteris-theme') || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
const SRC = `https://is.mendelu.cz/auth/dok_server/slozka.pl?download=${dok};id=${folder};z=1`;
document.title = name + ' · betterIS';
$('#find').addEventListener('keydown', e => { if (e.key === 'Escape' && e.target.value) { e.target.value = ''; e.target.dispatchEvent(new Event('input')); } });
// the find of the browser would miss the pages that are not drawn yet; pressed again in the field it is the browser's own
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'f' && !$('#find').disabled && document.activeElement !== $('#find')) { e.preventDefault(); $('#find').focus(); $('#find').select(); } });
$('#title').textContent = name; $('#title').title = name;
const dl = $('#dl'); if (/^\d+$/.test(dok) && /^\d+$/.test(folder)) dl.href = SRC;
let loaded = null; // the bytes once they are here: the download button then saves them without asking IS again
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--bar', Math.round(e.target.offsetHeight) + 'px')).observe($('.bar')); // the panels stand under the bar, however many rows it has
dl.addEventListener('click', e => { if (!loaded) return; e.preventDefault(); disk.saveBlob(loaded.blob, loaded.file); });

const signIn = msg => { say(msg); const a = document.createElement('a'); a.className = 'signin'; a.href = 'https://is.mendelu.cz/auth/'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = txt('load.signIn'); $('.status').append(a); };
// back from signing in: the file is asked for again
addEventListener('visibilitychange', () => { if (!document.hidden && $('a.signin')) location.reload(); });
// A small archive can unpack to more than the browser can hold, and it would freeze every tab of betterIS. Told from the sizes the archive states.
const swollen = zip => { let text = 0, whole = 0; for (const f of Object.values(zip.files)) { const n = f._data?.uncompressedSize || 0; whole += n; if (/\.(xml|rels|vml)$/i.test(f.name)) text += n; } return text > 80e6 || whole > 500e6; };
// ---- go ----
async function main() {
  if (!/^\d+$/.test(dok) || !/^\d+$/.test(folder)) return say(txt('viewer.badLink'));
  say(txt('load.fromIS'), true);
  let res, buf;
  const again = msg => { say(msg); const b = document.createElement('button'); b.className = 'signin'; b.textContent = txt('load.retry'); b.onclick = () => location.reload(); $('.status').append(b); };
  try { res = await fetch(SRC, { credentials: 'include', signal: AbortSignal.timeout(90000) }); if (res.ok) buf = await res.arrayBuffer(); }
  catch (e) { return again(e.name === 'TimeoutError' ? txt('viewer.slow') : txt('load.cantConnect')); }
  if (res.status === 401 || res.status === 403) return signIn(txt('err.login'));
  if (!res.ok) return say(txt('load.httpError') + res.status + '.');
  loaded = { blob: new Blob([buf], { type: res.headers.get('content-type') || '' }), file: parseFilename(res.headers.get('content-disposition')) || name };
  if (buf.byteLength > 120 * 1024 * 1024) return say(txt('viewer.tooBig'));
  const head = new Uint8Array(buf, 0, Math.min(8, buf.byteLength)), ascii = String.fromCharCode(...head);
  // the student's own marks: they know the file by its number, and by its content they notice that the teacher has changed it
  const mine = async () => { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf)); page.notes = await annotator({ doc, dok, stamp: [...h.slice(0, 8)].map(x => x.toString(16).padStart(2, '0')).join('') }); };
  try {
    if (ascii.startsWith('%PDF') || ascii.startsWith('PK')) await mine();
    if (ascii.startsWith('%PDF')) return await showPdf(buf, page);
    if (ascii.startsWith('PK')) {
      const zip = await JSZip.loadAsync(buf);
      if (swollen(zip)) return say(txt('viewer.tooBig'));
      if (zip.file('word/document.xml')) return await showDocx(zip, page);
      if (zip.file('ppt/presentation.xml')) return await showPptx(zip, page);
      if (zip.file('xl/workbook.xml')) return await showXlsx(zip, page);
      $('#ann').hidden = true; return say(txt('viewer.unsupported'));
    }
    if (/^\s*</.test(new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(400, buf.byteLength))))) return signIn(txt('viewer.loginOrGone'));
    say(txt('viewer.unsupported'));
  } catch (e) { $('#ann').hidden = true; say(e?.name === 'PasswordException' ? txt('viewer.password') : txt('viewer.failShow') + txt('viewer.tryDownload')); }
}
main();

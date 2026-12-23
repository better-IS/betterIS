// Saves a file of IS without opening a tab: the bytes are fetched with the student's sign-in and handed to the browser as a download.
// Shared by the app and the file viewer. IS names the file itself (Content-Disposition), so the name is the real one.
import { AppError } from './errors.js';
import { txt } from './i18n.js';
export function parseFilename(header) {
  const m = /filename\*=UTF-8''([^;]+)/i.exec(header || '') || /filename="?([^";]+)"?/i.exec(header || '');
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}
function saveBlob(blob, file) {
  const clean = String(file || txt('dl.fallback')).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_') || txt('dl.fallback');
  const ext = /\.[A-Za-z0-9]{1,8}$/.exec(clean)?.[0] || '';
  const name = clean.length > 150 ? clean.slice(0, 150 - ext.length) + ext : clean; // a long name loses its middle, not its extension
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.hidden = true;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function saveFromIS(dok, folder, fallbackName) {
  if (!/^\d+$/.test(dok || '') || !/^\d+$/.test(folder || '')) throw new AppError('invalid', txt('err.invalidLink'));
  const res = await fetch(`https://is.mendelu.cz/auth/dok_server/slozka.pl?download=${dok};id=${folder};z=1`, { credentials: 'include', signal: AbortSignal.timeout(120000) });
  if (res.status === 401 || res.status === 403) throw new AppError('login');
  if (!res.ok) throw new AppError('http', 'IS ' + res.status, res.status);
  const blob = await res.blob();
  if ((res.headers.get('content-type') || '').startsWith('text/html')) throw new AppError('login');
  disk.saveBlob(blob, parseFilename(res.headers.get('content-disposition')) || fallbackName);
}

// The plain print of the study confirmation, as a PDF at once (no electronic seal). Only these two addresses, nothing else is ever requested this way.
const PRINTS = { cs: ['potvrzeni_tisk=1', 'Potvrzeni_o_studiu.pdf'], en: ['potvrzeni_tisk=1;jazyk=eng', 'Confirmation_of_study.pdf'] };
async function savePrint(lang, studium) {
  const p = PRINTS[lang];
  if (!p || !/^\d+$/.test(studium || '')) throw new AppError('invalid', txt('err.invalidRequest'));
  const res = await fetch(`https://is.mendelu.cz/auth/student/tisk_dokumentu.pl?${p[0]};studium=${studium};lang=cz`, { credentials: 'include', signal: AbortSignal.timeout(60000) });
  if (res.status === 401 || res.status === 403) throw new AppError('login');
  if (!res.ok) throw new AppError('http', 'IS ' + res.status, res.status);
  if (!(res.headers.get('content-type') || '').startsWith('application/pdf')) throw new AppError('login');
  disk.saveBlob(await res.blob(), p[1]);
}

// what the pages call; one object, so that a test can put its own in place of a function
export const disk = { saveBlob, saveFromIS, savePrint };

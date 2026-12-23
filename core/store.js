// The saved data of the student (chrome.storage.local, key "data"), shared by all open tabs of betterIS.
// Tabs never write over each other: every change is made under a lock, on top of what is saved at that moment.
import { HANDIN } from './data.js';
import { SESSION } from './iskam.js';
export const SCHEMA = 2;
const OLD_PARTS = { 'Termíny': 'terms', 'Odevzdávárny': 'handins', 'Docházka': 'attendance', 'Rozvrh': 'week', 'Známky': 'grades', 'Úspěšnost': 'stats', 'E-testy': 'quizzes', 'E-osnovy': 'outlines', 'Sylaby': 'rating', 'Body': 'points', 'Soubory': 'files' };
// Saved data as this version expects it, or null when there is none to use. Data without a number is from before 0.99.2.
export function migrate(d) {
  if (!d || typeof d !== 'object') return null;
  const from = d.schema || 0;
  if (from > SCHEMA) return null; // saved by a newer betterIS: read IS again rather than guess
  if (from === SCHEMA) return d;
  const out = { ...d, schema: SCHEMA, terms: d.terms || [], files: d.files || [], warnings: d.warnings || [], times: { hourly: 0, daily: 0, ...d.times } };
  // what older versions did not read yet is read at the next load: that part is marked as never read
  if (out.files.some(f => f.type === undefined) || !d.quizzes || !d.done) out.times.hourly = 0;
  if (!d.outlines) out.times.daily = 0;
  // up to 1 the parts were named in Czech
  const named = w => { const [part, ...rest] = w.split(' '); return [OLD_PARTS[part] || part, ...rest].join(' '); };
  out.warnings = out.warnings.map(named);
  if (d.kept) out.kept = d.kept.map(named);
  out.terms = out.terms.map(t => t.where === 'odevzdávárna' ? { ...t, where: HANDIN } : t);
  return out;
}

// When the data was last known to match IS: the start of its reading, a later confirmed action, or a later look at the tests alone.
const moment = d => Math.max(Date.parse(d.at) || 0, d.acted || 0, d.quizAt || 0);
export const newer = (a, b) => !!a && (!b || moment(a) > moment(b));

// The data after a sign-up, a sign-off or a change of the watchdog that IS has confirmed. Unknown date: the data as it was.
export function settled(d, kind, id) {
  const acted = Date.now();
  if (kind === 'hlidat' || kind === 'nehlidat') return { ...d, acted, open: d.open.map(x => x.id === id ? { ...x, watched: kind === 'hlidat', canWatch: kind === 'nehlidat' } : x) };
  const t = d.open.find(x => x.id === id) || d.terms.find(x => x.id === id);
  if (!t) return d;
  const mine = d.terms.some(x => x.id === id);
  return { ...d, acted,
    terms: kind === 'odhlasit' ? d.terms.filter(x => x.id !== id) : mine ? d.terms : [...d.terms, { ...t, canRegister: false, canCancel: true }].sort((a, b) => a.iso.localeCompare(b.iso)),
    open: kind === 'prihlasit' ? d.open.filter(x => x.id !== id) : d.open };
}
// A reading that began before a confirmed action may not know of it: the dates then stay as they were saved after the action.
// The same goes for the tests, when they were read alone in the meantime (quizAt).
export function keepActed(read, saved) {
  if (saved?.quizAt > Date.parse(read.at) && saved.quizAt <= Date.now() && saved.studium === read.studium && saved.obdobi === read.obdobi) read = { ...read, quizzes: saved.quizzes, done: saved.done, quizAt: saved.quizAt };
  if (!saved?.acted || saved.acted > Date.now() || saved.acted <= Date.parse(read.at) || saved.studium !== read.studium || saved.obdobi !== read.obdobi) return read;
  return { ...read, terms: saved.terms, open: saved.open, acted: saved.acted };
}

// the files with the student's own notes (viewer/notes/): only their numbers, the notes stay with the viewer
export async function noted() { const s = window.chrome?.storage?.local; if (!s) return new Set(Object.keys(localStorage).filter(k => k.startsWith('notes:')).map(k => k.slice(6))); const keys = s.getKeys ? await s.getKeys() : Object.keys(await s.get(null)); return new Set(keys.filter(k => k.startsWith('notes:')).map(k => k.slice(6))); }
export const locked = (name, fn) => navigator.locks ? navigator.locks.request('betteris-' + name, fn) : fn();
export const store = {
  get: async () => window.chrome?.storage ? migrate((await chrome.storage.local.get('data')).data) : null,
  // `change` gets what is saved now and returns what to save; nothing returned = nothing written. A full disk is no reason to fail.
  update: change => locked('data', async () => {
    const next = change(await store.get().catch(() => null));
    if (next && window.chrome?.storage) try { await chrome.storage.local.set({ data: { ...next, schema: SCHEMA } }); } catch { /* shown, but not kept */ }
    return next;
  }),
  clear: () => locked('data', async () => { if (window.chrome?.storage) await chrome.storage.local.remove(['data', SESSION]); }),
  // changes made anywhere; null when the data was deleted
  watch: fn => window.chrome?.storage?.onChanged?.addListener((c, area) => {
    if (area === 'local' && c.data) fn(c.data.newValue === undefined ? null : migrate(c.data.newValue), c.data.newValue === undefined);
  }),
};

// What betterIS reads and when: which pages make up the student's data, how long each part stays good and what stays when a part fails.
// Requests are in net.js, reading of the pages in parse.js. The only request that changes anything is actIS (exam sign-up, sign-off and the watchdog).
import { AppError, isLogin } from './errors.js';
import { txt } from './i18n.js';
import { IS, ask_is, politeReader, readIS, readIskam, readMenuPage, readOnce } from './net.js';
import { cleanText, ownTerms, parseAttendance, parseAutoPoints, parseCertificate, parseClassmates, parseClassmatesLink, parseDocuments, parseDoneQuizzes, parseDuration, parseFolder, parseGrades, parseHandins, parseHome, parseKonto, parseMenus, parseKontoHistory, parseOutlines, parsePastPeriod, parsePeople, parsePerson, parsePlan, parsePoints, parseQuizzes, parseRating, parseStats, parseStatsLinks, parseSubjects, parseSyllabus, parseTermFields, parseTermMates, parseTerms, parseTestPoints, parseWatched, parseWeek } from './parse.js';

// The parts of the data. A part that could not be read is listed in `warnings` by its name, points and files with the subject ("points EBC-ALG").
// A failed part keeps what was saved last time, so a hiccup of IS never looks like "nothing there".
export const HANDIN = 'handin'; // `where` of a term that is a deadline of a hand-in, not an exam
export const isHandin = t => t.where === HANDIN;
const perSubject = (d, prev, keys, code) => d.subjects.filter(s => !code || s.code === code).forEach(s => {
  const old = prev.subjects.find(x => x.code === s.code);
  for (const k of keys) if (old && old[k] !== undefined) s[k] = old[k];
});
export const KEEP = {
  terms: (d, prev) => { d.terms = [...prev.terms.filter(t => !isHandin(t)), ...d.terms.filter(isHandin)]; d.open = prev.open; },
  handins: (d, prev) => { d.terms = [...d.terms.filter(t => !isHandin(t)), ...prev.terms.filter(isHandin)]; d.handins = prev.handins || []; },
  attendance: (d, prev) => { d.attendance = prev.attendance; },
  week: (d, prev) => { d.week = prev.week; d.valid = prev.valid; d.since = prev.since; },
  grades: (d, prev) => perSubject(d, prev, ['ending', 'grade', 'credits']),
  stats: (d, prev) => perSubject(d, prev, ['stats']),
  rating: (d, prev) => perSubject(d, prev, ['rating']),
  points: (d, prev, code) => perSubject(d, prev, ['points', 'tests'], code),
  quizzes: (d, prev) => { d.quizzes = prev.quizzes || []; d.done = prev.done || []; },
  outlines: (d, prev) => { d.outlines = prev.outlines || []; },
  plan: (d, prev) => { d.plan = prev.plan ?? null; },
  files: (d, prev, code) => { const have = new Set(d.files.map(f => f.dok)); d.files.push(...prev.files.filter(f => f.code === code && !have.has(f.dok))); },
};
// Returns the data with `kept` = the parts taken from the previous load.
export function keepFailed(d, prev) {
  d.kept = [];
  if (!prev || prev.studium !== d.studium || prev.obdobi !== d.obdobi) return d;
  if (!d.photo) d.photo = prev.photo;
  for (const warning of d.warnings) {
    const [part, code] = warning.split(' ');
    if (!Object.hasOwn(KEEP, part)) continue;
    KEEP[part](d, prev, code);
    d.kept.push(warning);
  }
  d.terms.sort((a, b) => a.iso.localeCompare(b.iso));
  d.files.sort((a, b) => b.date.localeCompare(a.date));
  return d;
}

// How long the parts stay good. Exam terms change by the minute, so they are read on every load; most of the rest hourly,
// what hardly ever changes (timetable, syllabi, outlines, photo) daily. `full` (the reload button) reads everything again.
const HOUR = 36e5, DAY = 24 * HOUR;
function stillGood(prev, { studium, obdobi }, full, retry) {
  // saved data is reused only for the same study period
  const same = !full && !!prev && prev.studium === studium && prev.obdobi === obdobi && !!prev.times;
  const failed = part => same && prev.warnings.some(w => w.split(' ')[0] === part);
  // points and files come from many pages, so after a failure they are all read again, but not on every opening
  const partial = failed('points') || failed('files');
  // attendance is missing only when it has never been read
  const hourly = same && prev.attendance !== undefined && !(retry && partial) && Date.now() - prev.times.hourly < (partial ? HOUR / 6 : HOUR);
  return { failed, hourly, daily: same && Date.now() - prev.times.daily < DAY };
}

// `prev` is the last saved load, `retry` the button after a failure
export async function loadIS(progress = () => {}, prev = null, full = false, retry = false) {
  const get = politeReader(), warnings = [];
  const part = async (name, fn) => { try { await fn(); } catch (e) { if (isLogin(e)) throw e; warnings.push(name); } };

  progress('study');
  const { studium, obdobi, person, program, semester } = parseHome(await get('/auth/student/moje_studium.pl?lang=cz'));
  const q = `studium=${studium};obdobi=${obdobi}`;
  const out = { at: new Date().toISOString(), studium, obdobi, program, subjects: [], terms: [], open: [], week: [], valid: null, since: null, files: [], warnings, person };
  const { failed, hourly, daily } = stillGood(prev, out, full, retry);
  out.times = { hourly: hourly ? prev.times.hourly : Date.now(), daily: daily ? prev.times.daily : Date.now() };

  // the certificate date only, for the warning before it runs out; the password stays where it is
  if (daily) out.cert = prev.cert;
  else try { out.cert = (await eduroamInfo()).date; } catch {}
  // the profile photo, kept as a data URL so it shows without another request; missing it is not worth a warning
  if (daily) out.photo = prev.photo;
  else try { out.photo = await loadPhoto(person) || out.photo; } catch {}

  // hand-ins hourly as well, but while one is open on every load: its state changes when the student hands it in
  const handins = !hourly || failed('handins') || !prev.handins || prev.handins.some(h => h.state === 'open');
  let folders = [];
  if (hourly) {
    out.subjects = prev.subjects.map(s => ({ ...s }));
    out.files = [...prev.files];
    out.terms = handins ? [] : prev.terms.filter(isHandin);
    out.attendance = prev.attendance;
    // what failed last time and is not retried yet stays marked
    warnings.push(...prev.warnings.filter(w => /^(points|files) /.test(w)));
  } else {
    progress('subjects');
    const list = await get(`/auth/student/list.pl?${q};lang=cz`);
    try { out.attendance = parseAttendance(list); } catch { warnings.push('attendance'); out.attendance = prev?.attendance; }
    const listed = parseSubjects(list);
    // a new student has none yet, and the rest of betterIS is still of use; but subjects that were there do not just disappear
    if (!listed.length && (!list.querySelector('form[action*="list.pl"]') || prev?.obdobi === obdobi && prev.subjects.length)) throw new AppError('missing', txt('err.noSubjects'));
    folders = listed.filter(x => x.folder);
    await Promise.all(listed.map(async ({ code, name, predmet, running, test, auto }) => {
      const s = { code, name, predmet, points: null, tests: [] }, page = what => get(`/auth/student/list.pl?${q};predmet=${predmet};${what}=1;lang=cz`);
      out.subjects.push(s);
      await part('points ' + code, async () => {
        if (running) s.points = parsePoints(await page('prubezne'));
        if (test) s.tests = parseTestPoints(await page('test'));
        if (auto) s.points = parseAutoPoints(await get(`/auth/student/${auto};lang=cz`)) ?? s.points;
        // points that were there and are gone: more likely a changed page than a teacher who took them back
        const had = prev && prev.studium === studium && prev.obdobi === obdobi && prev.subjects.find(x => x.code === code);
        if (had && ((running || auto) && had.points !== null && had.points !== undefined && s.points === null || test && had.tests?.length && !s.tests.length)) throw new AppError('page', 'points gone');
      });
    }));
    out.subjects.sort((a, b) => a.code.localeCompare(b.code));
  }

  progress('terms');
  await Promise.all([
    part('terms', async () => {
      const d = ownTerms(await get(`/auth/student/terminy_seznam.pl?${q};lang=cz`)), mine = parseTerms(d, 'table_1');
      out.open = parseTerms(d, 'table_2');
      // how long it takes is only on the detail page: asked once for each date the student is signed up for
      await Promise.all(mine.map(async t => {
        const old = !full && prev?.terms.find(x => x.id === t.id && x.iso === t.iso && x.min !== undefined);
        if (old) t.min = old.min;
        else if (t.info) try { t.min = parseDuration(await get('/auth/student/' + t.info)); } catch (e) { if (isLogin(e)) throw e; }
      }));
      out.terms.push(...mine);
    }),
    (!hourly || failed('grades')) && part('grades', async () => {
      for (const { code, ...grade } of parseGrades(await get(`/auth/student/pruchod_studiem.pl?${q};lang=cz`))) Object.assign(out.subjects.find(x => x.code === code) || {}, grade);
    }),
    part('rating', () => Promise.all(out.subjects.map(async sub => {
      const old = daily && prev.subjects.find(s => s.code === sub.code);
      if (old && (old.rating || !failed('rating'))) { sub.rating = old.rating; return; }
      const rating = parseRating(await get(`/auth/katalog/syllabus.pl?predmet=${sub.predmet};lang=cz`), program);
      if (rating) sub.rating = rating;
    }))),
    // online tests: a test in a lecture opens for a few minutes, so what can be written is read on every load; the results hourly, or once a test is gone from the list
    part('quizzes', async () => {
      out.quizzes = await openQuizzes(get, out.subjects);
      const gone = hourly && prev.quizzes?.some(x => !out.quizzes.some(y => sameQuiz(x, y)));
      out.done = hourly && !failed('quizzes') && !gone ? prev.done : await doneQuizzes(get, out.subjects);
    }),
    // e-outlines: which exist for the subjects; their content stays in IS
    daily && !failed('outlines') ? (out.outlines = prev.outlines) : part('outlines', async () => {
      out.outlines = parseOutlines(await get(`/auth/elis/student/seznam_osnov.pl?${q};lang=cz`)).map(({ id, subject, name }) => ({ id, code: out.subjects.find(s => s.name === subject)?.code || null, subject, name }));
    }),
    // the plan of the whole study; null = IS has none for it
    daily && prev.plan !== undefined && !failed('plan') ? (out.plan = prev.plan) : part('plan', async () => {
      out.plan = parsePlan(await get(`/auth/studijni/studijni_povinnosti.pl?${q};lang=cz`));
    }),
    // finished semesters do not change, so each subject is asked about once
    part('stats', async () => {
      if (prev && prev.studium === studium && prev.obdobi === obdobi) for (const s of out.subjects) s.stats = prev.subjects.find(x => x.code === s.code)?.stats;
      const missing = out.subjects.filter(s => s.stats === undefined);
      if (missing.length) await loadStats(get, semester, missing);
      // IS has nothing for the subject (first year, new subject): remember that, so it is not asked again on every reading
      for (const s of missing) if (s.stats === undefined) s.stats = null;
    }),
    !handins ? (out.handins = prev.handins) : part('handins', async () => {
      out.handins = parseHandins(await get(`/auth/student/odevzdavarny.pl?${q};lang=cz`)).map(h => ({ ...h,
        // the longest matching name wins (Statistika II is not Statistika)
        code: out.subjects.filter(s => h.subject.includes(s.name)).sort((x, y) => y.name.length - x.name.length)[0]?.code || null }));
      for (const { state, code, name, iso } of out.handins) if (state === 'open' && code && iso) out.terms.push({ iso, code, kind: 'Odevzdání: ' + name, where: HANDIN });
    }),
    daily && !failed('week') ? (out.week = prev.week, out.valid = prev.valid, out.since = prev.since) : part('week', async () => {
      Object.assign(out, parseWeek(await get(`/auth/katalog/rozvrhy_view.pl?rozvrh_student_obec=1;zobraz=1;format=list;rozvrh_student=${person};lang=cz`)));
    }),
  ]);
  out.terms.sort((a, b) => a.iso.localeCompare(b.iso));

  if (!hourly) progress('files');
  const seen = new Set();
  const walk = async (code, id, depth) => {
    if (seen.has(id)) return; seen.add(id);
    await part('files ' + code, async () => {
      const { files, folders } = parseFolder(await get(`/auth/dok_server/slozka.pl?id=${id};lang=cz`));
      for (const f of files) { progress('files', out.files.length + 1); out.files.push({ code, folder: id, ...f }); }
      if (depth < 2) await Promise.all(folders.map(sub => walk(code, sub, depth + 1)));
    });
  };
  await Promise.all(folders.map(x => walk(x.code, x.folder, 0)));
  out.files.sort((a, b) => b.date.localeCompare(a.date));
  return out;
}

// Online tests: ONLY the lists, a test itself is never opened.
// "Algoritmizace: Zápočet" -> the subject and the rest of the title
const ofSubject = (title, subjects) => { const sub = subjects.find(s => title.startsWith(s.name + ':')); return { code: sub?.code || null, name: sub ? title.slice(sub.name.length + 1).trim() : title }; };
export const sameQuiz = (a, b) => a.code === b.code && a.name === b.name;
const openQuizzes = async (get, subjects) => parseQuizzes(await get('/auth/elis/ot/psani_testu.pl?lang=cz')).map(({ title, time }) => ({ ...ofSubject(title, subjects), time }));
const doneQuizzes = async (get, subjects) => parseDoneQuizzes(await get('/auth/elis/ot/psani_testu.pl?vysledky=1;lang=cz')).map(({ title, ...x }) => ({ ...ofSubject(title, subjects), ...x }));
// both lists alone, for a student who is waiting for a test
async function loadQuizzes(subjects) { const [quizzes, done] = await Promise.all([openQuizzes(readOnce, subjects), doneQuizzes(readOnce, subjects)]); return { quizzes, done }; }

// Results of the same semester a year ago. Sets sub.stats (null = IS has none).
async function loadStats(get, semester, subjects) {
  if (!semester) return;
  const base = `/auth/student/hodnoceni.pl?fakulta=${semester.faculty}`;
  const past = parsePastPeriod(await get(base + ';lang=cz'), semester);
  if (!past) return;
  const links = parseStatsLinks(await get(`${base};obdobi=${past.id};pismeno=all;lang=cz`));
  await Promise.all(subjects.map(async sub => { const href = links.get(sub.code); sub.stats = href ? parseStats(await get('/auth/student/' + href), past.name) : null; }));
}

// ---- The only requests that change something in IS. They run only after the student confirms it in the app and are never sent twice. ----
export async function actIS(kind, studium, obdobi, id) {
  if (!['prihlasit', 'odhlasit', 'hlidat', 'nehlidat'].includes(kind) || ![studium, obdobi, id].every(x => /^\d+$/.test(x))) throw new AppError('invalid', txt('err.invalidRequest'));
  const base = '/auth/student/terminy_seznam.pl?', q = `studium=${studium};obdobi=${obdobi};lang=cz`;
  const unsure = () => new AppError('verify', txt('err.verify'));
  if (kind === 'hlidat' || kind === 'nehlidat') {
    await readIS(`${base}termin=${id};${q};aktivace=${kind === 'hlidat' ? 1 : 2}`);
    const on = parseWatched(await readIS(`${base}${q};zalozka=1`), id);
    if (on === null) throw unsure();
    return kind === 'hlidat' ? on : !on;
  }
  await readIS(`${base}termin=${id};${q};${kind}_ihned=1`);
  // IS answers with a page either way, so read the list again and check what really happened
  const d = await readIS(base + q);
  if (!['table_1', 'table_2', 'table_3'].some(t => d.getElementById(t))) throw unsure();
  let registered;
  try { registered = parseTerms(d, 'table_1').some(t => t.id === id); } catch { throw unsure(); }
  return kind === 'prihlasit' ? registered : !registered;
}

// ---- Detail pages, read when the student asks for them. What they return is shown and not saved. ----
const TERM_INFO = /^terminy_info\.pl\?[\w=;.-]+$/;
export async function loadTermDetail(info, classmates) {
  if (!TERM_INFO.test(info || '')) throw new AppError('invalid', txt('err.invalidLink'));
  const fields = parseTermFields(await readOnce('/auth/student/' + info));
  return { fields, people: classmates ? parseTermMates(await readOnce('/auth/student/' + info + ';spoluzaci=1')) : null };
}
export async function loadSyllabus(predmet, program = '') {
  if (!/^\d+$/.test(predmet || '')) throw new AppError('invalid', txt('err.invalidSubject'));
  return parseSyllabus(await readOnce(`/auth/katalog/syllabus.pl?predmet=${predmet};lang=cz`), program);
}
// people of MENDELU (teachers and staff), searched while the student types
export async function searchPeople(q) {
  q = cleanText(q);
  return q.length < 3 || q.length > 40 ? [] : parsePeople(await readOnce('/auth/lide/index.pl?vzorek=' + encodeURIComponent(q) + ';Dohledat=Dohledat;upresneni=zamestnanci'));
}
export async function loadPerson(id) {
  if (!/^\d+$/.test(id || '')) throw new AppError('invalid', txt('err.invalidPerson'));
  return parsePerson(await readOnce('/auth/lide/clovek.pl?id=' + id + ';lang=cz'));
}
// a person's photo as IS gives it to the signed-in student, or '' when there is none to see
async function loadPhoto(id) {
  if (!/^\d+$/.test(id || '')) return '';
  const res = await fetch(`${IS}/auth/lide/foto.pl?id=${id};lang=cz`, ask_is());
  const blob = await res.blob();
  if (!res.ok || !blob.type.startsWith('image/')) return '';
  return new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(blob); });
}
// the people of a subject: all of them, or the seminar group
export async function loadClassmates(studium, obdobi, code, group) {
  if (![studium, obdobi].every(x => /^\d+$/.test(x || ''))) throw new AppError('invalid', txt('err.invalidRequest'));
  const href = parseClassmatesLink(await readOnce(`/auth/student/spoluzaci.pl?studium=${studium};obdobi=${obdobi};lang=cz`), code, group);
  return { ...parseClassmates(await readOnce(href)), link: IS + href };
}
// Finished documents of the document store (folder "Potvrzení"): read only. Opening one happens in IS, where receipt is confirmed if needed.
async function loadDocuments(studium) {
  if (!/^\d+$/.test(studium || '')) throw new AppError('invalid', txt('err.invalidRequest'));
  return parseDocuments(await readOnce('/auth/uloziste/index.pl?slozka=81;rezim=2;lang=cz'));
}
// The student's eduroam certificate page. Never stored: it carries the password of the certificate. Generating a certificate stays in IS.
export async function eduroamInfo() { return parseCertificate(await readIS('/auth/wifi/certifikat.pl?lang=cz')); }

// ---- ISKaM (card and canteen account): two pages, read only after the student connects it. The sign-in is the university's own, in the browser. ----
async function loadIskam() {
  const { balance, link } = parseKonto(await readIskam('/Konta'));
  return { balance, history: parseKontoHistory(await readIskam(link)) };
}
// The same request the top-up page of ISKaM makes for a payment at the GoPay gateway; the answer holds the address of the gateway.
// Nothing is paid here: the payment is made, or not, by the student on the gateway. Only the amounts of the buttons and two methods are accepted.
// The gateway the real ISKaM answers with is checkout.gopay.com/gw-ui/rest/v3/<id>; the older address of GoPay is accepted too. Anything else is refused.
const GATEWAY_HOSTS = ['checkout.gopay.com', 'gate.gopay.cz'], GATEWAY_PATH = /^\/gw(-ui\/rest)?\/v3\/[0-9a-f]+$/;
async function loadGateway(amount, method) {
  if (![100, 200, 500, 1000].includes(amount) || !['PAYMENT_CARD', 'GPAY'].includes(method)) throw new AppError('invalid', txt('err.invalidRequest'));
  const q = new URLSearchParams({ CastkaZadana: amount.toFixed(2), VybranaMetoda: method, TypKonta: '0', PoSplatnosti: 'False', PoSplatnostiPozadavkyNaUhrady: 'False', PredSplatnosti: 'False', PredSplatnostiPozadavkyNaUhrady: 'False', IDEShopObjednavky: '' });
  const form = (await readIskam('/Platby/InitGopayPayment?' + q, { 'X-Requested-With': 'XMLHttpRequest' })).querySelector('#gopay-payment-button');
  let url; try { url = new URL(form?.getAttribute('action') || ''); } catch { throw new AppError('missing', txt('konto.fail')); }
  if (url.protocol !== 'https:' || !GATEWAY_HOSTS.includes(url.hostname) || !GATEWAY_PATH.test(url.pathname)) throw new AppError('missing', txt('konto.fail'));
  return url.href;
}

const loadMenus = async () => parseMenus(await readMenuPage());

// Everything the interface asks of IS and ISKaM; one object, so that a test can put its own in place of a function.
export const is = {
  loadIS, loadQuizzes, actIS, eduroamInfo, loadTermDetail, loadSyllabus, searchPeople,
  loadPerson, loadPhoto, loadClassmates, loadDocuments, loadIskam, loadGateway, loadMenus,
};

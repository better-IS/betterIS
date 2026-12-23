// What the pages of IS and ISKaM say. Every function takes a document and returns plain data: no requests, no saved data, no interface.
// A page that is not what it should be throws (code "page" or "missing"), so an outage never reads as "nothing there".
// When IS changes a page, this is the file to mend; test/pages holds the shape of the real ones.
import { AppError } from './errors.js';
import { txt } from './i18n.js';
export const cleanText = s => (s || '').replace(/\s+/g, ' ').trim();
const cellTexts = r => [...r.cells].map(c => cleanText(c.textContent));
const decimal = s => parseFloat(String(s).replace(',', '.'));
const isoDate = s => { const m = String(s).match(/(\d\d)\.(\d\d)\.(\d{4})(?: (\d\d:\d\d))?/); return m ? `${m[3]}-${m[2]}-${m[1]}${m[4] ? 'T' + m[4] : ''}` : null; };
const isoDay = (d, m, y) => `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
const leafTables = d => [...d.querySelectorAll('table')].filter(t => !t.querySelector('table') && t.rows.length);
const unknownPage = () => new AppError('page', 'unknown page');
// a page of IS carries its own form; an outage notice, which answers 200 too, does not
const ownPage = (d, script) => { if (!d.querySelector(`form[action*="${script}"]`)) throw unknownPage(); return d; };
// table rows as objects keyed by the header text
const recordsOf = table => {
  const head = cellTexts(table.tHead?.rows[0] || table.rows[0]);
  return [...(table.tBodies[0]?.rows || [])].map(r => Object.fromEntries(cellTexts(r).map((v, i) => [head[i], v])));
};
// text nodes joined by spaces: textContent would glue the next element onto the last word
const spacedText = (doc, el) => { const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT), parts = []; while (walker.nextNode()) parts.push(walker.currentNode.textContent); return cleanText(parts.join(' ')); };

// ---- the study: "Moje studium" ----
const FACULTY = { PEF: 2, AF: 14, FRRMS: 23, LDF: 38, ZF: 60, ICV: 220 };
export function parseHome(doc) {
  const ids = doc.querySelector('a[href*="list.pl?studium="], a[href*="studium="][href*="obdobi="]')?.getAttribute('href').match(/studium=(\d+);obdobi=(\d+)/);
  // the student's own card is the only person link on this page; with two different ones it is not certain whose schedule and photo would be read
  const people = new Set([...doc.querySelectorAll('a[href*="clovek.pl?id="]')].map(a => a.getAttribute('href').match(/id=(\d+)/)?.[1]).filter(Boolean));
  if (people.size > 1) throw unknownPage();
  const person = [...people][0];
  if (!ids || !person) throw new AppError('missing', txt('err.noStudy'));
  const text = cleanText(doc.body.textContent);
  const label = text.match(/Studium – (.{3,60}?), období – (.{3,30}?\d{4}\/\d{4})/);
  const now = text.match(/(ZS|LS) (\d{4})\/\d{4} - (PEF|AF|FRRMS|LDF|ZF|ICV)/);
  return { studium: ids[1], obdobi: ids[2], person, program: label ? `${label[1]} · ${label[2]}` : '', semester: now && { half: now[1], year: +now[2], faculty: FACULTY[now[3]] } };
}

// ---- subjects, points and grades ----
// an address from a page of IS is followed only when it cannot be one that signs up, signs off or switches something
const plainPage = a => /^[a-z_]+\.pl\?[\w=;.-]+$/.test(a || '') && !/ihned|aktivace|termin/.test(a) ? a : null;
// the list of subjects: what each has (addresses of its points and files), without reading any of it
export function parseSubjects(doc) {
  const out = [];
  for (const a of doc.querySelectorAll('a[href*="syllabus.pl?predmet="]')) {
    const row = a.closest('tr'), m = cleanText(a.textContent).match(/^(\S+) (.+)$/), predmet = a.getAttribute('href').match(/predmet=(\d+)/)?.[1];
    if (!m || !predmet || out.some(s => s.code === m[1])) continue;
    const has = k => row.querySelector(`a[href*="predmet=${predmet};"][href*="${k}="]`);
    out.push({ code: m[1], name: m[2], predmet, folder: row.querySelector('a[href*="slozka.pl"]')?.getAttribute('href').match(/[?;]id=(\d+)/)?.[1],
      running: !!has('prubezne'), test: !!has('test'), auto: plainPage(has('automaticke')?.getAttribute('href').split('/').pop()) });
  }
  return out;
}
// the teacher's running points: the sum of the tables, null when there is none yet
export function parsePoints(doc) {
  let sum = null;
  for (const t of leafTables(ownPage(doc, 'list.pl'))) {
    const rows = [...t.rows].map(cellTexts), i = rows[0].indexOf('Součet'), v = i >= 0 ? decimal(rows.at(-1)[i]) : NaN;
    if (!isNaN(v)) sum = (sum || 0) + v;
  }
  return sum;
}
export function parseTestPoints(doc) {
  return leafTables(ownPage(doc, 'list.pl')).flatMap(recordsOf).map(r => ({ n: r['Název testu'], v: decimal(r['Dosaženo bodů']), m: decimal(r['Max. bodů']) })).filter(x => x.n && !isNaN(x.v) && x.m > 0);
}
// points next to the grade IS worked out by itself; null when it has not
export function parseAutoPoints(doc) {
  let points = null;
  for (const t of leafTables(ownPage(doc, 'list.pl'))) {
    if (!t.textContent.includes('Celkem bodů')) continue;
    for (const r of [...t.rows].map(cellTexts)) {
      const g = r.findIndex(x => /^(A|B|C|D|E|F|FX)$/.test(x));
      if (g > 0 && !isNaN(decimal(r[g - 1]))) points = decimal(r[g - 1]);
    }
  }
  return points;
}
export function parseGrades(doc) {
  const listed = leafTables(ownPage(doc, 'pruchod_studiem.pl')).flatMap(recordsOf).filter(r => r['Kód']);
  if (listed.length && !listed.some(r => 'Výsledek' in r)) throw unknownPage(); // subjects without the column of results: IS has changed the page
  return listed.filter(r => 'Výsledek' in r).map(r => ({ code: r['Kód'], ending: r['Uk.'], grade: r['Výsledek'], credits: r['Kredity'] }));
}
// Attendance from the teacher's record: one icon per lesson, the meaning is in its data-sysid and title
const ATTENDANCE = { 'doch-pritomen': 'present', 'doch-neomluven': 'absent', 'doch-omluven': 'excused', 'doch-pozde': 'late' };
export function parseAttendance(doc) {
  const out = {};
  const table = [...doc.querySelectorAll('table')].find(t => !t.querySelector('table') && [...t.rows].some(r => /^Kdy/.test(cleanText(r.cells[0]?.textContent))));
  if (!table) return out;
  for (const r of table.rows) {
    const cells = [...r.cells];
    const akce = cells.find(c => /\d+\.\d\d-\d+\.\d\d/.test(c.textContent) && !c.getAttribute('title'));
    const days = cells.filter(c => /^\d+\. \d+\. \d{4},/.test(c.getAttribute('title') || ''));
    if (!akce || !days.length) continue;
    const text = cleanText(akce.textContent), code = text.split(' ')[0], marks = [];
    for (const c of days) {
      const id = c.querySelector('.uf-icon[data-sysid]')?.getAttribute('data-sysid');
      if (!/^doch-/.test(id || '')) continue;
      const t = c.getAttribute('title'), m = t.match(/^(\d+)\. (\d+)\. (\d{4})/);
      marks.push([`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, ATTENDANCE[id] || 'other', cleanText(t.split(' - ').slice(1).join(' - '))]);
    }
    (out[code] ||= []).push({ akce: text.slice(code.length + 1), marks });
  }
  return out;
}

// ---- exam dates ----
// one row of the IS exam tables; the action links tell what IS allows right now
export function parseTerms(d, tableId) {
  const t = d.getElementById(tableId);
  if (!t) return [];
  const iso = x => x.replace(/(\d\d)\.(\d\d)\.(\d{4}) (\d\d:\d\d).*/, '$3-$2-$1T$4');
  const head = [...(t.tHead?.rows[0] || t.rows[0]).cells].map(c => cleanText(c.textContent));
  const rows = [...(t.tBodies[0]?.rows || [])];
  const listed = rows.filter(r => r.cells.length > 2 && r.querySelector('a'));
  if (listed.length && (!['Kód', 'Datum termínu', 'Druh (forma)'].every(h => head.includes(h))
    || !listed.some(r => [...r.querySelectorAll('a')].some(a => /termin=\d/.test(a.getAttribute('href') || ''))))) throw new AppError('page', 'unknown page');
  // a date written in another way must not make an exam disappear; a row without any date is something else
  const dated = r => cleanText(r.cells[head.indexOf('Datum termínu')]?.textContent);
  if (listed.some(r => /termin=\d/.test(r.innerHTML) && dated(r) && !/\d\d\.\d\d\.\d{4} \d\d:\d\d/.test(dated(r)))) throw unknownPage();
  return rows.map(row => {
    const r = Object.fromEntries([...row.cells].map((c, i) => [head[i], cleanText(c.textContent)]));
    const links = [...row.querySelectorAll('a')].map(a => a.getAttribute('href') || '');
    const id = links.map(h => h.match(/(?:^|[?;&])termin=(\d+)/)?.[1]).find(Boolean);
    const windowKey = head.find(h => h.startsWith('Přihlašování od'));
    const dates = (r[windowKey] || '').match(/\d\d\.\d\d\.\d{4} \d\d:\d\d/g) || [];
    const when = (r['Datum termínu'] || '').match(/\d\d\.\d\d\.\d{4} \d\d:\d\d/);
    return {
      id, iso: when && iso(when[0]), code: r['Kód'], kind: r['Druh (forma)'], where: (r['Kde'] || '').replace(/ \(ČP\)$/, ''), taken: r['Přihlášeno'],
      from: dates.length === 3 ? iso(dates[0]) : null, regUntil: dates.length > 1 ? iso(dates.at(-2)) : null, cancelUntil: dates.length ? iso(dates.at(-1)) : null,
      // the detail page of the term; it only shows information
      info: links.find(h => /^terminy_info\.pl\?/.test(h)),
      canRegister: links.some(h => h.includes('prihlasit_ihned=1')), canCancel: links.some(h => h.includes('odhlasit_ihned=1')),
      // IS's own watchdog ("Hlídat termín"): IS mails the student when a place frees up. aktivace=1 turns it on, aktivace=2 off
      canWatch: links.some(h => /[?;&]aktivace=1/.test(h)), watched: links.some(h => /[?;&]aktivace=2/.test(h)),
    };
  }).filter(x => x.iso && x.code);
}
// a maintenance page answers 200 too; it has neither the tables nor the forms of the list
export const ownTerms = d => { if (!d.querySelector('#table_1, #table_2, #table_3, form[action*="terminy_seznam.pl"]')) throw unknownPage(); return d; };
// is the watchdog of this date on? null when the date is not on the page
export function parseWatched(doc, id) {
  const row = [...doc.querySelectorAll('a')].find(a => new RegExp(`[?;&]termin=${id}(?!\\d)`).test(a.getAttribute('href') || ''))?.closest('tr');
  return row ? !!row.querySelector('[data-sysid="terminy-pes-zrusit"]') || [...row.querySelectorAll('a')].some(a => /[?;&]aktivace=2/.test(a.getAttribute('href') || '')) : null;
}
// the detail page of a date: how long it takes, in minutes
export function parseDuration(doc) {
  const row = [...doc.querySelectorAll('tr')].find(r => r.cells.length === 2 && /^Délka trvání/.test(cleanText(r.cells[0].textContent)));
  const text = row ? cleanText(row.cells[1].textContent) : '';
  return +(text.match(/(\d+)\s*hod/)?.[1] || 0) * 60 + +(text.match(/(\d+)\s*min/)?.[1] || 0) || null;
}
const emptyValue = v => !v || /^--/.test(v) || /^není zadán/.test(v);
// "Termín vypsal: …" pairs of the detail page, without what the row of the list already says
const SKIP = /^(Termín pro předmět|Testy k termínu|Termín vypisován na|Místo konání):?$/;
export function parseTermFields(doc) {
  const fields = [...doc.querySelectorAll('tr')].filter(r => r.cells.length === 2 && !r.querySelector('tr'))
    .map(r => [cleanText(r.cells[0].textContent).replace(/:$/, ''), cleanText(r.cells[1].textContent)])
    .filter(([k, v]) => k && !SKIP.test(k) && !emptyValue(v));
  if (!fields.length) throw new AppError('missing', txt('err.nothingShown'));
  return fields;
}
// who else is signed up for the date; null when IS does not show the list
export function parseTermMates(doc) {
  const t = [...doc.querySelectorAll('table')].find(t => !t.querySelector('table') && /Jméno/.test(t.rows[0]?.textContent || ''));
  if (!t) return null;
  const head = cellTexts(t.rows[0]), col = h => head.findIndex(x => x.startsWith(h));
  return [...t.rows].slice(1).map(r => ({ name: cleanText(r.cells[col('Jméno')]?.textContent), study: cleanText(r.cells[col('Identifikace')]?.textContent) })).filter(p => p.name);
}

// ---- the plan of the whole study ("Kontrola plánu"): semesters, groups of subjects and what is done of them ----
// null when the study has none. A state IS says in a word not known here is kept as that word.
export function parsePlan(doc) {
  ownPage(doc, 'studijni_povinnosti.pl');
  const t = leafTables(doc).find(t => [...t.rows].some(r => { const c = cellTexts(r); return c[0] === 'Kód' && c.includes('Kredity') && c.includes('Stav'); }));
  if (!t) return null;
  const stateOf = s => /^NEZAPS/i.test(s) ? '' : /^ZAPS/i.test(s) ? 'now' : /^(SPLN|UZN)/i.test(s) ? 'done' : s.toLowerCase();
  const blocks = []; let head = [], block, group;
  for (const r of t.rows) {
    const c = cellTexts(r), line = c.filter(Boolean).join(' ');
    if (!line) continue;
    if (c[0] === 'Kód') { head = c; continue; }
    if (/^Skupina předmětů/.test(line)) {
      const [, name, rest] = /^Skupina předmětů\s+(.*?)(?:\s+-\s+(.*))?$/.exec(line), lack = /chybí\s+(\d+)\s+(kredit|předmět)/.exec(rest || '');
      group = { name, kind: /^povinně volitelných/.test(name) ? 'elective' : /^povinných/.test(name) ? 'must' : '', missing: lack ? +lack[1] : 0, unit: lack?.[2] === 'kredit' ? 'credits' : 'subjects', subjects: [] };
      block?.groups.push(group);
    } else if (c.length === 1) {
      const m = /^(\d+\. semestr)\s*([ZL]S \d{4}\/\d{4})?/.exec(line);
      blocks.push(block = { title: m ? m[1] : line, period: m?.[2] || '', groups: [] }); group = null;
    } else if (group && c.length >= head.length && head.length) {
      // a subject not open in the coming semesters has no link to its syllabus, only the number at the star of favourites
      const x = Object.fromEntries(head.map((h, i) => [h, c[i]]));
      group.subjects.push({ code: x['Kód'], name: x['Název předmětu'], predmet: (r.innerHTML.match(/[?;&]predmet=(\d+)/) || r.innerHTML.match(/id="fav_(\d+)"/))?.[1] || '', end: x['Ukončení'] || '', credits: decimal(x['Kredity']) || 0, state: stateOf(x['Stav'] || '') });
    }
  }
  const total = /(\d+(?:,\d+)?) získan\S* ze? (\d+)/.exec(cleanText(doc.body.textContent)), full = blocks.filter(b => b.groups.some(g => g.subjects.length));
  if (!full.length) throw unknownPage();
  return { earned: total ? decimal(total[1]) : 0, needed: total ? +total[2] : 0, blocks: full };
}

// ---- hand-ins, online tests and e-outlines: only their lists ----
// IS has a table for each state: open for files, handed in and confirmed (with points), and closed without a confirmation.
export function parseHandins(doc) {
  const stateOf = t => { const h = t.rows[0].textContent; return !/Dokdy/.test(h) ? '' : /Vkládat soubory/.test(h) ? 'open' : !/Zobrazit soubory/.test(h) ? '' : /Body/.test(h) ? 'done' : 'shut'; };
  return leafTables(ownPage(doc, 'odevzdavarny.pl')).flatMap(t => { const state = stateOf(t); return !state ? [] : recordsOf(t).filter(r => r['Název'] && r['Název'] !== 'Název').map(r => {
    // a deadline without a clock time is the end of that day
    const day = isoDate(r['Dokdy']), points = decimal(r['Body'] || '');
    return { state, subject: r['Název předmětu'] || '', name: r['Název'], iso: day && (day.includes('T') ? day : day + 'T23:59'), files: parseInt(r['Počet souborů'], 10) || 0, points: Number.isFinite(points) ? points : null };
  }); });
}
// Opening a test (?test=ID) starts it for good and uses up an attempt, so those links are never read, stored or offered.
export function parseQuizzes(doc) {
  const t = leafTables(ownPage(doc, 'psani_testu.pl')).find(t => /Název testu/.test(t.rows[0].textContent));
  return !t ? [] : recordsOf(t).filter(r => r['Název testu']).map(r => ({ title: r['Název testu'], time: r['Doba trvání'] || '' }));
}
// `p` is the success in percent by IS itself: where points are taken off for mistakes it is not points out of the maximum
export function parseDoneQuizzes(doc) {
  const t = leafTables(ownPage(doc, 'psani_testu.pl')).find(t => /Dosaženo bodů/.test(t.rows[0].textContent));
  const points = v => { const n = decimal(v || ''); return Number.isFinite(n) ? n : null; };
  return !t ? [] : recordsOf(t).filter(r => r['Název testu']).map(r => ({ title: r['Název testu'], v: points(r['Dosaženo bodů']), m: points(r['Max. bodů']), p: points(r['Úspěšnost']), when: isoDate(r['Odevzdáno'] || '') || '' }));
}
export function parseOutlines(doc) {
  const t = leafTables(ownPage(doc, 'seznam_osnov.pl')).find(t => /Název osnovy/.test(t.rows[0].textContent));
  return !t ? [] : [...t.rows].flatMap(row => {
    const id = [...row.querySelectorAll('a')].map(a => a.getAttribute('href')?.match(/[?;&]osnova=(\d+)/)?.[1]).find(Boolean);
    return !id || row.cells.length < 2 ? [] : [{ id, subject: cleanText(row.cells[0].textContent), name: cleanText(row.cells[1].textContent) }];
  });
}

// ---- timetable and files ----
export function parseWeek(doc) {
  const out = { week: [], since: null, valid: null }, notes = {};
  for (const r of doc.querySelectorAll('tr')) { const c = cellTexts(r); if (c.length === 2 && /^\(\d+\)$/.test(c[0])) notes[c[0].slice(1, -1)] = c[1]; }
  const t = leafTables(doc).find(t => /Místnost/.test(t.rows[0].textContent));
  const v = cleanText(doc.body.textContent).match(/Platnost: (\d\d?)\. (\d\d?)\. (\d{4}) - (\d\d?)\. (\d\d?)\. (\d{4})/);
  if (!t && !v) throw unknownPage();
  for (const r of t ? recordsOf(t) : []) {
    if (!r['Den'] || !r['Od']) continue;
    const refs = r['Předmět']?.match(/\(([\d,]+)\)/)?.[1].split(',') || [];
    out.week.push({ d: r['Den'], from: r['Od'].replace('.', ':'), to: r['Do'].replace('.', ':'), code: r['Kód'], type: r['Akce'], room: r['Místnost'], note: refs.map(n => notes[n]).filter(n => /týd/i.test(n || '')).join(', ') });
  }
  if (v) { out.since = isoDay(v[1], v[2], v[3]); out.valid = isoDay(v[4], v[5], v[6]); }
  return out;
}
// one folder of the document server: its files and the folders in it
export function parseFolder(doc) {
  const out = { files: [], folders: [] };
  for (const r of ownPage(doc, 'slozka.pl').querySelectorAll('tr')) {
    if (r.querySelector('table')) continue;
    const links = [...r.querySelectorAll('a')].map(a => a.getAttribute('href') || ''), dates = r.textContent.match(/\d\d\.\d\d\.\d{4}/g);
    if (!dates) continue;
    const dok = links.map(h => h.match(/(?:download=|dokumenty_cteni\.pl\?.*dok=)(\d+)/)?.[1]).find(Boolean);
    const type = (r.querySelector('[data-sysid^="mime-"]')?.getAttribute('data-sysid') || '').slice(5).replace(/[^a-z0-9]/g, '').slice(0, 8);
    if (dok) out.files.push({ dok, name: cellTexts(r).find(Boolean), date: isoDate(dates.at(-1)), type });
    const sub = links.map(h => h.match(/^slozka\.pl\?;?id=(\d+)/)?.[1]).find(Boolean);
    if (sub) out.folders.push(sub);
  }
  return out;
}

// ---- "Hodnocení úspěšnosti předmětů" ----
// the same semester of the last year that IS has results for
export function parsePastPeriod(doc, now) {
  return [...doc.querySelectorAll('tr')].filter(r => !r.querySelector('table')).map(r => {
    const t = cleanText(r.textContent).match(/(ZS|LS) (\d{4})\/\d{4}/), id = r.querySelector('a[href*="obdobi="]')?.getAttribute('href').match(/obdobi=(\d+)/)?.[1];
    return t && id && t[1] === now.half && +t[2] < now.year ? { id, year: +t[2], name: t[0] } : null;
  }).filter(Boolean).sort((a, b) => b.year - a.year)[0];
}
// code of the subject -> address of its results
export function parseStatsLinks(doc) {
  const rows = [...doc.querySelectorAll('tr')].filter(r => !r.querySelector('table') && r.cells.length), out = new Map();
  if (!rows.some(r => r.querySelector('a[href*="predmet="]'))) throw unknownPage();
  for (const r of rows) { const code = cleanText(r.cells[0].textContent); if (!out.has(code)) out.set(code, [...r.querySelectorAll('a')].map(a => a.getAttribute('href')).find(h => /^hodnoceni\.pl\?.*predmet=/.test(h))); }
  return out;
}
export function parseStats(doc, period) {
  const table = [...doc.querySelectorAll('table')].find(t => !t.querySelector('table') && /^\s*Termín/.test(t.rows[0]?.textContent || ''));
  const n = +cleanText(doc.body.textContent).match(/Všechny termíny \(účast: (\d+)\)/)?.[1];
  if (!table || !n) return null;
  const [head, ...terms] = [...table.rows].map(cellTexts);
  const total = head.slice(1).map((name, i) => [name, terms.reduce((a, t) => a + (+t[i + 1] || 0), 0)]);
  const passes = name => /^([A-E]|zap|započteno|prospěl\/?a?)$/i.test(name);
  return { period, n,
    passed: total.filter(x => passes(x[0])).reduce((a, x) => a + x[1], 0),
    first: head.slice(1).reduce((a, name, i) => a + (passes(name) ? +terms[0]?.[i + 1] || 0 : 0), 0),
    grades: total };
}

// ---- syllabus ----
// how the grade is put together, for the student's own form of study; undefined when the page has no such table
export function parseRating(doc, program) {
  const all = leafTables(doc);
  if (!all.length) throw unknownPage();
  const t = all.find(t => { const last = cellTexts(t.rows[t.rows.length - 1]); return last[0] === 'Celkem' && last.some(x => x.includes('%')); });
  const col = /komb/.test(program) ? 2 : 1;
  return t && [...t.rows].slice(1, -1).map(cellTexts).map(c => [c[0], parseFloat(c[col])]).filter(x => x[1] > 0);
}
export function parseSyllabus(doc, program = '') {
  const rows = [...doc.querySelectorAll('tr')], label = r => cleanText(r.cells[0]?.textContent);
  const komb = /komb/.test(program), leaf = r => !r.querySelector('tr');
  const want = ['Způsob ukončení a počet kreditů', 'Typ předmětu', 'Forma výuky a dotace hodin', 'Garant předmětu', 'Garantující ústav', 'Vyučující', 'Prerekvizity', 'Jazyk výuky'];
  const fields = [];
  for (const w of want) {
    const r = rows.find(r => r.cells.length === 2 && leaf(r) && label(r).startsWith(w));
    if (!r) continue;
    let value = spacedText(doc, r.cells[1]);
    // teachers are listed one after another, each ending with the roles in brackets
    if (w === 'Vyučující') value = value.split(/(?<=\))\s+/).join(' · ');
    // "prezenční, 2/2 (počet hodin …)kombinovaná, 16/0": the student's own form, in words
    if (w === 'Forma výuky a dotace hodin') {
      const f = [...value.matchAll(/(prezenční|kombinovan[^\s,]*)[^,]*,\s*(\d+)\s*\/\s*(\d+)/g)].find(m => komb === /^komb/.test(m[1])) || null;
      value = f ? (komb ? `${f[2]}${txt('err.hoursLec')}${f[3]}${txt('err.hoursSem')}` : `${f[2]}${txt('err.hoursLec')}${f[3]}${txt('err.hoursWeek')}`) : '';
    }
    if (!emptyValue(value)) fields.push([w === 'Forma výuky a dotace hodin' ? txt('err.hoursLabel') : w, value]);
  }
  const heads = ['Cíl předmětu', 'Obsah předmětu', 'Studijní aktivity', 'Požadavky na ukončení', 'Rozložení požadavků', 'Studijní literatura', 'Zařazení předmětu'];
  const at = s => rows.findIndex(r => label(r).startsWith(s));
  const pos = Object.fromEntries(heads.map(h => [h, at(h)]));
  const block = h => {
    const a = pos[h];
    if (a < 0) return [];
    const ends = heads.map(x => pos[x]).filter(x => x > a);
    return rows.slice(a + 1, ends.length ? Math.min(...ends) : undefined);
  };
  const text = h => block(h).filter(leaf).map(r => cleanText(r.textContent)).filter(Boolean);
  const goal = text('Cíl předmětu').join(' ').slice(0, 3000);
  // topics: "1. Title (dotace 4/0)", sub-topics "a. …"
  const topics = [];
  for (const r of block('Obsah předmětu')) {
    const l = label(r);
    if (!r.cells[1]) continue;
    const c = r.cells[1].cloneNode(true); c.querySelectorAll('table').forEach(t => t.remove());
    const t = cleanText(c.textContent);
    if (/^\d+\.$/.test(l) && t) {
      const h = /\(dotace\s*(\d+)\s*\/\s*(\d+)\)/.exec(t);
      topics.push({ n: l, t: t.replace(/\s*\(dotace[^)]*\)\s*$/, '').slice(0, 200), h: h ? `${h[1]}/${h[2]}` : '', sub: [] });
    } else if (/^[a-z]\.$/.test(l) && t && topics.length && topics.at(-1).sub.length < 25) topics.at(-1).sub.push(t.slice(0, 240));
  }
  topics.length = Math.min(topics.length, 40);
  // the two tables of hours and percentages: the column of the student's own form of study
  const table = h => {
    const b = block(h).filter(leaf).map(cellTexts), head = b.find(c => c.includes('Druh'));
    if (!head) return [];
    const col = head.findIndex(x => (komb ? /^komb/i : /^prez/i).test(x));
    const name = head.indexOf('Druh'); // columns follow the header, whatever extra cells the page has
    return col < 0 ? [] : b.filter(c => c !== head && c.length === head.length && c[name]).map(c => [c[name], c[col] || '']);
  };
  const num = v => { const n = parseInt(String(v).replace(/\s/g, ''), 10); return Number.isFinite(n) ? n : 0; };
  // IS words it officially ("Absolvování průběžného testu (testů)"): shorter and with a capital
  const tidy = k => { const t = k.replace(/^Absolvování\s+/i, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/(\S+)ého testu/, '$1ý test').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
  const hoursAll = table('Studijní aktivity').map(([k, v]) => [tidy(k), num(v)]);
  const hours = hoursAll.length ? { rows: hoursAll.filter(([k, v]) => v > 0 && !/^Celkem/i.test(k)), total: hoursAll.find(([k]) => /^Celkem/i.test(k))?.[1] || 0 } : null;
  const parts = table('Rozložení požadavků').map(([k, v]) => [tidy(k), num(v)]).filter(([k, v]) => v > 0 && !/^Celkem/i.test(k));
  const rules = { text: text('Požadavky na ukončení').join(' ').slice(0, 2500), parts };
  // literature: "Základní:" / "Doporučená:" start a group
  const lit = [];
  for (const line of text('Studijní literatura')) {
    if (/^[^\d]{3,30}:$/.test(line)) lit.push({ h: line.slice(0, -1), items: [] });
    else { (lit.at(-1) || lit[lit.push({ h: '', items: [] }) - 1]).items.push(line.slice(0, 320)); }
  }
  for (const g of lit) g.items.length = Math.min(g.items.length, 15);
  if (!fields.length && !goal && !topics.length) throw new AppError('missing', txt('err.syllabus'));
  return { fields, goal, topics, hours, rules, lit: lit.filter(g => g.items.length) };
}

// ---- people ----
// One match: IS answers with that person's card; several: with a list of links "clovek.pl?zpet=…;id=N".
export function parsePeople(doc) {
  const one = /^Lidé na MENDELU - (.+)/.exec(cleanText(doc.title));
  if (one) {
    const id = doc.querySelector('.breadcrumb-item a[href*="clovek.pl?id="]')?.getAttribute('href')?.match(/[?;]id=(\d+)/)?.[1];
    return id ? [{ id, name: cleanText(one[1]), unit: '' }] : [];
  }
  const out = [], seen = new Set();
  for (const a of doc.querySelectorAll('form a[href*="clovek.pl?zpet="]')) {
    const id = a.getAttribute('href').match(/;id=(\d+)$/)?.[1], name = cleanText(a.textContent);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name, unit: cleanText(a.nextSibling?.textContent || '').replace(/^[-–]\s*/, '').slice(0, 80) });
    if (out.length >= 20) break;
  }
  return out;
}
export function parsePerson(doc) {
  const name = cleanText(doc.title.replace(/^Lidé na MENDELU - /, ''));
  // the e-mail sits in its own cell; the position follows in the cell that holds the name and the number
  let box = [...doc.querySelectorAll('td')].filter(c => /Univerzitní e-mail:/.test(c.textContent) && ![...c.querySelectorAll('td')].some(x => /Univerzitní e-mail:/.test(x.textContent))).pop();
  while (box && !/Identifikační číslo/.test(box.textContent)) box = box.parentElement?.closest('td');
  const text = cleanText(box?.textContent || '');
  const m = /Univerzitní e-mail:\s*([\w.-]+)\s*\[at\]\s*([\w.-]+)/.exec(text);
  const email = m ? m[1] + '@' + m[2] : '';
  const role = m ? cleanText(text.slice(m.index + m[0].length)).replace(/\)(?=[A-ZÁ-Ž])/g, ') · ').slice(0, 600) : '';
  const rows = [...doc.querySelectorAll('tr')].filter(r => r.cells.length === 2 && !r.querySelector('tr'));
  const want = ['Telefon do zaměstnání', 'Označení kanceláře', 'Konzultační hodiny', 'Poznámka', 'Klíčové slovo'];
  const fields = [];
  for (const w of want) {
    const r = rows.find(r => cleanText(r.cells[0].textContent).startsWith(w));
    const v = r ? cleanText(r.cells[1].textContent).slice(0, 400) : '';
    if (!emptyValue(v)) fields.push([w.replace(/ do zaměstnání$/, ''), v]);
  }
  if (!email && !fields.length) throw new AppError('missing', txt('err.personCard'));
  return { name, email, role, fields };
}
// the address of the list of classmates: all of them, or the seminar group
export function parseClassmatesLink(doc, code, group) {
  const row = [...doc.querySelectorAll('tr')].find(r => !r.querySelector('tr') && cleanText(r.cells[0]?.textContent) === code);
  const hrefs = [...(row?.querySelectorAll('a[href*="spoluzaci.pl?predmet"]') || [])].map(a => a.getAttribute('href'));
  const href = group ? hrefs.find(h => /skupina=\d/.test(h) && !/email|vyucujici/.test(h)) : hrefs.find(h => !/skupina|vyucujici|email/.test(h));
  if (!href || !/^\/auth\/student\/spoluzaci\.pl\?[\w=;.-]+$/.test(href)) throw new AppError('missing', txt('err.noMatesList'));
  return href;
}
export function parseClassmates(doc) {
  const t = [...doc.querySelectorAll('table')].find(t => !t.querySelector('table') && /Jméno spolužáka/.test(t.rows[0]?.textContent || ''));
  if (!t) throw new AppError('missing', txt('err.noList'));
  const more = [...doc.querySelectorAll('table')].some(x => !x.querySelector('table') && /^\d+–\d+$/.test(cleanText(x.rows[0]?.cells[2]?.textContent)));
  return { people: [...t.rows].slice(1).map(r => ({ name: cleanText(r.cells[1]?.textContent), study: cleanText(r.cells[2]?.textContent) })).filter(p => p.name), more };
}

// ---- documents and eduroam ----
export function parseDocuments(doc) {
  const rows = [...doc.querySelectorAll('tr')].filter(r => !r.querySelector('tr'));
  const head = rows.find(r => /Název souboru/.test(r.textContent) && r.children.length > 5);
  if (!head) throw new AppError('missing', txt('docs.fail'));
  const cols = [...head.children].map(c => cleanText(c.textContent));
  const out = [];
  for (const r of rows) {
    const a = r.querySelector('a[href*="zobrazeni.pl?dok="]');
    if (!a || r.children.length !== cols.length) continue;
    const cell = n => cleanText(r.children[cols.indexOf(n)]?.textContent), m = /(\d+)\.(\d+)\.(\d{4})(?: (\d+):(\d+))?/.exec(cell('Vyvěšeno'));
    out.push({ id: /dok=(\d+)/.exec(a.getAttribute('href'))[1], title: cell('Dokument'), file: cell('Název souboru'), size: cell('Velikost'), lang: cell('Jazyk dokumentu'), confirm: /^ano/i.test(cell('Potvrzovaný')),
      iso: m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}T${(m[4] || '0').padStart(2, '0')}:${m[5] || '00'}` : '' });
  }
  return out;
}
export function parseCertificate(doc) {
  const text = spacedText(doc, doc.body), m = text.match(/certifikát ze dne (\d\d?)\. ?(\d\d?)\. ?(\d{4})/);
  return { date: m ? isoDay(m[1], m[2], m[3]) : null, password: text.match(/použijte prosím heslo (\S+)/)?.[1] || null };
}

// ---- ISKaM: the canteen account ----
const czk = s => { const m = /-?\d[\d\s\u00a0]*(?:[.,]\d+)?/.exec(s || ''); return m ? Number(m[0].replace(/[\s\u00a0]/g, '').replace(',', '.')) : NaN; };
export function parseKonto(doc) {
  const row = doc.querySelector('.vyskaRiadkuKonto'), link = row?.querySelector('a[href*="/Konta/PrevodyUhrady/"]')?.getAttribute('href') || '', balance = czk(row?.children[1]?.textContent);
  if (!row || !Number.isFinite(balance) || !/^\/Konta\/PrevodyUhrady\/[0-9A-Fa-f]+$/.test(link)) throw new AppError('missing', txt('konto.fail'));
  return { balance, link };
}
export function parseKontoHistory(doc) {
  const out = [];
  for (const r of doc.querySelectorAll('tr')) {
    if (r.children.length !== 8 || r.querySelector('tr')) continue;
    const c = [...r.children].map(x => cleanText(x.textContent)), m = /^(\d+)\.(\d+)\.(\d{4}) (\d+):(\d+)/.exec(c[0]);
    if (!m) continue;
    const top = c[4] !== '', amount = czk(top ? c[4] : c[5]);
    if (Number.isFinite(amount)) out.push({ iso: `${isoDay(m[1], m[2], m[3])}T${m[4].padStart(2, '0')}:${m[5]}`, kind: top ? 'top' : 'spend', amount, after: czk(c[6]), desc: c[3] });
  }
  return out;
}

// ---- the menus of the canteens (skm.mendelu.cz) ----
// Every place has a box of its own with days (h3), under each a table of dishes or a sentence why there is none.
const czDay = s => { const m = /(\d+)\.\s*(\d+)\.\s*(\d{4})/.exec(s); return m ? isoDay(m[1], m[2], m[3]) : null; };
// what the dishes are made of: the page carries it as JSON in a script, by the number of the dish; it is only read, never run
function compositions(doc) {
  for (const s of doc.querySelectorAll('script')) {
    const text = s.textContent, from = text.search(/slozeniObj\s*=\s*\{/);
    if (from < 0) continue;
    // the object ends where its first bracket closes; brackets inside strings do not count
    let depth = 0, end = 0;
    for (const m of text.slice(from).matchAll(/"(?:[^"\\]|\\.)*"|[{}]/g)) {
      if (m[0] === '{') depth++; else if (m[0] === '}' && !--depth) { end = from + m.index + 1; break; }
    }
    try { return JSON.parse(text.slice(text.indexOf('{', from), end)); } catch { return {}; }
  }
  return {};
}
function parseDish(r, student, made) {
  const cell = r.querySelector('.j-nazev'), all = cleanText(cell?.textContent), allergens = {};
  for (const s of cell?.querySelectorAll('[title^="Alergen"]') || []) { const m = /č\.\s*(\d+)/.exec(s.title); if (m && +m[1] < 100) allergens[+m[1]] = 1; } // 1001 and the like only say which cereal it is
  const price = student < 0 ? NaN : czk(r.children[student]?.textContent);
  const id = cell?.querySelector('.j-slozeni')?.dataset.slozeniJidla, list = Array.isArray(made[id]?.slozeni) ? made[id].slozeni : [];
  return { name: cleanText(cell?.querySelector('.j-slozeni')?.textContent || all.replace(/\s*\([\d,\s]*\)$/, '')).replace(/^\d+\.\s+/, ''), price: Number.isFinite(price) ? price : null, allergens: Object.keys(allergens).map(Number),
    made: list.map(x => cleanText(String(x))).filter(Boolean) };
}
export function parseMenus(doc) {
  const places = [], made = compositions(doc);
  for (const board of doc.querySelectorAll('.notice-board-1')) {
    const box = board.closest('div[id]'), name = cleanText(board.querySelector('strong')?.textContent);
    if (!box || !name || !box.querySelector('h3') || places.some(p => p.id === box.id)) continue;
    const days = [];
    for (const h of box.querySelectorAll('h3')) {
      const day = { iso: czDay(h.textContent), dishes: [], note: '' }; // no date: offered every day
      for (let e = h.nextElementSibling; e && e.tagName !== 'H3'; e = e.nextElementSibling) {
        if (e.matches('.oznameni')) day.note = cleanText(e.textContent);
        if (!e.matches('table.jidelnicek')) continue;
        // where the canteen hides its prices (sold by weight), they are not shown here either
        const student = e.matches('.j-bezCeny') ? -1 : [...(e.rows[0]?.cells || [])].findIndex(c => c.querySelector('[title="Student"]'));
        let kind = '';
        for (const r of e.rows) {
          const k = r.querySelector('.j-kategorie');
          if (k) kind = cleanText(k.textContent);
          else if (r.matches('.jidlo')) { const d = parseDish(r, student, made); if (d.name) day.dishes.push({ kind, ...d }); }
        }
      }
      days.push(day);
    }
    const said = [...box.querySelectorAll('.p-info')].map(p => cleanText(p.textContent)), shut = /uzavřen\S* od (\d+\.\s*\d+\.\s*\d{4}) do (\d+\.\s*\d+\.\s*\d{4})/.exec(said.join(' '));
    // "Po-Čt 8:00 - 15:00 výdej pizzy 10:30 - 14:30": what counts is when food is served
    const hours = [...cleanText(board.textContent).matchAll(/(Po\s*-\s*Čt|Po\s*-\s*Pá|Pá)\s+(\d+:\d\d)\s*-\s*(\d+:\d\d)(?:\s+výdej\D*(\d+:\d\d)\s*-\s*(\d+:\d\d))?/g)].map(m => ({ days: m[1].replace(/\s/g, ''), from: m[4] || m[2], to: m[5] || m[3] }));
    places.push({ id: box.id, name, address: cleanText(board.querySelector('em')?.textContent), hours, closed: shut ? { from: czDay(shut[1]), to: czDay(shut[2]) } : null, days });
  }
  if (!places.length) throw unknownPage();
  return places;
}

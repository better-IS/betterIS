import { HANDIN, KEEP, actIS, eduroamInfo, isHandin, keepFailed, loadClassmates, loadIS, loadPerson, loadSyllabus, loadTermDetail, searchPeople } from '../core/data.js';
import { codeOf } from '../core/errors.js';
import { LANG, LANGS, loc, plu, setLang, txt } from '../core/i18n.js';
import { toDoc } from '../core/net.js';
import { ownTerms, parseAttendance, parseAutoPoints, parseClassmates, parseDocuments, parseDoneQuizzes, parseFolder, parseGrades, parseHandins, parseHome, parseKonto, parseMenus, parseOutlines, parsePerson, parsePlan, parsePoints, parseQuizzes, parseRating, parseStatsLinks, parseSubjects, parseSyllabus, parseTermFields, parseTerms, parseTestPoints, parseWatched, parseWeek } from '../core/parse.js';
import { SCHEMA, keepActed, migrate, newer, settled } from '../core/store.js';
// Tests of net.js, parse.js, data.js and store.js against the made-up IS in fake.js.
const reset = m => { hits = []; mode = m || {}; };
const codes = async fn => { try { await fn(); return ''; } catch (e) { return codeOf(e); } };
const fails = async fn => { try { await fn(); return ''; } catch (e) { return e.message; } };

(async () => {
  reset();
  const first = await loadIS();
  check('plné načtení bez varování', !first.warnings.length, first.warnings);
  check('předmět, body, rozvrh, soubory', first.subjects[0].points === 8 && first.week.length === 1 && first.files.length === 1 && first.subjects[0].rating.length === 2, first);
  const st = first.subjects[0].stats;
  check('úspěšnost z loňského zimního semestru', st && st.period === 'ZS 2025/2026' && st.passed === 6 && st.n === 10 && st.first === 3, st);

  reset();
  const light = await loadIS(() => {}, first);
  check('běžné otevření = 3 požadavky', hits.length === 3, hits);
  check('uložená data zůstávají', light.files.length === 1 && light.subjects[0].stats.passed === 6, light);

  reset();
  const old = { ...first, times: { hourly: 0, daily: Date.now() } };
  await loadIS(() => {}, old);
  check('po hodině se nestahují sylaby ani úspěšnost', hits.length > 2 && !hits.some(h => /syllabus|hodnoceni/.test(h)), hits);

  reset({ down: 'terminy' });
  const broken = keepFailed(await loadIS(() => {}, first), first);
  check('výpadek termínů nechá poslední uložené', broken.terms.length === 1 && broken.kept.includes('terms'), broken);

  reset({ hang: 'moje_studium' });
  check('když IS neodpovídá, načtení skončí chybou', /neodpovídá/.test(await fails(() => loadIS())), hits);
  reset({ blip: 'moje_studium' });
  check('jedno upadlé spojení zachrání druhý pokus', (await loadIS()).subjects.length > 0, hits);
  reset({ cut: 'moje_studium' });
  check('trvalý výpadek skončí po dvou pokusech', /Failed to fetch/.test(await fails(() => loadIS())) && hits.filter(h => h.includes('moje_studium')).length === 2, hits);
  reset({ cut: 'ihned' });
  check('odhlášení se po upadlém spojení neopakuje', /Failed to fetch/.test(await fails(() => actIS('odhlasit', '1', '2', '4'))) && hits.filter(h => h.includes('ihned')).length === 1, hits);

  reset({ busy: 'moje_studium' });
  check('krátká chyba serveru se zkusí znovu', (await loadIS()).subjects.length > 0, hits);
  reset();
  const whole = await loadIS();
  for (const [page, label, kept] of [['prubezne', 'points', d => d.subjects[0].points === 8], ['slozka', 'files', d => d.files.length === 1], ['psani_testu', 'quizzes', d => d.quizzes.length === 2]]) {
    reset({ broken: page });
    const d = keepFailed(await loadIS(() => {}, whole, true), whole);
    check('stránka o výpadku nesmaže ' + label, d.warnings.some(w => w.startsWith(label)) && kept(d), [d.warnings, d.kept]);
  }
  reset({ broken: 'slozka' });
  const holed = keepFailed(await loadIS(() => {}, whole, true), whole);
  reset();
  const soon = await loadIS(() => {}, holed);
  check('hned poté se soubory z mezipaměti nečtou', soon.warnings.length === 1 && !hits.some(h => h.includes('slozka')), hits);
  reset();
  const retried = await loadIS(() => {}, holed, false, true);
  check('„Zkusit znovu“ dočte, co chybělo', !retried.warnings.length && hits.some(h => h.includes('slozka')) && !hits.some(h => /syllabus|hodnoceni/.test(h)), hits);
  const renamed = new DOMParser().parseFromString('<table id="table_1"><tr><td>Kód</td><td>Datum</td><td>Druh (forma)</td></tr><tr><td>A</td><td>14.01.2027 15:00</td><td><a href="?termin=4;odhlasit_ihned=1">o</a></td></tr></table>', 'text/html');
  let unread = ''; try { parseTerms(renamed, 'table_1'); } catch (e) { unread = e.message; }
  check('přejmenovaný sloupec není prázdný seznam', unread === 'unknown page', unread);
  const real = window.fetch;
  window.fetch = async () => new Response('<html><body>' + renamed.body.innerHTML + '</body></html>');
  const said = await fails(() => actIS('odhlasit', '1', '2', '4'));
  window.fetch = real;
  check('nečitelný seznam nepotvrdí odhlášení', /nepodařilo ověřit/.test(said), said);

  reset();
  const calm = await loadIS();
  { const real = window.fetch; let tries = 0;
    window.fetch = (url, o) => { if (/moje_studium|foto|list\.pl\?studium=1;obdobi=2;lang/.test(url)) return real(url, o); tries++; return Promise.reject(new DOMException('timeout', 'TimeoutError')); };
    await loadIS(() => {}, calm, true);
    window.fetch = real;
    check('po třech bez odpovědi dost', tries <= 4, tries);
  }

  reset();
  const att = (await loadIS()).attendance;
  check('docházka: značky podle ikon', att['EBC-ALG'].length === 1 && att['EBC-ALG'][0].marks.map(m => m[1]).join() === 'absent,present' && att['EBC-ALG'][0].marks[0][0] === '2026-09-25' && att['EBC-ALG'][0].marks[0][2] === 'Absence', att);
  const attPrev = await loadIS(); const attAgain = await loadIS(() => {}, attPrev);
  check('docházka se z mezipaměti drží', JSON.stringify(attAgain.attendance) === JSON.stringify(attPrev.attendance), attAgain.attendance);
  reset();
  const detail = await loadTermDetail('terminy_info.pl?termin=4;lang=cz', true);
  check('detail termínu bez prázdných a známých polí', detail.fields.some(f => f[0] === 'Termín vypsal' && f[1] === 'doc. Test') && !detail.fields.some(f => /Poznámka|Termín pro předmět/.test(f[0])), detail.fields);
  check('spolužáci na termínu', detail.people.length === 1 && detail.people[0].name === 'Jan Novák' && !('mail' in detail.people[0]), detail.people);
  check('cizí adresa se jako detail nenačte', /Neplatný/.test(await fails(() => loadTermDetail('https://example.com/x'))));
  const syl = await loadSyllabus('5');
  check('sylabus: garant, vyučující po jednom, cíl a obsah', syl.fields.some(f => f[0] === 'Garant předmětu') && syl.fields.find(f => f[0] === 'Vyučující')[1] === 'Ing. A (cvičící) · Ing. B (přednášející)' && syl.goal === 'Naučit se algoritmy.' && syl.topics.map(t => t.t).join() === 'Úvod,Cykly' && syl.topics[0].h === '4/0' && syl.topics[0].sub.join() === 'Co je algoritmus,Složitost', syl);
  check('sylabus: dotace hodin a typ předmětu ve slovech', syl.fields.find(f => f[0] === 'Hodin výuky')?.[1] === '2 h přednášek a 2 h cvičení týdně' && syl.fields.find(f => f[0] === 'Typ předmětu')?.[1] === 'povinný', syl.fields);
  check('sylabus: hodnocení a hodiny pro prezenční studium', JSON.stringify(syl.rules.parts) === '[["Průběžný test",30],["Závěrečný test",70]]' && syl.rules.text === 'Průběžný a závěrečný test.' && JSON.stringify(syl.hours) === '{"rows":[["Přednáška",28],["Cvičení",28]],"total":56}', [syl.rules, syl.hours]);
  const sylK = await loadSyllabus('5', 'PEF B-XYZ komb · sem 1');
  check('sylabus: kombinované studium má svoje sloupce', JSON.stringify(sylK.rules.parts) === '[["Průběžný test",40],["Závěrečný test",60]]' && JSON.stringify(sylK.hours.rows) === '[["Konzultace",16]]' && sylK.fields.find(f => f[0] === 'Hodin výuky')[1] === '16 h přednášek a 0 h cvičení za semestr', [sylK.rules, sylK.hours, sylK.fields]);
  check('sylabus: literatura po skupinách', JSON.stringify(syl.lit) === '[{"h":"Základní","items":["VZOROVÁ 2022. Algoritmizace."]},{"h":"Doporučená","items":["Naučte se C++."]}]', syl.lit);
  const seminar = await loadClassmates('1', '2', 'EBC-ALG', true), everyone = await loadClassmates('1', '2', 'EBC-ALG', false);
  check('spolužáci: cvičení a celý předmět', seminar.people.length === 1 && everyone.people.length === 2 && !hits.some(h => /email=1/.test(h) && !h.includes('spoluzaci.pl?studium')), [seminar, everyone]);
  check('neznámý předmět se mezi spolužáky nenajde', /nenabízí/.test(await fails(() => loadClassmates('1', '2', 'NEEXISTUJE', false))));

  const none = await searchPeople('xyz'), few = await searchPeople('Karel'), one = await searchPeople('Pokusek'), tiny = await searchPeople('ba');
  check('hledání lidí: seznam bez duplicit a bez sebe', few.length === 2 && few[0].name === 'Karel Prvý' && few[0].unit === 'ÚKE AF' && few[1].id === '900003', few);
  check('hledání lidí: jediný nález je rovnou osoba, nic a málo znaků jsou prázdné', one.length === 1 && one[0].id === '900001' && one[0].name === 'Ing. Karel Pokusek, Ph.D.' && !none.length && !tiny.length, [one, none, tiny]);
  const person = await loadPerson('900001');
  check('karta osoby: e-mail, funkce, kancelář a konzultační hodiny', person.email === 'karel.pokusek@mendelu.cz' && person.role.includes('(PEF) · Dohoda') && person.fields.some(f => f[0] === 'Telefon' && f[1] === '+420 500 000 000') && person.fields.some(f => f[0] === 'Konzultační hodiny') && !person.fields.some(f => /Poznámka|ORCID/.test(f[0])), person);
  check('karta osoby: cizí číslo se nenačte', /Neplatná/.test(await fails(() => loadPerson('1;x=2'))));

  reset();
  const withType = (await loadIS()).files[0];
  check('typ souboru se čte z ikonky v seznamu', withType && withType.type === 'pdf', withType);

  const oldSaved = await loadIS(); oldSaved.files.forEach(f => delete f.type);
  const refreshed = await loadIS(() => {}, migrate(oldSaved));
  check('soubory bez uloženého typu se načtou znovu a doplní typ', refreshed.files.length && refreshed.files.every(f => f.type === 'pdf'), refreshed.files);

  reset({ odevzd: true });
  const hand = (await loadIS()).terms.find(t => t.where === HANDIN);
  check('odevzdávárna bez času končí koncem dne', hand && hand.iso === '2026-12-20T23:59', hand);
  {const heads = ['Název předmětu', 'Název', 'Typ', 'Vypsáno pro', 'Dokdy', 'Téma'], none = '<tr><td colspan="11">Nenalezena žádná vyhovující data.</td></tr>';
  const tab = (last, rows) => table('<thead>' + tr(...heads, ...last) + '</thead><tbody>' + rows + '</tbody>');
  const A = ['Podrobnosti', 'Počet souborů', 'Pokyny', 'Vypsal', 'Vkládat soubory'], B = ['Otevřená', 'Body', 'Podrobnosti', 'Počet souborů', 'Pokyny', 'Vypsal', 'Zobrazit soubory'], C = B.filter(x => x !== 'Body');
  const hands = (a, b, c) => parseHandins(new DOMParser().parseFromString('<form action="odevzdavarny.pl"></form>' + tab(A, a) + tab(B, b) + tab(C, c), 'text/html'));
  const got = hands(tr('Algoritmizace', 'Projekt', '', 'Cv Pá', '20.12.2026 18:00', '', '', '2', '', 'X', ''), tr('Algoritmizace', 'Úkol 1', '', '', '01.12.2026', '', '', '7,5', '', '1', '', 'X', ''), tr('Algoritmizace', 'Úkol 2', '', '', '02.12.2026', '', '', '', '0', '', 'X', ''));
  check('odevzdávárny: tři tabulky, soubory a body', got.map(h => [h.state, h.name, h.iso, h.files, h.points].join('|')).join(' ') === 'open|Projekt|2026-12-20T18:00|2| done|Úkol 1|2026-12-01T23:59|1|7.5 shut|Úkol 2|2026-12-02T23:59|0|', got);
  check('prázdné odevzdávárny nejsou řádky', hands(none, none, none).length === 0, hands(none, none, none));}
  const askedHand = async prev => { hits = []; const d = await loadIS(() => {}, prev); return [hits.some(h => h.includes('odevzdavarny')), d]; };
  reset({ odevzd: true });
  const withOpen = await loadIS(), [reread, again2] = await askedHand(withOpen);
  check('otevřená odevzdávárna se čte při každém načtení a termín se nezdvojí', reread && again2.terms.filter(t => t.where === HANDIN).length === 1, [reread, again2.terms]);
  const [quiet, kept2] = await askedHand({ ...withOpen, handins: withOpen.handins.map(h => ({ ...h, state: 'done' })) });
  check('bez otevřené stačí jednou za hodinu', !quiet && kept2.handins.length === 1, kept2.handins);
  const { handins: _, ...older } = withOpen;
  check('data starší verze bez odevzdáváren si je dočtou', (await askedHand(older))[0]);
  reset({ forbid: 'odevzdavarny' });
  const lostHand = keepFailed(await loadIS(() => {}, withOpen), withOpen);
  check('když se odevzdávárny nenačtou, zůstanou poslední', lostHand.warnings.includes('handins') && lostHand.handins.length === 1 && lostHand.terms.filter(t => t.where === HANDIN).length === 1, lostHand.handins);
  reset({ forbid: 'psani_testu' });
  const refused = await loadIS();
  check('odmítnutá jedna stránka není odhlášení z IS', refused.warnings.includes('quizzes') && refused.subjects.length > 0, refused.warnings);
  reset({ forbid: 'moje_studium' });
  check('odmítnutá první stránka je odhlášení z IS', await codes(() => loadIS()) === 'login');
  const twoLinks = new DOMParser().parseFromString('<table id="table_1"><tr><td>Kód</td><td>Datum termínu</td><td>Druh (forma)</td></tr><tr><td>EBC-ALG</td><td>14.01.2027 15:00</td><td>zkouška <a href="?stary_termin=1;termin=9;odhlasit_ihned=1">o</a></td></tr></table>', 'text/html');
  check('číslo termínu se bere z parametru termin', parseTerms(twoLinks, 'table_1')[0].id === '9', parseTerms(twoLinks, 'table_1')[0]);

  reset({ twoPeople: true });
  check('dva různé odkazy na osobu na úvodní stránce: nic se nečte', await fails(() => loadIS()) === 'unknown page' && !hits.some(h => /foto|rozvrhy/.test(h)), hits);
  reset({ expired: true });
  check('vypršelé přihlášení se pozná', await codes(() => loadIS()) === 'login', hits);

  reset({ registered: false });
  check('odhlášení ověřené seznamem', await actIS('odhlasit', '1', '2', '4') === true, hits);
  reset();
  check('neprovedené odhlášení není úspěch', await actIS('odhlasit', '1', '2', '4') === false, hits);
  reset({ expired: true });
  check('odhlášení s vypršelým přihlášením není úspěch', /Nejsi přihlášený/.test(await fails(() => actIS('odhlasit', '1', '2', '4'))), hits);
  reset({ down: 'ihned' });
  check('chyba IS při odhlášení není úspěch', /IS 500/.test(await fails(() => actIS('odhlasit', '1', '2', '4'))), hits);
  reset({ hang: 'ihned' });
  check('odhlášení bez odpovědi není úspěch', /neodpovídá/.test(await fails(() => actIS('odhlasit', '1', '2', '4'))), hits);
  reset();
  check('nesmyslné číslo termínu se neodešle', /Neplatný/.test(await fails(() => actIS('odhlasit', '1', '2', '4;x'))) && !hits.length, hits);

  reset();
  mode.wifi = '<div>V tomto okamžiku existuje certifikát ze dne 2. 9. 2026, který si můžete stáhnout.</div><div>Pro instalaci uživatelského certifikátu použijte prosím heslo <b>abc.def.1</b></div><ul><li>Stáhnout</li></ul>';
  const wifi = await eduroamInfo();
  check('datum a heslo certifikátu pro eduroam', wifi.date === '2026-09-02' && wifi.password === 'abc.def.1', wifi);
  reset();
  check('bez certifikátu žádné datum ani heslo', (await eduroamInfo()).date === null, hits);
  reset({ expired: true });
  check('eduroam s vypršelým přihlášením', await codes(() => eduroamInfo()) === 'login', hits);

  reset();
  const q = await loadIS();
  check('online testy přiřazené k předmětu', q.quizzes.length === 2 && q.quizzes[0].code === 'EBC-ALG' && q.quizzes[0].name === 'Samotest 1' && q.quizzes[1].code === null, q.quizzes);
  check('žádný test se nespustí ani neuloží', !hits.some(h => /[?;&]test=/.test(h)) && !JSON.stringify(q.quizzes).includes('77'), hits);
  const planned = async prev => { hits = []; await loadIS(() => {}, prev); return hits.some(h => h.includes('studijni_povinnosti')); }, { plan: _p, ...noPlan } = q;
  check('studijní plán se čte jednou denně a starší data si ho dočtou', !await planned(q) && await planned(noPlan) && q.plan === null, q.plan);
  hits = []; await loadIS(() => {}, q);
  const listHits = () => hits.filter(h => h.includes('psani_testu')).map(h => h.includes('vysledky') ? 'v' : 't').sort().join('');
  check('testy k napsání se čtou při každém načtení, výsledky ne', listHits() === 't', hits);
  hits = []; await loadIS(() => {}, { ...q, quizzes: [...q.quizzes, { code: 'EBC-ALG', name: 'Minitest', time: '5 min' }] });
  check('když test ze seznamu zmizí, přečtou se i výsledky', listHits() === 'tv', hits);
  const looked = { ...q, quizAt: Date.now() - 1000, quizzes: [{ code: 'EBC-ALG', name: 'Minitest', time: '5 min' }] };
  const older2 = { ...q, at: new Date(Date.now() - 5000).toISOString() };
  check('čtení zahájené před obnovením testů je nepřepíše', keepActed(older2, looked).quizzes[0].name === 'Minitest' && keepActed(q, { ...looked, quizAt: Date.parse(q.at) - 1 }).quizzes.length === q.quizzes.length && newer(looked, older2), keepActed(older2, looked).quizzes);
  const minus = parseDoneQuizzes(new DOMParser().parseFromString('<form action="psani_testu.pl"></form>' + table('<thead>' + tr('Název testu', 'Dosaženo bodů', 'Max. bodů', 'Úspěšnost', 'Odevzdáno') + '</thead>' + tr('Algoritmizace: Test', '20,50', '100', '47,25 %', '17.12.2026 19:00')), 'text/html'))[0];
  check('úspěšnost testu se bere z IS', minus.p === 47.25 && minus.v === 20.5 && q.done[0].p === null, minus);
  check('odevzdané testy s body a e-osnovy', q.done.length === 1 && q.done[0].code === 'EBC-ALG' && q.done[0].v === 41 && q.done[0].m === 60 && q.done[0].when.startsWith('2026-12-15') && q.outlines.length === 1 && q.outlines[0].id === '31' && q.outlines[0].code === 'EBC-ALG' && !JSON.stringify(q.done).includes('88') && !hits.some(h => /vysledek\.pl|osnova=\d/.test(h)), [q.done, q.outlines]);

  reset({ maintenance: true });
  const m = await loadIS(() => {}, first);
  check('stránka bez termínů je chyba, ne prázdno', m.warnings.includes('terms') && keepFailed(m, first).terms.length === 1, m.warnings);

  reset({ down: 'syllabus' });
  const noSyl = await loadIS();
  reset();
  const again = await loadIS(() => {}, noSyl);
  check('po chybě se stáhne znovu jen to, co selhalo', hits.length === 4 && !again.warnings.length && again.subjects[0].rating.length === 2, hits);

  reset({ down: 'slozka' });
  const noFiles = keepFailed(await loadIS(() => {}, first, true), first);
  reset();
  const later = keepFailed(await loadIS(() => {}, noFiles), noFiles);
  check('selhané soubory nezruší mezipaměť a zůstanou označené', hits.length === 3 && later.warnings.includes('files EBC-ALG') && later.files.length === 1, [hits, later.warnings]);


  reset();
  const rows = (...r) => new DOMParser().parseFromString(table('<thead>' + tr('Kód', 'Datum termínu', 'Druh (forma)', 'Kde', 'Přihlášeno', 'Přihlašování od do / Odhlášení do', 'Operace') + '</thead><tbody>' + r.join('') + '</tbody>', 'table_2'), 'text/html');
  const [open1] = parseTerms(rows(tr('EBC-ALG', '14.01.2027 15:00', 'zkouška', 'Q01 (ČP)', '3/20', '01.12.2026 08:00 – 13.01.2027 12:00 / 13.01.2027 12:00', '<a href="x?termin=5;prihlasit_ihned=1">p</a>')), 'table_2');
  check('řádek termínu: datum, místnost, okno a akce', open1.id === '5' && open1.iso === '2027-01-14T15:00' && open1.where === 'Q01' && open1.from === '2026-12-01T08:00' && open1.regUntil === '2027-01-13T12:00' && open1.canRegister && !open1.canCancel, open1);
  const throws = f => { try { f(); return ''; } catch (e) { return e.code; } }, gradesPage = h => new DOMParser().parseFromString(`<form action="pruchod_studiem.pl"></form><table><thead>${h}</thead><tbody>${tr('EBC-ALG', 'A')}</tbody></table>`, 'text/html');
  check('termín s datem v jiném zápisu se tiše nezahodí', throws(() => parseTerms(rows(tr('EBC-ALG', '14. 1. 2027 15:00', 'zkouška', '', '', '', '<a href="x?termin=5;odhlasit_ihned=1">p</a>')), 'table_2')) === 'page');
  check('přejmenovaný sloupec známek není prázdno', throws(() => parseGrades(gradesPage(tr('Kód', 'Známka')))) === 'page' && parseGrades(gradesPage(tr('Kód', 'Výsledek')))[0].grade === 'A');
  check('řádek bez data se vynechá', parseTerms(rows(tr('EBC-ALG', '', 'zkouška', '', '', '', '')), 'table_2').length === 0);

  // IS's watchdog: on and off are verified against the list, nothing else is touched
  reset({ watching: false });
  const wRow = parseTerms(new DOMParser().parseFromString(terms(true), 'text/html'), 'table_2')[0];
  check('řádek plného termínu: jde hlídat, ještě se nehlídá', wRow.id === '7' && wRow.canWatch && !wRow.watched && !wRow.canRegister, wRow);
  check('zapnutí hlídání, které IS neprovedl, není úspěch', await actIS('hlidat', '1', '2', '7') === false && hits.some(h => /termin=7;studium=1;obdobi=2;lang=cz;aktivace=1/.test(h)), hits);
  reset({ watching: true });
  check('zapnutí hlídání ověřené seznamem', await actIS('hlidat', '1', '2', '7') === true && hits.every(h => !/_ihned/.test(h)), hits);
  check('hlídaný termín se pozná', parseTerms(new DOMParser().parseFromString(terms(true), 'text/html'), 'table_2')[0].watched === true);
  reset({ watching: false });
  check('vypnutí hlídání ověřené seznamem', await actIS('nehlidat', '1', '2', '7') === true, hits);
  reset({ expired: true });
  check('hlídání s vypršelým přihlášením není úspěch', /Nejsi přihlášený/.test(await fails(() => actIS('hlidat', '1', '2', '7'))), hits);
  reset();
  check('hlídání s neplatným číslem se vůbec neodešle', /Neplatný/.test(await fails(() => actIS('hlidat', '1', '2', '7;x'))) && hits.length === 0, hits);

  reset({ registered: true });
  check('přihlášení ověřené seznamem', await actIS('prihlasit', '1', '2', '4') === true, hits);
  reset({ registered: false });
  check('neprovedené přihlášení není úspěch', await actIS('prihlasit', '1', '2', '4') === false, hits);
  reset({ maintenance: true });
  check('přihlášení při údržbě není úspěch', /nepodařilo ověřit/.test(await fails(() => actIS('prihlasit', '1', '2', '4'))), hits);
  check('jiná akce se neodešle', /Neplatný/.test(await fails(() => actIS('smazat', '1', '2', '4'))), hits);

  reset();
  const fresh = await loadIS();
  reset();
  await loadIS(() => {}, fresh, true);
  check('tlačítko Obnovit čte všechno znovu', hits.some(h => h.includes('slozka')) && hits.some(h => h.includes('list.pl')), hits);
  reset();
  await loadIS(() => {}, { ...fresh, obdobi: '999' });
  check('nové období nepoužije starou mezipaměť', hits.some(h => h.includes('list.pl')), hits);
  const other = keepFailed({ studium: '9', obdobi: '9', warnings: ['terms'], terms: [], files: [], subjects: [] }, fresh);
  check('data z jiného studia se nepřimíchají', other.terms.length === 0 && other.kept.length === 0, other);

  reset({ down: 'rozvrhy' });
  const noWeek = keepFailed(await loadIS(() => {}, fresh, true), fresh);
  check('výpadek rozvrhu nechá poslední uložený', noWeek.week.length === 1 && noWeek.kept.includes('week'), noWeek.warnings);
  reset({ timetable: '<p>Probíhá údržba.</p>' });
  check('neznámá stránka místo rozvrhu je chyba', (await loadIS()).warnings.includes('week'));
  reset({ timetable: '<p>Platnost: 21. 09. 2026 - 31. 12. 2026</p>' });
  const empty = await loadIS();
  check('student bez rozvrhu nemá varování', !empty.warnings.length && !empty.week.length && empty.valid === '2026-12-31', empty.warnings);
  check('začátek i konec platnosti rozvrhu', empty.since === '2026-09-21', empty.since);

  reset();
  const timed = await loadIS();
  check('délka termínu z detailu', timed.terms[0].min === 45 && /^terminy_info\.pl\?/.test(timed.terms[0].info), timed.terms);
  check('z detailu se nic nepřihlásí ani neodhlásí', !hits.some(h => /_ihned/.test(h)), hits);
  reset();
  const kept = await loadIS(() => {}, timed);
  check('délka se podruhé nestahuje', kept.terms[0].min === 45 && !hits.some(h => h.includes('terminy_info')), hits);
  reset({ down: 'terminy_info' });
  const noLength = await loadIS();
  check('bez detailu termín zůstane a zkusí se příště', noLength.terms.length === 1 && noLength.terms[0].min === undefined && !noLength.warnings.length, noLength.warnings);
  // language switch: lookup, fallback, placeholders, plurals, key parity, persistence
  check('fv: t() bez klíče vrátí klíč', txt('fv.neexistuje') === 'fv.neexistuje', txt('fv.neexistuje'));
  check('fv: {jméno} v textu se doplní', txt('todo.noExam', { subject: 'EBC-ALG' }) === 'EBC-ALG: nemáš přihlášenou zkoušku', txt('todo.noExam', { subject: 'EBC-ALG' }));
  const fvCs = [plu('plu.day', 1), plu('plu.day', 3), plu('plu.day', 5)];
  check('fv: plurál v češtině: 1 den, 3 dny, 5 dní', fvCs.join('|') === 'den|dny|dní', fvCs);
  setLang('en');
  const fvEn = [plu('plu.day', 1), plu('plu.day', 3), plu('plu.term', 2)];
  check('fv: plurál v angličtině: 1 day, 3 days', fvEn[0] === 'day' && fvEn[1] === 'days' && fvEn[2] === 'terms', fvEn);
  check('fv: t() v angličtině vrátí anglický text', txt('nav.home') === 'Overview' && loc() === 'en-GB', [txt('nav.home'), loc()]);
  setLang('cs');
  check('fv: zpět na češtinu: loc() cs-CZ, text česky', loc() === 'cs-CZ' && txt('nav.home') === 'Přehled', [loc(), txt('nav.home')]);
  // errors are told apart by their code, in either language
  for (const lang of ['en', 'cs']) {
    setLang(lang);
    const got = [];
    for (const m of [{ hang: 'moje_studium' }, { cut: 'moje_studium' }, { down: 'moje_studium' }, { expired: true }]) { reset(m); got.push(await codes(() => loadIS())); }
    reset({ hang: 'ihned' }); got.push(await codes(() => actIS('odhlasit', '1', '2', '4')));
    reset({ expired: true }); got.push(await codes(() => actIS('odhlasit', '1', '2', '4')));
    check('druh chyby nezávisí na jazyku: ' + lang, got.join() === 'timeout,network,http,login,timeout,login', got);
  }
  check('chyba prohlížeče se neplete s naší', codeOf(new DOMException('x', 'TimeoutError')) === '' && codeOf(null) === '');

  // the real shape of the pages (test/pages: structure read from IS in December 2026, all values made up), straight to the parsers
  const page = async name => toDoc(await (await realFetch('pages/' + name + '.html')).text());
  const raw = async f => (await realFetch('../' + f)).text(), rules = JSON.parse(await raw('manifest.json')).content_security_policy.extension_pages;
  check('ochrana stránek (CSP) zůstává přísná', ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "object-src 'none'", "base-uri 'none'", "frame-src 'none'", "frame-ancestors 'none'"].every(r => rules.split('; ').includes(r)) && !/\*|https?:(?!\/\/(is|webiskam|skm)\.mendelu\.cz)/.test(rules) && /form-action 'none'; script-src 'self';/.test(await raw('app.html')) && /form-action 'none'/.test(await raw('viewer.html')), rules);
  const menus = parseMenus(await page('menza')), place = id => menus.find(p => p.id === id), jak = place('menza-jak');
  check('jídelníček: výdejny s nabídkou, bez schované a bez Lednice', menus.map(p => p.id).join() === 'vydejna-x,vydejna-o,pizzerie,menza-jak', menus.map(p => p.id));
  check('jídelníček: jídlo má druh, cenu pro studenty a alergeny', JSON.stringify(jak.days[0].dishes[2]) === '{"kind":"Hlavní jídlo","name":"Guláš zkušební 100g, knedlík","price":71.5,"allergens":[1,3],"made":[]}', jak.days[0].dishes[2]);
  check('jídelníček: dny, oznámení a otevírací doba', jak.days.map(d => d.iso + d.dishes.length).join() === '2026-12-188,2026-12-211,2026-12-220,2026-12-230' && /SVÁTEK/.test(jak.days[2].note) && jak.address === 'Kohoutova 1537/5, Brno' && JSON.stringify(jak.hours) === '[{"days":"Po-Čt","from":"11:00","to":"14:00"},{"days":"Pá","from":"11:00","to":"13:30"}]', jak);
  check('jídelníček: ceny, které menza skrývá, se neberou', place('vydejna-x').days[0].dishes[0].price === null, place('vydejna-x'));
  check('jídelníček: zavření od–do, pizzerie bez dne a s dobou výdeje', place('vydejna-o').closed.to === '2027-01-03' && place('pizzerie').days[0].iso === null && place('pizzerie').hours[0].from === '10:30' && place('pizzerie').hours.length === 2 && place('pizzerie').days[0].dishes[0].name === 'PIZZA ZKUŠEBNÍ', [place('vydejna-o'), place('pizzerie')]);
  check('jídelníček: složení se přečte podle čísla jídla, i když je v textu závorka', place('pizzerie').days[0].dishes[0].made.join('|') === 'Mouka hladká|Rajčata drcená|Šunka dušená 70%|Mozzarella salámová }|Olej olivový' && place('pizzerie').days[0].dishes[1].made[1] === 'Špenát celé listy', place('pizzerie').days[0].dishes);
  check('jídelníček: jiná stránka je chyba, ne prázdné menu', await codes(async () => parseMenus(toDoc('<p>Údržba</p>'))) === 'page');
  const pTerms = await page('terminy'), [pMine, pOpen] = ['table_1', 'table_2'].map(t => parseTerms(ownTerms(pTerms), t));
  check('stránka termínů: přihlášený jde odhlásit a zná lhůty', pMine.length === 1 && pMine[0].id === '5001' && pMine[0].iso === '2027-01-14T15:00' && pMine[0].canCancel && !pMine[0].canRegister && pMine[0].where === 'Učebna Q01' && pMine[0].regUntil === '2027-01-13T12:00' && pMine[0].cancelUntil === '2027-01-12T12:00', pMine);
  check('stránka termínů: volný jde přihlásit, plný jen hlídat', pOpen.map(t => [t.id, t.taken, t.canRegister, t.canWatch, t.watched].join()).join(' ') === '5002,4/30,true,false,false 5003,24/24,false,true,false', pOpen);
  check('stránka termínů: hlídání podle termínu', parseWatched(pTerms, '5003') === false && parseWatched(pTerms, '999') === null);
  const pList = await page('predmety'), pSubjects = parseSubjects(pList), pAtt = parseAttendance(pList);
  check('list předmětů: předměty, složky a co mají k přečtení', JSON.stringify(pSubjects.map(s => [s.code, s.name, s.predmet, s.folder, s.running, s.test, s.auto])) === '[["EBC-ALG","Algoritmizace","2001","6001",true,true,null],["EBC-PS","Počítačové sítě","2002","6002",true,true,null]]', pSubjects);
  check('list předmětů: docházka patří ke správné hodině', pAtt['EBC-ALG'].length === 2 && !pAtt['EBC-ALG'][0].marks.length && pAtt['EBC-ALG'][1].marks.map(m => m[0] + m[1]).join() === '2026-09-25present,2026-10-02absent,2026-10-09present' && !pAtt['EBC-PS'][1].marks.length, pAtt);
  const autoOf = href => parseSubjects(toDoc(`<table><tr><td><a href="syllabus.pl?predmet=5">EBC-X Zkouška</a></td><td><a href="${href}">a</a></td></tr></table>`))[0].auto;
  check('odkaz ze stránky IS, který by něco změnil, se nepoužije', autoOf('/auth/student/list.pl?studium=1;predmet=5;automaticke=1') === 'list.pl?studium=1;predmet=5;automaticke=1' && autoOf('terminy_seznam.pl?termin=4;odhlasit_ihned=1;predmet=5;automaticke=1') === null && autoOf('/x/a%2f..pl?predmet=5;automaticke=1') === null, autoOf('terminy_seznam.pl?termin=4;odhlasit_ihned=1;predmet=5;automaticke=1'));
  const plan = parsePlan(await page('plan')), flat = plan.blocks.flatMap(b => b.groups.flatMap(g => g.subjects.map(x => [x.code, x.predmet, x.end, x.credits, x.state].join('|'))));
  check('studijní plán: semestry a kredity', plan.earned === 5 && plan.needed === 180 && plan.blocks.map(b => b.title + ';' + b.period).join() === '1. semestr;ZS 2026/2027,2. semestr;LS 2026/2027,Skupiny předmětů pro celý plán;', plan);
  check('studijní plán: předměty a jejich stav, neznámé slovo zůstane', flat.join(' ') === 'EBC-ALG|2001|zk|6|now EBC-PS|2002|zk|5|done EBC-ZKA|2003|záp|4| EBC-ZKB|2004|zk|4|odloženo EBA-ZK1|2005|záp|4|', flat);
  check('studijní plán: co ve skupině chybí', plan.blocks.map(b => b.groups.map(g => g.kind + g.missing + g.unit).join()).join() === 'must2subjects,must1subjects,elective38credits' && parsePlan(toDoc('<form action="studijni_povinnosti.pl"></form><p>Nic</p>')) === null, plan.blocks);
  const pWeek = parseWeek(await page('rozvrh'));
  check('rozvrh: hodiny, platnost a jen poznámka o týdnu', pWeek.since === '2026-09-21' && pWeek.valid === '2026-12-31' && pWeek.week.map(w => [w.d, w.from, w.to, w.code, w.room, w.note].join('|')).join(' ') === 'Út|11:00|12:50|EBC-PS|Q01| Út|13:00|14:50|EBC-PS|Q08|Lichý týden (kalendářní rok) Pá|9:00|10:50|EBC-ALG|Q07|', pWeek);
  const pSyl = await page('sylabus'), full = parseSyllabus(pSyl, 'prezenční'), komb = parseSyllabus(pSyl, 'kombinované');
  check('sylabus: všechny části', full.fields.length === 8 && full.topics.map(t => t.h + '+' + t.sub.length).join() === '4/2+2,10/12+2' && full.hours.total === 96 && full.hours.rows.length === 3 && full.rules.parts.map(p => p[1]).join() === '40,60' && full.lit.map(g => g.h + g.items.length).join() === 'Základní1,Doporučená1', full);
  check('sylabus: čísla podle formy studia', komb.rules.parts.map(p => p[1]).join() === '20,80' && komb.hours.rows.map(r => r[1]).join() === '16,80' && parseRating(pSyl, 'kombinované')[0][1] === 20 && parseRating(pSyl, 'prezenční')[0][1] === 40, komb);
  const outage = toDoc('<html><body><p>Služba je dočasně nedostupná.</p></body></html>');
  const refuse = [parseHome, ownTerms, parsePoints, parseTestPoints, parseAutoPoints, parseGrades, parseHandins, parseQuizzes, parseDoneQuizzes, parseOutlines, parseWeek, parseFolder, parseStatsLinks, d => parseRating(d, ''), parseSyllabus, parseTermFields, parsePerson, parseDocuments, parseClassmates, parseKonto, parsePlan];
  const fooled = refuse.filter(f => { try { f(outage); return true; } catch (e) { return !['page', 'missing'].includes(codeOf(e)); } });
  check('stránka o výpadku není pro žádný parser prázdný seznam', !fooled.length, fooled.map(String));

  // saved data of older and newer versions
  reset();
  const now = await loadIS(), bare = { ...now }; delete bare.outlines; delete bare.quizzes;
  check('data bez verze se převedou a úplná se znovu nečtou', migrate(now).schema === SCHEMA && migrate(now).times.hourly === now.times.hourly && migrate(now).times.daily === now.times.daily, migrate(now).times);
  check('co stará verze nečetla, se označí k načtení', migrate(bare).times.hourly === 0 && migrate(bare).times.daily === 0, migrate(bare).times);
  const v1 = migrate({ ...now, schema: 1, warnings: ['Body EBC-ALG', 'Termíny'], kept: ['Sylaby'], terms: [{ iso: '2026-12-20T23:59', code: 'EBC-ALG', where: 'odevzdávárna' }] });
  check('české názvy částí z verze 1 se převedou', v1.warnings.join() === 'points EBC-ALG,terms' && v1.kept.join() === 'rating' && isHandin(v1.terms[0]) && v1.times.hourly === now.times.hourly, v1);
  check('každá část má český i anglický název', Object.keys(KEEP).every(k => LANGS.cs['warn.' + k] && LANGS.en['warn.' + k]));
  check('data novější verze a nesmysly se nepoužijí', migrate({ ...now, schema: SCHEMA + 1 }) === null && migrate(null) === null && migrate('x') === null);

  // two tabs over one storage: real frames with real locks, only the storage is made up (and slow, so that they overlap)
  const chromeWas = window.chrome;
  let saved = {}, writes = 0;
  const nap = ms => new Promise(r => setTimeout(r, ms));
  const area = { get: async k => { await nap(5); return { [k]: saved[k] && structuredClone(saved[k]) }; }, set: async o => { await nap(5); writes++; saved = { ...saved, ...structuredClone(o) }; }, remove: async k => { delete saved[k]; } };
  const tab = async () => {
    const f = document.body.appendChild(document.createElement('iframe'));
    f.contentWindow.chrome = { storage: { local: area } };
    await new Promise((ok, no) => { const s = f.contentDocument.createElement('script'); s.type = 'module'; s.textContent = `import { store } from '${new URL('../core/store.js', location.href)}'; window.store = store; parent.dispatchEvent(new Event('tab'));`; addEventListener('tab', ok, { once: true }); s.onerror = no; f.contentDocument.body.append(s); });
    return { run: code => f.contentWindow.eval(code), close: () => f.remove() };
  };
  const [A, B] = [await tab(), await tab()];
  saved = { data: { schema: SCHEMA, n: 0 } };
  await Promise.all([A, B, A, B, A, B].map(t => t.run('store.update(d => ({ ...d, n: d.n + 1 }))')));
  check('souběžné zápisy dvou záložek se neztratí', saved.data.n === 6 && writes === 6, [saved.data, writes]);
  await A.run('store.update(() => undefined)');
  check('když není co uložit, nezapíše se nic', writes === 6, writes);
  A.close(); B.close(); window.chrome = chromeWas;

  const at = min => new Date(Date.now() - min * 6e4).toISOString(), slot = { id: '7', iso: '2027-01-20T10:00', code: 'EBC-ALG', canRegister: true };
  const before = { studium: '1', obdobi: '2', at: at(10), terms: [], open: [slot], warnings: [] }, signed = settled(before, 'prihlasit', '7');
  check('po přihlášení je termín mezi mými a data jsou novější', signed.terms.length === 1 && !signed.open.length && newer(signed, before) && !newer(before, signed) && before.open.length === 1, signed);
  signed.acted = Date.now() - 6e4;
  check('čtení zahájené před přihlášením ho nepřepíše', keepActed({ ...before, at: at(2) }, signed).terms.length === 1);
  check('čtení zahájené po přihlášení platí', keepActed({ ...before, at: at(0) }, signed).terms.length === 0);
  check('jiné období ani čas z budoucnosti nic nedrží', keepActed({ ...before, at: at(2), obdobi: '3' }, signed).terms.length === 0 && keepActed({ ...before, at: at(2) }, { ...signed, acted: Date.now() + 1e9 }).terms.length === 0);

  const fvKeysCs = Object.keys(LANGS.cs).sort().join(), fvKeysEn = Object.keys(LANGS.en).sort().join();
  check('fv: cs a en mají stejné klíče', fvKeysCs === fvKeysEn && fvKeysCs.length > 0, Object.keys(LANGS.cs).length + ' / ' + Object.keys(LANGS.en).length);
  setLang('en');
  check('fv: volba se uloží do localStorage', localStorage.getItem('betteris-lang') === 'en', localStorage.getItem('betteris-lang'));
  setLang('cs');
  check('fv: volba cs se uloží zpět', localStorage.getItem('betteris-lang') === 'cs' && LANG === 'cs', localStorage.getItem('betteris-lang'));
  finish();
})().catch(finish);

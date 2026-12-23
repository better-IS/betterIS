import { put } from '../app/html.js';
import { pack, wall } from '../app/board.js';
import { openPerson, sheet, syllabusHtml } from '../app/details.js';
import { LAYOUT, layout } from '../app/layout.js';
import { live } from '../app/lesson.js';
import { adopt, forget, fresh, refresh, running, sorry, wake } from '../app/load.js';
import { account } from '../app/menu.js';
import { apply } from '../app/model.js';
import { BUILD, extNote } from '../app/notices.js';
import { floorsShown } from '../app/pages/campus.js';
import { docsView } from '../app/pages/documents.js';
import { file, viewUrl } from '../app/pages/files.js';
import { passed } from '../app/pages/grades.js';
import { today } from '../app/pages/home.js';
import { ISK_LAST, ISK_METHOD, ISK_MIN, ISK_ON, iskKeep, iskMethod, iskOn, iskTry, kCard, kontoStats, kontoView, lowNote, timing, topUp } from '../app/pages/konto.js';
import { MENU_ALG, MENU_ON, MENU_PLACE, MENU_SAVED, loadMenu, lunchTile, menuSection, nextDay } from '../app/pages/menza.js';
import { ics, major, openFull, slotGroups, watchBtn } from '../app/pages/terms.js';
import { TESTS } from '../app/pages/tests.js';
import { lanes } from '../app/pages/week.js';
import { drawnAs, parts, plate, toppings } from '../app/plates.js';
import { render } from '../app/render.js';
import { closeFind } from '../app/search.js';
import { ask, settle } from '../app/signup.js';
import { state } from '../app/state.js';
import { closed, now, offWeek } from '../app/time.js';
import { norm, note } from '../app/ui.js';
import { WELCOMED, welcome } from '../app/welcome.js';
import { Q_FLOORS, campusBuilding, qFloor, qSvg } from '../app/campus.js';
import { HANDIN, is } from '../core/data.js';
import { disk } from '../core/download.js';
import { AppError } from '../core/errors.js';
import { LANG, kindOf, lecOf, setLang, txt } from '../core/i18n.js';
import { ISKAM } from '../core/net.js';
import { SCHEMA, locked, migrate, settled } from '../core/store.js';
// what a piece of a page looks like as HTML
const markup = x => { const d = document.createElement('div'); put(x, d); return d.innerHTML.replace(/<!--.*?-->/gs, ''); };
// Tests of app.js: what the student sees and clicks. Data is handed to the app directly or comes from fake.js.
(async () => {
  const wait = async (cond, ms = 3000) => { for (let i = 0; i < ms / 20 && !cond(); i++) await new Promise(r => setTimeout(r, 20)); return cond(); };
  const go = async h => { history.replaceState(null, '', '#' + h); onhashchange(); await new Promise(r => setTimeout(r, 0)); };
  const click = sel => document.querySelector(sel).click();

  await wait(() => state.last && !running);
  check('celá cesta: IS → aplikace', Object.keys(state.names).join() === 'ALG' && view.querySelector('.board') && state.status.startsWith('Aktualizováno'), state.status);

  const EVIL = '"><img src=x onerror="window.hacked=1">';
  const term = (o = {}) => ({ id: '4', iso: '2027-01-14T15:00', code: 'EBC-ALG', kind: 'zkouška', where: 'Q01', canCancel: true, ...o });
  const lesson = (from, to, note, room) => ({ d: 'Pá', from, to, code: 'EBC-ALG', type: 'Cvičení', room, note });
  const data = o => ({ at: new Date().toISOString(), studium: '1', obdobi: '2', person: '7', program: 'PEF B-XYZ · ZS 2026/2027', warnings: [], quizzes: [], files: [], terms: [], open: [], week: [], valid: '2026-12-31',
    subjects: [{ code: 'EBC-ALG', name: 'Algoritmizace', points: 8, tests: [] }, { code: 'EBC-PS', name: 'Počítačové sítě', points: null, tests: [] }], ...o });
  const show = async (raw, h = '') => { state.last = raw; apply(raw); await go(h); render(); };

  // hostile text from IS must stay text on every page
  await show(data({ program: EVIL, subjects: [{ code: 'EBC-ALG', name: EVIL, points: 1, tests: [{ n: EVIL, v: 1, m: 2 }], grade: EVIL }],
    terms: [term({ kind: EVIL, where: EVIL })], open: [term({ id: '5', kind: EVIL, where: EVIL, taken: EVIL })], week: [lesson('9:00', '10:50', EVIL, EVIL)],
    files: [{ code: 'EBC-ALG', folder: '1', dok: '2', name: EVIL, date: '2026-12-17' }], quizzes: [{ code: 'EBC-ALG', name: EVIL, time: EVIL }], warnings: ['points ' + EVIL] }));
  let injected = [];
  for (const h of ['', 'terminy', 'rozvrh', 'predmety', 'znamky', 'soubory', 'ALG']) { await go(h); if (document.querySelector('img[src="x"]')) injected.push(h || 'přehled'); }
  await new Promise(r => setTimeout(r, 100));
  q.value = 'img'; q.oninput(); if (document.querySelector('img[src="x"]')) injected.push('hledání');
  closeFind();
  check('text z IS se nikde nespustí jako HTML', !injected.length && !window.hacked, injected);

  check('známky A–E jsou splněno, F ne', passed('výborně (A)') && passed('E') && !passed('nedostatečně (F)') && !passed('') && !passed(undefined));
  check('hledání nerozlišuje diakritiku', norm('Zkouška ČÁST') === 'zkouska cast');
  check('lichý týden: sudá hodina je volno', offWeek('Cvičení, sudý týden') && !offWeek('Cvičení, lichý týden') && !offWeek('Cvičení'));

  await show(data({ week: [lesson('9:00', '10:50', 'lichý týden', 'LICHA'), lesson('9:00', '10:50', 'sudý týden', 'SUDA'), lesson('11:00', '12:50', '', 'KAZDA')] }));
  check('„Dnes ve výuce“ vynechá hodinu z druhého týdne', /LICHA/.test(markup(today())) && /KAZDA/.test(markup(today())) && !/SUDA/.test(markup(today())), markup(today()));
  await go('rozvrh');
  const box = [...view.querySelectorAll('.tt')].map(e => e.getBoundingClientRect());
  const cross = list => list.some((a, i) => list.slice(i + 1).some(b => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
  check('hodiny ve stejný čas se nepřekrývají', box.length === 3 && !cross(box), box.map(r => [r.x, r.y, r.width]));
  const L = [[9, 'a', '', '', '', 2], [10, 'b', '', '', '', 2], [11, 'c', '', '', '', 1], [13, 'd', '', '', '', 1]], at = lanes(L);
  check('řetěz překryvů dostane dva sloupce, samostatná hodina celý', L.map(e => at.get(e).i + '/' + at.get(e).n).join() === '0/2,1/2,0/2,0/1', L.map(e => at.get(e)));

  await show(data({ terms: [term()], quizzes: [{ code: 'EBC-ALG', name: 'Samotest', time: '50 min' }] }));
  const links = [];
  for (const h of ['', 'ALG']) { await go(h); links.push(...[...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'))); }
  check('žádný odkaz nespouští online test', links.some(l => l.includes('psani_testu')) && !links.some(l => /[?;&]test=/.test(l)), links.filter(l => l.includes('psani')));
  await go('ALG');
  check('v menu je vybraný jen otevřený předmět', document.querySelectorAll('aside .nav.on').length === 1 && document.querySelector('aside .nav.on').textContent === 'Algoritmizace');

  // exam sign-off: nothing is sent before the confirmation, and afterwards the dialog cannot be waved away
  const realAct = is.actIS; let sent = [], release;
  is.actIS = (...a) => { sent.push(a); return new Promise(r => release = r); };
  ask('odhlasit', '4');
  click('dialog [data-no]');
  check('„Zpět“ před potvrzením nic neodešle', !sent.length && !document.querySelector('dialog'), sent);
  ask('odhlasit', '4');
  const dlg = document.querySelector('dialog');
  dlg.querySelector('[data-yes]').click(); dlg.querySelector('[data-yes]')?.click();
  await wait(() => sent.length);
  const esc = new Event('cancel', { cancelable: true }); dlg.dispatchEvent(esc); dlg.querySelector('[data-no]').click();
  check('potvrzení se odešle jen jednou', sent.length === 1 && sent[0][0] === 'odhlasit' && sent[0][3] === '4', sent);
  check('během odesílání nejde dialog zavřít', dlg.open && dlg.querySelector('[data-no]').disabled && esc.defaultPrevented);
  release(true);
  check('po odpovědi IS se dialog zavře', await wait(() => !document.querySelector('dialog')));
  is.actIS = realAct; await wait(() => !running);

  // watchdog: asks first, sends once, and the row then says it is watched
  let wSent = []; is.actIS = async (...a) => (wSent.push(a), true);
  const wBefore = state.open.find(t => t.id === '7');
  ask('hlidat', '7');
  const wDlg = document.querySelector('dialog');
  check('hlídání se nejdřív zeptá a vysvětlí e-mail', wBefore && wBefore.canWatch && !wSent.length && /e-mail/.test(wDlg?.textContent || ''), wDlg?.textContent);
  mode.watching = true; // IS now reports the term as watched, as the real one does after the switch
  wDlg.querySelector('[data-yes]').click();
  await wait(() => wSent.length && !document.querySelector('dialog'));
  check('po potvrzení se hlídání odešle jednou a termín je hlídaný', wSent.length === 1 && wSent[0][0] === 'hlidat' && wSent[0][3] === '7' && state.open.find(t => t.id === '7')?.watched === true, [wSent, state.open.find(t => t.id === '7')]);
  is.actIS = realAct; await wait(() => !running); mode.watching = false;

  is.actIS = async () => { throw new Error('IS neodpovídá.'); };
  await show(data({ terms: [term()] }));
  ask('odhlasit', '4'); click('dialog [data-yes]');
  await wait(() => /Nevím, jestli/.test(document.querySelector('dialog')?.textContent)); await wait(() => !running);
  check('nejistý výsledek zůstane na obrazovce', document.querySelector('dialog')?.open && /IS neodpovídá/.test(document.querySelector('dialog').textContent), document.querySelector('dialog')?.textContent);
  click('dialog [data-no]');
  check('a jde zavřít', !document.querySelector('dialog'));
  is.actIS = realAct;

  const graded = (code, grade, credits) => ({ code, name: code, points: null, tests: [], grade, credits });
  await show(data({ subjects: [graded('EBC-A', 'výborně (A)', '5'), graded('EBC-B', 'nedostatečně (F)', '7'), graded('EBC-C', 'započteno', '2'), graded('EBC-D', 'nezapočteno', '11')] }), 'znamky');
  check('kredity jen za splněné předměty', view.querySelector('.ch span')?.textContent.startsWith('7 '), view.querySelector('.ch')?.textContent);

  const aged = minutes => { state.last = { ...data({}), at: new Date(Date.now() - minutes * 60e3).toISOString() }; hits = []; wake(); };
  aged(1);
  check('čerstvá karta IS znovu nečte', !hits.length && !state.busy, hits);
  aged(6);
  check('po návratu na starou kartu se termíny načtou znovu', await wait(() => hits.some(h => h.includes('terminy_seznam'))), hits);
  await wait(() => !running);

  await show(data({ open: [term({ id: '5' })] }));
  check('upozorní na nepřihlášenou zkoušku', /nemáš přihlášenou zkoušku/.test(view.textContent));
  click('[data-ignore="ALG"]');
  check('skryté upozornění zmizí', !/nemáš přihlášenou zkoušku/.test(view.textContent));
  await show(data({ open: [term({ id: '5' }), term({ id: '6', iso: '2027-01-21T15:00' })] }));
  check('nový termín upozornění vrátí', /nemáš přihlášenou zkoušku/.test(view.textContent));

  // search: everything betterIS holds, without leaving the page the student is on
  const many = Array.from({ length: 7 }, (_, i) => ({ code: 'EBC-PS', folder: '1', dok: String(10 + i), name: 'Přednáška ' + i, date: '2026-12-1' + i }));
  await show(data({ terms: [term()], open: [term({ id: '5', code: 'EBC-PS', iso: '2027-01-21T09:00' })], files: many }), 'znamky');
  const type = v => { q.focus(); q.value = v; q.oninput(); };
  const key = k => q.onkeydown(new KeyboardEvent('keydown', { key: k, cancelable: true }));
  const rows = () => [...found.querySelectorAll('[data-hit]')].map(a => a.textContent);
  const groups = () => [...found.querySelectorAll('.cap')].map(c => c.textContent);
  type('site');
  check('najde předmět bez diakritiky a stránku nepřepne', groups()[0] === 'Předměty' && /Počítačové sítě/.test(rows()[0]) && location.hash === '#znamky', rows());
  key('Enter'); await wait(() => location.hash === '#PS');
  check('Enter otevře předmět a nabídku zavře', location.hash === '#PS' && found.hidden && !q.value, location.hash);
  type('wifi');
  check('najde Eduroam i pod „wifi“', groups().join() === 'Stránky a akce' && /Eduroam/.test(rows()[0]), rows());
  await wait(() => false, 100); type('Karel');
  check('při psaní se hned řekne, že se hledají lidé', /Hledám lidi/.test(found.textContent), found.textContent);
  check('lidé z IS se přidají pod výsledky', await wait(() => groups().includes('Lidé na MENDELU'), 4000) && rows().some(r => /Karel Prvý/.test(r) && /ÚKE AF/.test(r)), [q.value, found.hidden, found.innerHTML.slice(0, 300)]);
  const pr = [...found.querySelectorAll('[data-hit]')].find(a => /Karel Prvý/.test(a.textContent));
  type('Pokusek'); await wait(() => rows().some(r => /Pokusek/.test(r)), 4000);
  [...found.querySelectorAll('[data-hit]')].find(a => /Pokusek/.test(a.textContent)).click();
  check('karta osoby: kontakt, kancelář a konzultační hodiny v okně', await wait(() => /karel\.pokusek@mendelu\.cz/.test(document.querySelector('dialog.sheet')?.textContent || ''), 4000) && /Q2\.66/.test(document.querySelector('dialog.sheet').textContent) && !!document.querySelector('dialog.sheet a[href^="mailto:"]') && !!pr, document.querySelector('dialog.sheet')?.textContent);
  document.querySelector('dialog.sheet')?.close(); await wait(() => !document.querySelector('dialog'));
  type('21.1.');
  check('termín najde podle data a nenabídne přihlášení', /volný termín/.test(rows()[0]) && !found.querySelector('[data-act]'), rows());
  let sentNow = 0; is.actIS = async () => (sentNow++, true);
  key('Enter'); await wait(() => location.hash === '#terminy');
  check('termín jen dovede na stránku termínů', location.hash === '#terminy' && state.termFilter === 'PS' && !sentNow && !document.querySelector('dialog'), [location.hash, state.termFilter]);
  is.actIS = realAct;
  type('prednaska');
  check('dlouhý seznam souborů má pět a odkaz na všechny', found.querySelectorAll('a[target=_blank]').length === 5 && /Všechny nalezené soubory \(7\)/.test(rows().at(-1)), rows());
  key('ArrowUp'); key('Enter'); await wait(() => location.hash === '#soubory');
  check('odkaz na všechny ukáže jen nalezené', location.hash === '#soubory' && /7 z 7/.test(view.textContent) && /Hledáno: prednaska/.test(view.textContent), view.textContent.slice(0, 80));
  click('[data-clearq]');
  check('hledání na Souborech jde zrušit', !/Hledáno/.test(view.textContent));
  type('xyzxyz');
  check('bez výsledků to řekne', /Nic nenalezeno/.test(found.textContent));
  key('Escape');
  check('Esc hledání zavře a smaže', found.hidden && !q.value && q.getAttribute('aria-expanded') === 'false');

  let blob; const make = URL.createObjectURL, press = HTMLAnchorElement.prototype.click;
  URL.createObjectURL = b => (blob = b, 'blob:x'); HTMLAnchorElement.prototype.click = () => {};
  await show(data({ terms: [term({ min: 60 })] }), 'terminy'); ics();
  URL.createObjectURL = make; HTMLAnchorElement.prototype.click = press;
  const cal = blob ? await blob.text() : '';
  check('export do kalendáře obsahuje termín', /BEGIN:VEVENT/.test(cal) && /DTSTART[^\n]*20270114T/.test(cal) && /Algoritmizace/.test(cal) && /DURATION:PT60M/.test(cal), cal.slice(0, 300));

  // overview tiles: no order may make them overlap or cut their content
  await show(data({ terms: [term(), term({ id: '8' })], week: [lesson('9:00', '10:50', '', 'Q1')], quizzes: Array.from({ length: 5 }, (_, i) => ({ code: 'EBC-ALG', name: 'Test ' + i, time: '50 min' })),
    files: [{ code: 'EBC-ALG', folder: '1', dok: '2', name: 'a', date: '2026-12-17' }] }));
  const board = view.querySelector('.board'); let broken = 0;
  for (let n = 0; n < 40; n++) {
    [...board.children].sort((a, b) => ((a.dataset.w.length * 7 + n * 13) % 11) - ((b.dataset.w.length * 5 + n * 3) % 11)).forEach(w => board.append(w));
    pack(); for (const x of document.getAnimations()) if (x.effect?.target?.closest?.('.board')) x.cancel();
    const r = [...board.children].map(w => w.getBoundingClientRect());
    if (cross(r) || [...board.children].some(w => w.firstElementChild.scrollHeight > w.offsetHeight + 1)) broken++;
  }
  // laid without holes in any order: the area of the tiles is the area of the board
  { let seed = 7; const rnd = n => (seed = seed * 16807 % 2147483647) % n, area = put => put.reduce((a, p) => a + p.n * (p.h + 16), 0), kinds = [[4, [4, 6], 300, 48], [2, [2, 3, 4], 220], [2, [2, 3], 560, 70], [2, [2, 3, 4], 200, 60], [2, [2, 3, 4], 200, 70], [2, [2, 3, 4], 200, 60], [4, [3, 4, 6], 380], [3, [2, 3, 4, 6], 420], [2, [2, 3, 4], 440], [3, [2, 3, 4, 6], 330, 12, 6]]; let holes = 0, big = 0, all = 0, over = 0;
    for (let n = 0; n < 60; n++) { const l = [...kinds].sort(() => rnd(3) - 1).slice(rnd(4)).map(([like, may, h, give, more]) => { const base = h * (.6 + rnd(9) / 10); return { like, may, give, spare: more && { count: more, high: Object.fromEntries(may.map(w => [w, 65])) }, high: Object.fromEntries(may.map(w => [w, Math.round(base * (1 + .25 * (like - w) / like))])) }; }), put = wall(l, 1100), end = Math.max(...put.map(p => p.y + p.h + 16)); for (let c = 0; c < 6; c++) { let y = 0; for (const p of put.filter(p => c >= p.x && c < p.x + p.n).sort((a, b) => a.y - b.y)) { holes += p.y - y; big = Math.max(big, p.y - y); y = p.y + p.h + 16; } } all += end * 6; if (put.some((p, i) => p.h < l[i].high[p.n] - 1 || p.h > l[i].high[p.n] + 12 + (l[i].spare ? 390 : 0) + 1 || put.some((q, j) => j > i && p.x < q.x + q.n && q.x < p.x + p.n && p.y < q.y + q.h && q.y < p.y + p.h))) over++; }
    check('dlaždice: mezi nimi skoro nezůstává prázdné místo a žádná se nenatáhne víc, než smí', holes / all < .02 && big < 150 && !over, [holes / all, big, over]);
    const two = [{ like: 4, may: [4, 6], give: 48, high: { 4: 300, 6: 280 } }, { like: 2, may: [2, 3], high: { 2: 300, 3: 260 } }, { like: 2, may: [2, 3, 4], high: { 2: 200, 3: 190, 4: 180 } }, { like: 4, may: [3, 4, 6], high: { 3: 220, 4: 200, 6: 190 } }], is1 = wall(two, 1100); two[1].high[2] += 20; const is2 = wall(two, 1100, is1);
    check('dlaždice: o řádek delší text je nepřeskládá', is1.map(p => [p.x, p.n]).join() === is2.map(p => [p.x, p.n]).join(), [is1, is2]); }
  // the scrollbar has to come from the board itself, so everything else on the test page is out of the way
  await show(data({ subjects: [{ code: 'EBC-TZI', name: 'Teoretické základy informatiky', points: 8, tests: [] }], week: [{ ...lesson('9:00', '10:50', '', 'Q1'), code: 'EBC-TZI' }], files: Array.from({ length: 9 }, (_, i) => ({ code: 'EBC-TZI', folder: '1', dok: '2' + i, name: 'Zadání domácího úkolu číslo ' + i, date: '2026-12-17' })) }));
  const out = document.querySelector('#out'), short = []; out.hidden = true; let bars = 0; // a Mac without a mouse has scrollbars that take no room, so the test brings its own
  const bar = document.head.appendChild(document.createElement('style')); bar.textContent = 'html::-webkit-scrollbar{width:15px}';
  for (let n = 0; n < 160; n += 5) { view.style.paddingRight = n + 'px'; pack(); bars += innerWidth > document.documentElement.clientWidth; for (const w of view.querySelectorAll('.board .w')) if (w.firstElementChild.offsetHeight > w.offsetHeight + 1) short.push(n + ' ' + w.dataset.w); }
  view.style.paddingRight = ''; out.hidden = false; bar.remove(); pack();
  check('dlaždice je vysoká jako její obsah, i když při měření zmizí posuvník', !short.length && bars, [short, bars]);
  check('dlaždice se v žádném pořadí nepřekrývají', board.children.length > 6 && !broken, { broken, width: innerWidth });

  // small labels keep normal letter spacing wherever they sit
  await show(data({ terms: [term()] }));
  const tight = [];
  for (const h of ['', 'terminy', 'rozvrh', 'predmety', 'znamky', 'soubory', 'eduroam', 'ALG']) {
    await go(h);
    for (const e of view.querySelectorAll('.s')) if (parseFloat(getComputedStyle(e).letterSpacing) < 0) tight.push((h || 'přehled') + ': ' + e.textContent.slice(0, 20));
  }
  check('drobný text není nikde stlačený přes sebe', !tight.length, tight);

  // free dates are grouped by subject and kind, exams first
  const slot = (id, kind, iso, taken, o = {}) => term({ id, kind, iso, taken, canRegister: true, canCancel: false, ...o });
  await show(data({ terms: [term()], open: [slot('21', 'průběžný test 1', '2026-12-21T17:00', '39/40'), slot('22', 'průběžný test 1', '2026-12-22T18:00', '40/40', { canRegister: false }),
    slot('23', 'průběžný test 1', '2027-01-05T17:00', '2/20'), slot('24', 'zkouška', '2027-01-21T15:00', '0/30')] }), 'terminy');
  state.termFilter = ''; render();
  const titles = [...view.querySelectorAll('.sect')].map(e => e.textContent), cards = [...view.querySelectorAll('.slots')];
  check('zkoušky jsou nad průběžnými testy', titles.join() === 'Zkoušky a zápočty,Průběžné testy a ostatní' && cards[0].querySelector('h2').textContent === 'Zkouška', titles);
  check('jeden nadpis na předmět a druh', cards.length === 2 && cards[1].querySelectorAll('.slot').length === 3, cards.length);
  const text = cards[1].textContent;
  check('volná místa jsou spočítaná', /Zbývá 1 místo/.test(text) && /Zbývá 18 míst/.test(text), text);
  const gone = cards[1].querySelector('details');
  check('plné termíny jsou sbalené', gone && !gone.open && gone.querySelectorAll('.slot').length === 1 && !gone.querySelector('[data-act]'));
  gone.open = true; await wait(() => openFull.size); render();
  check('rozbalené plné zůstanou po překreslení', view.querySelector('details').open);
  check('upozorní, že na zkoušku už jsi přihlášený/á', /Už jsi přihlášený\/á: 14\. 1\. 15:00/.test(view.querySelector('.slots').textContent) && !view.querySelectorAll('.slots')[1].querySelector('.have'));
  check('přihlásit jde jen na volné termíny', [...view.querySelectorAll('.slots [data-act]')].map(b => b.dataset.id).sort().join() === '21,23,24');

  // two exams on one day, or close to each other, must not print over one another on the timeline
  const ps = (id, iso) => term({ id, iso, code: 'EBC-PS' });
  for (const [name, terms] of [['ve stejný den', [term({ iso: '2026-12-21T09:00' }), ps('41', '2026-12-21T13:00'), term({ id: '42', iso: '2027-01-30T09:00' })]],
    ['dny po sobě', [term({ iso: '2027-01-14T09:00' }), ps('41', '2027-01-15T13:00'), ps('43', '2027-01-16T13:00')]]]) {
    await show(data({ terms }));
    const labels = [...view.querySelectorAll('.line .mark')].map(e => e.querySelector('b').getBoundingClientRect());
    check('časová osa: termíny ' + name + ' se nepřekrývají', labels.length && !cross(labels), [...view.querySelectorAll('.line .mark')].map(e => e.textContent));
    check('časová osa: ' + name + ' uvádí oba předměty', /ALG · PS/.test(view.querySelector('.line').textContent), view.querySelector('.line').textContent);
  }

  // browsing weeks: the frozen date is Friday 18. 12. 2026, so this is the week of 14.–20.
  // nothing inside a block may be cut off, also when an exam overlaps a lesson and names are long
  await show(data({ since: '2026-09-21', valid: '2026-12-31', week: [lesson('9:00', '10:50', '', 'Q01.48')],
    subjects: [{ code: 'EBC-ALG', name: 'Teoretické základy informatiky', points: 1, tests: [] }],
    terms: [term({ iso: '2026-12-18T09:00', min: 45, kind: 'zápočet - průběžný', where: 'Studovna PEF' }), term({ id: '61', iso: '2026-12-17T09:00', min: 60, kind: 'zkouška(e-test)', where: 'Q04' })] }), 'rozvrh');
  const cut = [...view.querySelectorAll('.tt')].filter(b => { const r = b.getBoundingClientRect(); return [...b.children].some(c => c.getBoundingClientRect().bottom > r.bottom + .5) || b.querySelector('b').clientHeight < 14; });
  check('v bloku rozvrhu se nic neuřízne', view.querySelectorAll('.tt').length === 3 && !cut.length, cut.map(b => b.textContent));
  const widths = [...view.querySelectorAll('.tt')].map(b => Math.round(b.getBoundingClientRect().width));
  check('překryté bloky jsou dost široké na čtení', Math.min(...widths) >= 110 && !cross([...view.querySelectorAll('.tt')].map(b => b.getBoundingClientRect())), widths);

  await show(data({ since: '2026-09-21', valid: '2026-12-31', week: [{ ...lesson('9:00', '10:50', 'lichý týden', 'LICHA'), d: 'Po' }, { ...lesson('11:00', '12:50', 'sudý týden', 'SUDA'), d: 'Po' }],
    terms: [term({ iso: '2026-12-08T14:00', where: 'MINULA' }), term({ id: '51', iso: '2026-12-19T10:00', where: 'SOBOTA' }), term({ id: '52', iso: '2026-12-22T15:00', where: 'PRISTI' }),
      term({ id: '53', iso: '2027-01-14T15:00', where: 'LEDEN' }), term({ id: '54', iso: '2026-12-18T23:00', where: HANDIN })] }), 'rozvrh');
  const gridText = () => view.querySelector('.tgrid')?.textContent || '', shownWeek = () => view.querySelector('.weeknav b').textContent;
  const offRoom = () => [...view.querySelectorAll('.tt.off .room')].map(e => e.textContent).join();
  check('tento týden: výuka i sobotní zkouška', shownWeek() === '14.–20. 12.' && /LICHA/.test(gridText()) && /SOBOTA/.test(gridText()) && /Sobota 19\. 12\./.test(gridText()) && !/PRISTI|MINULA|odevzd/.test(gridText()), gridText());
  check('zkouška ukazuje začátek a druh, bez vymyšleného konce', view.querySelector('.tt.exam .time').textContent === '10:00', view.querySelector('.tt.exam .time')?.textContent);
  await show(data({ terms: [term({ iso: '2026-12-18T17:00', min: 45 })] }), 'rozvrh');
  check('v rozvrhu je začátek i konec zkoušky', view.querySelector('.tt.exam .time').textContent === '17:00–17:45' && /Q01 · Zkouška/.test(view.querySelector('.tt.exam .meta').textContent), view.querySelector('.tt.exam .time')?.textContent);
  await go('terminy');
  check('u přihlášeného termínu je délka', /17:00 · 45 min/.test(view.textContent));
  await show(data({ since: '2026-09-21', valid: '2026-12-31', week: [{ ...lesson('9:00', '10:50', 'lichý týden', 'LICHA'), d: 'Po' }, { ...lesson('11:00', '12:50', 'sudý týden', 'SUDA'), d: 'Po' }],
    terms: [term({ iso: '2026-12-08T14:00', where: 'MINULA' }), term({ id: '51', iso: '2026-12-19T10:00', where: 'SOBOTA' }), term({ id: '52', iso: '2026-12-22T15:00', where: 'PRISTI' }),
      term({ id: '53', iso: '2027-01-14T15:00', where: 'LEDEN' })] }), 'rozvrh');
  document.querySelector('[data-week="1"]').focus(); click('[data-week="1"]');
  check('další týden: jeho zkoušky a sudá výuka', shownWeek() === '21.–27. 12.' && /PRISTI/.test(gridText()) && offRoom() === 'LICHA' && !/SOBOTA/.test(gridText()), [shownWeek(), offRoom()]);
  check('šipka si nechá fokus a jde se vrátit', document.activeElement?.dataset.week === '1' && view.querySelector('[data-week="0"]'));
  for (let i = 0; i < 3; i++) click('[data-week="1"]');
  check('po konci platnosti zbydou jen zkoušky', shownWeek() === '11.–17. 1.' && /LEDEN/.test(gridText()) && !/LICHA|SUDA/.test(gridText()), [shownWeek(), gridText()]);
  click('[data-week="0"]'); click('[data-week="-1"]');
  check('minulý týden ukáže i proběhlou zkoušku', shownWeek() === '7.–13. 12.' && /MINULA/.test(gridText()), [shownWeek(), gridText()]);
  for (let i = 0; i < 12; i++) click('[data-week="-1"]');
  check('před začátkem platnosti není nic', /V tomto týdnu nic není/.test(view.textContent) && view.querySelector('.weeknav'), shownWeek());
  await go('znamky'); await go('rozvrh');
  check('po odchodu z rozvrhu je zase tento týden', shownWeek() === '14.–20. 12.', shownWeek());

  // Czech plurals, the subject page and the order of the exams page
  const some = n => Array.from({ length: n }, (_, i) => ({ code: 'EBC-ALG', folder: '1', dok: String(100 + i), name: 'f' + i, date: '2026-12-01' }));
  const said = [];
  for (const n of [1, 3, 5]) { await show(data({ files: some(n) }), 'ALG'); said.push(view.querySelector('.stats').children[1].textContent); }
  check('počet souborů je správně česky', said.join() === '1soubor,3soubory,5souborů', said);
  await show(data({}), 'predmety');
  check('karta předmětu nevypisuje, co není', !/Žádný přihlášený|0 soubor/.test(view.textContent), view.textContent);
  const five = Array.from({ length: 5 }, (_, i) => slot(String(70 + i), 'zkouška', '2027-01-1' + i + 'T09:00', '1/20'));
  await show(data({ terms: [], open: five }), 'ALG');
  const card = view.querySelector('.slots');
  check('předmět ukazuje volné termíny po skupinách, nejvýš tři', card.querySelector('h2').textContent === 'Zkouška' && card.querySelectorAll('.slot').length === 3 && /Všechny volné \(5\)/.test(card.textContent), card.textContent);
  await show(data({ terms: [term()] }), 'terminy');
  const mine = [...view.querySelectorAll('.card h2')].find(e => e.textContent === 'Moje přihlášky'), month = view.querySelector('.mcal');
  check('moje přihlášky jsou nad kalendářem', mine.getBoundingClientRect().top < month.getBoundingClientRect().top);
  await show(data({ since: '2026-09-21', valid: '2026-12-31', week: [lesson('9:00', '10:50', '', 'Q1')] }), 'rozvrh');
  check('legenda zmiňuje zkoušky jen když v týdnu jsou', !/Zkouška/.test(view.querySelector('.legend').textContent) && /Tento týden je lichý/.test(view.textContent));

  await show(data({}));
  click('#me');
  check('nabídka účtu: program, Eduroam, smazání dat', ['PEF B-XYZ', 'Eduroam', 'Smazat uložená data'].every(t => menu.textContent.includes(t)) && menu.matches(':popover-open'), menu.textContent);
  const toIS = [...menu.querySelectorAll('a')].find(a => a.textContent === 'Otevřít IS');
  check('„Otevřít IS“ vede na hlavní stránku IS', toIS?.getAttribute('href') === 'https://is.mendelu.cz/auth/' && toIS.target === '_blank', toIS?.outerHTML);
  menu.hidePopover();
  const apps = [...menu.querySelectorAll('a[target=_blank]')].map(a => a.textContent + ' ' + a.getAttribute('href'));
  check('nabídka otevírá Outlook a Teams v nové kartě', apps.includes('Outlook https://outlook.office.com/mail/') && apps.includes('Teams https://teams.microsoft.com/'), apps);
  q.value = 'posta'; q.oninput();
  const mail = found.querySelector('[data-hit]');
  check('hledání „pošta“ najde Outlook', mail?.getAttribute('href') === 'https://outlook.office.com/mail/' && mail.target === '_blank', found.textContent);
  closeFind();

  const realInfo = is.eduroamInfo, write = navigator.clipboard.writeText.bind(navigator.clipboard); let clip = '';
  is.eduroamInfo = async () => ({ date: '2026-09-22', password: 'tajne.heslo.123' });
  navigator.clipboard.writeText = async t => { clip = t; };
  await go('eduroam'); await wait(() => /platí/.test(view.textContent));
  click('[data-copypw]'); await wait(() => clip);
  check('heslo k certifikátu jde do schránky', clip === 'tajne.heslo.123', clip);
  check('heslo se neukáže ani neuloží', !document.body.innerHTML.includes('tajne.heslo') && !JSON.stringify(localStorage).includes('tajne.heslo') && !JSON.stringify(state.last).includes('tajne.heslo'));
  is.eduroamInfo = realInfo; navigator.clipboard.writeText = write;

  await forget();
  check('smazání dat vyprázdní aplikaci', !state.data && !Object.keys(state.names).length && me.hidden && !view.textContent.includes('Algoritmizace'));
  // recovery after IS could not be reached
  check('upadlé spojení je řečené česky', sorry(new AppError('network', 'x')) === 'K IS se nepodařilo připojit.' && /neodpovídá/.test(sorry(new AppError('timeout', 'x'))) && /chybu 500/.test(sorry(new AppError('http', 'x', 500))), sorry(new AppError('network')));
  await running;
  history.replaceState(null, '', '#');
  state.last = state.data = null; state.offline = 'error'; state.status = sorry(new AppError('network')); render();
  { const was = [state.offline, state.status]; state.offline = 'login'; state.status = txt('load.noLogin'); render();
    check('bez přihlášení říká, co dál, a vede do IS', !!view.querySelector('.signin a.btn[href^="https://is.mendelu.cz"]') && /Zbývá se přihlásit/.test(view.textContent) && !/signin\./.test(view.textContent), view.textContent);
    [state.offline, state.status] = was; render(); }
  check('bez uložených dat jde zkusit znovu', !!view.querySelector('.signin [data-retry]') && !/přihlásit/.test(view.textContent), view.textContent);
  mode = {};
  dispatchEvent(new Event('online'));
  check('po návratu internetu se načte samo', !!running);
  await running;
  state.offline = 'error'; hits = [];
  document.dispatchEvent(new Event('visibilitychange'));
  check('hned po chybě se IS znovu nezatěžuje', !running && !hits.length, hits);
  state.tried = 0;
  document.dispatchEvent(new Event('visibilitychange'));
  check('po návratu na kartu se po chybě zkusí znovu', !!running);
  await running;
  // a part that did not load is a quiet line, not an alarm
  await show(data({ warnings: ['points EBC-TZI'] }));
  const line = view.querySelector('.note');
  check('nenačtená část je tichý řádek s obnovením', !!line && /nenačetla \(body\)/.test(line.textContent) && !!line.querySelector('[data-retry]') && !view.querySelector('.todo [data-retry]') && line.getBoundingClientRect().height < 80, view.textContent.slice(0, 200));
  // a term without its type must not break the whole app
  await show(data({ terms: [term({ kind: undefined })] }), 'terminy');
  check('termín bez druhu aplikaci neshodí', /Algoritmizace/.test(view.textContent), view.textContent.slice(0, 200));
  await show(data({ warnings: ['points A', 'files A', 'files B', 'files A', 'week', 'quizzes', 'rating'] }));
  const long = view.querySelector('.note span').textContent;
  check('mnoho chyb je jedna krátká věta', /IS teď špatně odpovídá/.test(long) && !/Soubory|Body/.test(long) && long.length < 90, long);
  // findings of an outside review
  const weekend = [{ ...lesson('9:00', '10:50', '', 'SOB'), d: 'So' }];
  await show(data({ since: '2026-09-21', valid: '2026-12-31', week: weekend }), 'rozvrh');
  check('sobotní výuka je v rozvrhu', /Sobota/.test(view.textContent) && /SOB/.test(view.textContent), view.textContent.slice(0, 300));
  await show(data({ subjects: [{ code: 'EBC-101', name: 'Číselný', points: 1, tests: [] }, { code: 'EBC-S0', name: 'Druhý', points: 1, tests: [] }] }), 'predmety');
  const keys = Object.keys(state.names);
  check('klíč předmětu je platná a jedinečná třída', keys.length === 2 && keys.every(k => /^[a-z_]/i.test(k)), keys);
  localStorage.setItem('betteris-ignored', '{"EBC-ALG":[]}');
  await forget();
  check('smazání dat smaže i skrytá upozornění', !localStorage.getItem('betteris-ignored'));
  // details read on request
  const INFO = 'terminy_info.pl?termin=4;lang=cz';
  await show(data({ subjects: [{ code: 'EBC-ALG', name: 'Algoritmizace', predmet: '5', points: 8, tests: [], grade: 'velmi dobře (B)', credits: '6', ending: 'zk' }, { code: 'EBC-PS', name: 'Počítačové sítě', predmet: '6', points: null, tests: [], grade: 'dobře (C)', credits: '4', ending: 'zk' }],
    terms: [term({ info: INFO })], open: [term({ id: '9', iso: '2027-01-20T10:00', info: INFO.replace('=4', '=9'), canRegister: true })] }), 'terminy');
  click('.pick[data-id="9"]');
  const ptDlg = document.querySelector('dialog');
  check('Podrobnosti má přihláška i otázka před přihlášením na volný termín', view.querySelector('[data-info="4"]') && !!ptDlg.querySelector('[data-info="9"]'), ptDlg?.innerHTML);
  ptDlg.querySelector('[data-info="9"]').click();
  check('Podrobnosti zavřou otázku a otevřou detail, nic se neodešle', !ptDlg.isConnected && !!document.querySelector('dialog.sheet') && !sentNow, sentNow);
  document.querySelector('dialog.sheet').close(); document.querySelector('dialog.sheet')?.remove();
  click('[data-info="4"]');
  await wait(() => document.querySelector('dialog.sheet .facts'));
  check('detail termínu se ukáže', /doc\. Test/.test(document.querySelector('dialog.sheet').textContent) && !/Poznámka/.test(document.querySelector('dialog.sheet').textContent), document.querySelector('dialog.sheet')?.textContent);
  document.querySelector('dialog.sheet .mates button').click();
  await wait(() => document.querySelector('dialog.sheet .people'));
  check('Kdo jde se mnou ukáže jména', /Jan Novák/.test(document.querySelector('dialog.sheet').textContent));
  document.querySelector('dialog.sheet [data-no]').click(); await new Promise(r => setTimeout(r, 20));
  check('okno se zavře', !document.querySelector('dialog.sheet'));
  await go('ALG');
  check('na stránce předmětu je sylabus a spolužáci', !!view.querySelector('[data-syl]') && !!view.querySelector('[data-mates]'));
  click('[data-syl]'); await wait(() => document.querySelector('dialog.sheet .topics'));
  check('sylabus ukáže cíl a obsah', /Naučit se algoritmy/.test(document.querySelector('dialog.sheet').textContent) && document.querySelectorAll('dialog.sheet .topics > li').length === 2 && document.querySelectorAll('dialog.sheet .legend li').length === 2 && document.querySelectorAll('dialog.sheet .hr').length === 2 && /Naučte se C\+\+/.test(document.querySelector('dialog.sheet').textContent) && !!document.querySelector('dialog.sheet .topics details li') && document.querySelector('dialog.sheet .topics .no')?.textContent === '1.');
  document.querySelector('dialog.sheet [data-no]').click(); await new Promise(r => setTimeout(r, 20));
  click('[data-mates]'); await wait(() => document.querySelector('dialog.sheet .people'));
  check('spolužáci: nejdřív cvičení', document.querySelectorAll('dialog.sheet .people li').length === 1);
  document.querySelector('dialog.sheet [data-g="0"]').click(); await wait(() => document.querySelectorAll('dialog.sheet .people li').length === 2);
  check('spolužáci: celý předmět', document.querySelectorAll('dialog.sheet .people li').length === 2);
  document.querySelector('dialog.sheet [data-no]').click(); await new Promise(r => setTimeout(r, 20));
  await go('znamky');
  check('známky: průměr a kredity', /průměr 1,70/.test(view.textContent) && /získáno/.test(view.textContent), view.textContent.slice(0, 400));
  await show(data({ cert: '2026-01-05' }), '');
  check('eduroam: upozornění, když certifikát brzy vyprší', /Certifikát eduroam vyprší za \d+ dn/.test(view.textContent) && !!view.querySelector('.note a[href="#eduroam"]'), view.textContent.slice(0, 200));
  await show(data({ cert: '2026-12-01' }), '');
  check('eduroam: bez upozornění, když je času dost', !/Certifikát eduroam/.test(view.textContent));
  await show(data({ since: '2026-09-21', valid: '2026-12-31', week: [lesson('9:00', '9:50', '', 'Q1'), lesson('11:00', '12:50', '', 'Q2')] }), 'rozvrh');
  check('rozvrh: teď a následuje, číslo týdne', /Teď .*Q1|Volno do 11:00|Dnes začínáš/.test(view.querySelector('.upnext')?.textContent) && /13\. týden výuky/.test(view.textContent), view.querySelector('.upnext')?.textContent + ' | ' + view.textContent.slice(0, 160));
  // attendance
  await show(data({ attendance: { 'EBC-ALG': [{ akce: 'Cv Pá 9.00-10.50 Q09 Každý týden', marks: [['2026-09-25', 'absent', 'Absence'], ['2026-10-02', 'present', 'Účast'], ['2026-10-09', 'present', 'Účast']] }, { akce: 'Př St 11.00', marks: [] }] } }), 'ALG');
  const card_ = [...view.querySelectorAll('.card')].find(c => /Docházka/.test(c.textContent));
  check('docházka: karta s ikonami a součtem', !!card_ && card_.querySelectorAll('.d').length === 3 && /Účast 2 z 3 · absence 1/.test(card_.textContent) && !/Př St/.test(card_.textContent), card_?.textContent);
  check('docházka: tvar značky není jen barva', card_.querySelector('.absent').textContent === '✕' && card_.querySelector('.present').textContent === '✓');
  await go('predmety');
  check('docházka: absence na kartě předmětu', /1 absence/.test(view.textContent), view.textContent.slice(0, 300));
  // minor findings of the audit
  check('v sudých týdnech je poznámka pochopena', offWeek('Cvičení, v sudých týdnech') && !offWeek('Cvičení, v lichých týdnech'));
  await show(data({ terms: [], open: [term({ id: '70', iso: '2026-12-10T10:00', canRegister: true }), term({ id: '71', iso: '2027-01-20T10:00', canRegister: true })] }), 'terminy');
  check('proběhlý volný termín se nenabízí', state.open.length === 1 && state.open[0].id === '71', state.open.map(t => t.id));
  await show(data({ terms: [term({ id: '4' })], open: [term({ id: '8', iso: '2027-01-20T10:00', canRegister: true })] }), 'terminy');
  settle('odhlasit', '4');
  check('po odhlášení je termín hned pryč', !state.terms.some(t => t.id === '4') && state.last.terms.length === 0);
  settle('prihlasit', '8');
  check('po přihlášení je termín hned mezi mými', state.terms.some(t => t.id === '8') && !state.open.some(t => t.id === '8'), [state.terms.length, state.open.length]);
  await show(data({ since: '2026-09-21', valid: '2026-12-31', week: [lesson('9:00', '10:50', 'sudý týden', 'Q1')] }), '');
  check('výuka v týdnu nepočítá hodinu v nesprávném týdnu', /Pátek: 0 bloků/.test(view.querySelector('.bars')?.innerHTML || ''), view.querySelector('.bars')?.innerHTML.slice(0, 300));
  await show(data({ since: '2027-02-15', valid: '2027-05-31', week: [lesson('9:00', '10:50', '', 'Q1')] }), '');
  check('před začátkem výuky nic není dnes ve výuce', !today().length, markup(today()));
  check('aktivní stránka v menu má aria-current', !!document.querySelector('#side .nav.on[aria-current="page"]'));
  // the version shown is the version of the files, and an old manifest is said out loud
  check('číslo verze v aplikaci je totéž co v manifestu', BUILD === (await (await fetch('../manifest.json')).json()).version, BUILD);
  check('starý manifest se řekne', /0\.7\.4/.test(markup(extNote('0.7.4'))) && /data-reload/.test(markup(extNote('0.7.4'))) && extNote('') === '' && extNote(BUILD) === '');
  await show(data({}), 'ALG');
  check('stránka předmětu skládá karty do vyvážených sloupců', !!view.querySelector('.masonry') && !view.querySelector('.grid') && view.querySelectorAll('.masonry>.card').length >= 2, view.querySelectorAll('.masonry>*').length);
  // files: PDF, Word and PowerPoint open in the viewer, the arrow downloads, other types only download
  const fvPdf = { code: 'EBC-PS', folder: '1', dok: '40', name: 'Přednáška A', date: '2026-12-12', d: new Date(2026, 11, 12), type: 'pdf', s: 'PS' }, fvZip = { ...fvPdf, dok: '41', name: 'Data', type: 'zip' };
  const fvHtml = markup(file(fvPdf)) + markup(file(fvZip)), fvBox = document.createElement('div'); fvBox.innerHTML = fvHtml;
  const fvView = fvBox.querySelector('.fmain'), fvDl = fvBox.querySelector('.fdl'), fvPlain = [...fvBox.querySelectorAll('a.row')];
  fvBox.querySelectorAll('[data-dl]').forEach(x => x.setAttribute('onclick', 'return false'));
  document.body.append(fvBox); const fvCalls = []; disk.saveFromIS = async (...a) => { fvCalls.push(a); };
  fvBox.querySelector('.fdl').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  await wait(() => fvCalls.length === 1);
  check('šipka stahuje přímo v aplikaci: žádný nový tab, název předán', fvCalls[0]?.join('|') === '40|1|Přednáška A' && !fvBox.querySelector('[data-dl][target]'), fvCalls);
  fvBox.remove();
  check('PDF se otevře v prohlížeči betterIS a šipka stáhne', fvView?.getAttribute('href') === 'viewer.html?d=40&f=1&n=' + encodeURIComponent('Přednáška A') && /download=40;id=1/.test(fvDl?.getAttribute('href') || ''), fvHtml.slice(0, 300));
  check('soubor s dosud neznámým typem jde také do prohlížeče', markup(file({ ...fvPdf, type: undefined })).includes('class="fmain"'));
  check('jiný typ souboru se jen stáhne', fvPlain.length === 1 && /download=41/.test(fvPlain[0].getAttribute('href')) && !/viewer\.html/.test(fvPlain[0].outerHTML), fvPlain.length);
  // opening the page again soon after a complete reading does not ask IS again
  const ago = ms => new Date(Date.now() - ms).toISOString(), okFiles = [{ type: 'pdf' }];
  check('čerstvá a úplná data se při otevření znovu nenačítají', fresh({ at: ago(60e3), warnings: [], files: okFiles, times: { hourly: 1 } }));
  check('stará, částečná nebo bez typů souborů se načtou znovu', !fresh({ at: ago(6 * 60e3), warnings: [], files: okFiles, times: { hourly: 1 } }) && !fresh({ at: ago(60e3), warnings: ['points'], files: okFiles, times: { hourly: 1 } }) && !fresh(migrate({ at: ago(60e3), warnings: [], files: [{}], times: { hourly: 1 } })));
  // full terms: IS's own watchdog is switched on and off from here
  const fvOff = markup(watchBtn({ id: '7', canWatch: true })), fvOn = markup(watchBtn({ id: '7', watched: true })), fvFree = markup(watchBtn({ id: '7', canRegister: true, canWatch: true }));
  check('plný termín: tlačítko Hlídat, hlídaný: Hlídáno, volný: nic', /data-act="hlidat"[^>]*data-id="7"/.test(fvOff) && /data-act="nehlidat"/.test(fvOn) && />Hlídáno</.test(fvOn) && fvFree === '', [fvOff, fvOn, fvFree]);
  // names with & ' \" < in headings and in the address of the viewer are shown once-escaped, not twice
  const fvSheet = sheet('Statistika & data', 'Skripta "A" <b>'); const fvH = document.querySelector('dialog.sheet h2'), fvS = document.querySelector('dialog.sheet .s');
  check('nadpis dialogu s & a uvozovkami se neescapuje dvakrát', fvH.textContent === 'Statistika & data' && fvS.textContent === 'Skripta "A" <b>' && !fvS.querySelector('b'), [fvH.textContent, fvS.textContent]);
  document.querySelector('dialog.sheet').close(); await wait(() => !document.querySelector('dialog'));
  check('název souboru s & se do adresy prohlížeče dostane čistý', new URL(viewUrl({ dok: '1', folder: '2', name: 'A & B.pdf' }), 'http://x/').searchParams.get('n') === 'A & B.pdf', viewUrl({ dok: '1', folder: '2', name: 'A & B.pdf' }));
  // topics IS already numbers ("1. týden") get no second number
  const fvTopics = document.createElement('div'); fvTopics.innerHTML = markup(syllabusHtml({ fields: [], goal: '', topics: [{ n: '1.', t: '1. týden', h: '2/1', sub: [] }, { n: '12.', t: '12. týden', h: '', sub: [] }, { n: '3.', t: 'Cykly', h: '', sub: ['a'] }], hours: null, rules: null, lit: [] }, '5'));
  check('téma, které už má číslo v názvu, nedostane druhé', fvTopics.querySelectorAll('.no').length === 1 && fvTopics.querySelector('.no').textContent === '3.' && /1\. týden/.test(fvTopics.textContent), fvTopics.innerHTML);
  // language switch in the app: the menu chips re-render the labels without reloading IS data
  account();
  check('fv: v menu jsou přepínače CS a EN', !!document.querySelector('#menu [data-lang="cs"]') && !!document.querySelector('#menu [data-lang="en"]'));
  const fvDataBefore = JSON.stringify(state.names);
  document.querySelector('#menu [data-lang="en"]').click();
  check('fv: EN přepne popisky bez nového načtení IS', LANG === 'en' && document.body.textContent.includes('Overview') && !document.body.textContent.includes('Přehled') && JSON.stringify(state.names) === fvDataBefore, LANG);
  check('fv: volba EN zůstane v úložišti', localStorage.getItem('betteris-lang') === 'en');
  document.querySelector('#menu [data-lang="cs"]').click();
  check('fv: CS vrátí češtinu', LANG === 'cs' && document.body.textContent.includes('Přehled') && !document.body.textContent.includes('Overview'), LANG);
  document.querySelector('#menu [data-lang="en"]').click();
  const fvEn = [Object.values(state.subjects).map(p => p.n).join('|'), kindOf('Zkouška') + '|' + kindOf('Průběžný test') + '|' + lecOf('Přednáška')];
  document.querySelector('#menu [data-lang="cs"]').click();
  const fvCs = [Object.values(state.subjects).map(p => p.n).join('|'), kindOf('Zkouška') + '|' + kindOf('Průběžný test') + '|' + lecOf('Přednáška')];
  check('fv: údaje sestavené při načtení (zdroj bodů) se přeloží i při přepnutí jazyka, druhy termínů také', /From IS grading/.test(fvEn[0]) && fvEn[1] === 'Exam|Midterm test|Lecture' && /Z hodnocení v IS/.test(fvCs[0]) && fvCs[1] === 'Zkouška|Průběžný test|Přednáška' && !/From IS/.test(fvCs[0]), [fvEn, fvCs]);
  document.querySelector('#menu [data-lang="en"]').click();
  const fvK = ['Zápočet - průběžný', 'Zápočtový test', 'Opravná zkouška', 'Zkouška', 'Seminární práce'].map(kindOf), fvM = ['Exam', 'Course credit', 'Course credit - midterm', 'Midterm test', 'Credit test', 'Zkouška', 'Zápočet - průběžný'].map(major);
  const fvGrp = markup(slotGroups([{ s: Object.keys(state.names)[0], k: kindOf('Zkouška'), d: new Date(2027, 0, 14, 15), w: 'Q1', canRegister: true, id: '1' }, { s: Object.keys(state.names)[0], k: kindOf('Zápočet - průběžný'), d: new Date(2027, 0, 5, 17), w: 'Q1', canRegister: true, id: '2' }]));
  document.querySelector('#menu [data-lang="cs"]').click();
  const fvKc = ['Zápočet - průběžný', 'Zkouška'].map(kindOf);
  check('fv: druh termínu se v EN překládá po slovech, neznámý zůstane, v CS se nemění', fvK.join('|') === 'Course credit - midterm|Credit test|Retake exam|Exam|Seminární práce' && fvKc.join('|') === 'Zápočet - průběžný|Zkouška', [fvK, fvKc]);
  check('fv: řazení termínů na hlavní a ostatní funguje v obou jazycích', fvM.join() === 'true,true,false,false,false,true,false', fvM);
  check('fv: skupiny termínů v EN: zkouška mezi hlavními, průběžný zápočet mezi ostatními', /Exams and course credits[\s\S]*Exam[\s\S]*Midterm tests and other[\s\S]*Course credit - midterm/.test(fvGrp.replace(/<[^>]+>/g, ' ')), fvGrp.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
  const fvDocs = await is.loadDocuments('1');
  check('fv: výpis dokumentů z Úložiště se přečte (název, velikost, datum, odkaz)', fvDocs.length === 1 && fvDocs[0].id === '662322' && fvDocs[0].title === 'Potvrzení o studiu (elektronická verze)' && fvDocs[0].size === '169 kiB' && fvDocs[0].iso === '2026-10-04T22:41' && !fvDocs[0].confirm && fvDocs[0].lang === 'Čeština', fvDocs);
  let fvBadDocs = ''; try { await is.loadDocuments('1;x') } catch { fvBadDocs = 'x' }
  const fvSaved = [], fvSaveOrig = disk.saveBlob; disk.saveBlob = (b, n) => fvSaved.push([b.type, n]);
  await disk.savePrint('cs', '1'); await disk.savePrint('en', '1');
  let fvBad = ''; try { await disk.savePrint('x', '1') } catch { fvBad = 'a' } try { await disk.savePrint('cs', '1;x') } catch { fvBad += 'b' }
  disk.saveBlob = fvSaveOrig;
  check('fv: potvrzení se stáhne jako PDF česky i anglicky, cizí druh nebo studium se odmítne', JSON.stringify(fvSaved) === JSON.stringify([['application/pdf', 'Potvrzeni_o_studiu.pdf'], ['application/pdf', 'Confirmation_of_study.pdf']]) && fvBad === 'ab' && fvBadDocs === 'x', [fvSaved, fvBad, fvBadDocs]);
  state.docs = { list: fvDocs }; const fvDocsHtml = markup(docsView()); state.docs = null;
  check('fv: stránka Dokumenty: dokument s odkazem do IS, tlačítka PDF a odkaz na ISKaM', /zobrazeni\.pl\?dok=662322/.test(fvDocsHtml) && /data-print="cs"/.test(fvDocsHtml) && /data-print="en"/.test(fvDocsHtml) && fvDocsHtml.includes('https://webiskam.mendelu.cz') && fvDocsHtml.includes('4. 10. 2026'), fvDocsHtml.slice(0, 300));
  check('fv: v menu účtu je odkaz na Dokumenty', !!document.querySelector('#menu a[href="#dokumenty"]'));
  const fvIk = await is.loadIskam();
  check('fv: ISKaM: zůstatek a pohyby se přečtou (nabití i úhrady, částky, datum)', fvIk.balance === 99.25 && fvIk.history.length === 9 && fvIk.history[0].kind === 'spend' && fvIk.history[0].amount === 40 && fvIk.history[0].iso === '2026-12-16T13:51' && fvIk.history.filter(h => h.kind === 'top').map(h => h.amount).join() === '200,120,100,100' && fvIk.history[2].desc === 'Platební karta', fvIk);
  check('fv: ISKaM: čte jen dvě stránky a obě s časovým limitem', iskamHits.length === 2 && iskamHits[0] === '/Konta' && /^\/Konta\/PrevodyUhrady\/[0-9A-F]+$/.test(iskamHits[1]), iskamHits);
  const fvIkSt = kontoStats(fvIk);
  check('fv: ISKaM: odhad, na kolik dní v menze zůstatek vystačí, z průměru dnů s nákupem', fvIkSt && fvIkSt.avg === 40 && fvIkSt.left === 2 && kontoStats({ balance: 5, history: fvIk.history.slice(0, 2) }) === null, fvIkSt);
  mode.iskamLogin = true; let fvIkLogin = ''; try { await is.loadIskam() } catch (e) { fvIkLogin = e.message } mode.iskamLogin = false;
  check('fv: ISKaM: nepřihlášený student dostane „login“, ne chybu načítání', fvIkLogin === 'login', fvIkLogin);
  localStorage.removeItem(ISK_ON); state.konto = null; const fvIkN = iskamHits.length;
  check('fv: ISKaM: bez propojení stránka nabídne Propojit a nic nenačítá', /data-iskconnect/.test(markup(kontoView())) && iskamHits.length === fvIkN);
  location.hash = '#konto'; render();
  document.querySelector('[data-iskconnect]').click();
  await wait(() => state.konto?.data);
  check('fv: ISKaM: po propojení se konto načte a ukáže zůstatek, odkaz na dobití a upozornění', iskOn() && /99,25\s*Kč/.test(document.querySelector('#view').textContent) && !!document.querySelector('#view a[href="https://webiskam.mendelu.cz/Platby/NabitiKonta/0"]') && /\+200,00\s*Kč/.test(document.querySelector('#view').textContent), document.querySelector('#view').textContent.slice(0, 300));
  const fvIkUrl = await is.loadGateway(200, 'PAYMENT_CARD'), fvIkInit = iskamLastInit;
  let fvIkBad = ''; for (const [a, m] of [[150, 'PAYMENT_CARD'], [200, 'EVIL'], [1e6, 'GPAY']]) { try { await is.loadGateway(a, m) } catch { fvIkBad += 'x' } }
  mode.iskamBadGateway = true; try { await is.loadGateway(100, 'GPAY') } catch { fvIkBad += 'h' } mode.iskamBadGateway = false;
  mode.iskamBadPath = true; try { await is.loadGateway(100, 'GPAY') } catch { fvIkBad += 'p' } mode.iskamBadPath = false;
  mode.iskamOldGateway = true; const fvIkOld = await is.loadGateway(100, 'GPAY'); mode.iskamOldGateway = false;
  mode.iskamNoForm = true; try { await is.loadGateway(100, 'GPAY') } catch { fvIkBad += 'n' } mode.iskamNoForm = false;
  check('fv: ISKaM: rychlé dobití vrátí adresu brány GoPay, žádá o ni jako stránka ISKaM a cizí částky, metody i adresy odmítne', fvIkUrl === 'https://checkout.gopay.com/gw-ui/rest/v3/e18aed98e84a737fd7566d146c52f70d' && /CastkaZadana=200/.test(fvIkInit.q) && /VybranaMetoda=PAYMENT_CARD/.test(fvIkInit.q) && fvIkInit.headers['X-Requested-With'] === 'XMLHttpRequest' && fvIkBad === 'xxxhpn' && fvIkOld === 'https://gate.gopay.cz/gw/v3/3141592653' && /CastkaZadana=200\.00/.test(fvIkInit.q), [fvIkUrl, fvIkInit, fvIkBad]);
  const fvOpened = [], fvOpenOrig = window.open; window.open = u => fvOpened.push(u); timing.payPause = 0;
  await topUp(500); localStorage.setItem(ISK_METHOD, 'GPAY'); const fvMeth = iskMethod(); await topUp(100); const fvQ = iskamLastInit.q;
  mode.iskamNoForm = true; await topUp(200); mode.iskamNoForm = false; localStorage.removeItem(ISK_METHOD);
  window.open = fvOpenOrig;
  check('fv: ISKaM: tlačítko dobití otevře bránu, při nečekané odpovědi otevře stránku dobíjení v ISKaM', fvOpened.join() === 'https://checkout.gopay.com/gw-ui/rest/v3/e18aed98e84a737fd7566d146c52f70d,https://checkout.gopay.com/gw-ui/rest/v3/e18aed98e84a737fd7566d146c52f70d,https://webiskam.mendelu.cz/Platby/NabitiKonta/0' && fvMeth === 'GPAY' && /VybranaMetoda=GPAY/.test(fvQ) && /CastkaZadana=100/.test(fvQ), [fvOpened, fvMeth, fvQ]);
  check('fv: ISKaM: stránka Konto má tlačítka 100, 200, 500 a 1000 Kč a volbu karta / Google Pay', [100, 200, 500, 1000].every(v => document.querySelector('#view [data-isktop="' + v + '"]')) && document.querySelectorAll('#view [data-iskmethod]').length === 2);
  const fvTabs = { made: [], removed: [], updated: [], ls: [] }, fvChromeOrig = window.chrome;
  window.chrome = { runtime: { getURL: p => 'chrome-extension://x/' + p }, tabs: { create: async o => { fvTabs.made.push(o); if (fvTabs.signIn) { mode.iskamLogin = false; setTimeout(() => fvTabs.ls.forEach(l => l(7, { status: 'complete' }, { url: ISKAM + '/Konta' })), 10) } return { id: 7 } }, remove: async id => { fvTabs.removed.push(id) }, update: async (id, o) => { fvTabs.updated.push([id, o]) }, onUpdated: { addListener: l => fvTabs.ls.push(l), removeListener: l => { fvTabs.ls = fvTabs.ls.filter(x => x !== l) } } } };
  mode.iskamLogin = true; fvTabs.signIn = true;
  const fvIkRe = await iskTry(is.loadIskam);
  check('fv: ISKaM: vypršelé přihlášení se obnoví záložkou na pozadí, ta se zavře a čtení se zopakuje', fvIkRe.balance === 99.25 && fvTabs.made.length === 1 && fvTabs.made[0].active === false && fvTabs.made[0].url === 'chrome-extension://x/login.html' && fvTabs.removed.join() === '7' && fvTabs.ls.length === 0, [fvTabs.made, fvTabs.removed]);
  fvTabs.signIn = false; mode.iskamLogin = true; timing.relogin = 40; timing.reloginWait = 40;
  let fvIkNo = ''; try { await iskTry(is.loadIskam) } catch (e) { fvIkNo = e.message } timing.relogin = 9000; timing.reloginWait = 180000; mode.iskamLogin = false;
  check('fv: ISKaM: když se přihlášení na pozadí nevrátí, záložka se ukáže uživateli a vrátí se „login“', fvIkNo === 'login' && fvTabs.updated.length === 1 && fvTabs.updated[0][1].active === true && fvTabs.ls.length === 0, [fvIkNo, fvTabs.updated]);
  fvTabs.made.length = 0; fvTabs.removed.length = 0; fvTabs.updated.length = 0; mode.iskamLogin = true; timing.relogin = 40;
  chrome.tabs.create = async o => { fvTabs.made.push(o); setTimeout(() => fvTabs.ls.forEach(l => l(7, { status: 'complete' }, { url: 'https://idp.mendelu.cz/idp/profile/SAML2/Redirect/SSO?execution=e1s2' })), 10); setTimeout(() => { mode.iskamLogin = false; fvTabs.ls.forEach(l => l(7, { status: 'complete' }, { url: ISKAM + '/Home/Index' })) }, 120); return { id: 7 } };
  const fvIkLg = await iskTry(is.loadIskam); timing.relogin = 9000;
  check('fv: ISKaM: přihlášení otevře stránku rozšíření, která stiskne přihlášení ISKaM; když univerzita chce heslo, ukáže se záložka a po přihlášení se zavře', fvIkLg.balance === 99.25 && fvTabs.made[0].url === 'chrome-extension://x/login.html' && fvTabs.updated.length === 1 && fvTabs.updated[0][1].active === true && fvTabs.removed.join() === '7' && fvTabs.ls.length === 0, [fvTabs.made, fvTabs.updated, fvTabs.removed, fvTabs.ls.length]);
  mode.iskamLogin = true; let fvIkNoRe = ''; const fvMade = fvTabs.made.length; try { await iskTry(is.loadIskam, false) } catch (e) { fvIkNoRe = e.message } mode.iskamLogin = false;
  check('fv: ISKaM: čtení bez obnovy přihlášení neotevírá záložky', fvIkNoRe === 'login' && fvTabs.made.length === fvMade, [fvIkNoRe, fvTabs.made.length, fvMade]);
  fvTabs.made.length = 0; fvTabs.removed.length = 0; fvTabs.updated.length = 0; mode.iskamLogin = true; timing.relogin = 40;
  chrome.tabs.create = async o => { fvTabs.made.push(o); setTimeout(() => fvTabs.ls.forEach(l => l(7, { status: 'complete' }, { url: 'https://idp.mendelu.cz/idp/profile' })), 5); return { id: 7 } };
  let fvIkQ = ''; try { await iskTry(is.loadIskam, true, true) } catch (e) { fvIkQ = e.message } timing.relogin = 9000; mode.iskamLogin = false;
  check('fv: ISKaM: tiché obnovení (otevření aplikace, časovač) nikdy samo nepřepne na přihlášení univerzity, záložku zavře', fvIkQ === 'login' && fvTabs.updated.length === 0 && fvTabs.removed.join() === '7' && fvTabs.ls.length === 0, [fvIkQ, fvTabs.updated, fvTabs.removed, fvTabs.ls.length]);
  localStorage.setItem(ISK_ON, 'on'); iskKeep({ balance: 123.4 }); const fvKeepState = state.konto; state.konto = { error: 'login' }; const fvOldCard = markup(kCard('')); state.konto = fvKeepState; localStorage.removeItem(ISK_LAST);
  check('fv: ISKaM: po odhlášení karta ukáže poslední známý zůstatek s časem a nabídne přihlášení', /123,40/.test(fvOldCard) && /kv old/.test(fvOldCard) && fvOldCard.includes(txt('konto.signInShort')), fvOldCard);
  localStorage.setItem(ISK_ON, 'on'); iskKeep(fvIk); state.konto = { error: 'login' }; const isOld = markup(kontoView()); state.konto = { wait: true }; const isWait = markup(kontoView());
  check('ISKaM: po odhlášení zůstane na stránce zůstatek, pohyby i odhad a nabídne se přihlášení', /kbal old/.test(isOld) && /99,25/.test(isOld) && /Jídlo na váhu/.test(isOld) && /kgauge/.test(isOld) && isOld.includes(txt('konto.oldLogin')) && isOld.includes(txt('konto.histOld')) && isOld.includes(txt('konto.signInShort')), isOld.slice(0, 300));
  check('ISKaM: při načítání se místo prázdna ukáže poslední stav, bez hlášky o odhlášení', /99,25/.test(isWait) && !isWait.includes(txt('konto.oldLogin')));
  state.konto = fvKeepState; localStorage.removeItem(ISK_LAST);
  window.chrome = fvChromeOrig;
  const fvPad = document.createElement('div'); fvPad.style.height = '5000px'; document.body.append(fvPad); scrollTo(0, 300); const fvY0 = scrollY; render();
  check('fv: překreslení stránky nezmění pozici posunu', fvY0 > 0 && scrollY === fvY0, [fvY0, scrollY]); fvPad.remove(); scrollTo(0, 0);
  const fvCard0 = markup(kCard('')); localStorage.setItem(ISK_MIN, '50'); const fvCard1 = markup(kCard('')), fvCardOn = markup(kCard('konto')) + markup(kCard('terminy')); localStorage.setItem(ISK_MIN, '200'); const fvCard2 = markup(kCard(''));
  localStorage.removeItem(ISK_ON); const fvCard3 = markup(kCard('')); localStorage.setItem(ISK_ON, 'on');
  check('fv: ISKaM: karta Menza v postranním panelu ukazuje zůstatek, při nízkém zůstatku se zvýrazní a bez propojení se neukáže', /99,25/.test(fvCard1) && /href="#konto"/.test(fvCard1) && fvCardOn === '' && !/ low/.test(fvCard1) && / low/.test(fvCard2) && fvCard3 === '', [fvCard1, fvCard2, fvCard3]);
  localStorage.setItem(ISK_MIN, '100'); const fvIkLow = markup(lowNote()); localStorage.setItem(ISK_MIN, '50'); const fvIkOk = markup(lowNote()); localStorage.setItem(ISK_MIN, '0'); const fvIkOff = markup(lowNote());
  check('fv: ISKaM: upozornění na nízký zůstatek jen pod nastavenou částkou', /zbývá jen/.test(fvIkLow) && fvIkOk === '' && fvIkOff === '', [fvIkLow, fvIkOk, fvIkOff]);
  await go('konto'); const strip = () => document.querySelector('#view .kslim'), openPay = () => strip().querySelector('details').open;
  check('menza: zůstatek a dobití jsou nad jídelníčkem, pohyby až pod ním', strip().compareDocumentPosition(document.querySelector('#view .menza')) & 4 && document.querySelector('#view .menza').compareDocumentPosition(document.querySelector('#view .kamt.out')) & 4);
  const shut = openPay(); strip().querySelector('summary .btn').click(); render();
  check('menza: Dobít rozbalí částky a zůstanou rozbalené i po překreslení', !shut && openPay() && strip().querySelector('[data-isktop="100"]').offsetHeight > 0);
  const lefts = ['.kslim .kbal', '.kslim .kgauge', '.kslim .kamounts', '.col:not(.menza) .ch h2', '.col:not(.menza) .kbody .seg'].map(s => Math.round(document.querySelector('#view ' + s).getBoundingClientRect().left));
  const rights = ['.kslim summary .btn', '.kslim .kgauge', '.kslim .kamounts'].map(s => Math.round(document.querySelector('#view ' + s).getBoundingClientRect().right));
  check('menza: Dobít, ukazatel a částky končí na stejné lince', new Set(rights).size === 1, rights);
  check('menza: konto začíná na stejné lince jako nadpisy karet', new Set(lefts).size === 1, lefts);
  strip().querySelector('summary .btn').click();
  const slowIsk = is.loadIskam; let iskEnd; is.loadIskam = () => new Promise(r => iskEnd = () => r({ balance: 77, history: [] })); document.querySelector('[data-iskrefresh]')?.click(); await wait(() => iskEnd, 500);
  document.querySelector('[data-iskoff]').click(); await wait(() => !iskOn());
  iskEnd?.(); await new Promise(r => setTimeout(r, 30)); check('odpojení během načítání zůstatek nevrátí', !!iskEnd && !localStorage.getItem(ISK_LAST) && !iskOn(), [!!iskEnd, localStorage.getItem(ISK_LAST)]); is.loadIskam = slowIsk;
  check('fv: ISKaM: Odpojit smaže propojení', !iskOn() && state.konto === null);
  localStorage.removeItem(ISK_MIN); location.hash = ''; render();

  // the menus of the canteens
  {
  const said = x => markup(x).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  localStorage.removeItem(MENU_ON); await go(''); hits = [];
  check('menza: bez zapnutí dlaždice jen nabízí a nic nestahuje', !!view.querySelector('.w[data-w=lunch] [data-menuon]') && !loadMenu() && !hits.includes('skm'));
  view.querySelector('[data-menuon]').click(); await wait(() => localStorage.getItem(MENU_SAVED)); await wait(() => view.querySelector('.w[data-w=lunch] .bite'));
  check('menza: výchozí je Výdejna X', /Výdejna X/.test(view.querySelector('.w[data-w=lunch]').textContent)); localStorage.setItem(MENU_PLACE, 'menza-jak'); render();
  const lunch = view.querySelector('.w[data-w=lunch]').textContent;
  check('menza: dlaždice ukáže dnešní hlavní jídla na talířích s cenou a polévku; zbytek je pod odkazem na celý jídelníček', view.querySelectorAll('.w[data-w=lunch] .bite svg.plate').length === 4 && /K obědu dnes/.test(lunch) && /Guláš zkušební.*71,50 Kč/s.test(lunch) && /60 Kč/.test(lunch) && /Polévka zkušební/.test(lunch) && !/Polévka sytá|Brambory|Páté/.test(lunch) && !/další jídla/.test(lunch) && !!view.querySelector('.w[data-w=lunch] a[href="#konto"]'), lunch);
  loadMenu(); check('menza: čerstvý jídelníček se znovu nestahuje', hits.filter(h => h === 'skm').length === 1, hits);
  const menuNow = JSON.parse(localStorage.getItem(MENU_SAVED)), jak = menuNow.places.find(p => p.id === 'menza-jak'), at = (id, change) => { const m = structuredClone(menuNow); change(m.places.find(p => p.id === id)); localStorage.setItem(MENU_SAVED, JSON.stringify(m)); };
  at('menza-jak', p => { p.hours[1].to = '9:30'; });
  check('menza: po zavření ukáže další den, kdy se vaří', /Pondělí 21\. 12\..*Pondělní karí/i.test(said(lunchTile())), said(lunchTile()));
  at('menza-jak', p => { p.days = p.days.slice(2); });
  check('menza: když se nevaří, řekne proč, a nekřičí', /Státní svátek - nevaří se/.test(said(lunchTile())), said(lunchTile()));
  localStorage.setItem(MENU_SAVED, JSON.stringify(menuNow)); localStorage.setItem(MENU_PLACE, 'vydejna-o');
  check('menza: zavřená výdejna řekne, kdy zase otevře, a neopakuje, dokdy je zavřeno', /Znovu od 4\. 1\./.test(said(lunchTile())) && !/Zavřeno/.test(said(lunchTile())), said(lunchTile()));
  const shutTile = said(lunchTile());
  check('menza: u zavřené se ukáže spící talíř a hlavně kdy zase otevře', /<svg class="plate idle"/.test(markup(lunchTile())) && /zz/.test(markup(lunchTile())) && /Znovu od 4\. 1\./.test(shutTile) && /Pondělí od 11:00 · za 17 dní/.test(shutTile), shutTile);
  await go('konto'); check('menza: zavřená výdejna netvrdí, že má dnes otevřeno', !/11:00–/.test(view.querySelector('.canteen + .s').textContent) && /Znovu od 4\. 1\./.test(view.querySelector('.nofood').textContent), view.querySelector('.canteen + .s').textContent);
  at('vydejna-o', p => { p.closed = null; }); localStorage.setItem(MENU_PLACE, 'vydejna-o'); check('menza: chybějící jídelníček není zavřeno', /zatím není/.test(said(lunchTile())) && !/zz|Zavřeno/.test(markup(lunchTile())), said(lunchTile())); localStorage.setItem(MENU_SAVED, JSON.stringify(menuNow));
  check('menza: pizzerie nabízí totéž každý den, ale ne když je zavřeno', nextDay(menuNow.places.find(p => p.id === 'pizzerie')).iso === '2026-12-18' && !nextDay({ ...menuNow.places.find(p => p.id === 'pizzerie'), closed: { from: '2026-12-18', to: '2027-01-03' } }));
  localStorage.setItem(MENU_PLACE, 'menza-jak'); await go('konto');
  const canteen = view.querySelector('.canteen'), list = canteen.querySelector('select'), ring = () => getComputedStyle(canteen).outlineStyle !== 'none', under = view.querySelector('.canteen + .s');
  list.focus({ focusVisible: true }); const byKeys = ring(), low = canteen.getBoundingClientRect().bottom + parseFloat(getComputedStyle(canteen).outlineWidth) <= under.getBoundingClientRect().top;
  list.dispatchEvent(new Event('pointerdown', { bubbles: true })); const byMouse = ring(); list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); const again = ring(); list.blur();
  check('menza: rámeček kolem výdejny je jen pro klávesnici a nepřekrývá adresu', byKeys && low && !byMouse && again && !ring(), [byKeys, low, byMouse, again]);
  const pickPlace = id => { const e = view.querySelector('[data-menuplace]'); e.value = id; e.dispatchEvent(new Event('change', { bubbles: true })); };
  check('menza: vybírá se jen ze dnů, kdy se vaří; výdejna je v nadpisu', [...view.querySelectorAll('.menza .days .chip')].map(b => b.textContent).join() === 'Dnes,Po 21. 12.' && view.querySelectorAll('.menza .kbody > .chips').length === 1 && view.querySelector('.canteen select').value === 'menza-jak', [...view.querySelectorAll('.menza .chip')].map(b => b.textContent).slice(0, 8));
  view.querySelector('[data-menuday="2026-12-21"]').click();
  check('menza: na stránce jde vybrat den', /Pondělní karí/.test(view.textContent) && !/Guláš/.test(view.textContent));
  pickPlace('vydejna-x');
  check('menza: vybraná výdejna platí i pro dlaždici a skryté ceny se neukážou', /Na váhu/.test(view.textContent) && /ilustrační · ceny výdejna neuvádí/.test(view.textContent) && !/99 Kč/.test(view.textContent) && /Výdejna X/.test(said(lunchTile())));
  pickPlace('menza-jak'); view.querySelector('[data-menuday="2026-12-18"]').click();
  check('menza: bez označených alergenů o nich jídla mlčí', ![...view.querySelectorAll('.dish, .soup')].some(r => /lepek|mléko|alergeny/.test(r.textContent)));
  check('menza: alergeny a vypnutí jsou schované, dokud je nikdo nechce', !view.querySelector('[data-menualg], .menza [data-menuoff]')); view.querySelector('[data-menuset]').click(); view.querySelector('[data-menualg="1"]').click();
  const rowOf = name => [...view.querySelectorAll('.dish, .soup')].find(r => r.textContent.includes(name)).textContent;
  check('menza: označený alergen se u jídla ukáže a chybějící údaj se přizná', localStorage.getItem(MENU_ALG) === '[1]' && /obsahuje: lepek/.test(rowOf('Guláš')) && !/obsahuje/.test(rowOf('Nákyp')) && /alergeny neuvedené/.test(rowOf('Brambory')), rowOf('Guláš'));
  const lines = [...view.querySelectorAll('.soup')], startOf = e => Math.round(e.querySelector('.t').getBoundingClientRect().left - e.getBoundingClientRect().left);
  check('menza: přílohy mají obrázek a začínají stejně daleko od kraje jako polévky', lines.length === 3 && lines.every(e => e.querySelector('svg.plate')) && new Set(lines.map(startOf)).size === 1 && lines[2].querySelector('svg').innerHTML !== lines[0].querySelector('svg').innerHTML, lines.map(startOf));
  // one line on the left for everything: the text of a heading, the edge of a small plate (4/120 of its picture is empty), the text of a card
  const edge = e => { const r = e.getBoundingClientRect(); return Math.round(e.matches('svg') ? r.left + r.width * 4 / 120 : r.left + parseFloat(getComputedStyle(e).paddingLeft)); };
  const edges = ['.mealkind', '.soup svg.plate', '.feast .dish .t', '.days .chip', '.mfooter .s'].map(s => { const e = view.querySelector('.menza ' + s); return s.includes('chip') ? Math.round(e.getBoundingClientRect().left) : edge(e); });
  check('menza: nadpisy, talířky i texty začínají na jedné lince', Math.max(...edges) - Math.min(...edges) <= 1, edges);
  const box = view.querySelector('.feast .dish'), svgBox = box.querySelector('svg.plate').getBoundingClientRect();
  check('menza: jídlo je karta s velkým talířem, příloha a váha zvlášť', svgBox.width > 140 && box.querySelector('.t').textContent === 'Guláš zkušební' && /knedlík · 100/.test(box.textContent) && box.title === 'Guláš zkušební 100g, knedlík', [svgBox.width, box.textContent]);
  check('menza: název se rozdělí i se závorkou uprostřed', JSON.stringify(parts('Plněný lusk 80g (hov.,vepřové) rajská omáčka, hous. knedlík')) === '{"title":"Plněný lusk","side":"rajská omáčka, hous. knedlík, hov.,vepřové","grams":"80\u00a0g"}', parts('Plněný lusk 80g (hov.,vepřové) rajská omáčka, hous. knedlík'));
  // names from real menus of 2024 to 2026: the meatless ones must never show meat, and a name nobody knows shows a covered plate
  const drawn = { 'Gnocchi s listovým špenátem': 'noky', 'Penne Pomodoro': 'pasta', 'Kapustové karbanátky - vege': 'patties', 'Karbenátek z červené řepy - vegan': 'patties', 'Čočka na kyselo, vařená vejce 2ks, chléb, okurek': 'lentils', 'Fazolové karí, jasmínová rýže': 'beans',
    'Burito s robi': 'wrap', 'Grilovaný sýr camembert, zelný salát s mrkví': 'cheese', 'Zapékané těstoviny s brokolicí a sýrem, okurek': 'pasta', 'Koprová omáčka, vařená vejce 2 ks, brambory': 'eggs in sauce', 'Čertovo robi maso se zeleninou (vege)': 'tofu', 'Dušený špenát, vařená vejce 2 ks, brambory': 'vegetables', 'Smažený sýr Encián, brambory, tatarka': 'cheese',
    'Zapékaná pikantní kuřecí prsa 120g, hranolky': 'steak', 'Krůtí vrabec 120g se špenátem a noky': 'balls', 'Maďarský vepřový perkelt 100g, těstoviny': 'stew', 'Plněný pap. lusk 80g (hov.,vepřové) rajská omáčka, hous. knedlík': 'pepper', 'Kuřecí karí 120g s těstovinami penne': 'stew', 'Vepřové žebírko 120g, sázené vejce': 'steak', 'Smažená vepřová kapsa plněná sýrem enciánem 120g': 'fried', 'Tilápie na bylinkách 180g, rozmarýnové brambory': 'fish', 'Překvapení šéfkuchaře': 'covered' };
  const wrong = Object.entries(drawn).filter(([name, as]) => drawnAs({ name, kind: 'Hlavní jídlo' }) !== as).map(([name]) => [name, drawnAs({ name, kind: '' })]);
  check('menza: obrázek odpovídá názvu a neznámé jídlo dostane přiklopený talíř', !wrong.length, wrong);
  const pic = (name, kind = 'Hlavní jídlo') => markup(plate({ name, kind }));
  check('menza: každé jídlo má obrázek a různá jídla různý', new Set(['Smažený sýr', 'Hamburger', 'Neznámé jídlo', 'Špagety', 'Tilápie', 'Guláš', 'Guláš, rýže'].map(x => pic(x))).size === 7 && pic('Koprová omáčka, vařená vejce') !== pic('Koprová omáčka') && pic('BZL X', 'Pizza') === pic('PIZZA Y', 'Pizza'));
  pickPlace('vydejna-o'); check('menza: v nadpisu je krátký název, upřesnění pod ním', view.querySelector('.canteen span').textContent === 'Výdejna O' && ['fontSize', 'color', 'fontWeight'].every(k => getComputedStyle(view.querySelector('.canteen span'))[k] === getComputedStyle(view.querySelector('.col:not(.menza) h2'))[k]) && /^Zaměstnanecká · Zemědělská 1/.test(view.querySelector('.canteen + .s').textContent), view.querySelector('.canteen + .s').textContent);
  pickPlace('pizzerie'); const pies = [...view.querySelectorAll('.feast .dish')];
  check('menza: pizza a její bezlepková verze jsou jedna karta, s oblohou a oběma cenami', pies.length === 2 && pies[0].querySelector('.t').textContent === 'Zkušební' && /šunka, mozzarella/.test(pies[0].textContent) && !/salám|olivy/.test(pies[0].textContent) && /90 Kč/.test(pies[0].textContent) && /bezlepková 99 Kč/.test(pies[0].textContent) && !/bezlepková/.test(pies[1].textContent), pies.map(p => p.textContent));
  at('pizzerie', p => { p.closed = null; }); render();
  check('menza: vybraný den je zvýrazněný i u pizzerie', view.querySelector('.menza .days [aria-pressed="true"]')?.textContent === 'Dnes');
  check('menza: pizza bez složení si maso nevymýšlí', !toppings({ name: 'PIZZA VEGETARIÁN' }).length && toppings({ name: 'PIZZA HAWAI' }).join() === 'ham,pineapple' && pies[0].querySelector('svg').innerHTML !== pies[1].querySelector('svg').innerHTML);
  localStorage.setItem(MENU_SAVED, JSON.stringify(menuNow));
  pickPlace('menza-jak');
  mode.skm = '<p>Údržba</p>'; await loadMenu(true);
  check('menza: když se stránka změní, řekne to a nechá poslední jídelníček', /se změnila/.test(view.textContent) && /Guláš/.test(view.textContent));
  mode.skm = 'x'; await loadMenu(true); check('menza: při výpadku zůstane poslední jídelníček', /Nový se nepodařilo načíst/.test(view.textContent) && /Guláš/.test(view.textContent)); mode.skm = '';
  at('menza-jak', p => { p.days[0].dishes[2].name = EVIL; p.days[0].note = EVIL; }); state.menuDay = ''; render(); const evilMenu = document.querySelector('img[src="x"]');
  check('menza: text jídelníčku se nespustí jako HTML', !evilMenu && !window.hacked && view.textContent.includes(EVIL));
  view.querySelector('.menza [data-menuoff]').click(); await wait(() => localStorage.getItem(MENU_ON) === 'off'); await go('');
  check('menza: vypnutí smaže jídelníček i dlaždici, na stránce Menza jde zapnout zpátky', !localStorage.getItem(MENU_SAVED) && !view.querySelector('.w[data-w=lunch]') && /data-menuon/.test(markup(menuSection())));
  localStorage.removeItem(MENU_ON); localStorage.removeItem(MENU_ALG); localStorage.removeItem(MENU_PLACE); state.menuDay = ''; render();
  }

  // layouts and the tests page
  const loStrip = Array.from({ length: 8 }, (_, i) => term({ id: String(90 + i), iso: '2027-01-1' + (i % 2) + 'T' + String(9 + i) .padStart(2, '0') + ':00', canRegister: true, canCancel: false, taken: '1/20', info: 'terminy_info.pl?termin=' + (90 + i) + ';lang=cz' }));
  await show(data({ terms: [], open: loStrip }), 'terminy');
  const loTops = () => new Set([...view.querySelectorAll('.slot')].map(e => Math.round(e.getBoundingClientRect().top))).size;
  check('termíny po dnech: co den, to řádek, termíny dne vedle sebe', view.querySelectorAll('.byrow .dayrow').length === 2 && view.querySelectorAll('button.pick[data-act="prihlasit"]').length === 8 && loTops() < 8, [view.querySelectorAll('.dayrow').length, loTops()]);
  click('.pick[data-id="90"]');
  const loDlg = document.querySelector('dialog');
  check('klik na termín se nejdřív zeptá a nabídne podrobnosti', loDlg?.open && loDlg.querySelector('[data-yes]') && loDlg.querySelector('[data-info="90"]'), loDlg?.innerHTML);
  loDlg.querySelector('[data-no]').click();
  click('[data-layout="terms:list"]');
  check('přepnutí na seznam dá termíny pod sebe a pamatuje si to', !view.querySelector('.byrow') && loTops() === 8 && layout('terms') === 'list', loTops());
  click('[data-layout="terms:rows"]');
  await show(data({ since: '2026-09-21', valid: '2026-12-31', week: [lesson('9:00', '10:50', '', 'Q1'), lesson('10:00', '11:50', '', 'Q2')] }), 'rozvrh');
  check('rozvrh začíná se dny ve sloupcích', view.querySelector('.tgrid') && !view.querySelector('.wgrid'));
  click('[data-layout="week:rows"]');
  const loBox = [...view.querySelectorAll('.wday .tt')].map(e => e.getBoundingClientRect());
  check('dny v řádcích: pozdější hodina je víc vpravo a překryv je pod sebou', loBox.length === 2 && loBox[1].left > loBox[0].left && loBox[1].top >= loBox[0].bottom && !view.querySelector('.tgrid'), loBox.map(b => [b.left, b.top]));
  click('[data-layout="week:cols"]');
  await show(data({ quizzes: [{ code: 'EBC-ALG', name: 'Test 1', time: '20 min' }], terms: [term()], subjects: [{ code: 'EBC-ALG', name: 'Algoritmizace', points: 8, tests: [{ n: 'Průběžný', v: 14, m: 20 }] }] }), 'testy');
  const loLinks = [...view.querySelectorAll('a[href*="elis"]')].map(a => a.href);
  check('stránka Testy: online testy, přihlášky a výsledky, do IS jen na seznam testů', /Test 1/.test(view.textContent) && /Průběžný/.test(view.textContent) && view.querySelector('[data-act="odhlasit"]') && loLinks.every(h => h === TESTS), loLinks);
  {const real = is.loadQuizzes; let asked = 0, answer = { quizzes: [{ code: 'EBC-ALG', name: 'Minitest 3', time: '5 min' }], done: [] }, end;
  is.loadQuizzes = () => { asked++; return new Promise((ok, no) => end = () => answer instanceof Error ? no(answer) : ok(answer)); };
  const quiet = () => new Promise(r => setTimeout(r, 30)), said = () => document.querySelector('.snack')?.textContent || '', btn = () => view.querySelector('[data-quizlook]');
  await show(data({}), ''); location.hash = '#testy'; await quiet();
  check('s čerstvými daty se stránka Testy na nic neptá', !asked && !!btn(), asked); hits = [];
  btn().click(); btn().click(); await quiet(); check('tlačítko se ptá jednou a je vidět, že pracuje', asked === 1 && btn().disabled && btn().classList.contains('spin'), asked);
  end(); await wait(() => !btn().disabled); check('nový test se ukáže hned a nic jiného se nečte', /Minitest 3/.test(view.textContent) && /Nový test: Minitest 3/.test(said()) && !hits.length && state.last.quizzes.length === 1, [said(), hits]);
  btn().click(); end(); await wait(() => !btn().disabled); check('když nic nepřibylo, řekne to', /Žádný nový test/.test(said()), said());
  answer = new AppError('login', 'x'); btn().click(); end(); await wait(() => !btn().disabled); check('nepřihlášenému to řekne a seznam nechá', /Nejsi přihlášený/.test(said()) && /Minitest 3/.test(view.textContent), said());
  asked = 0; answer = { quizzes: [], done: [] }; const link = view.querySelector('.ch a[href*="psani_testu"]'); link.addEventListener('click', e => e.preventDefault()); link.click(); document.dispatchEvent(new Event('visibilitychange')); await quiet();
  check('po návratu z IS se testy načtou samy', asked === 1, asked); end(); await wait(() => !btn().disabled);
  document.dispatchEvent(new Event('visibilitychange')); await quiet(); check('a hned znovu už ne', asked === 1, asked);
  btn().click(); const before = state.last; state.generation++; end(); await wait(() => !btn().disabled); check('po smazání dat se odpověď zahodí', state.last === before);
  is.loadQuizzes = real; await go('');}
  await show(data({ done: [{ code: 'EBC-ALG', name: 'Test', v: 20.5, m: 100, p: 47.25, when: '2026-12-17T19:00' }] }), 'testy');
  check('procenta testu se strháváním bodů jsou ta z IS', /47\s?%/.test(view.textContent) && !/21\s?%/.test(view.textContent), view.textContent.slice(0, 300));
  await show(data({ done: [{ code: 'EBC-ALG', name: 'Zápočet', v: 41, m: 60, when: '2026-12-15T10:00' }], outlines: [{ id: '31', code: 'EBC-ALG', subject: 'x', name: 'E-test' }] }), 'testy');
  check('stránka Testy: odevzdané testy s body a odkaz do e-osnovy', /41 \/ 60/.test(view.textContent) && /68/.test(view.textContent) && view.querySelector('a[href*="osnova=31"]')?.textContent.includes('E-test'), view.textContent);
  view.insertAdjacentHTML('afterbegin', markup(note('x')));
  check('hlášky se při překreslení neanimují znovu (neblikají)', getComputedStyle(view.querySelector('.note')).animationName === 'none'); view.querySelector('.note').remove();
  // the frozen clock of the tests says Friday 18. 12.
  const lsAt = now.getHours() + now.getMinutes() / 60, lsT = h => Math.floor(h) + ':' + String(Math.round(h % 1 * 60)).padStart(2, '0');
  await show(data({ terms: [], since: '2026-09-21', valid: '2026-12-31', week: [lesson(lsT(lsAt - .5), lsT(lsAt + 1), '', 'Q1'), lesson(lsT(lsAt + 2), lsT(lsAt + 3), '', 'Q2')] }), '');
  const lsTile = () => view.querySelector('.card.lesson');
  check('bez termínu ukáže velká dlaždice probíhající hodinu a průběh dne', /Právě probíhá/.test(lsTile()?.textContent) && lsTile().querySelector('.cookie b').textContent === '60' && lsTile().querySelectorAll('.dayline>div').length === 2 && lsTile().querySelector('.dayline b').style.width === '33%', lsTile()?.innerHTML);
  await show(data({ terms: [], since: '2026-09-21', valid: '2026-12-31', week: [{ ...lesson('9:00', '10:50', '', 'Q1'), d: 'Po' }] }), '');
  check('jinak nejbližší další hodinu', /Další hodina/.test(lsTile()?.textContent) && lsTile().querySelector('.cookie small').textContent === '21. 12.', lsTile()?.textContent);
  await show(data({ terms: [], since: '2026-09-21', valid: '2026-12-17', week: [lesson('9:00', '10:50', '', 'Q1')] }), '');
  check('po skončení rozvrhu dlaždice není', !lsTile());
  await show(data({ terms: [term()], since: '2026-09-21', valid: '2026-12-31', week: [lesson('9:00', '10:50', '', 'Q1')] }), '');
  check('s termínem zůstává nejbližší termín', view.querySelector('.card.next') && !lsTile());
  await show(data({ terms: [], since: '2026-09-21', valid: '2026-12-31', week: [{ ...lesson('9:00', '10:50', '', 'Q05'), d: 'Po' }] }), '');
  check('v Přehledu mapa není, vede na ni nabídka', !view.querySelector('.camp') && !!document.querySelector('#menu a[href="#kampus"]'));
  await show(data({ terms: [], since: '2026-09-21', valid: '2026-12-31', week: [{ ...lesson('9:00', '10:50', '', 'Q05'), d: 'Po' }] }), 'kampus');
  const camp = () => view.querySelector('.card.camp');
  check('kampus u místnosti v Q otevře její patro a zvýrazní ji', camp().querySelector('.qb .room.on text')?.textContent === 'Q05' && camp().querySelector('[data-floor="0"]').getAttribute('aria-pressed') === 'true' && /Q05.*po 9:00 · Patro 0/i.test(camp().querySelector('.camphead').textContent), camp().textContent);
  check('patra jsou vrstvy budovy a klávesnice je ovládá', camp().querySelectorAll('.qs .layer').length === 5 && camp().querySelector('.qs .layer.on').dataset.floor === '0' && camp().querySelector('.qs [data-floor="2"]').getAttribute('tabindex') === '0');
  check('nabízí jen patra s učebnami', [...camp().querySelectorAll('[data-floor]')].map(b => b.dataset.floor).join() === '0,1,2,3,4' && floorsShown('-1', '-1').join() === '-1,0,1,2,3,4');
  check('každá učebna je na svém patře nakreslená právě jednou', Object.entries(Q_FLOORS).every(([f, x]) => { const names = [...x.halls, ...(x.offices || [])].map(b => b[0]);
    return new Set(names).size === names.length && names.every(n => n === 'Spatial Hub' || qFloor(n) === f) && names.every(n => new RegExp(`>${n}</text>`).test(markup(qSvg(f, n, '', '')))); }));
  camp().querySelector('[data-floor="4"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
  check('patro jde přepnout', /Q47/.test(camp().querySelector('.qb').textContent) && !camp().querySelector('.qb .room.on'));
  camp().querySelector('[data-camp="all"]').click();
  check('celý kampus rozsvítí budovu Q', camp().querySelectorAll('.campus .bld.on').length === 1 && camp().querySelector('.campus .bld.on text').textContent === 'Q');
  check('z čísla místnosti je patro', ['Q08', 'Q16', 'Q47', 'Q110', 'Q2.32', 'Q01.06', 'Q02.14'].map(qFloor).join() === '0,1,4,1,1,-1,-2' && qFloor('B02') === null);
  state.campusView = state.campusFloor = null;
  check('neznámá místnost nic nerozsvítí', campusBuilding('Studovna PEF') === '' && campusBuilding('Z12') === '' && campusBuilding('J12') === 'J');
  // audit fixes
  check('svátky, Velikonoce a konec roku jsou bez výuky', ['2026-12-24', '2027-01-01', '2027-03-26', '2027-03-29', '2027-11-17'].every(d => closed(new Date(d + 'T00:00'))) && !closed(new Date('2026-12-21T00:00')) && !closed(new Date('2027-03-30T00:00')));
  check('neúplný týden: o svátku se hodina nepočítá', live([[9, 'ALG', 'Cvičení']], 0).length === live([[9, 'ALG', 'Cvičení']], 4).length);
  await show(data({ terms: [], files: [{ code: 'EBC-ALG', name: 'sada.zip', date: '2026-12-01', type: 'zip', folder: '1', dok: '2' }] }), 'soubory');
  check('typ souboru přežije načtení, takže ZIP se neotevírá v prohlížeči', state.files[0]?.type === 'zip' && !view.querySelector('a[href*="viewer.html"]') && /ZIP/.test(view.textContent), view.innerHTML.slice(0, 300));
  const gw = is.loadGateway, wo = window.open, pause = timing.payPause; let asked = 0, opened = 0;
  is.loadGateway = async () => { asked++; return 'about:blank'; }; window.open = () => { opened++; }; timing.payPause = 0;
  const tabsWas = window.chrome?.tabs; if (window.chrome) window.chrome.tabs = undefined;
  await Promise.all([topUp(500), topUp(500), topUp(100)]);
  check('tři rychlé kliky otevřou jednu bránu', asked === 1 && opened === 1, asked + '/' + opened);
  is.loadGateway = gw; window.open = wo; timing.payPause = pause; if (window.chrome) window.chrome.tabs = tabsWas;
  const before = state.generation; state.docs = { list: [] }; localStorage.setItem(ISK_LAST, '{"balance":1,"at":1}');
  await forget();
  check('smazání dat vyprázdní i dokumenty a zůstatek', state.docs === null && state.data === null && state.generation > before && !localStorage.getItem(ISK_LAST));
  await openPerson('900001', 'Ing. Karel Pokusek, Ph.D.');
  const face = () => document.querySelector('dialog.sheet .face img');
  for (let i = 0; i < 40 && !face()?.getAttribute('src'); i++) await new Promise(r => setTimeout(r, 25));
  check('karta osoby má fotku z IS', face()?.getAttribute('src')?.startsWith('data:image/jpeg'), document.querySelector('dialog.sheet')?.innerHTML.slice(0, 200));
  document.querySelector('dialog')?.close(); document.querySelector('dialog')?.remove();
  localStorage.removeItem(WELCOMED);
  welcome();
  const hi = document.querySelector('dialog.sheet');
  check('uvítání: čtyři body a tlačítko, po zavření si pamatuje', hi?.querySelectorAll('.hello').length === 4 && !/welcome\./.test(hi.textContent) && !localStorage.getItem(WELCOMED), hi?.textContent);
  hi.querySelector('[data-no]').click();
  await new Promise(r => setTimeout(r, 50));
  const byeOf = sel => document.querySelector(sel)?.getAnimations()[0]?.effect.getKeyframes() || [];
  check('uvítání se zavře rostoucím tvarem', byeOf('.hibye .shade').length === 3 && byeOf('.hibye .shade').every(k => /^path\(/.test(k.clipPath)) && byeOf('.hibye>svg path').every(k => /^path\(/.test(k.d)), [byeOf('.hibye .shade').map(k => k.clipPath?.slice(0, 30)), document.hidden]);
  check('uvítání se po zavření uloží', localStorage.getItem(WELCOMED) === '1' && !document.querySelector('dialog.sheet'));
  await new Promise(r => setTimeout(r, 1200));
  check('po uvítání nezůstane na stránce nic navíc', !document.querySelector('.hibye'));
  localStorage.removeItem(LAYOUT + 'terms'); localStorage.removeItem(LAYOUT + 'week');

  {
  // another tab over the same storage
  await wait(() => !running);
  const chromeWas = window.chrome; let box = {};
  window.chrome = { storage: { local: { get: async () => structuredClone(box), set: async o => { box = structuredClone(o); }, remove: async () => { box = {}; } } } };
  const ago2 = min => new Date(Date.now() - min * 6e4).toISOString(), times = { hourly: Date.now(), daily: Date.now() };
  const here = data({ at: ago2(10), times, open: [term({ id: '8', canRegister: true })] }), there = { ...settled(here, 'prihlasit', '8'), acted: Date.now() - 6e4, schema: SCHEMA };
  await show(here, 'terminy');
  check('přihlášení z jiné záložky se převezme, starší data ne', adopt(there) && state.terms.some(t => t.id === '8') && !state.open.length && !adopt(here) && state.terms.length === 1, [state.terms.length, state.open.length]);
  await show(here, 'terminy'); box = { data: there }; mode = { down: 'terminy' };
  await refresh();
  check('když IS termíny nevrátí, přihlášení z jiné záložky zůstane uložené i na obrazovce', box.data.terms.some(t => t.id === '8') && state.terms.some(t => t.id === '8') && box.data.schema === SCHEMA, box.data?.terms);
  mode = {}; await show(here, 'terminy'); box = { data: { ...there } }; hits = [];
  settle('prihlasit', '8'); await wait(() => box.data.acted > there.acted);
  check('potvrzené přihlášení se uloží hned, bez čtení IS', box.data.terms.length === 1 && !hits.length, [box.data.terms, hits]);
  // the other tab finishes its reading while this one waits for its turn
  await show(here, 'terminy'); box = { data: here }; hits = [];
  let release; const held = locked('load', () => new Promise(r => { release = r; }));
  const waiting = refresh(); await new Promise(r => setTimeout(r, 50));
  const quiet = !hits.length; box = { data: data({ schema: SCHEMA, times }) }; release(); await held; await waiting;
  check('druhá záložka počká a co je právě načtené, od IS už nechce', quiet && !hits.length && state.last.at === box.data.at && !state.busy, hits);
  // signed up in another tab while this one reads: the reading began before that and does not know of it
  await show(here, 'terminy'); box = { data: here };
  const slow = is.loadIS; is.loadIS = async (...a) => { const d = await slow(...a); box = { data: there }; return { ...d, at: ago2(2) }; };
  await refresh(); is.loadIS = slow;
  check('přihlášení z jiné záložky během čtení se nepřepíše', box.data.terms.some(t => t.id === '8') && state.terms.some(t => t.id === '8') && box.data.at === state.last.at && box.data.at !== there.at, box.data?.terms);
  // deleted in another tab while this one reads
  await show(here, 'terminy'); box = { data: here };
  const real = is.loadIS; is.loadIS = async (...a) => { const d = await real(...a); box = {}; return d; };
  await refresh(); is.loadIS = real;
  check('data smazaná v jiné záložce se při dočtení neuloží zpátky', !box.data, box);
  window.chrome = chromeWas;
  }
  // drawing again changes only what is different
  const manySlots = n => data({ open: Array.from({ length: n }, (_, i) => term({ id: 'r' + i, iso: `2027-01-${String(10 + i % 15).padStart(2, '0')}T0${8 + i % 2}:00`, kind: i % 2 ? 'zkouška' : 'zápočet - průběžný', taken: i % 5 ? '1/20' : '20/20', where: '<b>Q&A</b>', canRegister: true, info: '1' })) });
  localStorage.setItem(LAYOUT + 'terms', 'list'); openFull.clear(); await show(manySlots(30), 'terminy');
  const rdCard = view.querySelector('.card.slots'), rdFull = rdCard.querySelector('details'), rdBtn = rdCard.querySelector('.btn');
  rdCard.style.cssText = 'height:80px;overflow:auto'; rdCard.scrollTop = 40; rdFull.open = true; rdBtn.focus({ preventScroll: true }); await new Promise(r => setTimeout(r, 30));
  apply(manySlots(31)); render();
  check('překreslení nechá prvky stránky, fokus, posun seznamu i rozbalený seznam', view.contains(rdCard) && document.activeElement === rdBtn && rdCard.scrollTop === 40 && rdFull.open, [view.contains(rdCard), document.activeElement?.className, rdCard.scrollTop, rdFull.open]);
  check('text z IS se značkami a & zůstane textem', /<b>Q&A<\/b>/.test(view.textContent) && !rdCard.querySelector('.t b'), rdCard.querySelector('.t')?.innerHTML);
  await go('ALG'); await go('terminy');
  check('rozbalený seznam plných termínů přežije odchod ze stránky', view.querySelector(`details[data-full="${rdFull.dataset.full}"]`)?.open);
  localStorage.removeItem(LAYOUT + 'terms'); openFull.clear();
  // tiles are moved in the page itself: what is drawn next must follow the new order
  await show(manySlots(3), ''); const rdOrder = () => [...view.querySelectorAll('.board .w')].map(w => w.dataset.w).join(' ');
  click('[data-board="edit"]'); const rdWas = rdOrder(); view.querySelector('.board .w').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  const rdMoved = rdOrder(); apply(manySlots(4)); render(); render();
  check('dlaždice zůstanou po překreslení tam, kam je student dal', rdMoved !== rdWas && rdOrder() === rdMoved, [rdWas, rdMoved, rdOrder()]);
  click('[data-board="reset"]'); check('výchozí pořadí dlaždice vrátí zpátky', rdOrder() === rdWas, [rdWas, rdOrder()]);
  click('[data-board="edit"]');
  // the button to try again speaks the language that is chosen now
  const rdLang = LANG; state.offline = 'error'; setLang('en'); render(); const rdEn = view.querySelector('.note [data-retry]')?.textContent; setLang('cs'); render(); const rdCs = view.querySelector('.note [data-retry]')?.textContent; state.offline = ''; setLang(rdLang); render();
  check('„Zkusit znovu“ se přeloží s jazykem', rdEn === 'Try again' && rdCs === 'Zkusit znovu', [rdEn, rdCs]);
  // elements outlive a redraw: what used to go away with them must be handled
  await show(manySlots(6), 'terminy');
  const rpPress = el => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
  const rpNav = document.querySelector('#side .nav[href="#terminy"]'), rpOther = document.querySelector('#side .nav[href="#testy"]');
  rpPress(rpOther); await go('testy');
  check('efekt stisku zůstane i po překreslení uvnitř tlačítka v menu', rpOther.isConnected && rpOther.querySelector('.rip') && getComputedStyle(rpOther).overflow === 'hidden' && getComputedStyle(rpOther).position === 'relative', [rpOther.className, getComputedStyle(rpOther).overflow]);
  await wait(() => !document.querySelector('.rip')); check('efekt stisku po sobě uklidí', !document.querySelector('.rip') && getComputedStyle(rpNav).overflow === 'visible');
  // switching the layout moves the months above the button; the button stays under the finger
  await show(data({ terms: [term()], open: manySlots(12).open }), 'terminy'); const lyBtn = v => document.querySelector(`[data-layout="terms:${v}"]`);
  const lyRoom = document.createElement('div'); lyRoom.style.height = '4000px'; document.body.append(lyRoom); const lyMoves = [];
  for (const v of ['list', 'rows']) { lyBtn(v).scrollIntoView({ block: 'center' }); const y = lyBtn(v).getBoundingClientRect().top; lyBtn(v).click(); lyMoves.push(Math.round(lyBtn(v).getBoundingClientRect().top - y)); }
  check('tlačítko zobrazení po kliknutí neuskočí', lyMoves.every(d => Math.abs(d) < 2), lyMoves);
  lyRoom.remove(); localStorage.removeItem(LAYOUT + 'terms'); scrollTo(0, 0);
  // the button of a date belongs to that date for good
  await show(manySlots(6), 'terminy'); const kdOf = id => view.querySelector(`[data-act][data-id="${id}"]`), kdBtn = kdOf('r3'), kdGone = kdOf('r1');
  const kdLess = manySlots(6); kdLess.open = kdLess.open.filter(t => t.id !== 'r1'); apply(kdLess); render();
  check('tlačítko termínu se nestane tlačítkem jiného termínu', kdOf('r3') === kdBtn && !kdGone.isConnected && kdGone.dataset.id === 'r1', [kdBtn.dataset.id, kdGone.dataset.id]);
  await show(data({}), 'terminy'); const emTerms = view.querySelector('.card .empty')?.textContent; await go('ALG'); const emSub = view.querySelector('.masonry .card .empty')?.textContent;
  check('prázdný seznam přihlášek řekne, že tu nic není', emTerms === txt('empty.nothing') && emSub === emTerms, [emTerms, emSub]);
  // the pill that says IS is being read
  state.busy = true; render(); check('při obnovování je dole bublina s kolečkem a krokem', document.querySelector('.working .ring') && /…$/.test(document.querySelector('.working .wt')?.textContent), document.querySelector('.working')?.outerHTML); state.busy = false; render();
  // a list that changes during a download does not lock the file
  const dlFile = (dok, name) => ({ code: 'EBC-ALG', folder: '1', dok, name, date: '2026-12-1' + dok[1], type: 'zip' }); let dlEnd; const dlCalls = []; disk.saveFromIS = (...a) => { dlCalls.push(a[0]); return new Promise(r => { dlEnd = r; }); };
  await show(data({ files: [dlFile('61', 'A')] }), 'soubory'); view.querySelector('[data-dl]').click(); apply(data({ files: [dlFile('61', 'A'), dlFile('62', 'B')] })); render();
  dlEnd(); await new Promise(r => setTimeout(r, 20)); view.querySelector('[data-dl^="61;"]').click();
  check('soubor jde po změně seznamu stáhnout znovu', dlCalls.join() === '61,61', dlCalls); dlEnd();
  // every piece of the page is drawn, nowhere an object turned into text
  for (const h of ['', 'terminy', 'testy', 'odevzdavarna', 'rozvrh', 'predmety', 'znamky', 'soubory', 'eduroam', 'kampus', 'dokumenty', 'konto', 'ALG']) { await go(h); if (/\[object|undefined|NaN/.test(document.body.innerHTML)) check('na stránce není nevykreslený kus: ' + h, false, document.body.innerHTML.match(/.{40}(\[object|undefined|NaN).{20}/)?.[0]); }
  await show(data({ terms: [], files: Array.from({ length: 12 }, (_, i) => ({ code: 'EBC-ALG', folder: '1', dok: String(300 + i), name: 'Soubor ' + i, date: '2026-12-01', type: 'pdf' })) }), '');
  const shownFiles = () => [...view.querySelectorAll('.w[data-w=today] .row')].filter(r => r.offsetHeight).length; check('nové soubory: další řádky se ukážou jen tam, kde je pod nimi místo', shownFiles() >= 3 && view.querySelectorAll('.w[data-w=today] [data-more]').length === 3 && [...view.querySelectorAll('.board .row')].filter(r => r.offsetHeight).every(r => r.offsetHeight < 130), shownFiles());
  {const hand = o => ({ state: 'open', code: 'EBC-ALG', subject: 'Algoritmizace', name: 'Projekt', iso: '2026-12-20T18:00', files: 0, points: null, ...o });
  await show(data({ handins: [hand({ name: 'Pozdější', iso: '2027-01-05T23:59' }), hand({ files: 1 }), hand({ name: 'Prošlá', iso: '2026-12-17T10:00' }), hand({ name: EVIL, state: 'done', points: 7.5, files: 2 }), hand({ name: 'Cizí', state: 'shut', code: null, subject: 'Jiný předmět', iso: '2026-12-01T10:00' })],
    terms: [{ iso: '2026-12-20T18:00', code: 'EBC-ALG', kind: 'Odevzdání: Projekt', where: HANDIN }] }), 'odevzdavarna');
  const cards = [...view.querySelectorAll('.card')], names = c => [...c.querySelectorAll('.row .t')].map(t => t.textContent);
  check('odevzdávárna: co je k odevzdání, od nejbližšího', cards.length === 3 && names(cards[0]).join() === 'Projekt,Pozdější' && /nepotvrzeno/.test(cards[0].querySelector('.row').textContent), cards.map(names));
  check('odevzdávárna: hotové s body, zavřené i prošlé zvlášť', /7,5 b\./.test(cards[1].textContent) && names(cards[2]).join() === 'Prošlá,Cizí' && !document.querySelector('img[src="x"]'), cards.map(names));
  const listLinks = [...view.querySelectorAll('a[href*="is.mendelu.cz"]')];
  check('odevzdávárna vede jen na seznam v IS', listLinks.length === 3 && listLinks.every(a => /\/auth\/student\/odevzdavarny\.pl\?studium=1;obdobi=2;lang=cz$/.test(a.href)), listLinks.map(a => a.href));
  check('odevzdávárna je v menu pod Testy', document.querySelector('aside .nav.on')?.getAttribute('href') === '#testy' && !document.querySelector('aside a[href="#odevzdavarna"]') && /Odevzdávárna · 2/.test(view.querySelector('.seg').textContent), view.querySelector('.seg')?.textContent);
  click('[data-go="testy"]'); await wait(() => view.querySelector('[data-quizlook]')); check('a dá se přepnout tam i zpátky', location.hash === '#testy' && !!view.querySelector('[data-go="odevzdavarna"]'), location.hash);
  await go(''); check('nejbližší odevzdání vede na odevzdávárnu', !/odevzdávárna/.test(view.querySelector('.card.next').textContent) && view.querySelector('.card.next .btn')?.getAttribute('href') === '#odevzdavarna');
  await go('odevzdavarna'); aged(1); check('hned po otevření se nic nečte', !hits.length);
  await show(data({ handins: [hand()] }), 'odevzdavarna'); const toIS = view.querySelector('.row a.btn'); toIS.addEventListener('click', e => e.preventDefault()); toIS.click(); aged(1);
  check('po návratu z odevzdávání v IS se stav načte hned', await wait(() => hits.some(h => h.includes('odevzdavarny'))), hits); await wait(() => !running);
  await show(data({}), 'odevzdavarna'); check('prázdná odevzdávárna to řekne', /[Nn]ic k odevzdání/.test(view.textContent) && !!view.querySelector('svg.tray'), view.textContent);}
  {const sb = (code, name, state = '', o) => ({ code, name, predmet: '9' + code.length, end: 'zk', credits: 5, state, ...o }), must = (missing, subjects) => ({ name: 'povinných', kind: 'must', missing, unit: 'subjects', subjects });
  const plan = { earned: 5, needed: 180, blocks: [{ title: '1. semestr', period: 'ZS 2026/2027', groups: [must(1, [sb('EBC-ALG', 'Algoritmizace', 'now'), sb('EBC-X', EVIL, 'done')])] }, { title: '2. semestr', period: 'LS 2026/2027', groups: [must(1, [sb('EBC-DB', 'Databáze')])] }, { title: 'Skupiny předmětů pro celý plán', period: '', groups: [{ name: 'x', kind: 'elective', missing: 38, unit: 'credits', subjects: [sb('EBC-Y', 'Volitelný')] }] }] };
  await show(data({}), 'predmety'); check('bez studijního plánu není ani přepínač', !view.querySelector('[data-layout]') && !!view.querySelector('.cards'));
  await show(data({ plan }), 'predmety'); check('předměty začínají těmi zapsanými', !!view.querySelector('.cards') && !view.querySelector('.sem')); click('[data-layout="subjects:plan"]');
  const sems = [...view.querySelectorAll('.sem')];
  check('studijní plán: otevřený je jen tenhle semestr', sems.map(d => +d.open).join() === '1,0,0' && /2 předměty · 10.kr\./.test(sems[0].textContent) && /chybí 38 kr\./.test(sems[2].querySelector('summary').textContent), sems.map(d => d.open + d.textContent));
  check('studijní plán: kredity a zapsané předměty', /5 ze 180 kreditů/.test(view.querySelector('.pcard').textContent) && view.querySelector('.soonkey').textContent.trim() === '5 možných kreditů' && !document.querySelector('img[src="x"]') && sems[0].querySelector('a.row').getAttribute('href') === '#ALG' && sems[0].querySelectorAll('.okmark').length === 1);
  const syl = is.loadSyllabus; let asked = ''; is.loadSyllabus = async id => { asked = id; throw new AppError('login', 'x'); };
  sems[1].open = true; sems[1].querySelector('.row').click(); await new Promise(r => setTimeout(r, 20));
  check('studijní plán: klik ukáže sylabus', asked === '96' && document.querySelector('dialog.sheet h2')?.textContent === 'Databáze', asked); document.querySelector('dialog.sheet')?.close(); is.loadSyllabus = syl;
  render(); check('otevřený semestr zůstane po překreslení otevřený', sems[1].isConnected && sems[1].open); localStorage.removeItem(LAYOUT + 'subjects'); await go('');}
  { const realLoad = is.loadIS, stub = person => async () => data({ person, at: new Date(Date.now() + 1000).toISOString() }); await show(data({ person: '7' }));
  localStorage.setItem(ISK_LAST, '{"balance":1,"at":1}'); is.loadIS = stub('7'); await refresh(); const same = !!localStorage.getItem(ISK_LAST); is.loadIS = stub('8'); await refresh();
  check('když se přihlásí někdo jiný, zůstatek předchozího zmizí', same && !localStorage.getItem(ISK_LAST) && state.last.person === '8', [same, localStorage.getItem(ISK_LAST), state.last.person]); is.loadIS = realLoad; }
  // what the audit before the release has found
  {const exam = (code, iso, id) => ({ id, iso, code, kind: 'zkouška', where: 'Q01', min: 60 });
  await show(data({ terms: [exam('EBC-ALG', '2026-12-18T07:00', '1'), exam('EBC-ALG', '2027-01-14T15:00', '2')] }), '');
  check('zkouška, která dnes už skončila, není nejbližší', !/18\. ?12\./.test(view.querySelector('.card.next .info')?.textContent || '') && /14\. ?1\./.test(view.querySelector('.card.next .info')?.textContent || ''), view.querySelector('.card.next')?.textContent);
  await show(data({ terms: [exam('XXX-SZZ', '2027-01-20T09:00', '3')] }), '');
  check('termín předmětu, který není v seznamu, je vidět aspoň s kódem', /XXX-SZZ/.test(view.querySelector('.card.next')?.textContent || ''), view.querySelector('.card.next')?.textContent);
  await show(data({ subjects: [], terms: [], open: [], week: [], files: [], quizzes: [], done: [], outlines: [] }), '');
  check('student bez předmětů se na přehled dostane a dozví se to', !!view.querySelector('.board') && /nemáš zapsané/.test(view.textContent), view.textContent.slice(0, 200));
  for (const [h, word] of [['predmety', /nemáš zapsané/], ['soubory', /nejsou žádné soubory/], ['znamky', /./], ['terminy', /./], ['rozvrh', /./], ['kampus', /./], ['eduroam', /./]]) { await go(h); check('bez předmětů funguje i stránka ' + h, word.test(view.textContent) && !!view.querySelector('.head'), view.textContent.slice(0, 160)); }
  document.body.insertAdjacentHTML('beforeend', '<button data-forget="1" id="zkus">x</button>'); document.querySelector('#zkus').click(); const dlg = document.querySelector('dialog[open]');
  check('smazání dat se nejdřív zeptá', /Smazat uložená data/.test(dlg?.textContent || '') && !!state.data, dlg?.textContent); dlg?.querySelector('[data-no]').click(); check('a dá se vzít zpět', !!state.data && !document.querySelector('dialog[open]')); document.querySelector('#zkus').remove(); }
  finish();
})().catch(finish);

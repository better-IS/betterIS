// Shared by both test pages: a made-up IS and a frozen clock. No request leaves the machine.
// The clock stands at Friday 18 December 2026, 10:00 (an odd week), so the tests do not rot as real dates pass.
const RealDate = Date, NOW = new RealDate(2026, 11, 18, 10, 0).getTime();
window.Date = class extends RealDate {
  constructor(...a) { a.length ? super(...a) : super(NOW); }
  static now() { return NOW; }
};
const realFetch = window.fetch.bind(window);
const results = [];
const check = (name, ok, got) => results.push({ name, ok: !!ok, got });
function finish(crash) {
  if (crash) check('testy doběhly bez pádu', false, crash.stack || String(crash));
  const bad = results.filter(r => !r.ok);
  window.testResult = { passed: results.length - bad.length, failed: bad.map(r => [r.name, r.got]) };
  // run.py waits for this
  if (location.search.includes('report')) realFetch('/result', { method: 'POST', body: JSON.stringify(window.testResult) });
  const out = document.getElementById('out');
  out.textContent = results.map(r => (r.ok ? 'OK    ' : 'CHYBA ') + r.name + (r.ok ? '' : '  → ' + JSON.stringify(r.got)?.slice(0, 300))).join('\n') + `\n\nVÝSLEDEK ${results.length - bad.length} z ${results.length}`;
}
const table = (rows, id = '') => `<table id="${id}">${rows}</table>`;
const tr = (...c) => '<tr>' + c.map(x => `<td>${x}</td>`).join('') + '</tr>';
let hits = [], mode = {};

const terms = registered => table(tr('Kód', 'Datum termínu', 'Druh (forma)', 'Operace') +
  (registered ? tr('EBC-ALG', '14.01.2027 15:00', 'zkouška', '<a href="terminy_info.pl?termin=4;lang=cz">i</a><a href="?termin=4;odhlasit_ihned=1">o</a>') : ''), 'table_1') +
  table(tr('Kód', 'Datum termínu', 'Druh (forma)', 'Operace') + tr('EBC-ALG', '20.01.2027 10:00', 'zkouška',
    mode.watching ? '<span data-sysid="terminy-pes-zrusit"></span><a href="/auth/student/terminy_seznam.pl?termin=7;aktivace=2;lang=cz">z</a>' : '<a href="/auth/student/terminy_seznam.pl?termin=7;aktivace=1;lang=cz">h</a>'), 'table_2');

function fakeIS(p) {
  if (p.includes('lide/index.pl')) {
    if (p.includes('vzorek=Pokusek')) return '<title>Lidé na MENDELU - Ing. Karel Pokusek, Ph.D.</title><ul><li class="breadcrumb-item"><a href="/auth/lide/clovek.pl?id=900001">Ing. Karel Pokusek, Ph.D.</a></li></ul>';
    if (p.includes('vzorek=Karel')) return '<title>Lidé na MENDELU</title><a href="/auth/lide/clovek.pl?id=100001">já</a><form><a href="clovek.pl?zpet=../lide/index.pl?vzorek=Karel,Dohledat=Dohledat;id=900002">Karel Prvý</a> - ÚKE AF<br><a href="clovek.pl?zpet=../lide/index.pl?vzorek=Karel,Dohledat=Dohledat;id=900003">Karel Druhý</a> - ICV<br><a href="clovek.pl?zpet=x;id=900003">Karel Druhý</a> - ICV</form>';
    return '<title>Lidé na MENDELU</title><form></form>';
  }
  if (p.includes('lide/clovek.pl?id=900001')) return '<title>Lidé na MENDELU - Ing. Karel Pokusek, Ph.D.</title>' + '<table><tr><td>Ing. Karel Pokusek, Ph.D.' + table(tr('Identifikační číslo: 900001')) + table(tr('Univerzitní e-mail: karel.pokusek [at] mendelu.cz')) + ' Akademický pracovník - odborný asistent - Ústav informatiky (PEF)Dohoda o provedení práce - OIT</td></tr></table>' +
    table(tr('Telefon do zaměstnání:', '+420 500 000 000') + tr('Označení kanceláře:', 'BA39N2066 (Q2.66)') + tr('ORCID:', '0000') + tr('Konzultační hodiny:', 'Každou středu 13:00-14:00') + tr('Poznámka:', '--'));
  if (p.includes('odevzdavarny') && mode.odevzd) return table(tr('Název předmětu', 'Název', 'Dokdy', 'Vkládat soubory') + tr('Algoritmizace', 'Projekt', '20.12.2026', 'ano'));
  if (p.includes('terminy_info') && p.includes('spoluzaci=1')) return table(tr('Poř.', 'Jméno', 'Identifikace studia', 'Přihlášen', 'E-mail') + tr('1', 'Jan Novák', 'PEF B-XYZ', '17.12.', ''));
  if (p.includes('spoluzaci.pl?studium')) return table(tr('Kód', 'Předmět', 'Cvičení', 'Studenti') + tr('EBC-ALG', 'Algoritmizace', 'Cv Pá', '<a href="/auth/student/spoluzaci.pl?predmet=5;;studium=1;obdobi=2;lang=cz">všichni</a><a href="/auth/student/spoluzaci.pl?predmet=5;;studium=1;obdobi=2;skupina=9;lang=cz">cvičení</a><a href="/auth/student/spoluzaci.pl?predmet=5;;studium=1;obdobi=2;skupina=9;email=1;lang=cz">mail</a>'));
  if (p.includes('spoluzaci.pl?predmet')) return table(tr('', 'Jméno spolužáka', 'Informace o studiu', 'Poslat e-mail') + tr('', 'Eva Nováková', 'PEF B-XYZ', '') + (p.includes('skupina') ? '' : tr('', 'Petr Svoboda', 'PEF B-XYZ', '')));
  if (p.includes('psani_testu') && p.includes('vysledky=1')) return table('<thead>' + tr('Název testu', 'Dosaženo bodů', 'Max. bodů', 'Odevzdáno', 'Podrobnosti') + '</thead>' + tr('Algoritmizace: Zápočet', '41,00', '60', '15.12.2026 10:00', '<a href="vysledek.pl?test=88">d</a>'));
  if (p.includes('seznam_osnov')) return table('<thead>' + tr('Název předmětu', 'Název osnovy', 'Vstup') + '</thead>' + tr('Algoritmizace', 'E-test', '<a href="seznam_osnov.pl?studium=1;obdobi=2;osnova=31;lang=cz">v</a>'));
  if (p.includes('psani_testu')) return table('<thead>' + tr('Stav', 'Název testu', 'Doba trvání', 'Začít psát test') + '</thead>' + tr('', 'Algoritmizace: Samotest 1', '50 min', '<a href="psani_testu.pl?test=77">start</a>') + tr('', 'Jiný kurz: Kvíz', '10 min', '<a href="?test=78">start</a>'));
  if (p.includes('certifikat.pl')) return mode.wifi || '';
  if (p.includes('moje_studium')) return '<a href="list.pl?studium=1;obdobi=2">x</a><a href="clovek.pl?id=7">y</a>' + (mode.twoPeople ? '<a href="clovek.pl?id=99">poradce</a>' : '') + '<div>Studium – PEF B-XYZ, období – ZS 2026/2027 - PEF</div><div>Moje studium</div>';
  if (p.includes('hodnoceni.pl?fakulta=2;lang')) return table(tr('ZS 2026/2027 - PEF', '<a href="hodnoceni.pl?fakulta=2;obdobi=829">v</a>') + tr('ZS 2025/2026 - PEF', '<a href="hodnoceni.pl?fakulta=2;obdobi=801">v</a>'));
  if (p.includes('obdobi=801;pismeno=all')) return table(tr('EBC-ALG', 'Algoritmizace', '<a href="hodnoceni.pl?fakulta=2;obdobi=801;predmet=9">v</a>'));
  if (p.includes('predmet=9;lang') || p.includes('obdobi=801;predmet=9')) return '<div>Všechny termíny (účast: 10)</div>' + table(tr('Termín', 'A', 'E', 'F', 'zk-nedost') + tr('termín 1', 1, 2, 6, 1) + tr('termín 2', 0, 3, 3, 0));
  if (p.includes('predmet=5;prubezne')) return table(tr('A', 'Součet') + tr('1', '8'));
  if (p.includes('list.pl')) return table(tr('<a href="syllabus.pl?predmet=5">EBC-ALG Algoritmizace</a>', '<a href="slozka.pl?id=30">s</a>', '<a href="list.pl?predmet=5;prubezne=1">p</a>'))
    + '<table><tr><td>Kdy</td><td>1.</td><td>2.</td><td>3.</td></tr><tr><td>EBC-ALG Cv Pá 9.00-10.50 Q09 Každý týden</td>'
    + '<td title="25. 9. 2026, 9.00-10.50, Q09 - Absence"><span class="uf-icon" data-sysid="doch-neomluven"></span></td>'
    + '<td title="2. 10. 2026, 9.00-10.50, Q09 - Účast"><span class="uf-icon" data-sysid="doch-pritomen"></span></td>'
    + '<td title="9. 10. 2026, 9.00-10.50, Q09"></td></tr></table>';
  if (p.includes('terminy_seznam') && mode.maintenance) return '<p>Probíhá údržba.</p>';
  if (p.includes('terminy_info')) return table(tr('Termín pro předmět:', 'Algoritmizace') + tr('Termín vypsal:', 'doc. Test') + tr('Délka trvání akce:', '45 minut') + tr('Kapacita termínu:', '40') + tr('Poznámka:', '-- nezadáno --'));
  if (p.includes('terminy_seznam')) return terms(mode.registered !== false);
  if (p.includes('syllabus')) return table(tr('Druh', 'Prezenční studium') + tr('Test', '60 %') + tr('Zkouška', '40 %') + tr('Celkem', '100 %'))
    + table(tr('Typ předmětu:', 'povinný') + tr('Forma výuky a dotace hodin:', 'prezenční, 2/2 (počet hodin přednášek týdně / počet hodin cvičení týdně)kombinovaná, 16/0 ') + tr('Garant předmětu:', 'doc. Test') + tr('Vyučující:', 'Ing. A (cvičící) Ing. B (přednášející)') + tr('Cíl předmětu a studijní výstupy:') + tr('Naučit se algoritmy.') + tr('Obsah předmětu:') + tr('1.', 'Úvod (dotace 4/0)') + tr('a.', 'Co je algoritmus') + tr('b.', 'Složitost') + tr('2.', 'Cykly') + tr('Studijní aktivity a metody výuky:')
    + tr('', 'Druh', 'Prezenční studium', 'Kombinované studium') + tr('', 'přednáška', '28 h', '0 h') + tr('', 'cvičení', '28 h', '0 h') + tr('', 'konzultace', '0 h', '16 h') + tr('', 'Celkem', '56 h', '16 h')
    + tr('Požadavky na ukončení:') + tr('Průběžný a závěrečný test.') + tr('Rozložení požadavků na ukončení:') + tr('Poř.', 'Druh', 'Prezenční studium', 'Kombinované studium')
    + tr('', 'Průběžný test', '30 %', '40 %') + tr('', 'Závěrečný test', '70 %', '60 %') + tr('', 'Celkem', '100 %', '100 %')
    + tr('Studijní literatura a zdroje:') + tr('Základní:') + tr('VZOROVÁ 2022. Algoritmizace.') + tr('Doporučená:') + tr('Naučte se C++.') + tr('Zařazení předmětu ve studijních plánech v aktuálním období:'));
  if (p.includes('uloziste/index.pl')) return table('<thead>' + tr('Dokument', 'Název souboru', 'El. pečeť/podpis', 'E-podpis', 'Poznámka', 'Velikost', 'Zobrazit', 'Potvrzovaný', 'Vyvěšeno', 'Doručení prostřednictvím UIS', 'Zobrazeno', 'Vytvořeno', 'Vytvořil', 'Jazyk dokumentu') + '</thead>' + tr('<b>Potvrzení o studiu (elektronická verze)</b>', '<b>stud_potvrzeni_studium_el_662322</b>', '', '', '<b></b>', '<b>169 kiB</b>', '<a href="zobrazeni.pl?dok=662322;studium=1;lang=cz">x</a>', '<b>ne</b>', '<b>04.10.2026 22:41</b>', '', '', '<b>04.10.2026 22:41</b>', 'L. H.', 'Čeština'));
  if (p.includes('rozvrhy') && mode.timetable) return mode.timetable;
  if (p.includes('rozvrhy')) return table('<thead>' + tr('Den', 'Od', 'Do', 'Kód', 'Akce', 'Místnost', 'Předmět') + '</thead>' + tr('Út', '11.00', '12.50', 'EBC-ALG', 'Přednáška', 'Q03', 'A'));
  if (p.includes('slozka')) return table(tr('Zadání', '17.12.2026', '<a href="slozka.pl?download=9;id=30">d</a><span data-sysid="mime-pdf"></span>'));
  return '';
}
// ISKaM, the card and canteen account: two pages. mode.iskamLogin answers as when the student is not signed in
window.iskamHits = [];
const iskamRow = (at, day, kind, desc, top, spent, after) => tr(at, day, kind, desc, top, spent, after, '') + '<tr><td></td><td></td><td></td><td>PT: 0,336kg Netto: 0,400kg</td></tr>';
const ISKAM_PAGES = {
  '/Konta': '<div class="panel"><div class="row mb-30 vyskaRiadkuKonto"><div class="c">Hlavní konto</div><div class="c text-right">99,25 Kč</div><div class="c"><a href="/Konta/PrevodyUhrady/0437AC205C3075D6"><img alt="Detail"></a></div><div class="c"><a class="btn" href="/Platby/NabitiKonta/0">Nabít</a></div></div><div class="row mb-30 vyskaRiadkuKonto"><div class="c">Ubytovací kauce</div><div class="c text-right">0 Kč</div></div></div>',
  hist: table(tr('Vloženo', 'Zaúčtováno', 'Typ', 'Popis', 'Nabíjení', 'Úhrady', 'Zůstatek', '') + tr('', '', '', 'Celkem', '520,00 Kč', '200,00 Kč', '', '')
    + iskamRow('16.12.2026 13:51:42', '16.12.2026', 'Úhrada', '0,378× Jídlo na váhu', '', '40,00', '99,25')
    + iskamRow('11.12.2026 12:57:29', '11.12.2026', 'Úhrada', '0,554× Jídlo na váhu', '', '35,50', '191,48')
    + iskamRow('11.12.2026 12:57:25', '11.12.2026', 'Platba', 'Platební karta', '200', '', '326,66')
    + iskamRow('11.12.2026 12:45:22', '11.12.2026', 'Platba', 'GoPay', '120', '', '126,66')
    + iskamRow('10.12.2026 12:01:57', '10.12.2026', 'Úhrada', '0,480× Jídlo na váhu', '', '44,50', '6,66')
    + iskamRow('10.12.2026 11:28:51', '10.12.2026', 'Platba', 'GoPay', '100', '', '123,78')
    + iskamRow('09.12.2026 12:45:37', '09.12.2026', 'Úhrada', '0,440× Jídlo na váhu', '', '40,00', '23,78')
    + iskamRow('09.12.2026 12:38:35', '09.12.2026', 'Platba', 'GoPay', '100', '', '131,14')
    + iskamRow('08.12.2026 13:03:59', '08.12.2026', 'Úhrada', '0,368× Jídlo na váhu', '', '40,00', '31,14'))
};
const realFetchHook = (url, options) => {
  const q = String(url).replace('https://webiskam.mendelu.cz', '');
  iskamHits.push(q);
  if (!options?.signal) throw new Error('request without a time limit: ' + q);
  if (mode.iskamLogin) return new Response('x', { status: 401 });
  if (q === '/Konta') return new Response('<html><body>' + ISKAM_PAGES['/Konta'] + '</body></html>');
  if (q.startsWith('/Platby/InitGopayPayment')) {
    window.iskamLastInit = { q, headers: options.headers || {} };
    if (mode.iskamNoForm) return new Response('<html><body><p>Chyba</p></body></html>');
    return new Response('<html><body><form id="gopay-payment-button" action="' + (mode.iskamBadGateway ? 'https://evil.example/gw/1' : mode.iskamBadPath ? 'https://checkout.gopay.com/evil' : mode.iskamOldGateway ? 'https://gate.gopay.cz/gw/v3/3141592653' : 'https://checkout.gopay.com/gw-ui/rest/v3/e18aed98e84a737fd7566d146c52f70d') + '" method="post"><input type="hidden" name="signature" value="s"><button id="makepayment">Zaplatit</button></form></body></html>');
  }
  if (q.startsWith('/Konta/PrevodyUhrady/')) return new Response('<html><body>' + ISKAM_PAGES.hist + '</body></html>');
  return new Response('x', { status: 404 });
};
window.fetch = async (url, options) => {
  if (String(url).startsWith('https://skm.mendelu.cz')) {
    hits.push('skm');
    if (!options?.signal || options.credentials !== 'omit') throw new Error('the menu must be asked for with a time limit and without cookies');
    if (mode.skm) return new Response(mode.skm, { status: mode.skm === 'x' ? 500 : 200 });
    return realFetch('pages/menza.html');
  }
  if (String(url).startsWith('https://webiskam.mendelu.cz')) return realFetchHook(url, options);
  if (!String(url).startsWith('https://is.mendelu.cz')) return realFetch(url, options);
  const p = url.replace('https://is.mendelu.cz', '');
  hits.push(p);
  if (!options?.signal) throw new Error('request without a time limit: ' + p);
  // a dropped connection: every time, or only the first time
  if (mode.cut && p.includes(mode.cut)) throw new TypeError('Failed to fetch');
  if (mode.blip && p.includes(mode.blip) && hits.filter(h => h.includes(mode.blip)).length === 1) throw new TypeError('Failed to fetch');
  if (mode.hang && p.includes(mode.hang)) throw new DOMException('timeout', 'TimeoutError');
  if (mode.down && p.includes(mode.down)) return new Response('x', { status: 500 });
  if (mode.forbid && p.includes(mode.forbid)) return new Response('x', { status: 403 });
  if (mode.expired) return new Response('<input type="password">');
  if (p.includes('tisk_dokumentu.pl?potvrzeni_tisk=1')) return new Response(new Blob(['%PDF-1.4 fake'], { type: 'application/pdf' }), { headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="file.pdf"' } });
  if (p.includes('foto.pl')) return new Response(new Blob(['x'], { type: 'image/jpeg' }));
  // every page of IS carries its own form; a broken one is an outage notice that answers 200
  if (mode.busy && p.includes(mode.busy) && hits.filter(h => h.includes(mode.busy)).length === 1) return new Response('x', { status: 503 });
  if (mode.broken && p.includes(mode.broken)) return new Response('<html><body><p>Služba je dočasně nedostupná.</p></body></html>');
  const own = mode.maintenance && p.includes('terminy_seznam') ? '' : `<form action="${p.split('?')[0]}"></form>`;
  return new Response('<html><body>' + fakeIS(p) + own + '</body></html>');
};


# betterIS

**Přehlednější IS MENDELU.** Rozšíření do prohlížeče, které z informačního systému udělá jednu přehlednou stránku: co tě čeká, kdy máš zkoušku, kolik máš bodů a kde najdeš materiály.

![Přehled v betterIS: nejbližší termín, dnešní výuka, testy a materiály](docs/obrazky/prehled.png)

*Na obrázcích jsou vymyšlená data.*

> **Neoficiální studentský projekt.** S univerzitou není nijak spojený a používáš ho na vlastní odpovědnost. Původní IS zůstává beze změny a můžeš se do něj kdykoli vrátit.

## Co umí

- **Přehled:** nejbližší zkouška nebo odevzdání, dnešní výuka a nové soubory na jednom místě. Dlaždice si přeskládáš podle sebe.
- **Termíny:** volné termíny po dnech, přihlášení i odhlášení. Než se cokoli odešle, betterIS se zeptá.
- **Rozvrh, body a známky:** včetně docházky a toho, jak předmět dopadl loni.
- **Testy a odevzdávárna:** co máš napsat nebo odevzdat a do kdy.
- **Studijní plán:** všechny semestry, kredity a sylaby.
- **Materiály:** PDF, Word, PowerPoint a Excel se otevřou rovnou v prohlížeči. Můžeš v nich hledat, zvýrazňovat a psát si poznámky.
- **Menza:** jídelníček a zůstatek na kartě, když si je zapneš.
- Tmavý režim a angličtina.

| Rozvrh | Studijní plán |
|---|---|
| ![Týdenní rozvrh ve sloupcích](docs/obrazky/rozvrh.png) | ![Studijní plán s kredity a předměty po semestrech](docs/obrazky/plan.png) |

## Jak ho nainstalovat

Potřebuješ počítač a prohlížeč **Chrome, Edge, Brave** nebo jiný postavený na Chromu. Na mobilu, ve Firefoxu ani v Safari zatím nefunguje.

1. **Otevři [betterIS v Chrome Web Store](https://chromewebstore.google.com/detail/betteris/nhabdbbcopobgcochfpdobknfhmoekkh)** a klikni na *Přidat do Chromu*.
2. **Přihlas se do [IS](https://is.mendelu.cz/auth/)** jako vždycky.
3. **Klikni na ikonu betterIS.** Najdeš ji pod dílkem skládačky vedle adresního řádku, můžeš si ji tam připnout.

Nové verze se nainstalují samy.

**Odebrání:** klikni na ikonu betterIS pravým tlačítkem a zvol *Odebrat*. Smaže se i všechno, co si uložil, včetně poznámek.

<details>
<summary><b>Ruční instalace bez obchodu</b></summary>

Hodí se, když chceš starší verzi nebo si betterIS upravuješ. Většina lidí ji nepotřebuje.

1. **Stáhni betterIS.** Otevři [stránku s verzemi](https://github.com/better-IS/betterIS/releases) a u té nejnovější klikni na soubor, který se jmenuje `betterIS-` a číslo verze.
2. **Rozbal ho.** Na stažený soubor dvakrát klikni (na Macu), nebo na něj klikni pravým tlačítkem a zvol *Extrahovat vše* (ve Windows). Složku dej někam, kde zůstane, třeba do Dokumentů. **Nemaž ji,** betterIS z ní běží.
3. **Otevři stránku s rozšířeními.** Do adresního řádku napiš `chrome://extensions` a potvrď.
4. **Zapni *Režim pro vývojáře*.** Je to přepínač na téhle stránce, v Chromu vpravo nahoře.
5. **Klikni na *Načíst rozbalené*** a vyber rozbalenou složku.

**Nová verze:** stáhni ji, soubory v té samé složce nahraď novými a na stránce s rozšířeními klikni u betterIS na šipku pro obnovení. Poznámky ti zůstanou.

**Přechod na verzi z obchodu:** ta začíná prázdná, poznámky z ruční instalace se do ní nepřenesou. Ruční verzi potom vypni, ať nemáš betterIS dvakrát.

</details>

## Co dělá s tvými daty

- **Zůstávají ve tvém prohlížeči.** betterIS nemá žádný server a nikomu nic neposílá.
- **Tvoje heslo nezná.** Používá přihlášení, které už v prohlížeči máš.
- **V IS mění jen to, co potvrdíš:** přihlášení, odhlášení a hlídání termínu.
- **Zdrojový kód je celý tady,** takže si to může ověřit každý.

Podrobně to popisují [zásady ochrany soukromí](docs/soukromi.md).

## Něco nefunguje?

Napiš to do [Issues](https://github.com/better-IS/betterIS/issues): co jsi dělal/a a co se stalo. Je to veřejné, takže tam prosím nedávej svoje jméno, známky ani snímky, na kterých jsou.

---

## Technické podrobnosti

Odtud dál to je pro zvědavé a pro ty, kdo chtějí betterIS upravovat. Na používání to nepotřebuješ.

### Jazyk

Aplikace i prohlížeč souborů mají češtinu a angličtinu. Přepínač CS / EN je v menu účtu, volba se pamatuje. Texty jsou ve slovníku `core/i18n.js` (stejné klíče v obou jazycích, hlídá to test). Co přichází z IS (názvy předmětů, jména, soubory) zůstává tak, jak to IS pošle. Popis a název tlačítka rozšíření v prohlížeči jsou zatím jen česky.

### Zobrazení termínů a rozvrhu

Volné termíny jdou zobrazit po dnech (co den, to řádek; klik na termín se zeptá na přihlášku a nabídne podrobnosti) nebo jako seznam. Rozvrh má dny buď ve sloupcích, nebo v řádcích. Volba zůstane v prohlížeči.

### Přehled bez termínů

Když není přihlášený žádný termín, velká dlaždice ukazuje probíhající nebo nejbližší hodinu z rozvrhu a průběh výuky toho dne.

### Lidé

Hledání nahoře najde i lidi z univerzity. V kartě je fotka (když ji IS ukáže), funkce, e-mail, telefon, kancelář a konzultační hodiny.

### Volné dny

O státních svátcích, o Velikonocích a mezi 24. a 31. prosincem betterIS výuku neukazuje.

### Kampus

Stránka Kampus (v nabídce u profilovky) ukazuje hlavní kampus v Černých Polích (obkreslený z univerzitního plánu, orientačně) a rozsvítí budovu další hodiny nebo termínu podle písmene místnosti.

Pro budovu Q ukazuje i patra, nakreslená ze stejného pohledu jako kampus (patro se vybírá kliknutím na vrstvu budovy; 0 až 4, suterén a 5. patro se ukážou, jen když je tam hledaná místnost): patro odvodí z čísla místnosti a tu místnost zvýrazní.

### Testy a zkoušení

Stránka Testy shrnuje dostupné online testy, e-osnovy, odevzdané testy s body a přihlášené termíny. betterIS čte jen seznamy: žádný test neotevírá ani nespouští. Tlačítko Obnovit se zeptá IS jen na testy, takže se test vypsaný na přednášce ukáže hned.

### Studijní plán

Na stránce Předměty jde přepnout na Celé studium: kredity, všechny semestry a povinně volitelné předměty podle Kontroly plánu v IS, u každého předmětu sylabus. Zapisování předmětů zůstává v IS.

### Odevzdávárna

Odevzdávárna (přepínač na stránce Testy) ukazuje, co je k odevzdání a do kdy, co už je odevzdané (i s body) a co se zavřelo bez odevzdání. Upozorní na soubor, který je v IS vložený, ale nepotvrzený. Vkládání a potvrzení zůstává v IS.

### Dokumenty

V menu účtu je stránka Dokumenty: potvrzení o studiu se stáhne jako PDF hned (obyčejný tisk z IS, česky i anglicky), hotové dokumenty z Úložiště dokumentů se jen vypíšou a otevírají se v IS, a pečetěné dokumenty se vytvářejí v IS (betterIS je sám nezakládá). Zůstatek karty a stravování viz Konto v menze níže.

### Jídelníček

Dlaždice K obědu na Přehledu a stránka Menza ukazují jídelníček z [webu kolejí a menz](https://skm.mendelu.cz/stravovani/28603-jidelni-listek): jídla po dnech, ceny pro studenty, otevírací dobu a kdy je zavřeno. Oprávnění je volitelné, prohlížeč se zeptá až po kliknutí. Stránka se čte nejvýš jednou za tři hodiny. Kdo si označí svoje alergeny, uvidí je u jídel. Vybraná výdejna, alergeny a poslední jídelníček zůstávají v prohlížeči. Výdejna X ceny na webu skrývá, proto nejsou ani tady; Lednice má jídelníček jen v ISKaM. Obrázky talířů kreslí `app/plates.js` podle názvu jídla a složení, které menza zveřejňuje, jsou to jen ilustrace. Jídlo betterIS neobjednává.

### Konto v menze (ISKaM)

Stránka Konto a menza v menu účtu čte z ISKaM (webiskam.mendelu.cz) zůstatek a pohyby na kartě, odhadne, na kolik dní v menze zůstatek vystačí, a upozorní, když klesne pod zvolenou částku. Propojení je dobrovolné: oprávnění pro ISKaM je volitelné a prohlížeč se na něj zeptá až po kliknutí na Propojit. Čtou se jen dvě stránky, konto a pohyby, a z přehledu relace doba do vypršení. Tlačítka 100 / 200 / 500 / 1000 Kč vyžádají u ISKaM adresu platební brány GoPay stejně jako jeho vlastní stránka dobíjení a otevřou ji; zaplatit (nebo ne) můžeš až na bráně, údaje o kartě betterIS nikdy nevidí. Když odpověď není taková, jak se čeká, otevře se dobíjení v ISKaM.

Přihlášení do ISKaM končí po 8 hodinách a drží ho univerzitní přihlášení (idp.mendelu.cz). betterIS proto na pozadí, i když je zavřený, každých 10 minut načte stránku konta a každých 20 minut přihlášení prodlouží, dokud to univerzita dovolí (nejspíš hodinu po zadání hesla): na pár vteřin otevře záložku na pozadí, která projde univerzitním přihlášením a zavře se. Pak ISKaM vydrží ještě asi 8 hodin a záložky se už neotevírají. Jde to jen, dokud běží Chrome, počítač nespí a univerzita nechce heslo. Na stránku s heslem tě přepne jen po tvém kliknutí; heslo nezadává ani neukládá. Kdy se prodloužení povedlo, si betterIS ukládá jen pro hledání chyb, a to jen časy. Po odhlášení zůstane vidět poslední načtený zůstatek a pohyby s časem.

### Kde co je

- `core/iskam.js`: udržení přihlášení do ISKaM, společné pro stránky a `background.js`.
- `core/net.js`: požadavky na IS a ISKaM, časové limity, opakování a fronta.
- `core/parse.js`: co stránky říkají. Z HTML dělá data, nic nestahuje ani neukládá. Když IS změní stránku, opravuje se tady.
- `core/data.js`: co se čte, jak často a co zůstane, když se část nenačte. Jediné místo, které v IS něco mění (`actIS`).
- `core/store.js`: uložená data, jejich verze a souběh záložek. `core/errors.js`: kódy chyb.
- `app.js`: spustí obrazovku. Ta je ve složce `app/`, každá stránka má svůj soubor v `app/pages/`.
- `app/state.js`: co obrazovka právě ukazuje. `app/model.js` to plní z načtených dat, `app/render.js` kreslí stránku podle adresy, `app/load.js` řídí načítání.
- `app/html.js`: šablony (`lit-html` ve `vendor/`). Co se do šablony vloží, je vždy text, takže se nic z IS neescapuje ručně. Překreslení změní jen to, co je jiné.
- `boot.js`: nastaví světlý nebo tmavý režim ještě před vykreslením. `viewer.js`: prohlížeč souborů. Načte soubor a předá ho části pro daný typ ve složce `viewer/` (`pdf.js`, `word.js`, `slides.js`); snímky kreslí `viewer/pptx/`, vzorce `viewer/math.js`.

### Vývojové testy

V téhle složce spusť `python3 test/run.py` (potřebuje Python 3 a Chrome nebo Brave). Jen jednu stránku pustí třeba `python3 test/run.py app.html`. Testy běží proti vymyšlenému IS se zmrazeným datem, na skutečný nic neodesílají.

- `test/index.html`: čtení z IS, mezipaměť, výpadky, přihlašování na zkoušky, druhy chyb, uložená data a souběh dvou záložek.
- `test/pages`: stránky se skutečnou stavbou z IS (prosinec 2026) a vymyšlenými hodnotami, na kterých se zkouší `parse.js`.
- `test/extension.py`: skutečné rozšíření v čistém Chromu bez sítě a s vymyšlenými daty. Skutečnou myší projde menu, termíny, rozvrh a dlaždice, zkusí dvě záložky, úzké okno a PDF a hlídá chyby v konzoli. Samotné ho pustí `python3 test/run.py extension`.
- `test/app.html`: co student vidí a na co kliká (rozvrh, dialog přihlášky, dlaždice, escapování textu z IS, heslo k eduroamu).

Na GitHubu se stejné testy pustí samy při každém nahrání (`.github/workflows/tests.yml`). Značka `v<verze>` vydá balíček mezi Releases s textem z `NOVINKY.md` (`release.yml`).

Testovací stránky jdou otevřít i ručně přes `python3 -m http.server 8767 --bind 127.0.0.1`.

Balíček vyrobí `python3 tools/pack.py` do složky `dist/`, bez testů.


### Prohlížeč souborů

PDF, Word (.docx), PowerPoint (.pptx) a Excel (.xlsx) z IS se otevřou přímo v betterIS (`viewer.html`), bez uložení na disk. Soubor se načte tvým přihlášením do IS a zobrazí se v rozšíření; šipka u souboru ho dál stáhne. V PDF jde hledat bez háčků a čárek, i slova rozdělená na konci řádku, a přejít na stranu nebo na kapitolu; když soubor obsah nemá, betterIS ho zkusí sestavit z číslovaných nadpisů. PowerPoint se kreslí jako obrázek (SVG) podle toho, co je v souboru: šablona, texty, přes 120 druhů tvarů, čáry a spojnice, přechody, oříznuté obrázky, tabulky, vzorce, běžné grafy, SmartArt a poznámky řečníka. Neumí obrázky EMF a WMF, rukopis, méně obvyklé grafy ani animace; u snímku, kterému něco chybí, to napíše. Písma šablony, která v počítači nejsou, nahradí běžným. Excel ukazuje listy tak, jak vypadají v Excelu: barvy, rámečky, sloučené buňky, formáty čísel a dat, ukotvené řádky, poznámky, obrázky a běžné grafy. Vzorce nepočítá, ukazuje výsledky uložené v souboru. Starý formát .xls neumí. Word se kreslí po stránkách jako na papíře: styly, seznamy, tabulky, záhlaví a zápatí, poznámky pod čarou, vzorce, grafy, tvary a obtékané obrázky. Kde soubor uložil Word, sedí i konce stránek; jinak se spočítají tady. Sledované změny ukazuje jako přijaté.

Do každého souboru si jde dělat vlastní poznámky: zvýraznit a podtrhnout text, kreslit perem a přidat poznámku (`viewer/notes/`). Ukládají se jen v tomhle počítači (`chrome.storage.local`, klíč `notes:<číslo souboru>`), soubor v IS se nemění a nikam se neposílají. „Smazat uložená data“ je nechá být; mažou se v seznamu poznámek u souboru. Když vyučující soubor změní, betterIS na to upozorní.

K tomu jsou v `vendor/` přibalené dvě knihovny z npm, beze změny a s licencemi v `vendor/LICENSES.txt`: pdf.js 6.5.438 (Mozilla, Apache-2.0) a JSZip 3.10.2 (MIT). Třetí, lit-html 3.3.3 (Google, BSD-3-Clause), kreslí stránky betterIS. Nic se z internetu nenačítá.

## Licence

betterIS je svobodný software pod licencí [GNU GPL verze 3](LICENSE), bez jakékoli záruky. Můžeš ho používat, upravovat i šířit; když šíříš upravenou verzi, musí být pod stejnou licencí a se zdrojovým kódem. Upravenou verzi prosím nevydávej za betterIS, dej jí vlastní název a ikonu.

Přibalené věci mají licence vlastní: knihovny viz `vendor/LICENSES.txt` a `vendor/wasm/`, písma viz `vendor/standard_fonts/` (Liberation je pod GPL 2 s výjimkou pro písma) a ikony Lucide viz `LICENSE-lucide.txt`.

Copyright (C) 2026 autoři betterIS

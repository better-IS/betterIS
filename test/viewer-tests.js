import { disk, parseFilename } from '../core/download.js';
import { setLang } from '../core/i18n.js';
// Tests of viewer.js: the real viewer.html markup, the real libraries, files made up here. No request leaves the machine.
(async () => {
  const wait = async (cond, ms = 6000) => { for (let i = 0; i < ms / 25 && !cond(); i++) await new Promise(r => setTimeout(r, 25)); return cond(); };
  const shell = new DOMParser().parseFromString(await (await realFetch('../viewer.html', { cache: 'no-store' })).text(), 'text/html');
  document.head.append(...shell.head.querySelectorAll('style'), Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '../vendor/pdf_viewer.css' })); // the shipped styles, as the viewer has them
  const template = [...shell.body.children].filter(e => e.tagName !== 'SCRIPT').map(e => e.outerHTML).join('');
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('nenačteno ' + src)); document.head.append(s); });
  await load('../vendor/jszip.min.js');

  const enc = s => new TextEncoder().encode(s);
  const pdfPage = text => { const body = `BT /F1 18 Tf 20 100 Td (${text}) Tj ET`; return `<</Length ${body.length}>>\nstream\n${body}\nendstream`; };
  const pdf = enc(`%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R 4 0 R]/Count 2>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Annots[8 0 R 9 0 R]/Contents 5 0 R/Resources<</Font<</F1 7 0 R>>>>>>endobj
4 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 6 0 R/Resources<</Font<</F1 7 0 R>>>>>>endobj
5 0 obj${pdfPage('Prvni strana abakus')}endobj
6 0 obj${pdfPage('Druha strana zebra')}endobj
7 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
8 0 obj<</Type/Annot/Subtype/Link/Rect[10 10 120 40]/Border[0 0 0]/A<</S/URI/URI(https://example.com/)>>>>endobj
9 0 obj<</Type/Annot/Subtype/Link/Rect[150 10 290 40]/Border[0 0 0]/Dest[4 0 R/Fit]>>endobj
trailer<</Root 1 0 R/Size 8>>
%%EOF`);
  const zipOf = async files => { const z = new JSZip(); for (const [k, v] of Object.entries(files)) z.file(k, v); return z.generateAsync({ type: 'uint8array' }); };
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const docx = await zipOf({
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': `<?xml version="1.0"?><w:document ${W}><w:body><w:p><w:r><w:t>Zkouskovy text s ceskou tabulkou</w:t></w:r></w:p><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Tucny radek</w:t></w:r></w:p><w:p><w:r><w:t>&lt;img src=x onerror="window.hacked=1"&gt;&lt;script&gt;window.hacked=2&lt;/script&gt;</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>bunka A</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>bunka B</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>`,
  });
  const P = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const REL = 'http://schemas.openxmlformats.org/package/2006/relationships', OD = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const rels = items => `<?xml version="1.0"?><Relationships xmlns="${REL}">${items.map(([id, type, t]) => `<Relationship Id="${id}" Type="${OD}/${type}" Target="${t}"/>`).join('')}</Relationships>`;
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
  const pptx = await zipOf({
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>',
    'ppt/presentation.xml': `<?xml version="1.0"?><p:presentation ${P}><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="9144000" cy="5143500"/></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': rels([['rId2', 'slide', 'slides/slide1.xml']]),
    'ppt/slides/slide1.xml': `<?xml version="1.0"?><p:sld ${P}><p:cSld><p:spTree>
      <p:sp><p:nvSpPr><p:cNvPr id="2" name="T"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="514350"/><a:ext cx="7315200" cy="857250"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="cs-CZ" sz="3200"/><a:t>Titulek snimku</a:t></a:r></a:p></p:txBody></p:sp>
      <p:sp><p:nvSpPr><p:cNvPr id="3" name="B"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:r><a:t>Odrazka zdedena z layoutu</a:t></a:r></a:p></p:txBody></p:sp>
      <p:pic><p:nvPicPr><p:cNvPr id="4" name="P"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId9"/></p:blipFill><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="914400" cy="914400"/></a:xfrm></p:spPr></p:pic>
      </p:spTree></p:cSld></p:sld>`,
    'ppt/slides/_rels/slide1.xml.rels': rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId9', 'image', '../media/image1.png'], ['rId3', 'notesSlide', '../notesSlides/notesSlide1.xml']]),
    'ppt/slideLayouts/slideLayout1.xml': `<?xml version="1.0"?><p:sldLayout ${P}><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="B"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="1714500"/><a:ext cx="7315200" cy="2857500"/></a:xfrm></p:spPr></p:sp></p:spTree></p:cSld></p:sldLayout>`,
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels': rels([]),
    'ppt/media/image1.png': png,
    'ppt/notesSlides/notesSlide1.xml': `<?xml version="1.0"?><p:notes ${P}><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="N"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:r><a:t>Poznamka recnika</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:notes>`,
  });
  // a presentation with a template: a coloured square on the master, centred coloured titles and square bullets from the master's text styles
  const CL = c => `<a:${c[0]}><a:srgbClr val="${c[1]}"/></a:${c[0]}>`;
  const pptxM = await zipOf({
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>',
    'ppt/presentation.xml': `<?xml version="1.0"?><p:presentation ${P}><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="9144000" cy="6858000"/></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': rels([['rId2', 'slide', 'slides/slide1.xml']]),
    'ppt/slides/slide1.xml': `<?xml version="1.0"?><p:sld ${P}><p:cSld><p:spTree>
      <p:sp><p:nvSpPr><p:cNvPr id="2" name="T"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:r><a:t>Nadpis z predlohy</a:t></a:r></a:p></p:txBody></p:sp>
      <p:sp><p:nvSpPr><p:cNvPr id="3" name="B"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:r><a:t>Prvni odrazka</a:t></a:r></a:p><a:p><a:r><a:rPr><a:solidFill><a:srgbClr val="00AA00"/></a:solidFill></a:rPr><a:t>Zelena odrazka</a:t></a:r></a:p></p:txBody></p:sp>
      </p:spTree></p:cSld></p:sld>`,
    'ppt/slides/_rels/slide1.xml.rels': rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml']]),
    'ppt/slideLayouts/slideLayout1.xml': `<?xml version="1.0"?><p:sldLayout ${P}><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="T"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/></p:txBody></p:sp></p:spTree></p:cSld></p:sldLayout>`,
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels': rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]),
    'ppt/slideMasters/slideMaster1.xml': `<?xml version="1.0"?><p:sldMaster ${P}><p:cSld><p:spTree>
      <p:sp><p:nvSpPr><p:cNvPr id="2" name="Kostka"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="685800"/><a:ext cx="457200" cy="685800"/></a:xfrm><a:prstGeom prst="rect"/><a:solidFill><a:schemeClr val="accent2"/></a:solidFill></p:spPr></p:sp>
      <p:grpSp><p:nvGrpSpPr><p:cNvPr id="9" name="G"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="4572000" y="0"/><a:ext cx="914400" cy="914400"/><a:chOff x="0" y="0"/><a:chExt cx="100" cy="100"/></a:xfrm></p:grpSpPr>
        <p:sp><p:nvSpPr><p:cNvPr id="10" name="Prechod"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="50" y="0"/><a:ext cx="50" cy="100"/></a:xfrm><a:prstGeom prst="rect"/><a:gradFill><a:gsLst><a:gs pos="0"><a:schemeClr val="bg1"/></a:gs><a:gs pos="100000"><a:schemeClr val="accent1"/></a:gs></a:gsLst><a:lin ang="0"/></a:gradFill></p:spPr></p:sp></p:grpSp>
      <p:sp><p:nvSpPr><p:cNvPr id="3" name="T"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="1371600" y="457200"/><a:ext cx="6400800" cy="1143000"/></a:xfrm></p:spPr><p:txBody><a:bodyPr anchor="ctr"/><a:lstStyle/></p:txBody></p:sp>
      <p:sp><p:nvSpPr><p:cNvPr id="4" name="B"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="1371600" y="1828800"/><a:ext cx="6400800" cy="3429000"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/></p:txBody></p:sp>
      </p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2"/>
      <p:txStyles><p:titleStyle><a:lvl1pPr algn="ctr"><a:defRPr sz="4400"><a:solidFill><a:schemeClr val="tx2"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle>
      <p:bodyStyle><a:lvl1pPr marL="342900" indent="-342900"><a:spcBef><a:spcPct val="20000"/></a:spcBef><a:buClr><a:schemeClr val="accent1"/></a:buClr><a:buSzPct val="60000"/><a:buFont typeface="Wingdings"/><a:buChar char="n"/><a:defRPr sz="3200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:defRPr></a:lvl1pPr></p:bodyStyle></p:txStyles></p:sldMaster>`,
    'ppt/slideMasters/_rels/slideMaster1.xml.rels': rels([['rId1', 'theme', '../theme/theme1.xml']]),
    'ppt/theme/theme1.xml': `<?xml version="1.0"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:themeElements><a:clrScheme name="x">${CL(['dk1', '000000'])}${CL(['lt1', 'FFFFFF'])}${CL(['dk2', '000066'])}${CL(['lt2', 'EEEEEE'])}${CL(['accent1', '3333CC'])}${CL(['accent2', '00FF00'])}</a:clrScheme><a:fontScheme name="f"><a:majorFont><a:latin typeface="Tahoma"/></a:majorFont><a:minorFont><a:latin typeface="Tahoma"/></a:minorFont></a:fontScheme></a:themeElements></a:theme>`,
  });
  const files = { 8: pptxM, 1: pdf, 2: docx, 3: pptx, 4: await zipOf({ 'a.txt': 'x' }), 5: enc('<html><input type="password"></html>'), 6: enc('') };
  const f0 = window.fetch; let asked = [];
  window.fetch = (u, o) => { const m = /dok_server\/slozka\.pl\?download=(\d+);id=(\d+);z=1$/.exec(String(u)); if (!m) return f0(u, o); asked.push(String(u)); return Promise.resolve(new Response(files[m[1]] || '', { status: files[m[1]] ? 200 : 404 })); };

  let run = 0;
  const open = async (d, f = '9', n = 'Soubor.pdf') => {
    document.body.innerHTML = template + '<pre id="out">Běží…</pre>'; asked = [];
    history.replaceState(null, '', `?report&d=${d}&f=${f}&n=${encodeURIComponent(n)}`);
    await import('../viewer.js?run=' + ++run);
  };
  const doc = () => document.querySelector('#doc'), text = () => doc().textContent;

  // download.js: the real file name comes from IS, the file is saved without a new tab
  check('název souboru z hlavičky IS', parseFilename('attachment; filename="algoritmy.pdf"') === 'algoritmy.pdf' && parseFilename("attachment; filename*=UTF-8''P%C5%99edn%C3%A1%C5%A1ka.pptx") === 'Přednáška.pptx' && parseFilename('') === '');
  const clicked = [], realClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { clicked.push([this.download, this.href.slice(0, 5), this.target]); };
  disk.saveBlob(new Blob(['x']), 'a/b:c?.pdf');
  HTMLAnchorElement.prototype.click = realClick;
  check('uložení souboru: bezpečný název, blob a žádný nový tab', clicked.length === 1 && clicked[0][0] === 'a_b_c_.pdf' && clicked[0][1] === 'blob:' && clicked[0][2] === '', clicked);
  HTMLAnchorElement.prototype.click = function () { clicked.push([this.download]); };
  disk.saveBlob(new Blob(['x']), 'x'.repeat(300) + '.pptx');
  HTMLAnchorElement.prototype.click = realClick;
  check('dlouhý název se zkrátí, ale přípona zůstane', clicked.length === 2 && clicked[1][0].length === 150 && clicked[1][0].endsWith('.pptx'), clicked[1]);

  // PDF
  localStorage.removeItem('pos:1');
  await open('1');
  check('PDF: adresa se skládá z čísel a názvu', asked[0] === 'https://is.mendelu.cz/auth/dok_server/slozka.pl?download=1;id=9;z=1' && document.querySelector('#dl').href === asked[0] && document.querySelector('#title').textContent === 'Soubor.pdf', asked);
  check('PDF: dvě stránky a ukazatel', await wait(() => doc().querySelectorAll('.page').length === 2) && (document.querySelector('#pageno')?.value + ' ' + document.querySelector('#pages').lastChild?.textContent) === '1 / 2', document.querySelector('#pages').textContent);
  check('PDF: stránka se vykreslí a má text k označení', await wait(() => doc().querySelector('.page canvas') && /abakus/.test(doc().querySelector('.textLayer')?.textContent || '')), text());
  const find = document.querySelector('#find');
  find.value = 'ZEBRA'; await find.oninput();
  check('PDF: hledání najde stránku bez ohledu na velikost písmen', await wait(() => document.querySelector('#hits').textContent === '1 / 1') && !find.disabled, document.querySelector('#hits').textContent);
  find.value = 'neexistuje'; await find.oninput();
  check('PDF: hledání bez výsledku to řekne', document.querySelector('#hits').textContent === 'Nenalezeno', document.querySelector('#hits').textContent);
  check('PDF: odkaz na web uvnitř souboru je klikací a jen na http(s)', await wait(() => doc().querySelector('a.lnk[href="https://example.com/"]')) && doc().querySelector('a.lnk').target === '_blank', doc().innerHTML.slice(0, 200));
  const jump = doc().querySelector('span.lnk[role=link]');
  check('PDF: odkaz na jinou stránku (obsah) existuje', !!jump);
  jump?.click();
  check('PDF: odkaz na stránku tam opravdu skočí', await wait(() => (document.querySelector('#pageno')?.value + ' ' + document.querySelector('#pages').lastChild?.textContent) === '2 / 2', 4000), document.querySelector('#pages').textContent);
  find.value = 'zebra'; find.oninput(); find.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  check('PDF: Esc smaže hledání', find.value === '');
  check('PDF: lze přiblížit', !document.querySelector('#in').disabled && (document.querySelector('#in').click(), /%/.test(document.querySelector('#zoom').textContent)));
  const saved = []; disk.saveBlob = (b, f) => saved.push([b.size, f]);
  const dlBtn = document.querySelector('#dl');
  dlBtn.click();
  check('Stáhnout ukládá načtený soubor bez nového tabu a bez dalšího dotazu na IS', saved.length === 1 && saved[0][0] === pdf.length && saved[0][1] === 'Soubor.pdf' && !dlBtn.target && asked.length === 1, [saved, dlBtn.target, asked]);
  localStorage.setItem('pos:1', '2');
  await open('1');
  check('PDF: pamatuje poslední stránku', await wait(() => doc().querySelectorAll('.page').length === 2) && (document.querySelector('#pageno')?.value + ' ' + document.querySelector('#pages').lastChild?.textContent) === '2 / 2', document.querySelector('#pages').textContent);

  // a PDF as they come: a word cut at an accent and at the end of a line, an old accent beside its letter, chapters, a page lying on its side
  const long = (() => { const n = 12, objs = ['<</Type/Catalog/Pages 2 0 R/Outlines 100 0 R>>', `<</Type/Pages/Kids[${Array.from({ length: n }, (_, i) => `${10 + 2 * i} 0 R`).join(' ')}]/Count ${n}>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'], out = {};
    objs.forEach((o, i) => { out[i + 1] = o; });
    for (let i = 0; i < n; i++) { const body = `BT /F1 14 Tf 40 700 Td (Strana ${i + 1} mezi) Tj (v\\375) Tj (sledky slov) Tj 0 -20 Td (pocitac zkon-) Tj 0 -20 Td (ci zde a algo-) Tj 0 -20 Td (ritmus) Tj ET`; out[10 + 2 * i] = `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${i === 3 ? '1000 842' : '595 842'}]/Contents ${11 + 2 * i} 0 R${i === 7 ? '/Rotate 90' : ''}/Resources<</Font<</F1 3 0 R>>>>>>`; out[11 + 2 * i] = `<</Length ${body.length}>>\nstream\n${body}\nendstream`; }
    out[100] = '<</Type/Outlines/First 101 0 R/Last 102 0 R/Count 2>>'; out[101] = '<</Title(Uvod)/Parent 100 0 R/Next 102 0 R/Dest[10 0 R/Fit]>>'; out[102] = '<</Title(Trideni)/Parent 100 0 R/Prev 101 0 R/First 103 0 R/Last 103 0 R/Count 1/Dest[20 0 R/XYZ 0 700 0]>>'; out[103] = '<</Title(Rychle trideni)/Parent 102 0 R/Dest[28 0 R/Fit]>>';
    return enc('%PDF-1.4\n' + Object.entries(out).map(([k, v]) => `${k} 0 obj${v}endobj\n`).join('') + 'trailer<</Root 1 0 R/Size 104>>\n%%EOF'); })();
  const aria0 = n => document.querySelector(`#inkbar button[aria-label="${n}"]`); files[40] = long; localStorage.removeItem('pos:40'); await open('40', '9', 'Skripta.pdf');
  const look4 = async q => { const f = document.querySelector('#find'); f.value = q; await f.oninput(); return document.querySelector('#hits').textContent; }, pageNow = () => document.querySelector('#pageno').value;
  await wait(() => !document.querySelector('#toc').hidden);
  check('PDF: slovo rozsekané u písmene s čárkou se najde na všech stránkách', await look4('mezivýsledky') === '1 / 12' && await look4('MEZIVYSLEDKY') === '1 / 12', document.querySelector('#hits').textContent);
  check('PDF: slovo rozdělené na konci řádku se najde a označí na obou řádcích', await look4('zkonci') === '1 / 12' && await wait(() => doc().querySelectorAll('.page:first-child .hl.cur').length === 2), [document.querySelector('#hits').textContent, doc().querySelectorAll('.hl.cur').length]);
  check('PDF: dvě slova přes konec řádku', await look4('slov pocitac') === '1 / 12', document.querySelector('#hits').textContent);
  await look4('slov pocitac'); check('PDF: označení začíná přesně na písmenu', await wait(() => { const p = doc().querySelector('.page'), d = p.divs?.find(e => e.textContent.endsWith('sledky slov')), h = p.querySelector('.hl.cur'); if (!d || !h) return false; const b = d.getBoundingClientRect(), n = d.textContent.length - 11, r = document.createRange(); r.setStart(d.firstChild, n); r.setEnd(d.firstChild, n + 11); const w = r.getBoundingClientRect(); return Math.abs((h.getBoundingClientRect().left - w.left) / w.width - .636) < .01 && Math.abs(h.getBoundingClientRect().right - b.right) < 1.5; }), doc().querySelector('.page').divs?.[0]?.outerHTML);
  const { align } = await import('../viewer/letters.js'), face1 = new FontFace('g_zk', 'url(../vendor/standard_fonts/LiberationSans-Bold.ttf)'); await face1.load(); document.fonts.add(face1);
  const lay = document.body.appendChild(document.createElement('div')), span1 = lay.appendChild(document.createElement('span')); lay.style.cssText = 'position:absolute;left:0;top:0;font-size:100px;line-height:1;white-space:pre'; span1.style.cssText = 'display:inline-block;transform-origin:0 0;transform:scaleX(var(--scale-x));font-family:monospace'; span1.textContent = 'li WW'; align([span1], [{ str: 'li WW', fontName: 'g_zk', transform: [10, 0, 0, 10, 0, 0], width: 34.44 }], { g_zk: { fontFamily: 'monospace' } });
  const rr = document.createRange(); rr.setStart(span1.firstChild, 3); rr.setEnd(span1.firstChild, 5); const w0 = rr.getBoundingClientRect(); check('PDF: text dostane písmo ze souboru a zbytek místa jde do mezer', /g_zk/.test(span1.style.fontFamily) && Math.abs(w0.left - 155.6) < 2 && Math.abs(w0.width - 188.8) < 2, [span1.style.cssText, w0.left, w0.width]); lay.remove();
  document.querySelector('#prev').click(); check('PDF: předchozí výskyt', await wait(() => document.querySelector('#hits').textContent === '12 / 12' && pageNow() === '12'), [document.querySelector('#hits').textContent, pageNow()]);
  await look4('strana 8 mezi'); check('PDF: na stránce otočené na bok sedí označení na textu', await wait(() => { const e = doc().querySelector('.hl.cur'), b = e?.getBoundingClientRect(), g = e?.parentElement.getBoundingClientRect(); return e && b.height > b.width * 2 && (b.left - g.left) / g.width > .78 && (b.top - g.top) / g.height < .12; }), doc().querySelector('.hl.cur')?.outerHTML); await look4('');
  const pn = document.querySelector('#pageno'); pn.focus(); pn.value = '5'; pn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); check('PDF: napsané číslo přejde na stranu', await wait(() => pageNow() === '5'), pageNow());
  check('PDF: stránka na šířku má svůj rozměr', doc().querySelectorAll('.page')[3].offsetWidth > doc().querySelectorAll('.page')[2].offsetWidth);
  const p5 = doc().querySelectorAll('.page')[4], mid = () => { const b = p5.getBoundingClientRect(); return (innerHeight / 2 - b.top) / b.height; }, was = mid(); document.querySelector('#in').click(); check('PDF: přiblížení nechá čtené místo tam, kde bylo', Math.abs(mid() - was) < .01 && pageNow() === '5', [was, mid()]);
  document.querySelector('#zoom').click(); check('PDF: klepnutí na procenta vrátí šířku okna', /^100/.test(document.querySelector('#zoom').textContent), document.querySelector('#zoom').textContent);
  document.querySelector('#toc').click(); const rows = [...document.querySelectorAll('#chapters button')]; check('PDF: obsah s kapitolami a stránkami', !document.querySelector('#chapters').hidden && rows.map(b => b.textContent).join() === 'Uvod1,Trideni6,Rychle trideni10' && parseInt(rows[2].style.paddingLeft) > parseInt(rows[1].style.paddingLeft), rows.map(b => b.textContent));
  rows[2].click(); check('PDF: kapitola přejde na svou stranu a je vyznačená', await wait(() => pageNow() === '10' && rows[2].getAttribute('aria-current') === 'true'), pageNow());
  document.querySelector('#ann').click(); aria0('Moje poznámky').click(); check('obsah a seznam poznámek nejsou otevřené naráz', document.querySelector('#chapters').hidden && !document.querySelector('#mine').hidden);
  for (let i = 0; i < 2; i++) dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); check('Esc zavře nejdřív seznam a potom lištu', document.querySelector('#mine').hidden && document.querySelector('#inkbar').hidden && !document.body.className);
  // a file names an element after something every object has: none of its own markup may get into the page
  { const { formula } = await import('../viewer/math.js'), names = Object.getOwnPropertyNames(Object.prototype).filter(n => /^[a-z]\w*$/i.test(n) || n === '__proto__');
    const evil = names.map(n => `<m:${n}>t<x:img src="x"/><x:iframe/></m:${n}>`).join(''), out = formula(new DOMParser().parseFromString(`<m:oMath xmlns:m="m" xmlns:x="http://www.w3.org/1999/xhtml">${evil}<m:r><m:t>a</m:t></m:r></m:oMath>`, 'text/xml').documentElement);
    check('vzorec z cizího souboru nedostane do stránky vlastní prvky', names.includes('constructor') && [...out.querySelectorAll('*')].every(e => e.namespaceURI === 'http://www.w3.org/1998/Math/MathML') && !!out.querySelector('mi'), out.outerHTML.slice(0, 300));
    const { counted } = await import('../viewer/pptx/text.js'); check('obří číslo odstavce prohlížeč nezasekne', counted(99999999999999, 'romanLcPeriod') === '99999999999999.' && counted(1994, 'romanUcPeriod') === 'MCMXCIV.' && counted(Infinity, 'alphaLcPeriod') === 'Infinity.', counted(1994, 'romanUcPeriod')); }
  const { fold, places, wanted } = await import('../viewer/find.js'), found = (q, ...p) => !wanted(q) ? 0 : places(fold(p.map(x => typeof x === 'string' ? { text: x } : x)), wanted(q)).length;
  check('hledání: staré háčky vedle písmen, slitky, matematická písmena a spojovník', found('priklad', 'pˇr´ıklad') === 1 && found('final', 'ﬁnal') === 1 && found('2n', '2𝑛') === 1 && found('e-mail', 'email e-mail') === 2 && found('c++', 'jazyk C++') === 1 && found('a', 'a') === 0);
  const { chapters } = await import('../viewer/chapters.js'), item = (str, y, h = 10) => ({ str, hasEOL: true, transform: [h, 0, 0, h, 50, y] }), size = { h: 842, v: { convertToViewportPoint: (x, y) => [x, 842 - y] } }, book = [[item('1 Uvod', 700, 14), item('2 Algoritmus', 680, 14)], ...[['1 Uvod', '1.1 Jak cist'], ['2 Algoritmus'], ['2.1 Vlastnosti', '2.1 Vlastnosti'], ['3 Zaver']].map(l => [...l.map((x, i) => item(x, 700 - i * 40, 14)), item('1 Obycejny text s cislem na zacatku, ktery neni nadpis '.repeat(3), 500)])];
  check('PDF: obsah se sestaví z číslovaných nadpisů, když v souboru není', chapters(book, book.map(() => size)).map(x => x.title + '@' + x.page).join() === '1 Uvod@2,1.1 Jak cist@2,2 Algoritmus@3,2.1 Vlastnosti@4,3 Zaver@5', chapters(book, book.map(() => size)));

  // Word
  window.hacked = 0;
  await open('2', '9', 'Zadani.docx');
  check('Word: text, tučné písmo a tabulka', await wait(() => doc().querySelector('.paper')) && /Zkouskovy text/.test(text()) && [...doc().querySelectorAll('span')].some(e => e.style.fontWeight === '700' && e.textContent === 'Tucny radek') && doc().querySelectorAll('td').length === 2, text());
  check('Word: značky v textu zůstanou textem a nic se nespustí', /<img src=x/.test(text()) && !doc().querySelector('img,script') && !window.hacked, [window.hacked, doc().innerHTML.slice(0, 200)]);
  const f2 = document.querySelector('#find'); f2.value = 'tabulkou'; f2.oninput();
  check('Word: hledání označí výskyt', doc().querySelectorAll('mark').length === 1 && document.querySelector('#hits').textContent === '1 / 1');

  // PowerPoint
  await open('3', '9', 'Prednaska.pptx');
  check('PowerPoint: snímek s titulkem a odrážkou z layoutu', await wait(() => doc().querySelector('.slide')) && /Titulek snimku/.test(text()) && /Odrazka zdedena/.test(text()), text());
  // where a thing stands on the slide, in hundredths of its width and height
  const spot = e => { const s = doc().querySelector('.slide').getBoundingClientRect(), r = e.getBoundingClientRect(); return [(r.left - s.left) / s.width * 100, (r.top - s.top) / s.height * 100, r.width / s.width * 100, r.height / s.height * 100].map(v => Math.round(v * 10) / 10); };
  const near = (a, b, by = .4) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= by), boxes = () => [...doc().querySelectorAll('.slide .t')], withText = re => boxes().find(b => re.test(b.textContent)), shapes = () => [...doc().querySelectorAll('.sheet path')];
  await wait(() => withText(/Odrazka/));
  const body = withText(/Odrazka/);
  check('PowerPoint: poloha se zdědí z layoutu (s okraji textu)', body && near(spot(body), [11, 34.2, 78, 53.8]), body && spot(body));
  check('PowerPoint: obrázek a poznámky řečníka', await wait(() => doc().querySelector('.slide image[href^="blob:"]')) && /Poznamka recnika/.test(doc().querySelector('.notes')?.textContent || ''), text());
  const wide = body.querySelector('span').getBoundingClientRect().height; doc().querySelector('.slide').style.width = '50%';
  check('PowerPoint: písmo se zvětšuje a zmenšuje se snímkem', Math.abs(body.querySelector('span').getBoundingClientRect().height / wide - .5) < .06 || body.querySelector('span').getBoundingClientRect().height < wide, [wide, body.querySelector('span').getBoundingClientRect().height]);

  await open('8', '9', 'Predloha.pptx'); await wait(() => withText(/Prvni odrazka/));
  const green = shapes().find(p => p.getAttribute('fill') === '#00FF00' || p.getAttribute('fill') === '#00ff00');
  check('PowerPoint: tvar z předlohy se nakreslí barvou z motivu na svém místě', green && near(spot(green), [10, 10, 5, 10]), green && spot(green));
  const mixed = shapes().find(p => /^url/.test(p.getAttribute('fill') || '')), stops = [...doc().querySelectorAll('linearGradient stop')].map(e => e.getAttribute('stop-color').toLowerCase());
  check('PowerPoint: tvar ve skupině se přepočítá do souřadnic snímku a má barevný přechod', mixed && near(spot(mixed), [55, 0, 5, 13.3]) && stops.join() === '#ffffff,#3333cc', [mixed && spot(mixed), stops]);
  const tt = withText(/Nadpis z predlohy/), bb = withText(/Prvni odrazka/), look = e => getComputedStyle(e);
  check('PowerPoint: nadpis je podle předlohy vycentrovaný, barevný a svisle uprostřed', tt && look(tt.querySelector('p')).textAlign === 'center' && look(tt.querySelector('span')).color === 'rgb(0, 0, 102)' && look(tt).justifyContent === 'center' && /Tahoma/.test(look(tt.querySelector('span')).fontFamily) && look(tt.querySelector('span')).fontSize === '44px', tt && tt.outerHTML.slice(0, 300));
  const bu = bb && bb.querySelector('.bu');
  check('PowerPoint: odrážka je čtvereček barvy z předlohy, text si drží vlastní barvu', bu && bu.textContent === '■' && look(bu).color === 'rgb(51, 51, 204)' && look(bb.querySelectorAll('span:not(.bu, .bu span)')[1]).color === 'rgb(0, 170, 0)', bb && bb.outerHTML.slice(0, 400));

  // what the old viewer lost: shapes, lines, joined cells, formulas, charts, diagrams; and what still cannot be drawn is said aloud
  const xf = (x, y, w, h, more = '') => `<a:xfrm${more}><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>`, fillC = c => `<a:solidFill><a:srgbClr val="${c}"/></a:solidFill>`, M = 'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main"';
  const sp = (pos, geom, fill, tx = '') => `<p:sp><p:nvSpPr><p:cNvPr id="1" name="s"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${pos}<a:prstGeom prst="${geom}"><a:avLst/></a:prstGeom>${fill}</p:spPr>${tx}</p:sp>`, words = (t, b = '<a:bodyPr anchor="ctr"/>', pp = '') => `<p:txBody>${b}<a:p>${pp}<a:r><a:rPr lang="cs-CZ" sz="1400"/><a:t>${t}</a:t></a:r></a:p></p:txBody>`;
  const cell = (t, a = '', pr = '') => `<a:tc ${a}><a:txBody><a:bodyPr/><a:p><a:r><a:t>${t}</a:t></a:r></a:p></a:txBody><a:tcPr>${pr}</a:tcPr></a:tc>`, C = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
  const gf = (pos, uri, x) => `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="1" name="g"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>${pos.replace(/a:xfrm/g, 'p:xfrm')}<a:graphic><a:graphicData uri="${uri}">${x}</a:graphicData></a:graphic></p:graphicFrame>`, mt = t => `<m:r><m:t>${t}</m:t></m:r>`;
  const vals = l => `<c:numRef><c:numCache><c:ptCount val="${l.length}"/>${l.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache></c:numRef>`, chartOf = (type, extra = '') => `<?xml version="1.0"?><c:chartSpace xmlns:c="${C}" ${P}><c:chart><c:plotArea><c:${type}>${extra}<c:ser><c:idx val="0"/><c:val>${vals([1, 3, 2])}</c:val></c:ser></c:${type}><c:valAx><c:axId val="2"/></c:valAx></c:plotArea></c:chart></c:chartSpace>`;
  files[10] = await zipOf({ '[Content_Types].xml': '<x/>',
    'ppt/presentation.xml': `<?xml version="1.0"?><p:presentation ${P}><p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId3"/></p:sldIdLst><p:sldSz cx="9144000" cy="5143500"/></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': rels([['rId2', 'slide', 'slides/slide1.xml'], ['rId3', 'slide', 'slides/slide2.xml']]),
    'ppt/slides/slide1.xml': `<?xml version="1.0"?><p:sld ${P} ${M}><p:cSld><p:spTree>
      ${sp(xf(914400, 514350, 1828800, 1028700), 'diamond', fillC('FF0000'), words('n &gt; 0 ?', undefined, '<a:pPr algn="ctr"/>'))}
      ${sp(xf(3657600, 514350, 1828800, 1028700, ' flipH="1"'), 'rightArrow', fillC('00FF00'))}
      ${sp(xf(6400800, 514350, 914400, 914400, ' rot="5400000"'), 'rtTriangle', fillC('0000FF'))}
      <p:cxnSp><p:nvCxnSpPr><p:cNvPr id="1" name="c"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>${xf(914400, 2057400, 1828800, 514350)}<a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="25400">${fillC('123456')}<a:tailEnd type="triangle"/></a:ln></p:spPr></p:cxnSp>
      ${gf(xf(914400, 2571750, 2743200, 1028700), 'table', `<a:tbl><a:tblPr/><a:tblGrid><a:gridCol w="914400"/><a:gridCol w="914400"/><a:gridCol w="914400"/></a:tblGrid><a:tr h="457200">${cell('dve vedle', 'gridSpan="2"', fillC('FFD966'))}${cell('', 'hMerge="1"')}${cell('c')}</a:tr><a:tr h="457200">${cell('1')}${cell('2')}${cell('3')}</a:tr></a:tbl>`)}
      <mc:AlternateContent><mc:Choice Requires="a14">${sp(xf(4572000, 2571750, 2743200, 1028700), 'rect', '<a:noFill/>', `<p:txBody><a:bodyPr/><a:p><a14:m><m:oMath><m:f><m:num>${mt('a')}</m:num><m:den>${mt('b')}</m:den></m:f></m:oMath></a14:m></a:p></p:txBody>`)}</mc:Choice><mc:Fallback>${sp(xf(4572000, 2571750, 2743200, 1028700), 'rect', '', words('nahradni obrazek'))}</mc:Fallback></mc:AlternateContent>
      </p:spTree></p:cSld></p:sld>`,
    'ppt/slides/slide2.xml': `<?xml version="1.0"?><p:sld ${P} ${M} show="0"><p:cSld><p:spTree>${[[0, 'rId5'], [4572000, 'rId6']].map(([x, id]) => gf(xf(x, 0, 4572000, 2571750), C, `<c:chart xmlns:c="${C}" r:id="${id}"/>`)).join('')}
      <p:pic><p:nvPicPr><p:cNvPr id="4" name="P"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId7"/></p:blipFill><p:spPr>${xf(0, 2571750, 914400, 914400)}</p:spPr></p:pic></p:spTree></p:cSld></p:sld>`,
    'ppt/slides/_rels/slide2.xml.rels': rels([['rId5', 'chart', '../charts/chart1.xml'], ['rId6', 'chart', '../charts/chart2.xml'], ['rId7', 'image', '../media/a.emf']]),
    'ppt/charts/chart1.xml': chartOf('barChart', '<c:barDir val="col"/>'), 'ppt/charts/chart2.xml': chartOf('radarChart'), 'ppt/media/a.emf': 'x' });
  await open('10', '9', 'Tvary.pptx'); await wait(() => doc().querySelectorAll('.sheet').length === 2);
  const byFill = c => shapes().find(p => (p.getAttribute('fill') || '').toLowerCase() === c), points = p => p.getAttribute('d').match(/-?[\d.]+/g).map(Number);
  check('PowerPoint: kosočtverec z diagramu je vidět i s textem uprostřed', near(spot(byFill('#ff0000')), [10, 10, 20, 20]) && points(byFill('#ff0000')).join() === '0,40.5,72,0,144,40.5,72,81' && near(spot(withText(/n > 0/)), [16, 15.9, 8, 8.2]), [points(byFill('#ff0000')), spot(withText(/n > 0/))]);
  const tip = byFill('#00ff00').getBoundingClientRect(), arrow = byFill('#00ff00'), m1 = arrow.getScreenCTM();
  check('PowerPoint: překlopená šipka míří doleva', near(spot(arrow), [40, 10, 20, 20]) && m1.a < 0 && tip.width > 0, [m1.a, spot(arrow)]);
  check('PowerPoint: otočený tvar je otočený', Math.abs(byFill('#0000ff').getScreenCTM().b) > .5 && Math.abs(byFill('#0000ff').getScreenCTM().a) < .01, byFill('#0000ff').getScreenCTM().b);
  const cx = shapes().find(p => p.getAttribute('stroke') === '#123456');
  check('PowerPoint: šikmá čára s šipkou na konci', cx && points(cx).join() === '0,0,144,40.5' && !!doc().querySelector(cx.getAttribute('marker-end').slice(4, -1) + ' path') && !cx.getAttribute('marker-start'), cx && cx.outerHTML);
  const joined = doc().querySelector('.sheet td');
  check('PowerPoint: sloučená buňka tabulky s vlastní barvou', joined.colSpan === 2 && look(joined).backgroundColor === 'rgb(255, 217, 102)' && doc().querySelectorAll('.sheet td').length === 5, joined.outerHTML.slice(0, 200));
  check('PowerPoint: vzorec se nakreslí jako vzorec, ne jako náhrada', !!doc().querySelector('.sheet math mfrac') && !/nahradni/.test(text()), text());
  const two = doc().querySelectorAll('.slidewrap')[1];
  check('PowerPoint: sloupcový graf má sloupce podle hodnot', (() => { const r = [...two.querySelectorAll('.sheet rect[fill="#4472C4"]')].map(e => Number(e.getAttribute('height'))); return r.length === 3 && Math.abs(r[1] / r[0] - 3) < .05 && Math.abs(r[2] / r[0] - 2) < .05; })(), two.innerHTML.slice(0, 300));
  check('PowerPoint: co nejde nakreslit, to řekne, a nechá po tom místo', /graf/.test(two.querySelector('.gap').textContent) && /EMF/.test(two.querySelector('.gap').textContent) && two.querySelectorAll('[data-missing]').length === 2 && !doc().querySelector('.slidewrap .gap')?.closest('.slidewrap').isSameNode(doc().querySelector('.slidewrap')), two.querySelector('.gap')?.textContent);
  check('PowerPoint: skrytý snímek je označený', /skrytý/.test(two.querySelector('.cap').textContent), two.querySelector('.cap').textContent);
  document.querySelector('#find').value = 'vedle'; document.querySelector('#find').dispatchEvent(new Event('input'));
  check('PowerPoint: hledání najde i text v tabulce', doc().querySelectorAll('.sheet mark').length === 1 && document.querySelector('#hits').textContent === '1 / 1', document.querySelector('#hits').textContent);
  const { NAMES, preset } = await import('../viewer/pptx/shapes.js'), broken = NAMES.filter(n => { const r = preset(n, 60, 40, null); return !r.paths.length || r.paths.some(p => !/^M/.test(p.d) || /NaN|undefined|Infinity/.test(p.d)); });
  check('PowerPoint: přes 120 tvarů má smysluplný obrys', NAMES.length > 120 && !broken.length, [NAMES.length, broken]);

  // Word as pages
  const wdoc = (body, sect = '') => `<w:document ${W} xmlns:r="${OD}" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}<w:sectPr>${sect}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720"/></w:sectPr></w:body></w:document>`, wp = (t, pr = '', rp = '') => `<w:p><w:pPr>${pr}</w:pPr><w:r><w:rPr>${rp}</w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`, wnum = l => `<w:numPr><w:ilvl w:val="${l}"/><w:numId w:val="1"/></w:numPr>`;
  const wtr = (cells, pr = '') => `<w:tr><w:trPr>${pr}</w:trPr>${cells.map(([t, p = '']) => `<w:tc><w:tcPr>${p}</w:tcPr>${wp(t)}</w:tc>`).join('')}</w:tr>`;
  const wparts = { 'word/_rels/document.xml.rels': rels([['rId1', 'styles', 'styles.xml'], ['rId2', 'numbering', 'numbering.xml'], ['rId3', 'footnotes', 'footnotes.xml'], ['rId4', 'header', 'header1.xml'], ['rId5', 'footer', 'footer1.xml'], ['rId6', 'image', 'media/a.wmf'], ['rId7', 'comments', 'comments.xml']]).replace('</Relationships>', `<Relationship Id="rId8" Type="${OD}/hyperlink" Target="javascript:alert(1)" TargetMode="External"/><Relationship Id="rId9" Type="${OD}/hyperlink" Target="https://example.com/" TargetMode="External"/></Relationships>`),
    'word/styles.xml': `<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="N"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="H"><w:name w:val="heading 1"/><w:basedOn w:val="N"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:color w:val="C00000"/><w:sz w:val="32"/></w:rPr></w:style><w:style w:type="table" w:styleId="T"><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="8" w:color="0000FF"/><w:insideH w:val="single" w:sz="8" w:color="0000FF"/></w:tblBorders></w:tblPr><w:tblStylePr w:type="firstRow"><w:rPr><w:b/></w:rPr><w:tcPr><w:shd w:val="clear" w:fill="FFFF00"/></w:tcPr></w:tblStylePr></w:style></w:styles>`,
    'word/numbering.xml': `<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%1)"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl><w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1.%2"/></w:lvl><w:lvl w:ilvl="2"><w:numFmt w:val="bullet"/><w:lvlText w:val="&#xF0B7;"/><w:rPr><w:rFonts w:ascii="Symbol"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
    'word/footnotes.xml': `<w:footnotes ${W}><w:footnote w:id="2"><w:p><w:r><w:footnoteRef/></w:r><w:r><w:t> Vysvetleni pod carou</w:t></w:r></w:p></w:footnote></w:footnotes>`, 'word/comments.xml': `<w:comments ${W}><w:comment w:id="7" w:author="Ucitel"><w:p><w:r><w:t>Tohle oprav</w:t></w:r></w:p></w:comment></w:comments>`,
    'word/header1.xml': `<w:hdr ${W}>${wp('Zahlavi predmetu')}</w:hdr>`, 'word/footer1.xml': `<w:ftr ${W}><w:p><w:fldSimple w:instr=" PAGE "/><w:r><w:t xml:space="preserve"> z </w:t></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> NUMPAGES </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>99</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`, 'word/media/a.wmf': 'x' };
  const wsect = '<w:headerReference w:type="default" r:id="rId4"/><w:footerReference w:type="default" r:id="rId5"/>';
  files[30] = await zipOf({ ...wparts, 'word/document.xml': wdoc(`${wp('Nadpis', '<w:pStyle w:val="H"/>')}<w:p><w:r><w:t>slo</w:t></w:r><w:r><w:t>vo</w:t></w:r><w:r><w:rPr><w:highlight w:val="yellow"/></w:rPr><w:t>zlute</w:t></w:r><w:r><w:footnoteReference w:id="2"/></w:r><w:r><w:commentReference w:id="7"/></w:r><w:ins><w:r><w:t>pridano</w:t></w:r></w:ins><w:del><w:r><w:delText>smazano</w:delText></w:r></w:del></w:p>${wp('prvni', wnum(0))}${wp('pod', wnum(1))}${wp('druha', wnum(0))}${wp('tecka', wnum(2))}
    <w:p><m:oMath><m:f><m:num><m:r><m:t>a</m:t></m:r></m:num><m:den><m:r><m:t>b</m:t></m:r></m:den></m:f></m:oMath></w:p><w:p><w:hyperlink r:id="rId8"><w:r><w:t>zly</w:t></w:r></w:hyperlink><w:hyperlink r:id="rId9"><w:r><w:t>dobry</w:t></w:r></w:hyperlink></w:p>
    <w:tbl><w:tblPr><w:tblStyle w:val="T"/><w:tblLook w:val="0020"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/></w:tblGrid>${wtr([['hlava', '<w:gridSpan w:val="2"/>']])}${wtr([['vys', '<w:vMerge w:val="restart"/>'], ['1']])}${wtr([['', '<w:vMerge/>'], ['2', '<w:shd w:val="clear" w:fill="00FF00"/>']])}</w:tbl>
    <w:p><w:r><w:drawing><wp:inline><wp:extent cx="1270000" cy="635000"/><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="rId6"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>
    <w:p><w:r><w:t>pred zlomem </w:t></w:r><w:r><w:lastRenderedPageBreak/><w:t>po zlomu</w:t></w:r></w:p><w:p><w:r><w:br w:type="page"/></w:r></w:p><w:p><w:r><w:lastRenderedPageBreak/><w:t>treti strana</w:t></w:r></w:p>`, wsect) });
  await open('30', '9', 'Skripta.docx');
  const sheets = () => [...doc().querySelectorAll('.paper')], par = t => [...doc().querySelectorAll('.pbody p')].find(p => p.textContent.includes(t)), marks = () => [...doc().querySelectorAll('.pbody .mk')].map(e => e.textContent).join(' ');
  check('Word: stránky končí tam, kde je zlomil Word, a prázdná nevznikne', await wait(() => sheets().length) && sheets().length === 3 && /pred zlomem/.test(sheets()[0].textContent) && /^po zlomu/.test(sheets()[1].querySelector('.pbody').textContent) && /treti strana/.test(sheets()[2].textContent), sheets().map(s => s.textContent.slice(-60)));
  check('Word: záhlaví a číslo stránky na každé', sheets().every((s, i) => /Zahlavi predmetu/.test(s.querySelector('.phead').textContent) && s.querySelector('.pfoot').textContent === `${i + 1} z 3`), sheets().map(s => s.querySelector('.pfoot').textContent));
  check('Word: styl nadpisu', par('Nadpis').style.textAlign === 'center' && par('Nadpis').style.fontSize === '16pt' && /192, 0, 0/.test(par('Nadpis').style.color) && par('Nadpis').style.fontWeight === '700', par('Nadpis').outerHTML);
  check('Word: číslování seznamů a odrážka', marks() === 'a) a.1 b) •', marks());
  check('Word: poznámka pod čarou je dole na své stránce a komentář v bublině', /Vysvetleni pod carou/.test(sheets()[0].querySelector('.pnotes').textContent) && !/Vysvetleni/.test(sheets()[1].textContent) && par('zlute').querySelector('.ref').textContent === '1' && par('zlute').querySelector('.remark').title === 'Ucitel: Tohle oprav', par('zlute').innerHTML);
  check('Word: sledované změny jsou přijaté', /pridano/.test(text()) && !/smazano/.test(text()));
  check('Word: tabulka se stylem, sloučením a barvou', (() => { const t = doc().querySelector('.pbody table'), [a, b, , d] = t.querySelectorAll('td'); return a.colSpan === 2 && /255, 255, 0/.test(a.style.backgroundColor) && b.rowSpan === 2 && /0, 255, 0/.test(d.style.backgroundColor) && /0, 0, 255/.test(d.style.borderTopColor); })(), doc().querySelector('.pbody table')?.outerHTML);
  check('Word: vzorec', !!doc().querySelector('.pbody math mfrac'));
  check('Word: odkaz jen na web', doc().querySelectorAll('.pbody a[href]').length === 1 && doc().querySelector('.pbody a[href]').textContent === 'dobry');
  check('Word: obrázek, který nejde ukázat, má místo a stránka to řekne', !!doc().querySelector('.lost') && /WMF/.test(sheets()[0].nextElementSibling?.textContent || ''), sheets()[0].nextElementSibling?.textContent);
  const f1 = document.querySelector('#find'); f1.value = 'slovo'; f1.oninput(); check('Word: hledání najde slovo, které Word uložil po kouskách', doc().querySelectorAll('mark').length === 1, par('zlute').innerHTML);
  // without the marks of Word the pages are counted here
  files[31] = await zipOf({ ...wparts, 'word/document.xml': wdoc(`${Array.from({ length: 40 }, (_, i) => wp(`Odstavec ${i} ` + 'slovo a dalsi slovo '.repeat(20))).join('')}<w:tbl><w:tblGrid><w:gridCol w:w="4000"/></w:tblGrid>${wtr([['HLAVA']], '<w:tblHeader/>')}${Array.from({ length: 90 }, (_, i) => wtr([['radek ' + i]])).join('')}</w:tbl>`, wsect) });
  await open('31', '9', 'Dlouhe.docx'); await wait(() => sheets().length > 3); const all31 = sheets().map(s => s.querySelector('.pbody').textContent).join(''), zoomed = parseFloat(doc().querySelector('.word').style.zoom);
  check('Word: dlouhý text se rozdělí na stránky a nic se neztratí', sheets().length > 3 && Array.from({ length: 40 }, (_, i) => `Odstavec ${i} `).every(x => all31.split(x).length === 2) && all31.split('slovo').length === 1601 && Array.from({ length: 90 }, (_, i) => i).every(i => new RegExp(`radek ${i}(?!\\d)`).test(all31)), [sheets().length, all31.split('slovo').length]);
  check('Word: žádná stránka není delší než papír', sheets().every(s => s.getBoundingClientRect().height < (841.9 * 4 / 3 + 12) * zoomed), sheets().map(s => s.getBoundingClientRect().height / zoomed));
  check('Word: hlavička tabulky se na další stránce zopakuje', all31.split('HLAVA').length > 2, all31.split('HLAVA').length);

  // Excel
  const X = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', CH = 'xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"';
  files[20] = await zipOf({
    'xl/workbook.xml': `<workbook ${X}><bookViews><workbookView activeTab="1"/></bookViews><sheets><sheet name="Druhy" sheetId="1" r:id="rId1"/><sheet name="Prvni" sheetId="2" r:id="rId2"/><sheet name="Tajny" sheetId="3" state="hidden" r:id="rId1"/><sheet name="Prazdny" sheetId="4" r:id="rId5"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': rels([['rId1', 'worksheet', 'worksheets/sheet1.xml'], ['rId2', 'worksheet', 'worksheets/sheet2.xml'], ['rId3', 'styles', 'styles.xml'], ['rId4', 'sharedStrings', 'sharedStrings.xml'], ['rId5', 'worksheet', 'worksheets/sheet3.xml']]),
    'xl/styles.xml': `<styleSheet ${X}><numFmts><numFmt numFmtId="170" formatCode="d. mmmm yyyy"/></numFmts><fonts><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFF0000"/><name val="Arial"/></font></fonts><fills><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/></patternFill></fill></fills><borders><border/><border><left style="thin"><color auto="1"/></left><bottom style="medium"><color rgb="FF0000FF"/></bottom></border></borders><cellXfs><xf/><xf fontId="1" fillId="2" borderId="1"><alignment horizontal="center"/></xf><xf numFmtId="170"/><xf numFmtId="4"/><xf numFmtId="10"/></cellXfs><dxfs><dxf><fill><patternFill><bgColor rgb="FF00FF00"/></patternFill></fill></dxf></dxfs></styleSheet>`,
    'xl/sharedStrings.xml': `<sst ${X}><si><t>&lt;img src=x onerror="window.hacked=1"&gt;</t></si><si><r><t>H</t></r><r><rPr><vertAlign val="subscript"/></rPr><t>2</t></r><r><t>O zebra</t></r></si></sst>`,
    'xl/worksheets/sheet1.xml': `<worksheet ${X}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>zebra na druhem listu</t></is></c></row></sheetData></worksheet>`,
    'xl/worksheets/sheet2.xml': `<worksheet ${X}><sheetViews><sheetView><pane xSplit="1" ySplit="1" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="20"/><col min="5" max="5" hidden="1"/></cols><sheetData>
      <row r="1"><c r="A1" t="s" s="1"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" s="2"><v>46379</v></c><c r="B2" s="3"><v>1234567.891</v></c><c r="C2" s="4"><v>0.1234</v></c><c r="D2" t="b"><v>1</v></c><c r="E2"><v>999</v></c></row>
      <row r="3"><c r="A3"><f>1+1</f><v>2</v></c><c r="B3"><f>SUM(A1:A2)</f></c><c r="C3" t="e"><v>#DIV/0!</v></c></row><row r="4" hidden="1"><c r="A4"><v>888</v></c></row><row r="5"><c r="A5" t="inlineStr"><is><t>slouceno</t></is></c><c r="B5"/></row><row r="6"><c r="A6"/></row><row r="7"><c r="A7"><v>5</v></c></row></sheetData>
      <mergeCells><mergeCell ref="A5:B6"/></mergeCells><conditionalFormatting sqref="A3 A7"><cfRule type="cellIs" dxfId="0" priority="1" operator="greaterThan"><formula>3</formula></cfRule></conditionalFormatting><conditionalFormatting sqref="A7"><cfRule type="expression" dxfId="0" priority="2"><formula>A7&gt;1</formula></cfRule></conditionalFormatting><hyperlinks><hyperlink ref="A1" r:id="rId8"/><hyperlink ref="A7" r:id="rId9"/></hyperlinks><drawing r:id="rId1"/></worksheet>`,
    'xl/worksheets/_rels/sheet2.xml.rels': rels([['rId1', 'drawing', '../drawings/drawing1.xml']]).replace('</Relationships>', `<Relationship Id="rId8" Type="${OD}/hyperlink" Target="javascript:alert(1)" TargetMode="External"/><Relationship Id="rId9" Type="${OD}/hyperlink" Target="https://example.com/" TargetMode="External"/></Relationships>`),
    'xl/worksheets/sheet3.xml': `<worksheet ${X}><sheetData/></worksheet>`,
    'xl/drawings/drawing1.xml': `<d:wsDr xmlns:d="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${OD}"><d:oneCellAnchor><d:from><d:col>2</d:col><d:colOff>0</d:colOff><d:row>6</d:row><d:rowOff>0</d:rowOff></d:from><d:ext cx="2857500" cy="1905000"/><d:graphicFrame><a:graphic><a:graphicData><c:chart ${CH} r:id="rId1"/></a:graphicData></a:graphic></d:graphicFrame></d:oneCellAnchor></d:wsDr>`,
    'xl/drawings/_rels/drawing1.xml.rels': rels([['rId1', 'chart', '../charts/chart1.xml']]),
    'xl/charts/chart1.xml': `<c:chartSpace ${CH}><c:chart><c:plotArea><c:barChart><c:barDir val="col"/><c:ser><c:idx val="0"/><c:val><c:numRef><c:f>Prvni!$A$2:$A$3</c:f></c:numRef></c:val></c:ser></c:barChart></c:plotArea></c:chart></c:chartSpace>`,
  });
  await open('20', '9', 'Sesit.xlsx');
  const now = () => doc().querySelector('.sheetwrap:not([hidden])'), td = (r, i) => [...now().querySelectorAll('tr')].find(x => x.firstChild.textContent === String(r))?.children[i];
  check('Excel: listy jsou nad tabulkou bez skrytého a otevře se ten, který byl otevřený', await wait(() => doc().querySelectorAll('.sheetwrap').length === 3) && [...doc().querySelectorAll('.tabs button')].map(b => b.textContent + b.getAttribute('aria-pressed')).join() === 'Druhyfalse,Prvnitrue,Prazdnyfalse', text().slice(0, 200));
  check('Excel: barva, písmo, zarovnání a rámeček buňky', /rgb\(255, 255, 0\)/.test(td(1, 1).style.backgroundColor) && td(1, 1).style.textAlign === 'center' && /rgb\(255, 0, 0\)/.test(td(1, 1).style.color) && td(1, 1).style.borderBottomWidth === '2px' && td(1, 1).style.fontWeight === '700', td(1, 1).outerHTML);
  check('Excel: datum, tisíce, procenta a pravda se napíšou česky', td(2, 1).textContent === '23. prosince 2026' && td(2, 2).textContent === '1\u00a0234\u00a0567,89' && td(2, 3).textContent === '12,34%' && td(2, 4).textContent === 'PRAVDA', now().querySelectorAll('tr')[2].textContent);
  check('Excel: výsledek vzorce, vzorec bez výsledku a chyba', td(3, 1).textContent === '2' && td(3, 2).textContent === '=SUM(A1:A2)' && td(3, 3).textContent === '#DIV/0!', now().querySelectorAll('tr')[3].textContent);
  check('Excel: skrytý sloupec a řádek nejsou vidět', !/999|888/.test(now().textContent) && !td(4, 0) && ![...now().querySelectorAll('thead th')].some(x => x.textContent === 'E'));
  check('Excel: sloučené buňky', td(5, 1).colSpan === 2 && td(5, 1).rowSpan === 2 && td(5, 1).textContent === 'slouceno', td(5, 1).outerHTML);
  check('Excel: ukotvený řádek a sloupec drží na místě', now().querySelectorAll('thead tr').length === 2 && getComputedStyle(now().querySelector('thead')).position === 'sticky' && getComputedStyle(td(3, 1)).position === 'sticky' && getComputedStyle(td(3, 2)).position !== 'sticky');
  check('Excel: podmíněná barva podle hodnoty, a složitější pravidlo přizná', /rgb\(0, 255, 0\)/.test(td(7, 1).style.backgroundColor) && !td(3, 1).style.backgroundColor && /složitějšího pravidla/.test(now().querySelector('.gap')?.textContent || ''), now().querySelector('.gap')?.textContent);
  check('Excel: dolní index je menší', [...td(1, 2).querySelectorAll('span')].some(x => x.textContent === '2' && x.style.verticalAlign === 'sub'), td(1, 2).innerHTML);
  check('Excel: text z buňky se nespustí a odkaz vede jen na web', !window.hacked && !td(1, 1).querySelector('img,a') && td(7, 1).querySelector('a')?.href === 'https://example.com/' && td(7, 1).querySelector('a').rel === 'noopener noreferrer', td(1, 1).innerHTML);
  check('Excel: graf bez uložených hodnot si je vezme z buněk', !!now().querySelector('.plot svg') && /[1-9]0 ?000/.test(now().querySelector('.plot').textContent.replace(/\u00a0/g, ' ')), now().querySelector('.plot')?.textContent);
  const seek = document.querySelector('#find'); seek.value = 'zebra'; seek.oninput(); const first = now().textContent.includes('druhem');
  document.querySelector('#next').click(); check('Excel: hledání prohledá všechny listy a přepne na ten s výskytem', document.querySelector('#hits').textContent === '2 / 2' && now().textContent.includes('druhem') !== first, document.querySelector('#hits').textContent);
  document.querySelector('#in').click(); check('Excel: zvětšení', now().querySelector('.grid').style.zoom === '1.2' && document.querySelector('#zoom').textContent.startsWith('120'), document.querySelector('#zoom').textContent);
  doc().querySelectorAll('.tabs button')[2].click(); check('Excel: prázdný list to řekne', await wait(() => /prázdný/.test(now()?.textContent || '')), now()?.textContent);
  const { written } = await import('../viewer/xlsx/format.js'), as = (v, f, l = 'cs-CZ', o) => written(v, f, l, o).text, forms = [
    [as(0.5, 'h:mm'), '12:00'], [as(1.75, '[h]:mm'), '42:00'], [as(46379.999999, 'h:mm:ss'), '0:00:00'], [as(0.5, 'mm:ss'), '00:00'], [as(-1234.5, '#,##0.00;[Red]-#,##0.00'), '-1\u00a0234,50'], [as(-5, '0;(0)'), '(5)'], [as(0, '0;-0;"–"'), '–'], [as(2.375, '# ?/?'), '2 3/8'], [as(0.000123, '0.00E+00'), '1,23E-04'], [as(12345, '0.00E+00'), '1,23E+04'], [as(602123456, '000 000 000'), '602 123 456'], [as(1.005, '0.00'), '1,01'], [as(7, '000'), '007'], [as(1234567, '#,##0.0,'), '1\u00a0234,6'], [as(12.5, '0.##'), '12,5'], [as('x', '0;0;0;"text "@'), 'text x'], [as(3, '[>2]"moc";"málo"'), 'moc'], [as(1, '[>2]"moc";"málo"'), 'málo'],
    [as(0.1 + 0.2, 'General'), '0,3'], [as(1 / 3, 'General'), '0,333333333'], [as(3.14159, 'General', 'cs-CZ', { room: 4 }), '3,14'], [as(123456789012345, 'General'), '1,23457E+14'], [as(1234.5, '#,##0.00', 'en-GB'), '1,234.50'], [as(-0.001, '0.00'), '0,00'], [as(100, '0" ks"'), '100 ks'], [as(5, '#,##0.00 [$Kč-405]'), '5,00 Kč'], [as(60, 'd.m.yyyy'), '28.2.1900'] ].filter(([a, b]) => a !== b);
  check('Excel: formáty čísel a časů', !forms.length, forms);

  // the student's own notes, the same in every kind of file
  for (const k of Object.keys(localStorage)) if (k.startsWith('notes:') || /^betteris-(mark|pen)$/.test(k)) localStorage.removeItem(k);
  const kept = d => JSON.parse(localStorage.getItem('notes:' + d) || '{"list":[]}').list, pick = (root, word, only) => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const i = w.currentNode.data.indexOf(word); if (i < 0 || w.currentNode.parentElement.closest('.own')) continue; const r = document.createRange(); r.setStart(w.currentNode, i); r.setEnd(w.currentNode, i + word.length); if (only) return r.getBoundingClientRect(); getSelection().removeAllRanges(); getSelection().addRange(r); return r.getBoundingClientRect(); } return null; };
  const ptr = (type, e, x, y) => e.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, button: 0 })), aria = (s, n) => document.querySelector(`${s} button[aria-label="${n}"]`);
  const hold = async (root, word, act) => { const b = pick(root, word); if (!b) return null; ptr('pointerup', root, b.right, b.bottom); await wait(() => !document.querySelector('#bubble').hidden); act(); return b; };
  const covers = (e, b) => { const q = e?.getBoundingClientRect(); return !!q && Math.abs(q.left - b.left) < 4 && Math.abs(q.right - b.right) < 4 && q.top < b.top + b.height * .6 && q.bottom > b.top + b.height * .4; };
  for (const [what, d, sel, word, ready] of [['PDF', '1', '.page', 'abakus', '.page canvas'], ['Word', '30', '.paper', 'zlute', '.paper'], ['PowerPoint', '3', '.slide', 'Text', '.slide svg'], ['Excel', '20', '.sheetwrap:not([hidden]) .grid', 'slouceno', '.grid']]) {
    await open(d); await wait(() => doc().querySelector(ready) && (what !== 'PDF' || doc().querySelector('.page[data-ready]:not([data-ready=""])'))); let root = doc().querySelector(sel); const has = root.textContent.includes(word) ? word : root.textContent.trim().split(/\s+/).find(x => x.length > 4);
    const b = await hold(root, has, () => document.querySelector('#bubble .dot').click()); await wait(() => kept(d).length === 1);
    check(`poznámky, ${what}: vybraný text se zvýrazní a uloží`, kept(d)[0]?.k === 'mark' && kept(d)[0].q.includes(has) && await wait(() => covers(root.querySelector('.own rect'), pick(root, has, true))), [has, kept(d), root.querySelector('.own rect')?.getBoundingClientRect(), b]);
    await open(d); check(`poznámky, ${what}: po novém otevření je zvýraznění na stejném slově`, await wait(() => { root = doc().querySelector(sel); const q = root?.querySelector('.own rect') && pick(root, has); return q && covers(root.querySelector('.own rect'), q); }), doc().innerHTML.slice(0, 200));
  }
  const { find: again } = await import('../viewer/notes/shape.js'), para = document.createElement('div'); para.innerHTML = '<p>uvod slovo</p><p>konec slovo</p>'; check('poznámky: opakované slovo se pozná podle toho, co je před ním', String(again(para, { s: 40, e: 45, raw: 'slovo', pre: 'neco konec ' })) === '16,21' && String(again(para, { s: 40, e: 45, raw: 'slovo', pre: 'neco uvod ' })) === '5,10' && again(para, { s: 0, e: 3, raw: 'xyz' }) === null);
  // drawing, a note, the eraser and the way back
  await open('1'); await wait(() => doc().querySelector('.page[data-ready]:not([data-ready=""]) .own')); const pg = doc().querySelector('.page'), pb = pg.getBoundingClientRect(), px = f => pb.left + pb.width * f, py = f => pb.top + pb.height * f; document.querySelector('#ann').click(); aria('#inkbar', 'Pero').click();
  ptr('pointerdown', pg, px(.5), py(.85)); for (let i = 1; i < 20; i++) ptr('pointermove', pg, px(.5 + i / 100), py(.85)); ptr('pointerup', pg, px(.69), py(.85));
  check('poznámky: pero nakreslí čáru tam, kde se kreslilo', await wait(() => kept('1').some(x => x.k === 'pen')) && (q => Math.abs(q.left - px(.5)) < 6 && Math.abs(q.right - px(.69)) < 6)(pg.querySelector('.own path').getBoundingClientRect()) && kept('1').find(x => x.k === 'pen').pts.length === 2, kept('1'));
  aria('#inkbar', 'Poznámka').click(); ptr('pointerdown', pg, px(.8), py(.7)); pg.click(); await wait(() => !document.querySelector('#card').hidden); document.querySelector('#card textarea').value = 'Zeptat se <b>na</b> cviceni'; document.querySelector('#card .done').click();
  check('poznámky: poznámka má špendlík a je v seznamu jako text', await wait(() => kept('1').some(x => x.t === 'Zeptat se <b>na</b> cviceni')) && !!pg.querySelector('.pin') && document.querySelector('#mine').textContent.includes('<b>na</b>'), kept('1'));
  const pin1 = pg.querySelector('.pin'), peek = document.querySelector('#peek'); pin1.dispatchEvent(new PointerEvent('pointerenter')); const seen1 = [peek.hidden, peek.textContent, pin1.title]; pin1.dispatchEvent(new PointerEvent('pointerleave')); check('poznámky: najetí na špendlík ukáže poznámku hned, jako text, a odjetí ji schová', !seen1[0] && seen1[1] === 'Zeptat se <b>na</b> cviceni' && !seen1[2] && peek.hidden, seen1);
  document.querySelector('#in').click(); await wait(() => pg.dataset.ready === pg.dataset.done && pg.querySelector('.own path')); const z = pg.getBoundingClientRect(), zp = pg.querySelector('.own path').getBoundingClientRect(); check('poznámky: při přiblížení zůstanou na místě', z.width > pb.width && Math.abs((zp.left - z.left) / z.width - .5) < .01, [(zp.left - z.left) / z.width]);
  aria('#inkbar', 'Guma').click(); const ex = (zp.left + zp.right) / 2; ptr('pointerdown', pg, ex, zp.top - 20); ptr('pointermove', pg, ex, (zp.top + zp.bottom) / 2); ptr('pointerup', pg, ex, zp.bottom + 20); check('poznámky: guma smaže čáru, ale ne ostatní', await wait(() => !kept('1').some(x => x.k === 'pen')) && kept('1').length === 2, kept('1').map(x => x.k));
  dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true })); check('poznámky: krok zpět ji vrátí', await wait(() => kept('1').some(x => x.k === 'pen')) && !!pg.querySelector('.own path'));
  aria('#inkbar', 'Moje poznámky').click(); document.querySelector('#mine .wipe').click(); const asked1 = kept('1').length; document.querySelector('#mine .wipe').click(); check('poznámky: smazání všeho se nejdřív zeptá', asked1 === 3 && await wait(() => !localStorage.getItem('notes:1')) && !doc().querySelector('.own'), asked1);
  localStorage.setItem('notes:1', JSON.stringify({ stamp: '', list: [{ id: 'b', k: 'mark', c: 'y', p: '1', q: 'abakus', raw: 'abakus', s: 13, e: 19, r: [[600, 280, 193, 69]] }] })); await open('1'); check('poznámky: nepřesně uložené zvýraznění se v PDF srovná podle textu', await wait(() => { const p = doc().querySelector('.page'), q = p?.divs && pick(p, 'abakus'); return q && covers(p.querySelector('.own rect'), q); }), doc().querySelector('.own')?.outerHTML);
  // the file has changed in IS
  localStorage.setItem('notes:1', JSON.stringify({ stamp: 'jiny', list: [{ id: 'a', k: 'note', c: 'y', p: '1', x: 100, y: 100, t: 'stara' }] })); await open('1'); check('poznámky: změněný soubor to řekne a poznámky nechá', await wait(() => /změnil/.test(document.querySelector('#moved')?.textContent || '')) && kept('1').length === 1);
  check('poznámky: soubor, který nejde zobrazit, tlačítko nemá', await (async () => { await open('4'); await wait(() => /Tenhle typ/.test(text())); return document.querySelector('#ann').hidden; })()); for (const k of Object.keys(localStorage)) if (k.startsWith('notes:')) localStorage.removeItem(k);

  // what cannot be shown
  await open('4'); check('jiný archiv se nezobrazí a nabídne stažení', await wait(() => /Tenhle typ souboru/.test(text())) && !!document.querySelector('#dl'), text());
  check('u souboru, který nejde zobrazit, není hledání ani poznámky', document.querySelector('.pill.tools').hidden && document.querySelector('#ann').hidden && !document.querySelector('#dl').hidden);
  { const N = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', from = performance.now();
    files[50] = await zipOf({ 'xl/workbook.xml': `<workbook ${N}><sheets><sheet name="L" sheetId="1" r:id="rId1"/></sheets></workbook>`, 'xl/_rels/workbook.xml.rels': rels([['rId1', 'worksheet', 'worksheets/sheet1.xml']]),
      'xl/worksheets/sheet1.xml': `<worksheet ${N}><cols><col min="-99999999999999" max="1" width="9"/></cols><sheetData><row r="1"><c r="A1"><v>42</v></c></row></sheetData></worksheet>` });
    files[51] = await zipOf({ 'word/document.xml': `<w:document ${W}><w:body><w:tbl><w:tr><w:tc><w:tcPr><w:gridSpan w:val="99999999999999"/></w:tcPr><w:p><w:pPr><w:numPr><w:ilvl w:val="4000000000"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>bunka</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>` });
    await open('50'); const sheetOk = await wait(() => /42/.test(text())); await open('51'); const wordOk = await wait(() => /bunka/.test(text()));
    check('nesmyslná čísla v tabulce ani v dokumentu prohlížeč nezaseknou', sheetOk && wordOk && performance.now() - from < 3000, [sheetOk, wordOk, performance.now() - from]); }
  await open('5'); check('přihlašovací stránka místo souboru, s cestou k přihlášení', await wait(() => /Nejsi přihlášený/.test(text())) && doc().querySelector('a.signin')?.href === 'https://is.mendelu.cz/auth/', text());
  await open('7'); check('chyba IS se řekne', await wait(() => /chybu 404/.test(text())), text());
  await open('abc'); check('cizí adresa se vůbec nenačte', /nejde otevřít/.test(text()) && !asked.length, asked);
  await open('1;x=2'); check('adresa s příměsí se vůbec nenačte', /nejde otevřít/.test(text()) && !asked.length, asked);
  // language switch in the viewer: static labels follow setLang
  setLang('en');
  check('fv: viewer.html se přepne do angličtiny', document.querySelector('#dl span')?.textContent === 'Download', document.querySelector('#dl span')?.textContent);
  setLang('cs');
  check('fv: viewer.html se vrátí do češtiny', document.querySelector('#dl span')?.textContent === 'Stáhnout', document.querySelector('#dl span')?.textContent);
  finish();
})().catch(finish);

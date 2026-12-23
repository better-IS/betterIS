// PowerPoint: every slide as a picture, one under another, with the notes of the speaker. The drawing itself is in pptx/.
import { $, pager } from './page.js';
import { textSearch } from './search.js';
import { drawSlide } from './pptx/slide.js';
import { attr, kid, kids, parts, pt, rid } from './pptx/xml.js';
import { txt } from '../core/i18n.js';
const div = (cls, text = '') => { const d = document.createElement('div'); d.className = cls; d.textContent = text; return d; };

export async function showPptx(zip, { doc, notes }) {
  const P = parts(zip), main = 'ppt/presentation.xml', pres = await P.doc(main); if (!pres) throw new Error(txt('viewer.presFail'));
  const size = kid(pres, 'sldSz'), W = pt(size, 'cx', 720), H = pt(size, 'cy', 405), rels = await P.relsOf(main);
  const slides = kids(kid(pres, 'sldIdLst'), 'sldId').map(x => rels[rid(x, 'id')]).filter(r => r && zip.file(r.path)); if (!slides.length) throw new Error(txt('viewer.noSlides'));
  const styles = Object.values(rels).find(r => r.type === 'tableStyles'), tableStyles = new Map(kids(styles && await P.doc(styles.path), 'tblStyle').map(t => [attr(t, 'styleId'), t]));
  const box = document.createElement('div'); doc.replaceChildren(box);
  for (const [i, x] of slides.slice(0, 300).entries()) {
    const wrap = div('slidewrap'), cap = div('cap', txt('viewer.slide') + (i + 1)), sheet = div('slide'); sheet.style.aspectRatio = `${W} / ${H}`; wrap.append(cap, sheet);
    try { // one damaged slide must not take the whole presentation down
      const r = await drawSlide({ parts: P, path: x.path, W, H, number: i + 1, defaults: kid(pres, 'defaultTextStyle'), tableStyles });
      if (r.hidden) cap.textContent += ' · ' + txt('viewer.hidden');
      for (const e of r.svg.querySelectorAll('[data-missing]')) e.textContent = txt('viewer.m.' + e.dataset.missing);
      sheet.append(r.svg);
      if (r.missing.length) wrap.append(div('gap', txt('viewer.missing', { what: r.missing.map(k => txt('viewer.m.' + k)).join(', ') })));
      if (r.notes) wrap.append(div('notes', txt('viewer.notes') + r.notes));
    } catch { sheet.remove(); wrap.append(div('notes', txt('viewer.slideFail', { n: i + 1 }))); }
    box.append(wrap); if (sheet.parentNode) notes.add(sheet, i + 1);
    if (i % 5 === 4) await new Promise(ok => setTimeout(ok)); // the first slides can be read while the rest is being drawn
  }
  const wraps = [...box.children], tell = pager(wraps.length, n => scrollTo(0, scrollY + wraps[n - 1].getBoundingClientRect().top - $('.bar').offsetHeight + 8)), where = () => { let i = 0; wraps.forEach((w, j) => { if (w.getBoundingClientRect().top < innerHeight / 2) i = j; }); tell(i + 1); };
  addEventListener('scroll', where, { passive: true }); where(); textSearch(box);
}

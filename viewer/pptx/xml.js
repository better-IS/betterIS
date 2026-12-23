// Reading the XML of a presentation. Elements are found by their local names: a SmartArt drawing uses the same ones in another namespace.
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const KNOWN = new Set(['a14', 'p14', 'a16', 'p15', 'wps', 'wpg']); // extensions whose content is understood here
export const PT = 12700; // EMU in a point; everything is drawn in points
// the children of an element; of two versions of the same thing (mc:AlternateContent) the newer one is taken when it is understood
export const all = n => [...(n?.children || [])].flatMap(c => {
  if (c.localName !== 'AlternateContent') return [c];
  const pick = [...c.children].find(x => x.localName === 'Choice' && (x.getAttribute('Requires') || '').split(/\s+/).every(r => KNOWN.has(r))) || [...c.children].find(x => x.localName === 'Fallback');
  return all(pick);
});
export const kids = (n, name) => all(n).filter(c => c.localName === name);
export const kid = (n, path) => { for (const name of path.split('/')) { n = all(n).find(c => c.localName === name); if (!n) return null; } return n; };
export const attr = (n, name, or = null) => n?.getAttribute(name) ?? or;
export const num = (n, name, or = 0) => { const v = Number(n?.getAttribute(name) ?? NaN); return Number.isFinite(v) ? v : or; };
export const on = (n, name, or = false) => { const v = n?.getAttribute(name); return v == null ? or : v === '1' || v === 'true'; };
export const pt = (n, name, or = 0) => num(n, name, or * PT) / PT;
export const rid = (n, name = 'embed') => n?.getAttributeNS(REL, name) || '';

// The parts of the file, each read once.
export function parts(zip) {
  const docs = new Map(), rels = new Map(), urls = new Map();
  const TYPES = { __proto__: null, png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };
  const doc = path => { if (!docs.has(path)) docs.set(path, (async () => { const f = path && zip.file(path); return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml').documentElement : null; })()); return docs.get(path); };
  return {
    doc,
    relsOf(path) {
      if (!rels.has(path)) rels.set(path, (async () => {
        const dir = path.replace(/[^/]*$/, ''), d = await doc(`${dir}_rels/${path.slice(dir.length)}.rels`), map = {};
        for (const r of d ? [...d.children] : []) {
          const to = r.getAttribute('Target') || '', out = r.getAttribute('TargetMode') === 'External';
          let abs = to; if (!out) try { abs = decodeURIComponent(new URL(to, 'http://x/' + dir).pathname.slice(1)); } catch { continue; }
          map[r.getAttribute('Id')] = { path: abs, out, type: (r.getAttribute('Type') || '').split('/').pop() };
        }
        return map;
      })());
      return rels.get(path);
    },
    // a picture as an address the browser can show; null for a kind it cannot (EMF, WMF, TIFF). An SVG is shown as a picture, so nothing in it runs.
    async picture(path) {
      if (!urls.has(path)) urls.set(path, (async () => {
        const type = TYPES[path.split('.').pop().toLowerCase()], f = type && zip.file(path);
        return f ? URL.createObjectURL(new Blob([await f.async('uint8array')], { type })) : null;
      })());
      return urls.get(path);
    },
  };
}

// building the picture
const SVG = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...inside) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) e.setAttribute(k, typeof v === 'number' ? +v.toFixed(3) : v);
  e.append(...inside.flat().filter(x => x !== null && x !== undefined && x !== ''));
  return e;
}
export function h(tag, css = '', ...inside) { const e = document.createElement(tag); if (css) e.style.cssText = css; e.append(...inside.flat().filter(x => x !== null && x !== undefined)); return e; }
let ids = 0;
export const newId = () => 'pp' + ++ids;

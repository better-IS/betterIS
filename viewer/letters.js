// The transparent text over a page of a PDF, letter over letter. pdf.js writes it in a common font stretched to the length of the line, so inside the line the letters drift apart from the picture.
// Here it gets the font of the file itself (loaded for the picture), and what remains goes to the spaces, as in a justified line.
const pen = document.createElement('canvas').getContext('2d'), size = f => { pen.fontKerning = 'none'; pen.font = `100px ${f}`; const m = pen.measureText('x'); return { up: m.fontBoundingBoxAscent / 100, down: m.fontBoundingBoxDescent / 100 }; };
export function align(divs, items, styles) {
  const loaded = new Set([...document.fonts].map(f => f.family.replace(/"/g, ''))), known = new Map();
  items.forEach((x, i) => {
    const d = divs[i]; if (!d?.firstChild || !x.str.trim() || !loaded.has(x.fontName) || styles[x.fontName]?.vertical) return; const own = `"${x.fontName}"`, high = Math.hypot(x.transform[2], x.transform[3]); if (!high || !x.width) return;
    if (!known.has(x.fontName)) { const a = size(own), b = size(styles[x.fontName].fontFamily), old = b.up / (b.up + b.down) || .8; known.set(x.fontName, { ...a, move: old - (.5 + (a.up - a.down) / 2) }); }
    pen.fontKerning = 'none'; pen.font = `100px ${own}`; const text = x.str, gaps = text.split(' ').length - 1, wide = pen.measureText(text).width / 100, want = x.width / high; if (!wide) return;
    const gap = gaps ? (want - wide) / gaps : 0, space = gaps ? pen.measureText(' ').width / 100 + gap : 0, fits = gaps ? space > .02 && space < 4 : Math.abs(want / wide - 1) < .2; if (!fits) return; // not the letters that are in the picture: the common font stays
    const f = known.get(x.fontName); d.style.fontFamily = own; d.style.fontKerning = 'none'; d.style.fontVariantLigatures = 'none'; if (gaps) { d.style.wordSpacing = gap.toFixed(4) + 'em'; d.style.setProperty('--scale-x', 1); } else d.style.setProperty('--scale-x', (want / wide).toFixed(4)); if (!d.style.getPropertyValue('--rotate')) d.style.marginTop = f.move.toFixed(3) + 'em';
    d.trim = [Math.max(0, f.up - .92), Math.max(0, f.down - .26)]; // a font may say it is much taller than its letters
  });
}
// the box of some letters, as tall as the letters are
export const tight = (q, el) => { const [a, b] = el?.trim || [0, 0]; if (!a && !b || q.height > q.width * 6) return q; const em = parseFloat(getComputedStyle(el).fontSize) || 0; return { left: q.left, right: q.right, width: q.width, top: q.top + a * em, bottom: q.bottom - b * em, height: q.height - (a + b) * em }; };

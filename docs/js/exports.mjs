/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
export const author = 'Gabriel Chiazor Unomah · THEABZBRAND';
export const esc = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
export function csv(rows) {
  const quote = (v) => {
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) throw Error('Nonfinite export');
      return String(v);
    }
    let x = String(v ?? '');
    if (/^[\s]*[+=@-]/.test(x)) x = "'" + x;
    return '"' + x.replaceAll('"', '""') + '"';
  };
  return rows.map((row) => row.map(quote).join(',')).join('\r\n');
}
export function publication(title, meta, svg, w, h) {
  const width = Math.max(730, w + 40);
  const lines = meta.match(/.{1,88}(?:\s|$)/g) || [];
  const height = Math.ceil(h) + 108 + lines.length * 18;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial,sans-serif" font-size="14" fill="#233743">
 <rect width="100%" height="100%" fill="white"/><text x="20" y="30" font-size="20" font-weight="bold">${esc(title)}</text>
 ${lines.map((x, i) => `<text x="20" y="${55 + 18 * i}">${esc(x)}</text>`).join('')}
 <g transform="translate(${(width - w) / 2},${58 + 18 * lines.length})">${svg}</g>
 <text x="20" y="${height - 16}">HydroMap AI · ${esc(author)}</text></svg>`;
}
export async function download(chart, type) {
  const { title, meta, rows, body, w, h } = chart;
  const name = 'hydromap-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  let blob;
  if (type === 'csv')
    blob = new Blob([csv([['Figure', title], ['Context', meta], ['Author', author], ...rows])], {
      type: 'text/csv;charset=utf-8',
    });
  else {
    blob = new Blob([publication(title, meta, body, w, h)], {
      type: 'image/svg+xml;charset=utf-8',
    });
    if (type === 'png') {
      const image = new Image();
      image.src = URL.createObjectURL(blob);
      try {
        await image.decode();
        const c = document.createElement('canvas');
        c.width = image.width * 3;
        c.height = image.height * 3;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(image, 0, 0, c.width, c.height);
        blob = await new Promise((ok) => c.toBlob(ok));
        if (!blob) throw Error('PNG conversion failed');
      } finally {
        URL.revokeObjectURL(image.src);
      }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name + '.' + type;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

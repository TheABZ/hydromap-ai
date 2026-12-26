/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { axes, rect, line, soft, slate } from '../plot.mjs';

export function siteMap(d, data, design) {
  // Use a local metre origin for arbitrary projected coordinates. Keep both
  // axes at the same scale, independent of the absolute size of the offsets.
  const local = !!d.label;
  const X = (t) => (local ? t.easting_m - d.xmin : t.easting_m / 1000);
  const Y = (t) => (local ? t.northing_m - d.ymin : t.northing_m / 1000);
  const low = local ? -0.06 * d.span : 776,
    high = local ? 1.06 * d.span : 839;
  const bottom = local ? low : 790,
    top = local ? high : 854;
  const scale = local && d.span >= 100000 ? 1000 : 1;
  const unit = scale === 1000 ? 'km' : 'm';
  const map = local
    ? axes(
        [low / scale, high / scale],
        [bottom / scale, top / scale],
        `Δx (${unit})`,
        `Δy (${unit})`,
        {
          w: 534,
          h: 474,
          margin: 93,
          right: 38,
        },
      )
    : axes([low, high], [bottom, top], 'Reported easting (km)', 'Northing (km)', {
        w: 490,
        h: 480,
        xt: [780, 790, 800, 810, 820, 830],
        yt: [790, 800, 810, 820, 830, 840, 850],
      });
  // Scale display only, preserving block assignment in the original grid.
  const x = (v) => map.x(v / scale),
    y = (v) => map.y(v / scale);
  const width = local && design.width_km ? d.span / 4 : design.width_km;
  if (width) {
    const cells = new Set();
    for (const t of data.filter((t) => t.role === 'Test')) {
      const a = Math.floor(X(t) / width) * width,
        b = Math.floor(Y(t) / width) * width;
      if (cells.has([a, b].join())) continue;
      cells.add([a, b].join());
      const l = x(Math.max(low, a)),
        r = x(Math.min(high, a + width)),
        u = y(Math.min(top, b + width)),
        v = y(Math.max(bottom, b));
      map.body += rect(l, u, r - l, v - u, soft);
    }
    for (let i = Math.ceil(low / width) * width; i < high; i += width)
      map.body += line(x(i), y(top), x(i), y(bottom), slate, '4 5');
    for (let j = Math.ceil(bottom / width) * width; j < top; j += width)
      map.body += line(x(low), y(j), x(high), y(j), slate, '4 5');
  }
  const radius = x(low + design.buffer_km * (local ? 1000 : 1)) - x(low);
  return { map, X: (t) => x(X(t)), Y: (t) => y(Y(t)), radius };
}

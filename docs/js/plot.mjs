/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { esc } from './exports.mjs';
export const teal = '#08766e',
  amber = '#ae561a',
  slate = '#586978',
  grid = '#dfe6e4',
  soft = '#edf6f3',
  blue = '#4666a1';
export const text = (x, y, label, anchor = 'middle', size = 14, color = slate) =>
  `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" font-size="${size}">${esc(label)}</text>`;
export const line = (x, y, X, Y, stroke = grid, dash = '', width = 1) =>
  `<path d="M${x} ${y}L${X} ${Y}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-dasharray="${dash || 'none'}"/>`;
export const rect = (x, y, w, h, c) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
export function dot(x, y, c = teal, r = 5, title = '', id = '') {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="1" ${id ? 'data-site="' + id + '"' : ''}><title>${esc(title)}</title></circle>`;
}
export const path = (pts, c = teal, width = 2.4) =>
  `<path d="M${pts.map((p) => p.join(' ')).join('L')}" stroke="${c}" stroke-width="${width}" fill="none"/>`;
const ticks = (a, b, n = 4) =>
  Array.from({ length: n + 1 }, (_, i) => +(a + ((b - a) * i) / n).toPrecision(4));
export function axes(
  xd,
  yd,
  xlabel,
  ylabel,
  { w = 500, h = 300, xt = ticks(...xd), yt = ticks(...yd), log = false } = {},
) {
  const f = (v) => (log ? Math.log(v) : v);
  const scale =
    ([lo, hi], a, b) =>
    (v) =>
      a + ((f(v) - f(lo)) / (f(hi) - f(lo))) * (b - a);
  const margin = yt.some((t) => String(t).length > 4) ? 93 : 65;
  const x = scale(xd, margin, w - 22),
    y = scale(yd, h - 54, 17);
  let body =
    xt.map((v) => line(x(v), 17, x(v), h - 54) + text(x(v), h - 33, v)).join('') +
    yt
      .map(
        (v) =>
          line(margin, y(v), w - 22, y(v)) +
          text(
            margin - 9,
            y(v) + 5,
            Math.abs(v) > 0 && Math.abs(v) < 0.01 ? v.toExponential(0) : v,
            'end',
          ),
      )
      .join('');
  body +=
    text(w / 2 + 18, h - 6, xlabel) +
    `<g transform="translate(15 ${h / 2 - 15}) rotate(-90)">${text(0, 0, ylabel)}</g>`;
  return { x, y, w, h, body };
}
export function bars(items, unit) {
  const w = 490,
    h = items.length * 34 + 35,
    peak = Math.max(...items.map((x) => x[1]), 1);
  return {
    w,
    h,
    body:
      items
        .map(
          ([label, v], i) =>
            text(112, 24 + i * 34, label, 'end') +
            rect(123, 10 + i * 34, (v / peak) * 300, 17, teal) +
            text(133 + (v / peak) * 300, 24 + i * 34, v, 'start'),
        )
        .join('') + text(w / 2, h - 4, unit),
  };
}
export function profile(values, unit, highlight) {
  const hi = Math.max(...values),
    lo = Math.min(...values);
  const a = axes([0, 1], [lo, hi > lo ? hi : lo + 1], 'Normalized x', unit, {
    w: 420,
    h: 180,
    yt: ticks(lo, hi, 2).map((v) => +v.toPrecision(3)),
  });
  const points = values.map((v, i) => [a.x(i / (values.length - 1)), a.y(v)]);
  a.body += path(points) + dot(...points[highlight], amber);
  return a;
}
// Perceptually ordered stops from deep blue through teal to pale yellow.
function color(t) {
  const stops = [
    [34, 47, 86],
    [49, 98, 136],
    [33, 147, 147],
    [97, 188, 145],
    [199, 218, 127],
    [255, 234, 154],
  ];
  const k = Math.min(4, Math.floor(t * 5));
  return (
    'rgb(' +
    stops[k].map((v, i) => Math.round(v + (stops[k + 1][i] - v) * (t * 5 - k))).join(',') +
    ')'
  );
}
export function heat(values, nx, ny, unit, { i, j, contour = false } = {}) {
  const lo = Math.min(...values),
    hi = Math.max(...values),
    span = hi - lo;
  const s = nx === 70 ? 4 : 6,
    w = nx * s + 90,
    h = ny * s + 113,
    L = 56,
    U = 12,
    bottom = U + ny * s;
  const X = (i) => L + s * (i + 0.5),
    Y = (j) => bottom - s * (j + 0.5);
  const bins = Array(81).fill('');
  values.forEach((v, k) => {
    const bin = span ? Math.round((80 * (v - lo)) / span) : 40;
    bins[bin] += `M${L + (k % nx) * s} ${bottom - (1 + Math.floor(k / nx)) * s}h${s}v${s}h-${s}Z`;
  });
  let body = bins
    .map((d, b) =>
      d ? `<path shape-rendering="crispEdges" fill="${color(b / 80)}" d="${d}"/>` : '',
    )
    .join('');
  if (contour && span > 1e-10) {
    // Linear crossings along each horizontal row for the two monotone benchmark fields.
    for (let level = 1; level < 10; level++) {
      const v = lo + (level * span) / 10,
        pts = [];
      for (let row = 0; row < ny; row++) {
        for (let col = 1; col < nx; col++) {
          const k = row * nx + col,
            a = values[k - 1],
            b = values[k];
          if (a !== b && (v - a) * (v - b) <= 0) {
            pts.push([X(col - 1 + (v - a) / (b - a)), Y(row)]);
            break;
          }
        }
      }
      if (pts.length > 1) body += path(pts, '#ffffff', 1.4);
    }
  }
  if (i !== undefined)
    body +=
      line(L, Y(j), L + s * nx, Y(j), 'white', '4 2', 1.5) +
      line(X(i), U, X(i), bottom, 'white', '4 2', 1.5) +
      `<circle cx="${X(i)}" cy="${Y(j)}" r="6" stroke="white" stroke-width="2" fill="none"/>`;
  for (let n = 0; n <= 4; n++) {
    const f = n / 4;
    body +=
      text(nx === 70 ? X(69 * f) : L + f * nx * s, bottom + 19, nx === 70 ? f : f * 200) +
      text(
        L - 7,
        (nx === 70 ? Y(69 * f) : bottom - f * ny * s) + 5,
        nx === 70 ? f : f * 100,
        'end',
      );
  }
  body += text(L + (nx * s) / 2, bottom + 39, nx === 70 ? 'x, y · normalized' : 'x, y · metres');
  for (let k = 0; k <= 80; k++)
    body += rect(
      L + (k * nx * s) / 81,
      bottom + 52,
      (nx * s) / 81 + 1,
      9,
      color(span ? k / 80 : 0.5),
    );
  body +=
    text(L, bottom + 82, +lo.toPrecision(4), 'start') +
    text(L + nx * s, bottom + 82, +hi.toPrecision(4), 'end') +
    text(L + (nx * s) / 2, bottom + 82, unit);
  return { body, w, h };
}

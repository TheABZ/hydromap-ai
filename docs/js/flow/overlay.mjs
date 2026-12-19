/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { nx, ny } from './flux.mjs';

// Marching squares on cell centres. Resolve saddle cells using the sign of
// the bilinear interpolant at its saddle point.
export function contours(values, cols, rows, X, Y, lo, span) {
  let d = '';
  for (let l = 1; l < 10; l++) {
    const z = lo + (l * span) / 10;
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < cols - 1; i++) {
        const k = j * cols + i;
        const a = values[k] - z,
          b = values[k + 1] - z,
          c = values[k + cols + 1] - z,
          e = values[k + cols] - z;
        const points = [];
        const point = (x, y) => points.push(X(x).toFixed(2) + ' ' + Y(y).toFixed(2));
        if (a >= 0 !== b >= 0) point(i + a / (a - b), j);
        if (b >= 0 !== c >= 0) point(i + 1, j + b / (b - c));
        if (e >= 0 !== c >= 0) point(i + e / (e - c), j + 1);
        if (a >= 0 !== e >= 0) point(i, j + a / (a - e));
        if (points.length === 4 && a * c < b * e) points.push(points.shift());
        for (let p = 0; p < points.length; p += 2) d += 'M' + points[p] + 'L' + points[p + 1];
      }
  }
  return `<path d="${d}" stroke="white" stroke-width="1.25" stroke-linecap="round" fill="none" opacity=".86"/>`;
}

export function overlay({ qx, qy, cell, rate }, X, Y, vectors) {
  let body = '';
  if (vectors) {
    // SVG y points down. Keep short arrows legible under large well gradients.
    for (let j = 2; j < ny; j += 4)
      for (let i = 2; i < nx; i += 4) {
        const k = j * nx + i,
          mag = Math.hypot(qx[k], qy[k]);
        if (mag < 1e-9 || k === cell) continue;
        const angle = (Math.atan2(-qy[k], qx[k]) * 180) / Math.PI;
        const length = 4 + (4 * mag) / (mag + 0.5);
        body += `<path transform="translate(${X(i)} ${Y(j)}) rotate(${angle})" d="M-${length} 0H${length}m-4 -3l4 3 -4 3" />`;
      }
    body = `<g class="vectors" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <g stroke="#ffffff" stroke-width="3.2" opacity=".45">${body}</g>
    <g stroke="#112231" stroke-width="1.6" opacity=".9">${body}</g></g>`;
  }
  if (cell >= 0) {
    body += `<g transform="translate(${X(cell % nx)} ${Y(Math.floor(cell / nx))})" class="well"><circle r="7" fill="${rate < 0 ? '#09567a' : '#ac3d16'}" stroke="white" stroke-width="2"/><path stroke="white" stroke-width="2" d="M-4 0h8${rate < 0 ? 'M0 -4v8' : ''}"/></g>`;
  }
  return body;
}

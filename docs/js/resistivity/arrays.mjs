/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { positive } from '../science.mjs';
import { readRows } from '../observations/csv.mjs';

export function parseSounding(text) {
  const rows = readRows(text, ['spacing', 'rho_a'], [], 100);
  if (new Set(rows.map((r) => r.spacing)).size < 4)
    throw Error('Use at least four distinct positive spacings.');
  return rows
    .sort((a, b) => a.spacing - b.spacing)
    .map((r) => ({ spacing_m: r.spacing, observed_ohmm: r.rho_a }));
}

// Current-to-potential electrode distances in units of a or AB/2.
// For Schlumberger each reading is assumed to use the same MN/AB ratio.
export function distances(array = 'wenner', ratio = 0.1) {
  if (array === 'wenner') return [1, 2];
  if (array !== 'schlumberger' || !Number.isFinite(ratio) || ratio < 0.001 || ratio > 0.2)
    throw Error('Use a Schlumberger MN/AB ratio from 0.001 to 0.2.');
  return [1 - ratio, 1 + ratio];
}
export function factor(spacing, array, ratio) {
  positive(spacing);
  const [a, b] = distances(array, ratio);
  return (Math.PI * spacing * a * b) / (b - a);
}
export function curveType(r1, r2, r3) {
  positive(r1, r2, r3);
  if (r1 === r2 || r2 === r3) return 'Merged';
  if (r1 < r2) return r2 < r3 ? 'A' : 'K';
  return r2 < r3 ? 'H' : 'Q';
}

/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { positive } from '../science.mjs';
import { readRows } from '../observations/csv.mjs';

export function parseSounding(text, array = 'wenner') {
  const rows = readRows(text, ['spacing', 'rho_a'], ['mn2', 'sigma_log'], 100, {
    requireOptionalHeader: true,
  });
  if (new Set(rows.map((r) => r.spacing)).size < 4)
    throw Error('Use at least four distinct positive spacings.');
  for (const key of ['mn2', 'sigma_log']) {
    if (rows.some((r) => r[key] !== undefined) && rows.some((r) => r[key] === undefined))
      throw Error('Supply ' + key + ' for every reading or omit it throughout.');
  }
  return rows
    .map(({ spacing, rho_a, mn2, sigma_log }, i) => {
      const row = { spacing_m: spacing, observed_ohmm: rho_a };
      if (mn2 !== undefined) {
        if (array !== 'schlumberger')
          throw Error('Select Schlumberger before importing MN/2 values.');
        const ratio = mn2 / spacing;
        if (ratio < 0.001 - 1e-15 || ratio > 0.2 + 1e-15)
          throw Error(
            'Reading ' +
              (i + 1) +
              ' needs an MN/AB ratio from 0.001 to 0.2. Use half-spacings in metres.',
          );
        row.mn2_m = mn2;
        row.ratio = Math.max(0.001, Math.min(0.2, ratio));
      }
      if (sigma_log !== undefined) {
        if (!(sigma_log >= 1e-6 && sigma_log <= 2))
          throw Error(
            'Reading ' + (i + 1) + ' needs sigma_log from 0.000001 to 2 in natural log units.',
          );
        row.sigma_log = sigma_log;
      }
      return row;
    })
    .sort((a, b) => a.spacing_m - b.spacing_m);
}

export function geometry(rows, s) {
  return {
    ratios: rows[0].ratio === undefined ? s.ratio : rows.map((r) => r.ratio),
    sigma: rows[0].sigma_log === undefined ? null : rows.map((r) => r.sigma_log),
  };
}

// Current-to-potential electrode distances in units of a or AB/2.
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

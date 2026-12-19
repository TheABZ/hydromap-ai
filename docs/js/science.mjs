/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
export const mean = (a) => a.reduce((v, x) => v + x, 0) / a.length;
export function positive(...v) {
  if (!v.every((x) => Number.isFinite(x) && x > 0)) throw Error('Use positive, finite values.');
}
export function capacity(q, s) {
  positive(s);
  if (!Number.isFinite(q) || q < 0) throw Error('Check discharge');
  return (86.4 * q) / s;
}
export function score(y, p) {
  if (!y.length || y.length !== p.length || ![...y, ...p].every(Number.isFinite))
    throw Error('Expected matched finite readings');
  const e = p.map((x, i) => x - y[i]),
    m = mean(y),
    mse = mean(e.map((x) => x * x));
  return {
    mae_ls: mean(e.map(Math.abs)),
    rmse_ls: Math.sqrt(mse),
    bias_ls: mean(e),
    r2: y.every((x) => x === y[0]) ? null : 1 - mse / mean(y.map((x) => (x - m) ** 2)),
  };
}
export const distance = (a, b) =>
  Math.hypot(a.easting_m - b.easting_m, a.northing_m - b.northing_m);
export function idw(train, site) {
  const d = train.map((x) => distance(x, site)),
    min = Math.min(...d);
  if (
    !Number.isFinite(min) ||
    !train.every((x) => Number.isFinite(x.yield_ls)) ||
    !d.every(Number.isFinite)
  )
    throw Error('Invalid neighbours');
  if (!min) return mean(train.filter((_, i) => !d[i]).map((s) => s.yield_ls));
  const w = d.map((r) => (min / r) ** 2);
  return mean(w.map((k, i) => k * train[i].yield_ls)) / mean(w);
}
export const fields = {
  fracture: ['Fracture intensity', 'index'],
  clay: ['Clay fraction', 'proxy'],
  saturation: ['Saturation', 'fraction'],
  thickness_m: ['Weathered thickness', 'm'],
  resistivity_ohmm: ['Resistivity', 'Ω·m'],
  transmissivity_proxy: ['Transmissivity proxy', 'm²/day'],
};
export function field(i, j) {
  if (![i, j].every((x) => Number.isInteger(x) && x >= 0 && x < 70))
    throw Error('Outside synthetic grid');
  const x = i / 69,
    y = j / 69,
    f = Math.exp(-(((x - 0.2 - 0.6 * y) / 0.085) ** 2)),
    c = Math.exp(-((x - 0.72) ** 2 + (y - 0.25) ** 2) / 0.025),
    h = 5 + 23 * Math.exp(-((x - 0.5) ** 2 + (y - 0.55) ** 2) / 0.12) + 3 * f,
    s = Math.max(0.08, Math.min(0.95, 0.25 + 0.48 * f + 0.12 * Math.cos(2 * Math.PI * y)));
  return {
    x,
    y,
    fracture: f,
    clay: c,
    saturation: s,
    thickness_m: h,
    resistivity_ohmm: 600 / (1 + 7 * s + 12 * c),
    transmissivity_proxy: (0.1 + 4 * f * (1 - 0.9 * c)) * h * s,
  };
}

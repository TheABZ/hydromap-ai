/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
export const tabs = ['validation', 'observations', 'resistivity', 'ambiguity', 'flow'];
export const designs = {
  random: 'Random',
  spatial_10km: '10 km blocks',
  spatial_15km: '15 km blocks',
  spatial_20km: '20 km blocks',
  spatial_15km_buffer2: '15 km + 2 km buffer',
};
export const models = {
  idw: 'IDW',
  mean: 'Training mean',
  ridge: 'Ridge',
  forest: 'Random forest',
};
const options = {
  fit: ['off', 'on'],
  theme: ['light', 'dark'],
  guides: ['hide', 'show'],
  scheme: Object.keys(designs),
  model: Object.keys(models),
  mode: ['raw', 'sites'],
  grid: ['uniform', 'heterogeneous'],
  noise: ['noisy', 'clean'],
};
export const ranges = {
  fold: [1, 5, 3],
  q: [0, 100, 1.1],
  s: [0.01, 500, 6.7],
  r1: [10, 5000, 150],
  r2: [10, 5000, 500],
  h: [0.1, 200, 10],
  a: [0.1, 500, 10],
  r: [0.01, 1000, 2],
  i: [0, 69, 50],
  j: [0, 69, 17],
  left: [0, 40, 20],
  right: [0, 40, 10],
  site: [1, 37, 4],
};
export function restore(url) {
  const u = new URL(url),
    v = { tab: tabs.includes(u.hash.slice(1)) ? u.hash.slice(1) : tabs[0] };
  for (const [k, list] of Object.entries(options)) {
    const x = u.searchParams.get(k);
    v[k] = list.includes(x) ? x : list[0];
  }
  for (const [k, [lo, hi, def]] of Object.entries(ranges)) {
    const x = u.searchParams.get(k)?.trim(),
      n = Number(x);
    v[k] =
      x && n >= lo && n <= hi && (!['fold', 'i', 'j', 'site'].includes(k) || Number.isInteger(n))
        ? n
        : def;
  }
  if (v.site === 18) v.site = 8;
  return v;
}
export function share(url, state) {
  const u = new URL(url);
  u.search = '';
  u.hash = state.tab;
  const defaults = restore(u);
  for (const key of [...Object.keys(options), ...Object.keys(ranges)])
    if (state[key] !== defaults[key]) u.searchParams.set(key, state[key]);
  return u.href;
}

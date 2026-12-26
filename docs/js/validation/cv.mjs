/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { distance, idw, mean, score } from '../science.mjs';
import { parseBoreholes, malawiSurvey, benchmark, scenarios } from '../observations/boreholes.mjs';

export function partition(groups, k) {
  let seed = 42;
  for (let i = groups.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const j = Math.floor((seed / 2 ** 32) * (i + 1));
    [groups[i], groups[j]] = [groups[j], groups[i]];
  }
  const folds = Array.from({ length: k }, () => []);
  for (const group of groups.sort((a, b) => b.length - a.length)) {
    folds.reduce((a, b) => (a.length <= b.length ? a : b)).push(...group);
  }
  return folds;
}
const ids = (sites) => sites.map((t) => t.site_id);
export function evaluateFolds(sites, tests, radius) {
  const predictions = { mean: [], idw: [] };
  const folds = tests.map((test, index) => {
    const held = new Set(test);
    const train = [],
      excluded = [];
    for (const t of sites) {
      if (held.has(t)) continue;
      if (radius > 0 && test.some((v) => distance(t, v) < radius)) excluded.push(t);
      else train.push(t);
    }
    if (!train.length) throw new RangeError('Buffer leaves an empty training fold.');
    const avg = mean(train.map((t) => t.yield_ls));
    let nearest = Infinity;
    for (const v of test) {
      const near = Math.min(...train.map((t) => distance(t, v)));
      nearest = Math.min(nearest, near);
      for (const model of ['mean', 'idw'])
        predictions[model].push({
          site_id: v.site_id,
          fold: index + 1,
          near,
          observed_ls: v.yield_ls,
          predicted_ls: model === 'idw' ? idw(train, v) : avg,
        });
    }
    return {
      fold: index + 1,
      train: ids(train),
      excluded: ids(excluded),
      test: ids(test),
      nearest_train_km: nearest / 1000,
    };
  });
  const metrics = {};
  for (const [m, rows] of Object.entries(predictions))
    metrics[m] = score(
      rows.map((t) => t.observed_ls),
      rows.map((t) => t.predicted_ls),
    );
  return { folds, metrics, predictions };
}

export function crossValidate(sites) {
  if (sites.length < 2) return { splits: {} };
  const xs = sites.map((t) => t.easting_m),
    ys = sites.map((t) => t.northing_m);
  const xmin = Math.min(...xs),
    ymin = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - xmin, Math.max(...ys) - ymin);
  if (span < 1e-6) throw Error('Check x and y. Use distinct projected coordinates in metres.');
  const width = span / 4,
    blocks = new Map();
  for (const site of sites) {
    const key = [site.easting_m - xmin, site.northing_m - ymin]
      .map((x) => Math.floor(x / width))
      .join();
    if (!blocks.has(key)) blocks.set(key, []);
    blocks.get(key).push(site);
  }
  const k = Math.min(5, blocks.size);
  const spatial = partition([...blocks.values()], k);
  const random = partition(
    sites.map((t) => [t]),
    k,
  );
  // A very clustered survey can lose its entire training partition.
  // In that case cap the common radius at the last eligible neighbour.
  let buffer = width / 3;
  for (const test of spatial) {
    const held = new Set(test);
    let maximumGap = 0;
    for (const site of sites) {
      if (held.has(site)) continue;
      maximumGap = Math.max(maximumGap, Math.min(...test.map((t) => distance(site, t))));
      if (maximumGap >= buffer) break;
    }
    buffer = Math.min(buffer, maximumGap);
  }
  const splits = {};
  for (const [name, tests] of Object.entries({ random, block: spatial, buffered: spatial })) {
    splits[name] = {
      ...evaluateFolds(sites, tests, name === 'buffered' ? buffer : 0),
      width_km: name === 'random' ? 0 : width / 1000,
      buffer_km: name === 'buffered' ? buffer / 1000 : 0,
    };
  }
  return { splits, xmin, ymin, span };
}

export function survey(scenario, input) {
  const dataset =
    scenario === 'local'
      ? parseBoreholes(input)
      : scenario === 'malawi'
        ? malawiSurvey(input)
        : benchmark(scenario);
  return { ...dataset, ...crossValidate(dataset.sites), label: scenarios[scenario] };
}

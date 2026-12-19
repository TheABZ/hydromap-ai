/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, data, near } from './helpers.mjs';
import { parseSounding, factor, geometry } from '../../docs/js/resistivity/arrays.mjs';
import { response, threeLayer } from '../../docs/js/resistivity/forward.mjs';
import { invert } from '../../docs/js/resistivity.mjs';
import { survey } from '../../docs/js/validation/cv.mjs';
import { sensitivity } from '../../docs/js/validation/sensitivity.mjs';
const example = (name) => read('docs/examples/' + name + '-synthetic.csv').toString();
const array = 'schlumberger';
const rows = parseSounding(example(array), array);
const a = rows.map((r) => r.spacing_m),
  y = rows.map((r) => r.observed_ohmm);
const { ratios, sigma } = geometry(rows, { ratio: 0.1 });
const fit = (weights, geometry = ratios) => invert(a, y, undefined, array, geometry, weights);

test('Repeated AB/2 readings keep their MN/2 and uncertainty when sorted', () => {
  const readings = parseSounding(
    'rho_a,spacing,sigma_log,mn2\n90,10,.02,2\n110,1,.1,.001\n91,10,.03,1\n100,20,.15,1\n200,40,.01,2',
    array,
  );
  assert.deepEqual(
    readings.map((r) => r.observed_ohmm),
    [110, 90, 91, 100, 200],
  );
  assert.deepEqual(geometry(readings, {}), {
    ratios: [0.001, 0.2, 0.1, 0.05, 0.05],
    sigma: [0.1, 0.02, 0.03, 0.15, 0.01],
  });
  for (const r of readings)
    near(
      factor(r.spacing_m, array, r.ratio),
      (Math.PI * (r.spacing_m ** 2 - r.mn2_m ** 2)) / (2 * r.mn2_m),
      1e-9,
    );
});
test('Reject ambiguous, partial, out-of-range or wrong-array columns', () => {
  const csv = example(array);
  assert.throws(() => parseSounding(csv), /Schlumberger/);
  assert.throws(() => parseSounding(csv.slice(csv.indexOf('\n')), array), /header/);
  for (const value of [
    ',0.025',
    '0.2,',
    '0.21,0.01',
    '0.0001,0.02',
    '0.2,0',
    '0.2,2.1',
    '0.2,1e-7',
  ])
    assert.throws(
      () => parseSounding(csv.replace('0.2,0.025', value), array),
      /mn2|sigma_log|MN\/AB/,
    );
  assert.throws(() => fit(sigma, [0.1]), /geometry/);
  for (const w of [[], [NaN, ...sigma.slice(1)], [0, ...sigma.slice(1)]])
    assert.throws(() => fit(w), /deviation/);
});
test('Weighted and unweighted Schlumberger fits agree with independent SciPy estimates', () => {
  // scipy.optimize.least_squares in physical units with a direct 400-image sum (METHODS.md).
  const weighted = fit(sigma),
    plain = fit(null);
  assert.ok(weighted.converged && plain.converged);
  [90.34514644, 653.29197512, 12.03090429].forEach((v, i) => near(weighted.params[i], v, 1e-5));
  [89.96740443, 620.07282062, 10.93836112].forEach((v, i) => near(plain.params[i], v, 1e-4));
  near(weighted.normalizedRms, 0.776837535, 1e-8);
  near(weighted.rms, 0.058731672, 1e-8);
  assert.equal(plain.normalizedRms, null);
  assert.ok(plain.rms < weighted.rms);
});
test('Common σ preserves the solution, scaling every σ changes only the standardized RMS', () => {
  const plain = fit(null),
    uniform = fit(a.map(() => 0.025)),
    scaled = fit(sigma.map((s) => 2 * s)),
    weighted = fit(sigma);
  plain.params.forEach((v, i) => near(uniform.params[i], v, 1e-6));
  near(uniform.normalizedRms, plain.rms / 0.025, 1e-7);
  weighted.params.forEach((v, i) => near(scaled.params[i], v, 1e-6));
  near(scaled.normalizedRms, weighted.normalizedRms / 2);
});
test('Wenner accepts uncertainty alone, and three-layer calculations use measured half-spacings', () => {
  const wenner = parseSounding(example('wenner'));
  const w = geometry(wenner, { ratio: 0.1 });
  assert.equal(w.ratios, 0.1);
  assert.equal(w.sigma[5], 0.15);
  const result = invert(
    wenner.map((r) => r.spacing_m),
    wenner.map((r) => r.observed_ohmm),
    undefined,
    'wenner',
    w.ratios,
    w.sigma,
  );
  near(result.params[2], 12.10292, 0.0001);
  const s = { earth: 'three', r1: 300, r2: 40, r3: 800, h: 10, h2: 14, array, ratio: 0.1 };
  for (const ratio of [0.001, 0.2])
    near(response(12, s, [], ratio), threeLayer(12, 300, 40, 800, 10, 14, array, ratio));
});
test('Ondo sensitivity is deterministic across site order with fixed support and four offsets', () => {
  const sites = data('sites.json');
  const check = sensitivity(sites, 15000, 2000);
  assert.deepEqual(sensitivity([...sites].reverse(), 15000, 2000), check);
  assert.equal(check.k, 5);
  const { results } = check;
  assert.deepEqual(
    results.map((r) => [r.dx, r.dy]),
    [
      [0, 0],
      [0.5, 0],
      [0, 0.5],
      [0.5, 0.5],
    ],
  );
  assert.deepEqual(
    results.map((r) => r.metrics.idw.rmse_ls < r.metrics.mean.rmse_ls),
    [false, true, false, true],
  );
  results.forEach((r, i) => {
    assert.ok(r.metrics.idw.r2 < 0);
    near(r.metrics.idw.rmse_ls, [0.91487783, 0.85895993, 0.90699314, 0.86424841][i], 1e-7);
    assert.equal(r.errors.length, 36);
    assert.equal(new Set(r.errors.map((t) => t.site_id)).size, 36);
    assert.ok(r.nearest >= 2000);
  });
});
test('Reconstruct every fold, buffer, training mean and nearest distance from the sample survey', () => {
  const { records, sites } = survey('local', example('boreholes'));
  assert.equal(records.length, 13);
  assert.equal(sites.length, 12);
  assert.equal(records.filter((r) => r.flags.length).length, 1);
  const lookup = (id) => sites.find((s) => s.site_id === id);
  const gap = (p, q) => Math.hypot(p.easting_m - q.easting_m, p.northing_m - q.northing_m);
  const { results, xMin, yMin } = sensitivity(sites, 250, 150);
  let excluded = 0;
  for (const { errors, dx, dy } of results) {
    const cell = (s) =>
      [
        Math.floor((s.easting_m - xMin) / 250 - dx),
        Math.floor((s.northing_m - yMin) / 250 - dy),
      ].join(',');
    for (const t of errors) {
      const site = lookup(t.site_id);
      const test = errors.filter((r) => r.fold === t.fold).map((r) => lookup(r.site_id));
      const others = sites.filter((s) => !test.includes(s));
      assert.ok(others.every((s) => cell(s) !== cell(site)));
      const train = others.filter((s) => test.every((v) => gap(v, s) >= 150));
      assert.equal(t.training, train.length);
      assert.equal(t.excluded, others.length - train.length);
      excluded += t.excluded;
      near(t.mean, train.reduce((sum, s) => sum + s.yield_ls, 0) / train.length);
      near(t.near, Math.min(...train.map((s) => gap(s, site))));
    }
  }
  assert.ok(excluded > 0);
});
test('Buffer threshold is inclusive for training, empty folds stay unavailable and constant R² stays undefined', () => {
  const { sites } = survey('local', '0,0,2\n100,0,2');
  const { results } = sensitivity(sites, 50, 100);
  for (const r of results) {
    assert.equal(r.metrics.idw.r2, null);
    assert.equal(r.metrics.idw.rmse_ls, 0);
    assert.equal(r.nearest, 100);
  }
  for (const r of sensitivity(sites, 50, 101).results) {
    assert.match(r.reason, /empty training/);
    assert.equal(r.metrics, undefined);
  }
  for (const args of [
    [NaN, 0],
    [0, 0],
    [200, 0],
    [50, -1],
    [50, Infinity],
  ])
    assert.throws(() => sensitivity(sites, ...args));
});

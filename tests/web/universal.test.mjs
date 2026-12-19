/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, near } from './helpers.mjs';
import { parseBoreholes } from '../../docs/js/observations/boreholes.mjs';
import { survey } from '../../docs/js/validation/cv.mjs';
import { distance, mean, idw, score } from '../../docs/js/science.mjs';
import { parseSounding, curveType, factor } from '../../docs/js/resistivity/arrays.mjs';
import { threeLayer } from '../../docs/js/resistivity/forward.mjs';
import { forward, invert } from '../../docs/js/resistivity.mjs';
import { flow } from '../../docs/js/flow.mjs';
import { restore, share } from '../../docs/js/state.mjs';

const boreholes = `\ufeffy, x, discharge,drawdown,elevation,geology,total_depth,screen_length
100,-20,1,2,-10,"Sand, fine",12,13
100,-20,3,,10,"Clay ""A""",15,10
100,4,0,,,,,
100,6,4,,,,,
150,30,5,,,,,
110,55,6,,,,,
100,80,7,,,,,`;
test('CSV with reordered columns, quotes, exact duplicates, missing values, capacity and flags', () => {
  const { sites, records } = parseBoreholes(boreholes);
  assert.equal(records.length, 7);
  assert.equal(sites.length, 6);
  assert.deepEqual(sites[0].records, [1, 2]);
  assert.equal(records[0].geology, 'Sand, fine');
  assert.equal(records[1].geology, 'Clay "A"');
  assert.equal(sites[0].geology, 'MIXED');
  assert.equal(sites[0].elevation_m, 0);
  near(sites[0].yield_ls, 2);
  near(records[0].capacity, 43.2);
  assert.equal(records[1].capacity, null);
  assert.match(records[0].flags[0], /depth/);
  assert.equal(records[1].flags.length, 0);
});
test('bad headers, ragged rows, nonphysical readings and unbounded inputs are rejected', () => {
  for (const text of [
    '',
    'x,y,discharge',
    'x,y,q\n1,2,3',
    'x,y,y,discharge\n1,2,3,4',
    '1,2,3\n2,3',
    '1,,3',
    '1,NaN,3',
    '1,2,Infinity',
    '0,0,-1',
    '1,2,3,0',
    '0x11,2,3',
    '1,2,3,1,2,"bad',
    '1,2,3\n'.repeat(1001),
    'x'.repeat(524289),
  ])
    assert.throws(() => parseBoreholes(text));
});
test('tiny and constant surveys remain inspectable', () => {
  assert.deepEqual(survey('local', '0,0,3\n0,0,1').splits, {});
  const { splits } = survey('local', '0,0,0\n2,0,0');
  for (const s of Object.values(splits)) {
    assert.equal(s.metrics.idw.r2, null);
    assert.equal(s.folds.length, 2);
    assert.equal(s.metrics.mean.rmse_ls, 0);
  }
});
for (const name of ['local', 'alluvial', 'ridge'])
  test(
    name + ' CV holds out complete blocks and computes both baselines from training only',
    () => {
      const { sites, splits, xmin, ymin } = survey(name, boreholes);
      assert.deepEqual(Object.keys(splits), ['random', 'block', 'buffered']);
      const excluded = splits.buffered.folds.flatMap((f) => f.excluded);
      assert.ok(excluded.length);
      for (const split of Object.values(splits)) {
        assert.deepEqual(
          split.folds.flatMap((f) => f.test).sort(),
          sites.map((t) => t.site_id).sort(),
        );
        const cell = (t) =>
          [t.easting_m - xmin, t.northing_m - ymin]
            .map((v) => Math.floor(v / (split.width_km * 1000)))
            .join();
        for (const f of split.folds) {
          const train = sites.filter((t) => f.train.includes(t.site_id));
          const test = sites.filter((t) => f.test.includes(t.site_id));
          assert.equal(train.length + test.length + f.excluded.length, sites.length);
          for (const v of test) {
            assert.ok(train.every((t) => distance(v, t) >= split.buffer_km * 1000));
            if (split.width_km) assert.ok(train.every((t) => cell(t) !== cell(v)));
            const get = (m) =>
              split.predictions[m].find((p) => p.site_id === v.site_id && p.fold === f.fold)
                .predicted_ls;
            near(get('mean'), mean(train.map((t) => t.yield_ls)));
            near(get('idw'), idw(train, v));
          }
        }
        for (const [m, p] of Object.entries(split.predictions))
          assert.deepEqual(
            split.metrics[m],
            score(
              p.map((v) => v.observed_ls),
              p.map((v) => v.predicted_ls),
            ),
          );
      }
    },
  );
test('soundings accept headerless and reordered rows, sort spacings and enforce inversion limits', () => {
  assert.deepEqual(parseSounding('rho_a,spacing\n30,3\n10,1\n50,5\n20,2')[0], {
    spacing_m: 1,
    observed_ohmm: 10,
  });
  assert.equal(parseSounding('1,100\n2,110\n4,130\n8,200').length, 4);
  for (const s of ['1,10\n2,11\n3,12\n3,13', '1,0', '1,NaN', '-1,2', '1,1\n'.repeat(101)])
    assert.throws(() => parseSounding(s));
});
test('finite Schlumberger geometry, synthetic data and two-layer recovery', () => {
  near(factor(10, 'wenner'), 20 * Math.PI);
  near(factor(10, 'schlumberger', 0.1), (Math.PI * 99) / 2);
  assert.throws(() => factor(10, 'schlumberger', 0));
  const a = [0.5, 1, 2, 5, 10, 20, 40, 80, 160, 320];
  const y = a.map((v) => forward(v, 90, 650, 12, 50000, 'schlumberger', 0.05));
  const fit = invert(a, y, [150, 500, 10], 'schlumberger', 0.05);
  assert.ok(fit.converged);
  fit.params.forEach((p, i) => near(p, [90, 650, 12][i], 1e-4));
});
test('three-layer ordering includes degenerate interfaces', () => {
  assert.deepEqual(
    [
      [2, 1, 3],
      [1, 3, 2],
      [1, 2, 3],
      [3, 2, 1],
      [2, 2, 1],
    ].map((v) => curveType(...v)),
    ['H', 'K', 'A', 'Q', 'Merged'],
  );
  assert.throws(() => curveType(0, 1, 2));
});
test('three-layer J0 filter matches independent SciPy quadrature for distinct layers', () => {
  // quad of (T(lambda)-150) times the J0 difference over [0,2] / m.
  for (const [a, w, s] of [
    [2, 150.48641989944, 150.163975700875],
    [10, 181.99917395142, 164.97706599877],
    [50, 256.89576026447, 274.94903537973],
    [150, 113.53702607875, 146.90401429056],
  ]) {
    near(threeLayer(a, 150, 500, 80, 10, 25), w, 1e-7);
    near(threeLayer(a, 150, 500, 80, 10, 25, 'schlumberger'), s, 1e-7);
  }
});
test('merged layers reduce to the adaptive image series for both arrays', () => {
  for (const array of ['wenner', 'schlumberger'])
    for (const a of [1, 10, 150]) {
      near(
        threeLayer(a, 5000, 10, 10, 0.1, 5, array),
        forward(a, 5000, 10, 0.1, 50000, array),
        1e-7,
      );
      near(threeLayer(a, 90, 90, 650, 4, 8, array), forward(a, 90, 650, 12, 50000, array), 1e-7);
    }
});
const uniform = Array(3200).fill(10);
test('depth-integrated Darcy components preserve uniform gradients and reversal, including edge cells', () => {
  for (const head of [0, 10, 20]) {
    const { qx, qy } = flow(uniform, head, 10);
    qx.forEach((v) => near(v, (head - 10) * 0.05));
    qy.forEach((v) => near(v, 0));
  }
});
test('interior pumping and injection conserve mass, reverse drawdown and flux', () => {
  for (const T of [uniform, data('flow.csv').map((t) => t.T_m2_day)]) {
    for (const rate of [-60, 60]) {
      const { cell, drawdown, west, east, maxResidual, qx, qy } = flow(T, 10, 10, {
        x: 101,
        y: 51,
        rate,
      });
      assert.equal(cell, 1640);
      near(west - east, rate, 1e-8);
      assert.ok(maxResidual < 1e-8 && drawdown[cell] * rate > 0);
      assert.ok(qx[cell - 1] * rate > 0 && qx[cell + 1] * rate < 0);
      assert.ok(qy[cell - 80] * rate > 0 && qy[cell + 80] * rate < 0);
    }
  }
});
test('well bounds, zero pumping, and exact uniform boundary partition', () => {
  for (const w of [
    { x: 200, y: 3, rate: 5 },
    { x: 1, y: 0, rate: 5 },
    { x: 10, y: 2, rate: NaN },
  ])
    assert.throws(() => flow(uniform, 20, 10, w));
  const r = flow(uniform, 10, 10, { x: 25, y: 70, rate: 100 });
  near(r.east, (-100 * 26.25) / 200, 1e-8);
  near(flow(uniform, 20, 10, { x: 100, y: 50, rate: 0 }).east, 50);
});
test('shareable synthetic and physics settings round trip safely', () => {
  const url =
    'https://theabz.github.io/hydromap-ai/?scenario=ridge&site=18&scheme=buffered&array=schlumberger&ratio=0.15&earth=three&well=on&rate=-120&vectors=on#flow';
  const s = restore(url);
  assert.equal(s.site, 18);
  assert.deepEqual(restore(share(url, s)), s);
});

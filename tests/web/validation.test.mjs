/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, near } from './helpers.mjs';
import { read } from './helpers.mjs';
import { score, idw, mean, distance } from '../../docs/js/science.mjs';
const s = data('sites.json'),
  splits = data('splits.json'),
  pred = data('predictions.csv');
test('720 unique held-out predictions', () => {
  assert.equal(pred.length, 720);
  assert.equal(new Set(pred.map((t) => [t.site_id, t.model, t.scheme].join('/'))).size, 720);
});
const reference = JSON.parse(read('examples/observed_metrics.json')).validation;
for (const [name, split] of Object.entries(splits)) {
  test(name + ' membership and separation', () => {
    const held = [];
    for (const f of split.folds) {
      const all = [...f.train, ...f.test, ...f.excluded];
      assert.deepEqual(all.sort(), s.map((t) => t.site_id).sort());
      held.push(...f.test);
      const testSet = s.filter((t) => f.test.includes(t.site_id));
      const nearest = (t) => Math.min(...testSet.map((z) => distance(t, z)));
      const train = s.filter((t) => f.train.includes(t.site_id));
      const width = split.width_km * 1000;
      const group = (t) => [t.easting_m, t.northing_m].map((n) => Math.floor(n / width)).join(':');
      if (width) assert.ok(train.every((t) => !testSet.some((z) => group(z) === group(t))));
      near(Math.min(...train.map(nearest)) / 1000, f.nearest_train_km);
      assert.ok(f.nearest_train_km >= split.buffer_km);
      assert.ok(
        s
          .filter((t) => f.excluded.includes(t.site_id))
          .every((t) => nearest(t) < split.buffer_km * 1000),
      );
      for (const z of testSet) {
        const rows = pred.filter(
          (t) => t.scheme === name && t.fold === f.fold && t.site_id === z.site_id,
        );
        assert.equal(rows.length, 4);
        near(rows.find((t) => t.model === 'idw').predicted_ls, idw(train, z));
        near(rows.find((t) => t.model === 'mean').predicted_ls, mean(train.map((t) => t.yield_ls)));
        for (const r of rows) near(r.observed_ls, z.yield_ls);
      }
    }
    assert.deepEqual(held.sort(), s.map((t) => t.site_id).sort());
  });
  test(name + ' pooled metrics match Python', () => {
    for (const [model, m] of Object.entries(reference[name].metrics)) {
      const rows = pred.filter((t) => t.scheme === name && t.model === model);
      const js = score(
        rows.map((t) => t.observed_ls),
        rows.map((t) => t.predicted_ls),
      );
      for (const key in m) {
        near(js[key], m[key]);
        near(js[key], split.metrics[model][key]);
      }
    }
  });
}
test('invalid inputs, exact IDW and undefined R²', () => {
  assert.throws(() => score([1], [2, 3]));
  assert.throws(() => idw([], s[0]));
  near(idw(s, s[2]), s[2].yield_ls);
  assert.equal(score([1, 1], [1, 2]).r2, null);
});

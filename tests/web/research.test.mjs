/** @author Gabriel Chiazor Unomah · THEABZBRAND */
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, near } from './helpers.mjs';
import { survey } from '../../docs/js/validation/cv.mjs';
import { siteMap } from '../../docs/js/validation/map.mjs';
import { flow } from '../../docs/js/flow.mjs';
import { radialCheck, thiem } from '../../docs/js/flow/flux.mjs';
import { references } from '../../docs/js/references.mjs';
import { tabs, restore, share } from '../../docs/js/state.mjs';

const archive = data('malawi.json');
const sample = survey('malawi', archive);
test('Malawi retains positive maximum step rates, rounded coordinates, flags and source row IDs', () => {
  assert.equal(archive.license, 'CC BY 4.0');
  assert.ok(archive.source.startsWith('https://raw.githubusercontent.com/openwashdata/'));
  const { records, sites } = sample;
  assert.equal(records.length, 100);
  assert.equal(new Set(records.map((t) => t.sourceRow)).size, 100);
  assert.equal(sites.length, 95);
  assert.equal(records.filter((t) => t.stabilised === 'No').length, 1);
  assert.equal(records.filter((t) => t.flags.length).length, 6);
  assert.equal(records.filter((t) => t.passed === 'NA').length, 54);
  for (const t of records) {
    assert.ok(t.yield_ls > 0 && t.yield_ls === archive.records[t.id - 1].discharge);
    near(t.longitude * 100, Math.round(t.longitude * 100));
    near(t.latitude * 100, Math.round(t.latitude * 100));
    const deg = Math.PI / 180;
    near(t.easting_m, 6371000 * Math.cos(14 * deg) * (t.longitude - 34) * deg, 0.5);
    near(t.northing_m, 6371000 * (t.latitude + 14) * deg, 0.5);
  }
  for (const t of sites) {
    const same = records.filter(
      (r) => r.easting_m === t.easting_m && r.northing_m === t.northing_m,
    );
    near(t.yield_ls, same.reduce((a, r) => a + r.yield_ls, 0) / same.length);
  }
});
test('Malawi CV holds out whole locations and preserves buffered separation across all five folds', () => {
  const expected = { random: -0.18063582189, block: 0.01767211531, buffered: -0.04042556744 };
  for (const [name, split] of Object.entries(sample.splits)) {
    near(split.metrics.idw.r2, expected[name]);
    assert.equal(split.folds.length, 5);
    assert.equal(new Set(split.folds.flatMap((f) => f.test)).size, 95);
    for (const f of split.folds) {
      assert.ok(f.nearest_train_km >= split.buffer_km);
      assert.equal(new Set([...f.test, ...f.train, ...f.excluded]).size, 95);
      assert.equal(f.test.length + f.train.length + f.excluded.length, 95);
    }
    for (const rows of Object.values(split.predictions)) assert.equal(rows.length, 95);
  }
  const { map, radius } = siteMap(sample, [], sample.splits.buffered);
  assert.match(map.body, /Δx \(km\)/);
  near(radius, map.x(48.1845) - map.x(0));
  const url = 'https://theabz.github.io/hydromap-ai/?scenario=malawi&scheme=buffered#validation';
  const state = restore(url);
  assert.equal(state.scenario, 'malawi');
  assert.deepEqual(restore(share(url, state)), state);
});
test('Thiem two-radius difference scales with Q/T and switches sign for injection', () => {
  for (const q of [0, 50, -50]) {
    near(thiem(q, 10, 1, Math.E), q / (20 * Math.PI));
    near(thiem(q, 10, 3, 8), thiem(q * 2, 20, 7.5, 20));
  }
  for (const args of [
    [1, 0, 3, 8],
    [1, 1, 0, 8],
    [1, 1, 8, 8],
    [NaN, 1, 3, 8],
  ])
    assert.throws(() => thiem(...args), RangeError);
});
test('Central uniform flow approaches the radial reference and incomplete rings are suppressed', () => {
  const T = Array(3200).fill(10);
  for (const rate of [60, -60]) {
    const solution = flow(T, 20, 10, { x: 100, y: 50, rate });
    const c = radialCheck(solution, 10);
    near(c.analytic, (rate * Math.log(20 / 7.5)) / (20 * Math.PI));
    // The finite rectangle and discrete source differ from an infinite radial domain.
    near(c.model / c.analytic, 1, 0.02);
    for (const cell of [0, 1599, 3199, 1600])
      assert.equal(radialCheck({ ...solution, cell }, 10), null);
  }
});
test('All modules have attributed sources with escaped text and restricted external links', () => {
  for (const tab of tabs)
    assert.match(references(tab, data('references.json')), /<a href="https:\/\//);
  const guide = (url) =>
    references('flow', { sources: [{ modules: ['flow'], url, title: '<img>', note: '<script>' }] });
  for (const url of [
    'javascript:alert(1)',
    'http://github.com',
    'https://github.com.example.org',
    'https://x@github.com',
  ])
    assert.throws(() => guide(url));
  assert.doesNotMatch(guide('https://github.com'), /<img>|<script>/);
});

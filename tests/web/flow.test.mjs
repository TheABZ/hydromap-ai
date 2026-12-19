/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, near } from './helpers.mjs';
import { flow } from '../../docs/js/flow.mjs';
const cells = data('flow.csv'),
  uniform = cells.map(() => 10),
  ref = data('physics.json');
test('analytical uniform flux and heads', () => {
  const r = flow(uniform);
  near(r.west, 50);
  near(r.east, 50);
  cells.forEach((t, i) => near(r.H[i], 20 - t.x_m / 20));
});
test('flow reversal and no gradient', () => {
  near(flow(uniform, 10, 20).east, -50);
  near(flow(uniform, 5, 5).east, 0);
});
test('heterogeneous field, conservation and flux match Python', () => {
  const r = flow(cells.map((t) => t.T_m2_day));
  near(r.west, ref.heterogeneous.inflow_m3_day, 1e-8);
  assert.ok(r.balance < 1e-8 && r.maxResidual < 1e-8);
  cells.forEach((t, i) => near(r.H[i], t.head_m, 1e-8));
});
test('invalid domain', () => {
  assert.throws(() => flow([10]));
  assert.throws(() => flow(uniform, NaN));
  assert.throws(() => flow(uniform.map(() => -1)));
});

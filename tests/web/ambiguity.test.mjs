/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, near } from './helpers.mjs';
import { field, fields } from '../../docs/js/science.mjs';
test('all six analytical grids match reference samples', () => {
  for (const t of data('physics.json').field_samples)
    for (const k of Object.keys(fields)) near(field(t.i, t.j)[k], t[k]);
});
test('grid and physically bounded fractions', () => {
  for (let i = 0; i < 4900; i++) {
    const t = field(i % 70, Math.floor(i / 70));
    assert.ok(t.saturation <= 0.95 && t.saturation >= 0.08 && t.transmissivity_proxy > 0);
  }
  assert.throws(() => field(-1, 10));
});

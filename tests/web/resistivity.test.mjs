/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, near } from './helpers.mjs';
import { forward, invert, wenner, layers } from '../../docs/js/resistivity.mjs';
const sound = data('sounding.csv'),
  a = sound.map((t) => t.spacing_m),
  ref = data('physics.json');
test('both contrast signs and limits', () => {
  near(forward(150, 5000, 10, 0.1), 10.0000077777, 1e-7);
  near(forward(150, 10, 5000, 0.1), 4421.014119994, 1e-7);
  for (const b of [50, 400]) {
    near(forward(1e200, 100, b, 1), b, 1e-8);
    near(forward(0.00001, 100, b, 1), 100);
  }
  near(forward(1, 100, 100, 1), 100);
  near(wenner(10, 2), 40 * Math.PI);
  assert.deepEqual(layers(5, 100), [0.05, 500]);
});
test('forward parity and noiseless inversion', () => {
  for (const t of sound) near(forward(t.spacing_m, ...ref.truth), t.true_ohmm, 1e-8);
  const fit = invert(
    a,
    sound.map((t) => t.true_ohmm),
  );
  assert.ok(fit.converged && fit.rms < 1e-6);
  fit.params.forEach((v, i) => near(v, ref.truth[i], 1e-4));
});
test('noisy fit and diagnostic flags', () => {
  const fit = invert(
    a,
    sound.map((t) => t.observed_ohmm),
  );
  assert.ok(fit.converged);
  near(fit.rms, ref.rms);
  assert.ok(
    invert(
      a,
      a.map(() => 100),
      [100, 100, 1],
    ).warnings.length,
  );
  assert.ok(
    invert(
      a,
      a.map(() => 10),
      [10, 10, 1],
    ).hits[0],
  );
});
test('invalid or unconverged data rejected', () => {
  assert.throws(() => forward(150, 5000, 10, 0.1, 300));
  assert.throws(() => forward(0, 1, 2, 3));
  assert.throws(() => invert([1, 1, 1, 1], [2, 2, 2, 2]));
  assert.throws(() => forward(1, 2, 3, 4, 1.1));
});

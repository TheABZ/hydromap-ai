/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { parse } from '../../docs/js/data.mjs';
export function read(file) {
  return readFileSync(new URL('../../' + file, import.meta.url));
}
export function data(name) {
  const raw = read('docs/data/' + name).toString();
  return name.endsWith('.csv') ? parse(raw) : JSON.parse(raw);
}
export function near(a, b, tol = 1e-10) {
  assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tol, a + ' vs ' + b);
}

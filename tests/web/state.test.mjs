/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { restore, share } from '../../docs/js/state.mjs';
const url = 'https://theabz.github.io/hydromap-ai/';
test('bounded state and allowlisted route', () => {
  const s = restore(url + '?theme=other&fold=1.5&i=80&h=NaN&site=18&url=ab#other');
  assert.equal(s.tab, 'validation');
  assert.equal(s.theme, 'light');
  assert.equal(s.site, 8);
  assert.equal(s.i, 50);
  assert.equal(s.h, 10);
  assert.ok(!share(url, s).includes('url='));
});
test('deep link round trip', () => {
  const s = restore(url + '?left=0&grid=heterogeneous&theme=dark&guides=show#flow');
  assert.deepEqual(restore(share(url, s)), s);
  assert.equal(s.left, 0);
});

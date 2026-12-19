/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, near } from './helpers.mjs';
import { read } from './helpers.mjs';
import { createHash } from 'node:crypto';
import { parse } from '../../docs/js/data.mjs';
import { capacity } from '../../docs/js/science.mjs';
test('source identity and complete membership', () => {
  const raw = data('records.json'),
    sites = data('sites.json');
  assert.equal(raw.length, 37);
  assert.equal(sites.length, 36);
  assert.deepEqual(
    raw.filter((t) => t.flags.length).map((t) => t.id),
    [4, 5, 28],
  );
  assert.deepEqual(
    sites.flatMap((t) => t.records).sort((a, b) => a - b),
    raw.map((t) => t.id),
  );
  const m = sites.find((t) => t.site_id === 'S8');
  assert.equal(m.geology, 'MIXED');
  near(m.yield_ls, 1.255);
});
test('fixture provenance hashes', () => {
  for (const [name, hash] of Object.entries(data('manifest.json').sha256)) {
    const path =
      name === 'ondo_table1.csv'
        ? 'data/'
        : name === 'export_workbench.py'
          ? 'scripts/'
          : name.endsWith('.py')
            ? ''
            : 'docs/data/';
    assert.equal(
      createHash('sha256')
        .update(read(path + name))
        .digest('hex'),
      hash,
      name,
    );
  }
});
test('capacity and invalid values', () => {
  near(capacity(1, 2), 43.2);
  assert.throws(() => capacity(-1, 2));
  assert.throws(() => capacity(2, 0));
  assert.throws(() => parse('a,b\n1,NaN'));
});

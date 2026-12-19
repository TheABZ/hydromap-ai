/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { csv, publication, author } from '../../docs/js/exports.mjs';
test('quote and protect text without converting negative values', () => {
  assert.equal(csv([['=A', 'a,"b"', -5]]), `"'=A","a,""b""",-5`);
  assert.throws(() => csv([[NaN]]));
});
test('standalone SVG escapes title and attribution', () => {
  const source = publication('<bad>', 'a & b', '', 400, 200);
  assert.ok(
    !source.includes('<bad>') &&
      source.includes('&lt;bad&gt;') &&
      source.includes('a &amp; b') &&
      source.includes(author),
  );
});

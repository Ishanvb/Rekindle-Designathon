import test from 'node:test';
import assert from 'node:assert/strict';
import { parseByteRange } from '../scripts/http-range.mjs';

test('byte ranges cover bounded, open-ended, suffix, and single-byte requests', () => {
  assert.deepEqual(parseByteRange('bytes=2-5', 10), { start: 2, end: 5 });
  assert.deepEqual(parseByteRange('bytes=4-', 10), { start: 4, end: 9 });
  assert.deepEqual(parseByteRange('bytes=-3', 10), { start: 7, end: 9 });
  assert.deepEqual(parseByteRange('bytes=0-0', 10), { start: 0, end: 0 });
  assert.deepEqual(parseByteRange('bytes=9-', 10), { start: 9, end: 9 });
});

test('large endpoints clamp safely without integer conversion overflow', () => {
  assert.deepEqual(parseByteRange('bytes=3-9999999999999999999999999999', 10), { start: 3, end: 9 });
  assert.deepEqual(parseByteRange('bytes=-9999999999999999999999999999', 10), { start: 0, end: 9 });
  assert.deepEqual(parseByteRange('bytes=9999999999999999999999999999-', 10), { unsatisfiable: true });
});

test('empty resources, reversed ranges, invalid bytes, and zero suffixes are unsatisfiable', () => {
  for (const header of ['bytes=10-', 'bytes=8-4', 'bytes=-0', 'bytes=-', 'bytes=wat', 'bytes=0-1.5']) {
    assert.deepEqual(parseByteRange(header, 10), { unsatisfiable: true }, header);
  }
  assert.deepEqual(parseByteRange('bytes=0-', 0), { unsatisfiable: true });
  assert.throws(() => parseByteRange('bytes=0-', -1), RangeError);
});

test('absent, unsupported, and multipart range requests use the complete representation', () => {
  for (const header of [undefined, '', 'items=0-1', 'bytes=0-1,4-5']) assert.equal(parseByteRange(header, 10), null);
});

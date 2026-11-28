import test from 'node:test';
import assert from 'node:assert/strict';
import { shiftDay, formatDate, isCalendarDate, clampDate, escapeHTML } from '../src/model.js';

test('daily navigation preserves calendar dates across leap days, years and DST boundaries', () => {
  assert.equal(shiftDay('2024-03-01', -1), '2024-02-29');
  assert.equal(shiftDay('2026-01-01', -1), '2025-12-31');
  assert.equal(shiftDay('2026-03-08', 1), '2026-03-09');
  assert.equal(shiftDay('2026-11-01', -1), '2026-10-31');
  assert.equal(shiftDay('2026-11-28', -365), '2025-11-28');
  assert.match(formatDate('2026-11-28'), /November 28, 2026/);
});

test('invalid and normalized-overflow dates are rejected; calendar bounds clamp', () => {
  for (const value of ['2026-02-29', '2026-02-31', '2026-13-01', 'invalid', '2026-1-1', null]) assert.equal(isCalendarDate(value), false);
  assert.equal(isCalendarDate('2024-02-29'), true);
  assert.equal(clampDate('1899-12-31'), '1900-01-01');
  assert.equal(clampDate('2101-01-01'), '2100-12-31');
  assert.throws(() => shiftDay('2026-02-31', 1), TypeError);
});

test('user text is escaped before being used in HTML or attribute content', () => {
  assert.equal(escapeHTML('<script>"x" & \'y\'</script>'), '&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;');
});

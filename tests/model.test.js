import test from 'node:test';
import assert from 'node:assert/strict';
import { fixtures, shiftDay, formatDate, visibleMemories, isCalendarDate, clampDate, loadNotes, saveNotes, STORAGE_KEY, escapeHTML } from '../src/model.js';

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

test('timeline filters one original day, preserves empty days, and restores all map dates', () => {
  assert.equal(visibleMemories(fixtures, 'personal').length, 6);
  assert.equal(visibleMemories(fixtures, 'personal', '2026-11-28').length, 2);
  assert.equal(visibleMemories(fixtures, 'personal', '2026-11-26').length, 0);
  assert.equal(visibleMemories(fixtures, 'roommates').length, 3);
  assert.equal(visibleMemories(fixtures, 'friend').length, 2);
  assert.deepEqual(visibleMemories(fixtures, 'unknown'), []);
});

test('persistence round-trip keeps experience date separate from upload time', () => {
  const values = new Map();
  const storage = { setItem: (key, value) => values.set(key, value), getItem: key => values.get(key) ?? null };
  const note = { id: 'local-test', type: 'note', title: 'Childhood', description: 'A summer afternoon.', experiencedOn: '2008-07-12', createdAt: '2026-11-28T20:00:00Z', x: 500, y: 650, rotation: 0, maps: ['personal'], creator: 'You', visibility: 'private' };
  assert.equal(saveNotes(storage, [note]), true);
  assert.deepEqual(loadNotes(storage), { notes: [note], error: false });
  values.set(STORAGE_KEY, JSON.stringify([note, { ...note, experiencedOn: '2026-02-31' }, { ...note, maps: ['unknown'] }]));
  assert.deepEqual(loadNotes(storage), { notes: [note], error: true });
});

test('corrupt or unavailable storage fails safely, with an explicit error', () => {
  assert.deepEqual(loadNotes({ getItem: () => '{broken' }), { notes: [], error: true });
  assert.deepEqual(loadNotes({ getItem: () => '{}' }), { notes: [], error: true });
  assert.deepEqual(loadNotes({ getItem() { throw Error('denied'); } }), { notes: [], error: true });
  assert.equal(saveNotes({ setItem() { throw Error('quota exceeded'); } }, []), false);
});

test('user text is escaped before being used in HTML or attribute content', () => {
  assert.equal(escapeHTML('<script>"x" & \'y\'</script>'), '&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { formatClockTime } from '../src/place/entry.js';
import { PLACE_ENTRIES } from '../src/place/fixtures.js';
import { PLACES } from '../src/places.js';

test('entry times read as original local clock times', () => {
  assert.equal(formatClockTime('13:35'), '1:35 PM');
  assert.equal(formatClockTime('00:05'), '12:05 AM');
  assert.equal(formatClockTime('12:00'), '12:00 PM');
});

test('place entries belong to shared places and keep calendar dates', () => {
  for (const [placeId, entries] of Object.entries(PLACE_ENTRIES)) {
    assert.ok(PLACES.some(place => place.id === placeId), placeId);
    for (const entry of entries) assert.match(entry.experiencedOn, /^\d{4}-\d{2}-\d{2}$/);
  }
});

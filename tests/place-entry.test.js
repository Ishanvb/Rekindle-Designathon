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

test('tapping the STC building finds the STC place; other buildings do not', async () => {
  const { placeForBuildings } = await import('../src/place/place.js');
  // Simplified STC outline (OpenStreetMap way 370204260 bounding box).
  const stc = { geometry: { type: 'Polygon', coordinates: [[[-80.5441, 43.47026], [-80.5429, 43.47026], [-80.5429, 43.47083], [-80.5441, 43.47083], [-80.5441, 43.47026]]] } };
  const elsewhere = { geometry: { type: 'Polygon', coordinates: [[[-80.52, 43.46], [-80.519, 43.46], [-80.519, 43.461], [-80.52, 43.461], [-80.52, 43.46]]] } };
  assert.equal(placeForBuildings([stc])?.id, 'stc-waterloo');
  assert.equal(placeForBuildings([elsewhere]), null);
  assert.equal(placeForBuildings([{ geometry: { type: 'MultiPolygon', coordinates: [stc.geometry.coordinates] } }])?.id, 'stc-waterloo');
});

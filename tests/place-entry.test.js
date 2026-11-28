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

test('every place with personal memories gets entries; STC keeps its fixtures', async () => {
  const { entriesForPlace, entryFromMemory } = await import('../src/place/entries.js');
  const memories = [
    { id: 'team-photo-kinton-ramen-waterloo', type: 'photo', placeId: 'kinton-ramen-waterloo', src: '/a.jpg', alt: 'A bowl of ramen', experienceDate: '2026-11-20', provenance: 'team', scope: 'personal' },
    { id: 'demo-note-ramen', type: 'note', placeId: 'kinton-ramen-waterloo', text: 'Cold walk, hot ramen.', title: 'The usual table', experienceDate: '2026-11-27', provenance: 'demo' },
    { id: 'friend-photo', type: 'photo', placeId: 'kinton-ramen-waterloo', scope: 'friends', experienceDate: '2026-11-01' },
  ];
  const ramen = entriesForPlace('kinton-ramen-waterloo', memories);
  assert.equal(ramen.length, 2);
  assert.deepEqual(ramen.map(entry => entry.title), ['A bowl of ramen', 'The usual table']);
  assert.equal(ramen[0].photo.src, '/a.jpg');
  assert.equal(ramen[1].demo, true);
  assert.equal(entriesForPlace('stc-waterloo', memories).length, 3);
  assert.equal(entriesForPlace('palm-green', memories).length, 0);
  assert.equal(entryFromMemory({ id: 'x', type: 'audio', experienceDate: 'not a date' }).experiencedOn, null);
});

test('voice line pitch detection follows a rising and falling voice', async () => {
  const { detectPitch, pitchToLevel } = await import('../src/place/voice.js');
  const rate = 44100;
  const tone = hz => Float32Array.from({ length: 2048 }, (_, i) => .4 * Math.sin(2 * Math.PI * hz * i / rate) + .15 * Math.sin(4 * Math.PI * hz * i / rate));
  for (const hz of [110, 220, 330]) assert.ok(Math.abs(detectPitch(tone(hz), rate) - hz) < hz * .02, `${hz} Hz`);
  assert.equal(detectPitch(new Float32Array(2048), rate), null, 'silence');
  assert.ok(pitchToLevel(110) < pitchToLevel(220) && pitchToLevel(220) < pitchToLevel(330), 'higher pitch draws higher');
});

test('voice memo memories carry their recording into the entry', async () => {
  const { entryFromMemory } = await import('../src/place/entries.js');
  const entry = entryFromMemory({ id: 'demo-audio-waterfront', type: 'audio', src: '/assets/demo/audio/waterfront.wav', duration: 5.06, transcript: 'By the water', experienceDate: '2026-08-13', provenance: 'demo' });
  assert.equal(entry.audio.src, '/assets/demo/audio/waterfront.wav');
  assert.equal(entry.annotation, 'By the water');
  assert.equal(entryFromMemory({ id: 'p', type: 'photo', src: '/p.jpg' }).audio, undefined);
});

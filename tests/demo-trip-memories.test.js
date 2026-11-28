import test from 'node:test';
import assert from 'node:assert/strict';
import { arrangeDemoMemories } from '../src/demo-trip-memories.js';
import { createDemoLocationHistory } from '../src/demo-location-history.js';
import { createDemoAnnotations } from '../src/demo-annotations.js';
import { demoPhotos, demoVideos } from '../src/demo-library.js';
import { distanceMeters } from '../src/location-model.js';

const day = timestamp => new Date(timestamp).toISOString().slice(0, 10);
const point = (id, longitude, latitude, extra = {}) => ({
  id, placeId: id, provenance: 'team', dateSource: 'upload-day', experienceDate: '2026-11-28',
  location: { longitude, latitude, placeName: id }, ...extra,
});
const sample = (date, longitude, latitude) => ({ timestamp: Date.parse(`${date}T12:00:00Z`), longitude, latitude, mode: 'stay' });

test('scenario dates match visits while preserving source dates, media and provenance', () => {
  const memories = [point('photo', 2, 41, { src: '/photo.jpg', dateSource: 'metadata', experienceDate: '2024-03-06' })];
  const original = JSON.stringify(memories);
  const history = { samples: [sample('2026-08-14', 2, 41), sample('2026-08-17', 2, 41)] };
  const result = arrangeDemoMemories(memories, history);
  assert.equal(result[0].experienceDate, '2026-08-14');
  assert.equal(result[0].dateSource, 'demo');
  assert.equal(result[0].sourceExperienceDate, '2024-03-06');
  assert.equal(result[0].sourceDateSource, 'metadata');
  assert.equal(result[0].provenance, 'team');
  assert.equal(result[0].src, '/photo.jpg');
  assert.equal(result[0].demoTimestamp, history.samples[0].timestamp);
  assert.equal(JSON.stringify(memories), original);
  assert.deepEqual(arrangeDemoMemories(result, history), result);
});

test('annotations retain a matching scenario day or move to the nearest actual visit', () => {
  const history = { samples: [sample('2026-08-14', 2, 41), sample('2026-08-17', 2, 41)] };
  const result = arrangeDemoMemories([
    point('note-a', 2, 41, { provenance: 'demo', dateSource: 'demo', experienceDate: '2026-08-17' }),
    point('note-b', 2, 41, { provenance: 'demo', dateSource: 'demo', experienceDate: '2026-08-15' }),
  ], history);
  assert.deepEqual(result.map(memory => memory.experienceDate), ['2026-08-17', '2026-08-14']);
});

test('Waterloo memory dates prefer today at STC and yesterday at Kinton', () => {
  const history = { endDate: '2026-11-28', samples: [
    sample('2026-11-27', -80, 43), sample('2026-11-27', -80.01, 43),
    sample('2026-11-28', -80, 43), sample('2026-11-28', -80.01, 43),
  ] };
  const result = arrangeDemoMemories([point('stc-waterloo', -80, 43), point('kinton-ramen-waterloo', -80.01, 43)], history);
  assert.deepEqual(result.map(memory => memory.experienceDate), ['2026-11-28', '2026-11-27']);
});

test('city-only media retain approximate location and unknown source date', () => {
  const memory = point('unconfirmed', -79.38, 43.65, { locationPrecision: 'city', experienceDate: undefined, dateSource: 'unknown' });
  const history = { samples: [sample('2026-08-12', -79.381, 43.65), sample('2026-08-14', 2, 41)] };
  const [result] = arrangeDemoMemories([memory], history);
  assert.equal(result.experienceDate, '2026-08-12');
  assert.deepEqual(result.location, memory.location);
  assert.equal(result.locationPrecision, 'city');
  assert.equal(result.sourceExperienceDate, null);
  assert.equal(result.sourceDateSource, 'unknown');
  assert.throws(() => arrangeDemoMemories([point('missing', 10, 10)], history), /No matching demo visit/);
});

test('all seeded memories align to the actual fictional itinerary without changing the gallery', () => {
  const team = [...demoPhotos, ...demoVideos].filter(memory => memory.provenance === 'team');
  const source = JSON.stringify(team);
  const history = createDemoLocationHistory({ today: '2026-11-28' });
  const result = arrangeDemoMemories([...team, ...createDemoAnnotations({ today: '2026-11-28' })], history);
  assert.equal(result.length, 22);
  for (const memory of result) {
    const visit = history.samples.find(sample => sample.timestamp === memory.demoTimestamp);
    assert.ok(visit, memory.id);
    assert.equal(memory.experienceDate, day(visit.timestamp));
    assert.equal(memory.dateSource, 'demo');
    if (memory.locationPrecision !== 'city') assert.ok(distanceMeters(memory.location, visit) < 1, memory.id);
  }
  assert.equal(JSON.stringify(team), source);
  assert.equal(result.find(memory => memory.id === 'team-photo-stc-waterloo').experienceDate, '2026-11-28');
  assert.equal(result.find(memory => memory.id === 'team-photo-kinton-ramen-waterloo').experienceDate, '2026-11-27');
});

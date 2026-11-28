import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoLocationHistory } from '../src/demo-location-history.js';
import { distanceMeters } from '../src/location-model.js';
import { shiftDay } from '../src/model.js';

test('all ground legs retain detailed cached roads, matching endpoints and plausible route speeds', () => {
  const { samples } = createDemoLocationHistory({ today: '2026-11-28' });
  let count = 0;
  for (let index = 1; index < samples.length; index++) {
    const arrival = samples[index], departure = samples[index - 1];
    if (!['walk', 'drive'].includes(arrival.mode)) continue;
    count++;
    assert.equal(arrival.routeSource, 'valhalla-openstreetmap');
    assert.ok(arrival.route.length > 3);
    assert.deepEqual(arrival.route[0], [departure.longitude, departure.latitude]);
    assert.deepEqual(arrival.route.at(-1), [arrival.longitude, arrival.latitude]);
    const kmh = arrival.routeDistanceMeters / ((arrival.timestamp - departure.timestamp) / 1000) * 3.6;
    assert.ok(kmh > 0 && kmh < (arrival.mode === 'walk' ? 8 : 140), `${arrival.placeName}: ${kmh}`);
    assert.ok(arrival.routeAccessMeters < 150, 'entry connectors remain short rather than replacing streets');
  }
  assert.ok(count > 400);
});

test('fictional history covers every calendar day, including days without memories', () => {
  const history = createDemoLocationHistory({ today: '2026-11-28' });
  assert.equal(history.startDate, '2026-08-12');
  assert.equal(history.endDate, '2026-11-28');
  const days = new Set(history.samples.map(sample => new Date(sample.timestamp).toISOString().slice(0, 10)));
  for (let day = history.startDate; day <= history.endDate; day = shiftDay(day, 1)) assert.ok(days.has(day), day);
  assert.equal(days.size, 109);
  assert.ok(history.samples.every(sample => sample.demo === true));
  assert.ok(history.samples.every(sample => ['stay', 'walk', 'drive', 'flight'].includes(sample.mode)));
  assert.equal(history.samples.at(-1).placeName, 'Science Teaching Complex');
  assert.equal(history.samples.at(-1).latitude, 43.4706);
  assert.ok(history.samples.at(-1).timestamp < Date.parse('2026-11-29T00:00:00Z'));
});

test('history is deterministic and contains no zero-time jumps or implausibly fast transfers', () => {
  const history = createDemoLocationHistory({ today: '2026-11-28' });
  assert.deepEqual(history, createDemoLocationHistory({ today: '2026-11-28' }));
  for (let index = 1; index < history.samples.length; index++) {
    const before = history.samples[index - 1];
    const after = history.samples[index];
    const hours = (after.timestamp - before.timestamp) / 3_600_000;
    assert.ok(hours > 0, after.placeName);
    const distanceKm = distanceMeters(before, after) / 1000;
    const speed = distanceKm / hours;
    assert.ok(Number.isFinite(speed));
    assert.ok(speed <= (after.mode === 'flight' ? 1300 : 120), `${after.placeName}: ${speed} km/h`);
    if (after.mode === 'walk') assert.ok(speed < 8, `${after.placeName}: ${speed} km/h walking`);
    if (after.mode === 'stay') assert.ok(distanceKm < .001);
  }
});

test('flights retain departure dwell and credible durations without invented intermediate stops', () => {
  const samples = createDemoLocationHistory({ today: '2026-11-28' }).samples;
  const flights = samples.flatMap((sample, index) => sample.mode === 'flight' ? [{ sample, before: samples[index - 1] }] : []);
  assert.equal(flights.length, 3);
  assert.deepEqual(flights.map(({ sample, before }) => (sample.timestamp - before.timestamp) / 3_600_000), [8, 9, 14]);
  assert.ok(flights.every(({ before }) => before.mode === 'stay'));
  assert.deepEqual(flights.map(({ sample }) => new Date(sample.timestamp).toISOString().slice(0, 10)), ['2026-08-14', '2026-09-20', '2026-10-04']);
});

test('early-year previews use the previous summer and invalid calendar input is rejected', () => {
  const history = createDemoLocationHistory({ today: '2027-01-02' });
  assert.equal(history.startDate, '2026-08-12');
  assert.equal(history.endDate, '2027-01-02');
  assert.equal(history.samples.at(-1).placeName, 'Science Teaching Complex');
  assert.throws(() => createDemoLocationHistory({ today: '2026-02-30' }), TypeError);
});

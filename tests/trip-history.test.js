import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { TRIP_MEDIA } from '../src/trip-media.js';
import { createTripHistory } from '../src/trip-history.js';
import { createHistoryModel } from '../src/location-history-model.js';
import { memoryPlaybackTimestamp } from '../src/memory-layer.js';

test('trip media: every file exists, dated by capture time, placed by GPS or inferred city', () => {
  assert.equal(TRIP_MEDIA.length, 75);
  for (const item of TRIP_MEDIA) {
    assert.ok(existsSync(new URL(`..${item.src}`, import.meta.url)), item.src);
    assert.ok(existsSync(new URL(`..${item.thumbnail}`, import.meta.url)), item.thumbnail);
    assert.equal(item.experienceDate, new Date(item.demoTimestamp).toISOString().slice(0, 10));
    assert.equal(memoryPlaybackTimestamp(item), item.demoTimestamp);   // cards pop in as the dot arrives
    assert.ok(['exact', 'city'].includes(item.locationPrecision));
  }
  const cities = new Set(TRIP_MEDIA.map(item => item.cityId));
  for (const city of ['toronto', 'barcelona', 'delhi', 'waterloo']) assert.ok(cities.has(city), city);
});

test('the dot is in the right city on the photos\' days and flies between them', () => {
  const history = createTripHistory({ media: TRIP_MEDIA, today: '2026-11-28' });
  const model = createHistoryModel(history);
  const near = (ts, lng, lat) => {
    const p = model.atTime(ts);
    return Math.abs(p.longitude - lng) < 1.5 && Math.abs(p.latitude - lat) < 1.5;
  };
  assert.ok(near(Date.parse('2026-11-06T18:00:00Z'), 2.17, 41.39), 'Barcelona on Nov 6');
  assert.ok(near(Date.parse('2026-11-13T15:00:00Z'), 77.15, 28.7), 'Delhi on Nov 13');
  assert.ok(near(Date.parse('2026-10-25T18:00:00Z'), -79.39, 43.65), 'Toronto on Oct 25');
  const flights = history.samples.filter(sample => sample.mode === 'flight');
  assert.equal(flights.length, 3);
  for (let i = 1; i < history.samples.length; i++) assert.ok(history.samples[i].timestamp > history.samples[i - 1].timestamp);
  // Every capture is a stop on the path at its capture time.
  for (const item of TRIP_MEDIA) {
    assert.ok(near(item.demoTimestamp, item.location.longitude, item.location.latitude), item.id);
  }
});

import { scheduleTripMedia, scheduleRanges } from '../src/trip-schedule.js';

test('scripted demo days: Barcelona, then India, then Toronto, Waterloo today', () => {
  const today = '2026-11-28';
  const media = scheduleTripMedia(TRIP_MEDIA, today);
  const ranges = scheduleRanges(today);
  assert.deepEqual(ranges.barcelona, ['2026-11-05', '2026-11-10']);
  assert.deepEqual(ranges.delhi, ['2026-11-11', '2026-11-18']);
  assert.deepEqual(ranges.toronto, ['2026-11-20', '2026-11-26']);
  const on = day => media.filter(item => item.experienceDate === day);
  assert.ok(on(today).length && on(today).every(item => item.cityId === 'waterloo'));
  for (const item of media.filter(item => item.cityId === 'barcelona')) assert.ok(item.experienceDate >= '2026-11-05' && item.experienceDate <= '2026-11-10');
  for (const item of media.filter(item => item.cityId === 'delhi')) assert.ok(item.experienceDate >= '2026-11-11' && item.experienceDate <= '2026-11-18');
  for (const item of media) {
    assert.equal(memoryPlaybackTimestamp(item), item.demoTimestamp, item.id);
    if (item.dateSource === 'demo') assert.ok(item.sourceExperienceDate, 'real capture date kept');
  }
  // Every scripted city day has memories, at more than one place in each city.
  for (const city of ['barcelona', 'delhi', 'toronto']) {
    const places = new Set(media.filter(item => item.cityId === city && item.dateSource === 'demo').map(item => item.location.placeName));
    assert.ok(places.size >= 4, city);
  }
  const history = createTripHistory({ media, today });
  const model = createHistoryModel(history);
  const at = iso => model.atTime(Date.parse(iso));
  assert.ok(Math.abs(at('2026-11-07T15:00:00Z').longitude - 2.17) < .3, 'Barcelona Nov 7');
  assert.ok(Math.abs(at('2026-11-14T08:00:00Z').longitude - 77.2) < .5, 'India Nov 14');
  assert.ok(Math.abs(at('2026-11-23T18:00:00Z').longitude + 79.4) < .3, 'Toronto Nov 23');
  assert.ok(Math.abs(at('2026-11-28T20:00:00Z').longitude + 80.54) < .05, 'STC today');
});

test('today\'s Waterloo memories belong to STC, so they open its annotations view', () => {
  const media = scheduleTripMedia(TRIP_MEDIA, '2026-11-28');
  const today = media.filter(item => item.experienceDate === '2026-11-28');
  assert.ok(today.length);
  assert.ok(today.every(item => item.placeId === 'stc-waterloo'));
});

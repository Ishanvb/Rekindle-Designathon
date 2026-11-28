import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryPlaybackFilter, memoryPlaybackTimestamp } from '../src/memory-layer.js';

const day = '2026-11-27';
const time = hour => Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
const point = { longitude: -79.38, latitude: 43.65 };
const memory = (hour, extra = {}) => ({ experienceDate: day, demoTimestamp: time(hour), location: point, ...extra });

test('playback uses matching demo or experience times without inventing capture metadata', () => {
  assert.equal(memoryPlaybackTimestamp(memory(18, { experienceTime: '09:00' })), time(18));
  assert.equal(memoryPlaybackTimestamp({ experienceDate: day, experienceTime: '09:00' }), time(9));
  assert.equal(memoryPlaybackTimestamp({ experienceDate: day, experienceTime: `${day}T18:00:00Z` }), time(18));
  assert.equal(memoryPlaybackTimestamp({ experienceDate: day }), time(12));
  assert.equal(memoryPlaybackTimestamp(memory(18, { demoTimestamp: time(18) - 86_400_000 })), time(12));
  assert.equal(memoryPlaybackTimestamp({ experienceDate: '2026-02-30' }), null);
  assert.equal(memoryPlaybackTimestamp({}), null);
});

test('All shows every record while a requested day waits for presented playback', () => {
  const filter = createMemoryPlaybackFilter(), record = memory(9), undated = {};
  assert.equal(filter.includes(record), true);
  assert.equal(filter.includes(undated), true);
  filter.setDate(day);
  assert.equal(filter.includes(record), false);
  filter.setPlaybackTime(Date.parse('2026-11-28T12:00:00Z'), { settled: true });
  assert.equal(filter.includes(record), false, 'the old day arriving cannot reveal the requested day');
  filter.setDate(null);
  filter.setPlaybackTime(null);
  assert.equal(filter.includes(record), true);
  assert.equal(filter.includes(undated), true);
});

test('forward visits reveal one by one and stay visible during a reversal within the day', () => {
  const filter = createMemoryPlaybackFilter(), morning = memory(9), evening = memory(18);
  filter.setDate(day);
  filter.setPlaybackTime(time(8));
  assert.equal(filter.includes(morning), false);
  filter.setPlaybackTime(time(10));
  assert.equal(filter.includes(morning), true);
  assert.equal(filter.includes(evening), false);
  filter.setPlaybackTime(time(19));
  assert.equal(filter.includes(evening), true);
  filter.setPlaybackTime(time(8));
  assert.equal(filter.includes(morning), true);
  assert.equal(filter.includes(evening), true);
});

test('backward playback reveals crossed visits instead of showing the whole day early', () => {
  const filter = createMemoryPlaybackFilter(), morning = memory(9), evening = memory(18);
  filter.setPlaybackTime(Date.parse('2026-11-28T00:00:00Z'));
  filter.setDate(day);
  filter.setPlaybackTime(time(19));
  assert.equal(filter.includes(morning), false);
  assert.equal(filter.includes(evening), false);
  filter.setPlaybackTime(time(17));
  assert.equal(filter.includes(evening), true);
  assert.equal(filter.includes(morning), false);
  filter.setPlaybackTime(time(8));
  assert.equal(filter.includes(morning), true);
});

test('settling at noon reveals evening memories without leaking other dates', () => {
  const filter = createMemoryPlaybackFilter(), evening = memory(18);
  filter.setDate(day);
  filter.setPlaybackTime(time(11));
  assert.equal(filter.includes(evening), false);
  filter.setPlaybackTime(time(12), { settled: true });
  assert.equal(filter.includes(evening), true);
  assert.equal(filter.includes(memory(18, { experienceDate: '2026-11-26' })), false);
  filter.setDate('2026-11-26');
  assert.equal(filter.includes(evening), false);
  filter.setDate(day);
  assert.equal(filter.includes(evening), false, 'a new day selection clears its previous reveal latch');
});

test('passing near a place reveals it only on its day and at ground level', () => {
  const filter = createMemoryPlaybackFilter(), evening = memory(18);
  filter.setDate(day);
  filter.setPlaybackTime(time(11), { position: { ...point, altitude: 1000 } });
  assert.equal(filter.includes(evening), false);
  filter.setPlaybackTime(time(11), { position: { ...point, longitude: point.longitude + .01 } });
  assert.equal(filter.includes(evening), false);
  filter.setPlaybackTime(time(11), { position: { ...point, longitude: point.longitude + .0004 } });
  assert.equal(filter.includes(evening), true);
  const otherDay = createMemoryPlaybackFilter();
  otherDay.setDate(day);
  otherDay.setPlaybackTime(Date.parse('2026-11-28T11:00:00Z'), { position: point });
  assert.equal(otherDay.includes(evening), false, 'nearby coordinates alone do not reveal another day');
});

test('repeated time updates do not retract reveals and invalid time cannot reveal a day', () => {
  const filter = createMemoryPlaybackFilter(), record = memory(9);
  filter.setDate(day);
  filter.setPlaybackTime(Infinity, { settled: true, position: point });
  assert.equal(filter.includes(record), false);
  filter.setPlaybackTime(time(10));
  assert.equal(filter.includes(record), true);
  for (let index = 0; index < 10; index++) {
    filter.setPlaybackTime(time(10));
    assert.equal(filter.includes(record), true);
  }
});

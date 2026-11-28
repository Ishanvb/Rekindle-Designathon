import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryPlaybackFilter, memoryPlaybackTimestamp } from '../src/memory-layer.js';
import { createDemoLocationHistory } from '../src/demo-location-history.js';
import { createHistoryModel } from '../src/location-history-model.js';
import { arrangeDemoMemories } from '../src/demo-trip-memories.js';
import { demoPhotos, demoVideos } from '../src/demo-library.js';
import { createDemoAnnotations } from '../src/demo-annotations.js';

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
  assert.equal(filter.includes(evening), true, 'changing a target does not hide the still-presented day');
  filter.setPlaybackTime(Date.parse('2026-11-26T12:00:00Z'), { settled: true });
  assert.equal(filter.includes(evening), false);
  filter.setDate(day);
  assert.equal(filter.includes(evening), false, 'returning to a previous target does not replay its stale reveal latch');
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
  assert.equal(otherDay.includes(evening), false, 'nearby coordinates alone do not reveal a different presented day');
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


test('real Toronto visits reveal beside the presented head through rapid cross-day requests and reversals', () => {
  const history = createDemoLocationHistory({ today: '2026-11-28' });
  const model = createHistoryModel(history);
  const records = arrangeDemoMemories([...demoPhotos, ...demoVideos].filter(record => record.provenance === 'team')
    .concat(createDemoAnnotations({ today: '2026-11-28' })), history);
  const record = id => records.find(memory => memory.id === id);
  const pho = record('team-photo-pho-tien-thanh'), park = record('team-photo-biidaasige-park');
  const climb = record('team-video-basecamp-bloor-west'), audio = record('demo-audio-waterfront');
  const filter = createMemoryPlaybackFilter();
  const present = (time, settled = false) => {
    const timestamp = typeof time === 'number' ? time : Date.parse(time);
    filter.setPlaybackTime(timestamp, { position: model.atTime(timestamp), settled });
  };
  filter.setDate('2026-08-13');
  present('2026-08-12T08:00:00Z');
  assert.equal(filter.includes(pho), false);
  present(pho.demoTimestamp);
  assert.equal(filter.includes(pho), true, 'Pho appears when the visible head reaches its real demo visit');
  for (const target of ['2026-08-14', '2026-08-12', '2026-08-15']) {
    filter.setDate(target);
    assert.equal(filter.includes(pho), true, 'changing requested dates does not clear a shown card');
  }
  present(park.demoTimestamp);
  assert.equal(filter.includes(park), true);
  assert.equal(filter.includes(pho), true, 'earlier visits remain shown within the presented day');
  present('2026-08-13T00:00:00Z');
  assert.equal(filter.includes(park), false, 'crossing the actual day boundary clears the old day');
  present(audio.demoTimestamp);
  assert.equal(filter.includes(audio), true);
  filter.setDate('2026-08-12');
  assert.equal(filter.includes(audio), true, 'reverse intent retains the current day until the head moves');
  present('2026-08-12T14:00:00Z');
  assert.equal(filter.includes(audio), false);
  assert.equal(filter.includes(park), true, 'a reverse visit reveals the same place again');
  filter.setDate('2026-10-06'); filter.setDate('2026-08-12');
  assert.equal(filter.includes(park), true, 'rapid reverse requests do not flicker the presented-day latch');
  present('2026-08-12T12:00:00Z', true);
  assert.equal(filter.includes(climb), true, 'settling restores the complete selected day, including evening media');
  assert.equal(filter.includes(audio), false);
  filter.setDate('2026-08-13');
  present('2026-08-13T12:00:00Z', true);
  assert.equal(filter.includes(audio), true);
  assert.equal(filter.includes(park), false, 'settled filtering remains exactly the selected day');
  filter.setDate(null); filter.setPlaybackTime(null);
  assert.equal(records.filter(memory => filter.includes(memory)).length, records.length, 'All restores the entire collection');
});

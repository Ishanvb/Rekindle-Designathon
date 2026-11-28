import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createDemoAnnotations } from '../src/demo-annotations.js';
import { demoPhotos, demoVideos } from '../src/demo-library.js';
import { isCalendarDate } from '../src/model.js';

test('supplemental timeline fixtures cover consecutive days and long gaps without changing authentic metadata', () => {
  const original = JSON.stringify([...demoPhotos, ...demoVideos]);
  const collection = createDemoAnnotations({ today: '2026-11-28' });
  assert.equal(new Set(collection.map(memory => memory.id)).size, 8);
  assert.deepEqual(collection.map(memory => memory.experienceDate), [
    '2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15',
    '2026-09-18', '2026-11-25', '2026-11-27', '2026-11-28',
  ]);
  for (const memory of collection) {
    assert.ok(isCalendarDate(memory.experienceDate));
    assert.equal(memory.provenance, 'demo');
    assert.equal(memory.dateSource, 'demo');
    assert.equal(memory.locationSource, 'demo');
    assert.equal(memory.scope, 'personal');
    assert.ok(Number.isFinite(memory.location.longitude));
    assert.ok(Number.isFinite(memory.location.latitude));
    assert.ok(memory.location.placeName);
  }
  assert.equal(collection.filter(memory => memory.type === 'note').length, 6);
  assert.equal(collection.filter(memory => memory.type === 'audio').length, 2);
  assert.equal(JSON.stringify([...demoPhotos, ...demoVideos]), original);
});

test('local relative dates cross the year boundary and never put the demo summer in the future', () => {
  const collection = createDemoAnnotations({ today: '2027-01-02' });
  assert.equal(collection[0].experienceDate, '2026-08-12');
  assert.equal(collection[5].experienceDate, '2026-12-30');
  assert.equal(collection[6].experienceDate, '2027-01-01');
  assert.equal(collection[7].experienceDate, '2027-01-02');
  assert.ok(collection.every(memory => memory.experienceDate <= '2027-01-02'));
  assert.throws(() => createDemoAnnotations({ today: '2026-02-30' }), TypeError);
});

test('demo voice memos contain real non-silent PCM audio with matching durations', async () => {
  for (const memory of createDemoAnnotations().filter(memory => memory.type === 'audio')) {
    assert.equal(memory.audioSource, 'synthetic-system-voice');
    assert.match(memory.transcript, /^Sample voice memo\./);
    const buffer = await readFile(new URL(`..${memory.src}`, import.meta.url));
    assert.equal(buffer.toString('ascii', 0, 4), 'RIFF');
    assert.equal(buffer.toString('ascii', 8, 12), 'WAVE');
    let format, samples;
    for (let offset = 12; offset + 8 <= buffer.length;) {
      const name = buffer.toString('ascii', offset, offset + 4);
      const size = buffer.readUInt32LE(offset + 4);
      const chunk = buffer.subarray(offset + 8, offset + 8 + size);
      if (name === 'fmt ') format = chunk;
      if (name === 'data') samples = chunk;
      offset += 8 + size + size % 2;
    }
    assert.ok(format && samples);
    assert.equal(format.readUInt16LE(0), 1); // Uncompressed PCM, browser playable.
    assert.ok(samples.length > 100_000);
    assert.ok(samples.some(value => value !== 0));
    const byteRate = format.readUInt32LE(8);
    assert.ok(Math.abs(samples.length / byteRate - memory.duration) < .001);
  }
});

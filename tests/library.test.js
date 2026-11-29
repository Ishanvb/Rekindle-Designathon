import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readdir, readFile } from 'node:fs/promises';
import { demoPhotos, demoVideos } from '../src/demo-library.js';
import { PLACES, CITIES } from '../src/places.js';
import { isCalendarDate } from '../src/model.js';

const root = new URL('../', import.meta.url);
const teamPhotos = demoPhotos.filter(memory => memory.provenance === 'team');
const teamVideos = demoVideos.filter(memory => memory.provenance === 'team');
const library = [...demoPhotos, ...demoVideos];

test('all authentic team media lead the picker and supplementary examples remain available', async () => {
  assert.equal(teamPhotos.length, 12);
  assert.equal(teamVideos.length, 2);
  assert.ok(demoPhotos.slice(0, 12).every(memory => memory.provenance === 'team'));
  assert.ok(demoVideos.slice(0, 2).every(memory => memory.provenance === 'team'));
  assert.equal(demoPhotos.filter(memory => memory.locationSource === 'demo').length, 32);
  assert.equal(demoVideos.filter(memory => memory.locationSource === 'demo').length, 3);
  const files = await readdir(new URL('assets/memories/', root), { recursive: true });
  // assets/memories/trip/ holds the uploaded trip media, seeded on the map (tests/trip-history.test.js).
  const expected = files.filter(path => /\.(jpg|mp4)$/.test(path) && !path.endsWith('-poster.jpg') && !path.startsWith('trip/'))
    .map(path => `/assets/memories/${path}`);
  assert.deepEqual([...teamPhotos, ...teamVideos].map(memory => memory.src).sort(), expected.sort());
});

test('library entries have unique IDs, actual media files and valid geographic coordinates', async () => {
  assert.equal(new Set(library.map(memory => memory.id)).size, library.length);
  for (const memory of library) {
    assert.ok(memory.alt?.trim(), `${memory.id} needs a readable description`);
    assert.ok(Number.isFinite(memory.location.longitude) && Math.abs(memory.location.longitude) <= 180);
    assert.ok(Number.isFinite(memory.location.latitude) && Math.abs(memory.location.latitude) <= 90);
    await access(new URL(memory.src.replace(/^\//, ''), root));
    await access(new URL(memory.thumbnail.replace(/^\//, ''), root));
    if (memory.type === 'video') {
      assert.ok(memory.duration > 0);
      assert.notEqual(memory.src, memory.thumbnail);
    }
  }
});

test('authentic place mappings use the shared registry and unknown locations stay explicitly approximate', () => {
  for (const memory of [...teamPhotos, ...teamVideos]) {
    assert.equal(memory.locationSource, 'team');
    assert.equal(memory.location.nameSource, 'team');
    if (memory.placeId) {
      const place = PLACES.find(item => item.id === memory.placeId);
      assert.ok(place, `${memory.id} references an existing place`);
      assert.equal(memory.location.longitude, place.longitude);
      assert.equal(memory.location.latitude, place.latitude);
      assert.equal(memory.location.placeName, place.name);
      assert.equal(memory.location.verified, place.verified === true);
      assert.equal(memory.cityId, place.city);
    } else {
      assert.equal(memory.id, 'team-photo-77-mutual-street');
      const city = CITIES.find(item => item.id === memory.cityId);
      assert.equal(memory.location.longitude, city.longitude);
      assert.equal(memory.location.latitude, city.latitude);
      assert.equal(memory.locationPrecision, 'city');
      assert.equal(memory.location.verified, false);
    }
  }
});

test('authentic memories never inherit illustrative stock dates or upload timestamps', () => {
  for (const memory of [...teamPhotos, ...teamVideos]) {
    assert.equal(memory.dateSource, 'unknown');
    assert.equal(memory.experienceDate, undefined);
    assert.equal(memory.addedAt, undefined);
  }
  for (const memory of library.filter(item => item.locationSource === 'demo')) {
    assert.equal(memory.dateSource, 'demo');
    assert.ok(isCalendarDate(memory.experienceDate));
    assert.equal(memory.addedAt, undefined);
  }
});

function movieDuration(buffer) {
  function findAtom(type, from = 0, to = buffer.length) {
    for (let offset = from; offset + 8 <= to;) {
      let size = buffer.readUInt32BE(offset);
      const kind = buffer.toString('ascii', offset + 4, offset + 8);
      let header = 8;
      if (size === 1) { size = Number(buffer.readBigUInt64BE(offset + 8)); header = 16; }
      else if (size === 0) size = to - offset;
      if (size < header || offset + size > to) break;
      if (kind === type) return { start: offset + header, end: offset + size };
      offset += size;
    }
    throw new Error(`Missing ${type} atom`);
  }
  const movie = findAtom('moov');
  const header = findAtom('mvhd', movie.start, movie.end).start;
  const version1 = buffer[header] === 1;
  const timescale = buffer.readUInt32BE(header + (version1 ? 20 : 12));
  const duration = version1 ? Number(buffer.readBigUInt64BE(header + 24)) : buffer.readUInt32BE(header + 16);
  return duration / timescale;
}

test('authentic video durations match the actual converted MP4 metadata', async () => {
  for (const memory of teamVideos) {
    const buffer = await readFile(new URL(memory.src.replace(/^\//, ''), root));
    assert.ok(Math.abs(movieDuration(buffer) - memory.duration) < .001, `${memory.id} duration is accurate`);
  }
});

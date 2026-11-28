import test from 'node:test';
import assert from 'node:assert/strict';
import { readJpegCaptureDate, resolveMediaDate } from '../src/media-metadata.js';

function jpeg({ little = true, original, digitized, modified } = {}) {
  const bytes = new Uint8Array(1024);
  const view = new DataView(bytes.buffer);
  const tiff = 12;
  bytes.set([0xff, 0xd8, 0xff, 0xe1, 0, 0, 69, 120, 105, 102, 0, 0]);
  bytes.set(little ? [73, 73] : [77, 77], tiff);
  const u16 = (at, value) => view.setUint16(tiff + at, value, little);
  const u32 = (at, value) => view.setUint32(tiff + at, value, little);
  u16(2, 42);
  u32(4, 8);
  const tags = new Map();
  const exif = [[0x9003, original], [0x9004, digitized]].filter(([, value]) => value !== undefined);
  const rootCount = Number(modified !== undefined) + Number(exif.length > 0);
  const exifOffset = 8 + 2 + rootCount * 12 + 4;
  let cursor = exif.length ? exifOffset + 2 + exif.length * 12 + 4 : exifOffset;
  function dateEntry(entry, tag, value) {
    const text = new TextEncoder().encode(value + '\0');
    u16(entry, tag);
    u16(entry + 2, 2);
    u32(entry + 4, text.length);
    u32(entry + 8, cursor);
    bytes.set(text, tiff + cursor);
    tags.set(tag, tiff + entry);
    cursor += text.length;
  }
  u16(8, rootCount);
  let rootEntry = 10;
  if (modified !== undefined) { dateEntry(rootEntry, 0x0132, modified); rootEntry += 12; }
  if (exif.length) {
    u16(rootEntry, 0x8769);
    u16(rootEntry + 2, 4);
    u32(rootEntry + 4, 1);
    u32(rootEntry + 8, exifOffset);
    u16(exifOffset, exif.length);
    exif.forEach(([tag, value], index) => dateEntry(exifOffset + 2 + index * 12, tag, value));
  }
  view.setUint16(4, cursor + 8);
  bytes.set([0xff, 0xd9], tiff + cursor);
  return { bytes: bytes.slice(0, tiff + cursor + 2), tags, little };
}

const stripped = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const uploadDay = '2026-11-28';
const photo = name => ({ type: 'photo', src: `/assets/memories/test/${name}.jpg` });
const response = bytes => ({ ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });

test('little- and big-endian EXIF prefer original capture day over digitized and modified dates', () => {
  for (const little of [true, false]) {
    const image = jpeg({ little, original: '2024:02:29 23:58:10', digitized: '2025:05:12 01:02:03', modified: '2026:01:01 12:00:00' });
    assert.equal(readJpegCaptureDate(image.bytes), '2024-02-29');
    const padded = new Uint8Array(image.bytes.length + 9);
    padded.set(image.bytes, 7);
    assert.equal(readJpegCaptureDate(padded.subarray(7, 7 + image.bytes.length)), '2024-02-29');
  }
});

test('invalid original dates fall back to digitized, then DateTime without normalizing impossible days', () => {
  assert.equal(readJpegCaptureDate(jpeg({ original: '2026:02:30 12:00:00', digitized: '2025:08:12 10:01:02', modified: '2026:01:01 12:00:00' }).bytes), '2025-08-12');
  assert.equal(readJpegCaptureDate(jpeg({ original: '0000:00:00 00:00:00', modified: '2023:07:19 12:00:00' }).bytes), '2023-07-19');
  for (const date of ['2026:02:29 10:00:00', '2026:13:01 10:00:00', '2026:01:01 25:00:00', '2026:1:1 10:00:00', 'not a capture date!']) {
    assert.equal(readJpegCaptureDate(jpeg({ original: date }).bytes), null, date);
  }
});

test('JPEG and TIFF bounds reject corrupt offsets, truncated directories, and unrelated metadata safely', () => {
  const image = jpeg({ original: '2024:06:18 10:20:30' });
  const corrupt = image.bytes.slice();
  new DataView(corrupt.buffer).setUint32(image.tags.get(0x9003) + 8, 0xfffffff0, true);
  assert.equal(readJpegCaptureDate(corrupt), null);
  const badDirectory = image.bytes.slice();
  new DataView(badDirectory.buffer).setUint16(20, 0xffff, true);
  assert.equal(readJpegCaptureDate(badDirectory), null);
  assert.equal(readJpegCaptureDate(image.bytes.subarray(0, image.bytes.length - 5)), null);
  const unrelated = image.bytes.slice();
  unrelated[3] = 0xe2;
  assert.equal(readJpegCaptureDate(unrelated), null);
  assert.equal(readJpegCaptureDate(stripped), null);
  assert.equal(readJpegCaptureDate(new Uint8Array([1, 2, 3])), null);
});

test('existing valid dates are preserved, and unsupported/nonlocal sources use upload day without fetching', async t => {
  const network = t.mock.method(globalThis, 'fetch', () => { throw new Error('Must not fetch'); });
  assert.deepEqual(await resolveMediaDate({ ...photo('existing'), experienceDate: '2025-04-02', dateSource: 'demo' }), { experienceDate: '2025-04-02', dateSource: 'demo' });
  assert.deepEqual(await resolveMediaDate({ experienceDate: '2024-02-29', dateSource: 'user' }), { experienceDate: '2024-02-29', dateSource: 'user' });
  for (const memory of [
    { type: 'video', src: '/assets/memories/team/clip.mp4' },
    { type: 'photo', src: 'https://example.com/photo.jpg' },
    { type: 'photo', src: '/assets/memories/%2e%2e/private.jpg' },
    { type: 'photo', src: '/assets/demo/unknown.jpg' },
    { type: 'note' },
  ]) assert.deepEqual(await resolveMediaDate(memory, { today: uploadDay }), { experienceDate: uploadDay, dateSource: 'upload-day' });
  assert.equal(network.mock.callCount(), 0);
});

test('metadata downloads are shared and cached, while stripped photos use each call’s upload day', async t => {
  const captured = jpeg({ original: '2023:09:17 23:59:59' }).bytes;
  const network = t.mock.method(globalThis, 'fetch', async url => response(url.includes('stripped') ? stripped : captured));
  const values = await Promise.all([resolveMediaDate(photo('shared')), resolveMediaDate(photo('shared'))]);
  assert.deepEqual(values, Array(2).fill({ experienceDate: '2023-09-17', dateSource: 'metadata' }));
  assert.equal(network.mock.callCount(), 1);
  assert.deepEqual(await resolveMediaDate(photo('stripped'), { today: uploadDay }), { experienceDate: uploadDay, dateSource: 'upload-day' });
  assert.deepEqual(await resolveMediaDate(photo('stripped'), { today: '2026-11-29' }), { experienceDate: '2026-11-29', dateSource: 'upload-day' });
  assert.equal(network.mock.callCount(), 2);
});

test('cancellation rejects a stale selection without cancelling another caller’s shared metadata', async t => {
  let release;
  const network = t.mock.method(globalThis, 'fetch', () => new Promise(resolve => { release = () => resolve(response(jpeg({ original: '2022:10:09 12:00:00' }).bytes)); }));
  const controller = new AbortController();
  const cancelled = resolveMediaDate(photo('cancel-shared'), { signal: controller.signal });
  const current = resolveMediaDate(photo('cancel-shared'));
  controller.abort();
  await assert.rejects(cancelled, { name: 'AbortError' });
  release();
  assert.deepEqual(await current, { experienceDate: '2022-10-09', dateSource: 'metadata' });
  await assert.rejects(resolveMediaDate(photo('never-requested'), { signal: controller.signal }), { name: 'AbortError' });
  assert.equal(network.mock.callCount(), 1);
});

test('network failures fall back honestly and can be retried later', async t => {
  let fail = true;
  const network = t.mock.method(globalThis, 'fetch', async () => {
    if (fail) throw new Error('Offline');
    return response(jpeg({ modified: '2021:11:04 09:00:00' }).bytes);
  });
  assert.deepEqual(await resolveMediaDate(photo('retry'), { today: uploadDay }), { experienceDate: uploadDay, dateSource: 'upload-day' });
  fail = false;
  assert.deepEqual(await resolveMediaDate(photo('retry')), { experienceDate: '2021-11-04', dateSource: 'metadata' });
  assert.equal(network.mock.callCount(), 2);
});

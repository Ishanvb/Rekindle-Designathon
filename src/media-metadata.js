import { isCalendarDate, localToday } from './model.js';

const cachedDates = new Map();
const DATE_TAGS = [0x9003, 0x9004, 0x0132];

function exifCalendarDate(value) {
  const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\0|\s|$)/.exec(value);
  if (!match || Number(match[4]) > 23 || Number(match[5]) > 59 || Number(match[6]) > 59) return null;
  const day = `${match[1]}-${match[2]}-${match[3]}`;
  // EXIF dates describe the camera's local calendar day. Do not shift that day
  // through the viewer's time zone or invent an offset for older EXIF versions.
  return isCalendarDate(day) ? day : null;
}

function readTiffDates(view, start, end) {
  const dates = new Map();
  const size = end - start;
  const within = (offset, length) => Number.isSafeInteger(offset) && offset >= 0 && offset + length <= size;
  if (!within(0, 8)) return dates;
  const byteOrder = view.getUint16(start);
  if (byteOrder !== 0x4949 && byteOrder !== 0x4d4d) return dates;
  const littleEndian = byteOrder === 0x4949;
  const uint16 = offset => view.getUint16(start + offset, littleEndian);
  const uint32 = offset => view.getUint32(start + offset, littleEndian);
  if (uint16(2) !== 42) return dates;
  const visited = new Set();

  function directory(offset) {
    if (offset < 8 || visited.has(offset) || !within(offset, 2)) return null;
    visited.add(offset);
    const count = uint16(offset);
    if (!within(offset, 2 + count * 12 + 4)) return null;
    let exifDirectory = null;
    for (let index = 0; index < count; index++) {
      const entry = offset + 2 + index * 12;
      const tag = uint16(entry);
      const type = uint16(entry + 2);
      const length = uint32(entry + 4);
      if (tag === 0x8769 && type === 4 && length === 1) exifDirectory = uint32(entry + 8);
      if (!DATE_TAGS.includes(tag) || type !== 2 || length < 19 || length > 64) continue;
      const valueOffset = uint32(entry + 8);
      if (!within(valueOffset, length)) continue;
      let value = '';
      for (let byte = 0; byte < length; byte++) value += String.fromCharCode(view.getUint8(start + valueOffset + byte));
      const date = exifCalendarDate(value);
      if (date) dates.set(tag, date);
    }
    return exifDirectory;
  }

  const exifDirectory = directory(uint32(4));
  if (exifDirectory !== null) directory(exifDirectory);
  // Deliberately ignore IFD1: a thumbnail's timestamp is not the source photo's.
  return dates;
}

/** Read only JPEG APP1/EXIF dates; malformed or stripped metadata returns null. */
export function readJpegCaptureDate(buffer) {
  let view;
  if (buffer instanceof ArrayBuffer) view = new DataView(buffer);
  else if (ArrayBuffer.isView(buffer)) view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  else return null;
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
  const dates = new Map();
  let offset = 2;
  while (offset + 1 < view.byteLength) {
    if (view.getUint8(offset++) !== 0xff) break;
    while (offset < view.byteLength && view.getUint8(offset) === 0xff) offset++;
    if (offset >= view.byteLength) break;
    const marker = view.getUint8(offset++);
    if (marker === 0xda || marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > view.byteLength) break;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > view.byteLength) break;
    const payload = offset + 2;
    if (marker === 0xe1 && length >= 8 && view.getUint32(payload) === 0x45786966 && view.getUint16(payload + 4) === 0) {
      for (const [tag, day] of readTiffDates(view, payload + 6, offset + length)) {
        if (!dates.has(tag)) dates.set(tag, day);
      }
      if (dates.has(0x9003)) return dates.get(0x9003);
    }
    offset += length;
  }
  for (const tag of DATE_TAGS) if (dates.has(tag)) return dates.get(tag);
  return null;
}

function localPhotoSource(memory) {
  if (memory?.type !== 'photo' || typeof memory.src !== 'string' || !memory.src.startsWith('/assets/memories/')) return null;
  try {
    const url = new URL(memory.src, 'https://rekindle.invalid');
    const decoded = decodeURIComponent(url.pathname);
    if (!decoded.startsWith('/assets/memories/') || !/\.jpe?g$/i.test(decoded)
      || decoded.split('/').some(part => part === '..' || part.startsWith('.'))) return null;
    return url.pathname + url.search;
  } catch { return null; }
}

function cachedDate(source) {
  if (!cachedDates.has(source)) {
    const pending = fetch(source, { cache: 'force-cache', credentials: 'same-origin' })
      .then(response => {
        if (!response.ok) throw new Error('Photo metadata unavailable');
        return response.arrayBuffer();
      })
      .then(readJpegCaptureDate);
    cachedDates.set(source, pending);
    pending.catch(() => {
      // Transient loading failures may be retried; a successful stripped image
      // remains cached as null so repeat selections do not download it again.
      if (cachedDates.get(source) === pending) cachedDates.delete(source);
    });
  }
  return cachedDates.get(source);
}

function checkAborted(signal) {
  if (signal?.aborted) throw signal.reason ?? new DOMException('Cancelled', 'AbortError');
}

function waitForMetadata(promise, signal) {
  if (!signal) return promise;
  checkAborted(signal);
  return new Promise((resolve, reject) => {
    const aborted = () => reject(signal.reason ?? new DOMException('Cancelled', 'AbortError'));
    signal.addEventListener('abort', aborted, { once: true });
    const settle = callback => value => {
      signal.removeEventListener('abort', aborted);
      callback(value);
    };
    promise.then(settle(resolve), settle(reject));
  });
}

/** Existing dates win; otherwise use retained photo EXIF or the local upload day. */
export async function resolveMediaDate(memory, { today = localToday(), signal } = {}) {
  checkAborted(signal);
  if (isCalendarDate(memory?.experienceDate)) {
    return { experienceDate: memory.experienceDate, dateSource: memory.dateSource || 'user' };
  }
  if (!isCalendarDate(today)) throw new TypeError('Expected a valid local upload day');
  const fallback = { experienceDate: today, dateSource: 'upload-day' };
  const source = localPhotoSource(memory);
  // MP4 container/encoding creation times and filesystem modification dates are
  // not capture dates. The converted team videos retain no explicit camera date.
  if (!source) return fallback;
  try {
    // A cancelled caller stops waiting without cancelling another caller's shared
    // local download. Cancelled selections never receive a fallback result.
    const date = await waitForMetadata(cachedDate(source), signal);
    checkAborted(signal);
    return date ? { experienceDate: date, dateSource: 'metadata' } : fallback;
  } catch (cause) {
    checkAborted(signal);
    if (cause?.name === 'AbortError') throw cause;
    return fallback;
  }
}

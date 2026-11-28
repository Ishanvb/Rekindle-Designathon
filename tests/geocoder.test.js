import test from 'node:test';
import assert from 'node:assert/strict';
import { placeFromFeature, reversePlace, searchPlaces } from '../src/geocoder.js';
import { demoPhotos, demoVideos } from '../src/demo-library.js';
import { isCalendarDate } from '../src/model.js';

const feature = (properties = {}, coordinates = [-79.4, 43.7]) => ({
  type: 'Feature', geometry: { type: 'Point', coordinates }, properties,
});
const response = features => ({ ok: true, json: async () => ({ features }) });

test('place labels retain specific names, deduplicate context and fall back to street addresses', () => {
  const named = placeFromFeature(feature({ name: 'Toronto', city: 'Toronto', state: 'Ontario', country: 'Canada', type: 'city' }));
  assert.equal(named.placeName, 'Toronto');
  assert.equal(named.context, 'Ontario, Canada');
  assert.equal(named.zoom, 12);
  const address = placeFromFeature(feature({ housenumber: '100', street: 'Queen Street West', city: 'Toronto', country: 'Canada' }));
  assert.equal(address.placeName, '100 Queen Street West');
  assert.equal(address.context, 'Toronto, Canada');
  assert.equal(address.nameSource, 'photon');
  assert.equal(address.zoom, 15);
  assert.equal(placeFromFeature(feature({ name: 'Canada', type: 'country' })).zoom, 5);
  assert.equal(placeFromFeature(feature({ name: 'Ontario', type: 'state' })).zoom, 8);
});

test('unusable or out-of-range geocoder locations cannot become map destinations', () => {
  for (const coordinates of [[NaN, 43], [2, Infinity], ['2', 41], [2, 91], [-181, 41]]) {
    assert.equal(placeFromFeature(feature({ name: 'Invalid place' }, coordinates)), null);
  }
  assert.equal(placeFromFeature(feature()), null);
});

test('search ignores short queries and sends bounded, contextual requests without credentials', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++;
    assert.equal(url.origin, 'https://photon.komoot.io');
    assert.equal(url.pathname, '/api/');
    assert.equal(url.searchParams.get('q').length, 160);
    assert.equal(url.searchParams.get('lat'), '43.654');
    assert.equal(url.searchParams.get('lon'), '-79.383');
    assert.equal(url.searchParams.get('limit'), '6');
    assert.equal(url.searchParams.get('lang'), 'en');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    return response([feature({ name: 'A place' })]);
  });
  assert.deepEqual(await searchPlaces(' q '), []);
  assert.equal(calls, 0);
  const places = await searchPlaces(`  ${'x'.repeat(180)}  `, { near: { latitude: 43.6538, longitude: -79.3832 } });
  assert.equal(places[0].placeName, 'A place');
  assert.equal(calls, 1);
});

test('reverse lookup preserves exact selected coordinates across rounded cache hits', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return response([feature({ name: 'Nearby building' }, [2.19, 41.39])]);
  });
  const first = { longitude: 2.173411, latitude: 41.385111 };
  const second = { longitude: 2.173414, latitude: 41.385114 };
  const firstResult = await reversePlace(first);
  const secondResult = await reversePlace(second);
  assert.equal(firstResult.longitude, first.longitude);
  assert.equal(firstResult.latitude, first.latitude);
  assert.equal(secondResult.longitude, second.longitude);
  assert.equal(secondResult.latitude, second.latitude);
  assert.equal(secondResult.placeName, 'Nearby building');
  assert.equal(calls, 1);
});

test('already cancelled callers cannot receive cached results', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return response([feature({ name: 'Cached result' })]);
  });
  await searchPlaces('cached cancellation contract');
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(searchPlaces('cached cancellation contract', { signal: controller.signal }), { name: 'AbortError' });
  assert.equal(calls, 1);
});

test('cancelled requests do not poison subsequent requests or their cache', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (_url, { signal }) => {
    calls++;
    if (calls > 1) return response([feature({ name: 'Fresh result' })]);
    return new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    });
  });
  const controller = new AbortController();
  const pending = searchPlaces('cancel then retry contract', { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal((await searchPlaces('cancel then retry contract'))[0].placeName, 'Fresh result');
  assert.equal((await searchPlaces('cancel then retry contract'))[0].placeName, 'Fresh result');
  assert.equal(calls, 2);
});

test('cancellation during response parsing cannot publish or cache obsolete places', async t => {
  let calls = 0;
  let resolveBody;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return calls === 1
      ? { ok: true, json: () => new Promise(resolve => { resolveBody = resolve; }) }
      : response([feature({ name: 'Current result' })]);
  });
  const controller = new AbortController();
  const pending = searchPlaces('body cancellation contract', { signal: controller.signal });
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  resolveBody({ features: [feature({ name: 'Obsolete result' })] });
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal((await searchPlaces('body cancellation contract'))[0].placeName, 'Current result');
  assert.equal(calls, 2);
});

test('demo media retain distinct experience dates and valid geographic origins', () => {
  for (const memory of [...demoPhotos, ...demoVideos].filter(memory => memory.locationSource === 'demo')) {
    assert.ok(isCalendarDate(memory.experienceDate), `${memory.id} needs an original calendar date`);
    assert.equal(memory.dateSource, 'demo');
    assert.equal(memory.locationSource, 'demo');
    assert.ok(Number.isFinite(memory.location.longitude) && Math.abs(memory.location.longitude) <= 180);
    assert.ok(Number.isFinite(memory.location.latitude) && Math.abs(memory.location.latitude) <= 90);
    assert.equal(memory.addedAt, undefined, 'upload time must be assigned on Add, not from the experience date');
  }
  assert.ok(new Set(demoPhotos.map(memory => memory.experienceDate)).size > 1);
});

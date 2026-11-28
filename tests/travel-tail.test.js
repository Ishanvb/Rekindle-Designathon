import test from 'node:test';
import assert from 'node:assert/strict';
import { createHistoryModel, travelTailLength } from '../src/location-history-model.js';
import { createLocationHistoryLayer } from '../src/location-history.js';
import { distanceMeters } from '../src/location-model.js';
import { buildTrailGeometry, trailMercator, TRAIL_STRIDE } from '../src/trail-geometry.js';

const HOUR = 3_600_000;
const asPoint = ([longitude, latitude]) => ({ longitude, latitude });
const lengthOf = route => route.features.reduce((total, feature) => total + feature.geometry.coordinates.slice(1)
  .reduce((sum, point, index) => sum + distanceMeters(asPoint(feature.geometry.coordinates[index]), asPoint(point)), 0), 0);
const coordinatesOf = route => route.features.flatMap(feature => feature.geometry.coordinates);
const vertex = (data, index) => Array.from(data.slice(index * TRAIL_STRIDE, (index + 1) * TRAIL_STRIDE));
const near = (actual, expected, epsilon = 1e-6) => assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} differs from ${expected}`);
const road = [{ longitude: 0, latitude: 0, timestamp: 0, mode: 'stay' },
  { longitude: 1, latitude: 0, timestamp: HOUR, mode: 'drive', route: [[0, 0], [1, 0]] }];
const flight = [{ longitude: -79.6248, latitude: 43.681, timestamp: 0, mode: 'stay' },
  { longitude: 2.0785, latitude: 41.2974, timestamp: 8 * HOUR, mode: 'flight' }];

test('screen-relative tail lengths stay bounded across zoom, latitude and travel modes', () => {
  for (const latitude of [-90, -65, 0, 65, 90]) for (const zoom of [-2, 0, 4, 12, 22, NaN]) {
    for (const [mode, altitude, low, high] of [['walk', 0, 120, 1500], ['drive', 0, 120, 3500], ['flight', 11000, 20000, 1600000]]) {
      const value = travelTailLength({ latitude, mode, altitude }, zoom);
      assert.ok(Number.isFinite(value) && value >= low && value <= high);
    }
  }
  assert.ok(travelTailLength({ latitude: 0, mode: 'drive' }, 12) > travelTailLength({ latitude: 0, mode: 'drive' }, 16));
});

test('tail work and geometry stay bounded even when the cached road has 50,000 vertices', () => {
  let reads = 0;
  const route = new Proxy(Array.from({ length: 50_000 }, (_, index) => [index / 49_999, 0]), {
    get(target, key, receiver) { if (/^\d+$/.test(String(key))) reads++; return Reflect.get(target, key, receiver); },
  });
  const model = createHistoryModel([road[0], { ...road[1], route }]);
  for (const direction of [-1, 1]) {
    reads = 0;
    const tail = model.tail(HOUR / 2, { lengthMeters: 1500, direction });
    assert.ok(reads < 500, `a frame read ${reads} route vertices`);
    assert.ok(coordinatesOf(tail).length <= 73, 'sampling is capped independently of road complexity');
    near(lengthOf(tail), 1500, .001);
  }
});

test('short road and flight tails retain the exact presented GPU head in both directions', () => {
  for (const samples of [road, flight]) {
    const model = createHistoryModel(samples), duration = samples.at(-1).timestamp;
    for (const fraction of [.2, .7, .4, .9]) for (const direction of [-1, 1]) {
      const time = duration * fraction, position = model.atTime(time);
      const requested = travelTailLength(position, position.mode === 'flight' ? 4 : 12);
      const tail = model.tail(time, { direction, lengthMeters: requested });
      assert.ok(lengthOf(tail) <= requested + 1, 'tail never exceeds its distance budget');
      const head = coordinatesOf(tail).at(-1);
      near(head[0], position.longitude); near(head[1], position.latitude);
      const [x, y] = trailMercator([position.longitude, position.latitude]);
      const tiles = position.mode === 'flight' ? [{ x: 0, y: 0, z: 0 }]
        : [{ x: 0, y: 0, z: 0 }, { x: Math.floor(x * 4096), y: Math.floor(y * 4096), z: 12 }];
      for (const tile of tiles) {
        const geometry = buildTrailGeometry(tail, position, tile);
        const data = geometry.flight.length ? geometry.flight : geometry.ground;
        assert.deepEqual(vertex(data, data.length / TRAIL_STRIDE - 1).slice(0, 3), geometry.point.map(Math.fround));
        assert.ok(Array.from(data).every(Number.isFinite));
      }
    }
  }
});

test('dateline splits preserve one continuous taper from transparent tail to opaque head', () => {
  const model = createHistoryModel([{ longitude: 179, latitude: 10, timestamp: 0, mode: 'stay' },
    { longitude: -179, latitude: 10, timestamp: HOUR, mode: 'flight' }]);
  for (const [fraction, direction] of [[.8, 1], [.2, -1]]) {
    const position = model.atTime(fraction * HOUR);
    const tail = model.tail(fraction * HOUR, { direction, lengthMeters: 200_000 });
    assert.equal(tail.features.length, 2);
    near(tail.features[0].properties.progressStart, 0);
    near(tail.features[0].properties.progressEnd, tail.features[1].properties.progressStart);
    near(tail.features[1].properties.progressEnd, 1);
    let lastProgress = 0;
    for (const feature of tail.features) {
      const data = buildTrailGeometry({ features: [feature] }, position).flight;
      near(vertex(data, 0)[10], lastProgress, 1e-6);
      for (let index = 0; index < data.length / TRAIL_STRIDE; index += 6) {
        const start = vertex(data, index), end = vertex(data, index + 5);
        assert.ok(Math.abs(start[0] - end[0]) < 100, 'no segment spans the world');
        assert.ok(end[10] >= start[10] && start[10] >= lastProgress - 1e-6);
        lastProgress = end[10];
      }
    }
    near(lastProgress, 1);
  }
});

test('flight boundaries stop at the airport without flattened airborne ground stubs', () => {
  const model = createHistoryModel([
    { longitude: -.02, latitude: 0, timestamp: 0, mode: 'stay' },
    { longitude: 0, latitude: 0, timestamp: HOUR, mode: 'drive', route: [[-.02, 0], [0, 0]] },
    { longitude: 2, latitude: 0, timestamp: 3 * HOUR, mode: 'flight' },
    { longitude: 2, latitude: 0, timestamp: 4 * HOUR, mode: 'stay' },
    { longitude: 2.02, latitude: 0, timestamp: 5 * HOUR, mode: 'drive', route: [[2, 0], [2.02, 0]] },
  ]);
  assert.deepEqual(model.tail(HOUR, { direction: -1 }).features, [], 'ground departure has no tail inside the future flight');
  assert.deepEqual(model.tail(3 * HOUR, { direction: 1 }).features, [], 'exact landing does not flatten the previous flight');
  assert.deepEqual(model.tail(3.5 * HOUR, { direction: 1 }).features, [], 'airport dwell does not invent a ground approach');
  for (const [time, direction, airport] of [[HOUR + 1000, 1, 0], [3 * HOUR - 1000, -1, 2]]) {
    const position = model.atTime(time), tail = model.tail(time, { direction, lengthMeters: 20_000 });
    assert.equal(tail.features[0].properties.mode, 'flight');
    const start = coordinatesOf(tail)[0];
    near(start[0], airport); near(start[2], 0, .001);
    const geometry = buildTrailGeometry(tail, position);
    assert.deepEqual(vertex(geometry.flight, geometry.flight.length / TRAIL_STRIDE - 1).slice(0, 3), geometry.point.map(Math.fround));
  }
  const grounded = model.atTime(3 * HOUR);
  assert.equal(buildTrailGeometry(model.tail(3 * HOUR), grounded).airborne, false);
});

test('All and invalid or stationary tails stay empty', () => {
  const model = createHistoryModel(road);
  for (const time of [null, undefined, NaN, Infinity]) assert.deepEqual(model.tail(time).features, []);
  for (const lengthMeters of [0, -1, NaN, Infinity]) assert.deepEqual(model.tail(HOUR / 2, { lengthMeters }).features, []);
  assert.deepEqual(createHistoryModel([]).tail(0).features, []);
  assert.deepEqual(createHistoryModel([road[0], { ...road[0], timestamp: HOUR }]).tail(HOUR / 2).features, []);
  const geometry = buildTrailGeometry(model.tail(null), model.atTime(null));
  assert.equal(geometry.point, null); assert.equal(geometry.ground.length + geometry.flight.length, 0);
});

test('runtime publishes bounded tail snapshots with the exact head and clears them on All', () => {
  const container = new EventTarget(); container.dataset = { mapScope: 'personal' }; container.closest = () => null;
  const layers = new Map(), handlers = new Map(), frames = new Map(), snapshots = [];
  let id = 0, clock = 0;
  const map = { getContainer: () => container, getZoom: () => 12, getLayer: key => layers.get(key),
    addLayer: layer => layers.set(layer.id, layer), removeLayer: key => layers.delete(key),
    getStyle: () => ({ layers: [] }), isStyleLoaded: () => true, triggerRepaint() {},
    on: (name, callback) => handlers.set(name, callback), off: (name, callback) => { if (handlers.get(name) === callback) handlers.delete(name); } };
  const layer = createLocationHistoryLayer({ controller: { map }, history: road, reducedMotion: () => false,
    requestFrame: callback => { frames.set(++id, callback); return id; }, cancelFrame: key => frames.delete(key),
    onPosition: position => snapshots.push({ position, data: { ...container.dataset } }),
  });
  try {
    layer.setTime(.5 * HOUR, { immediate: true });
    for (const target of [.7, .3, .8, .2].map(fraction => fraction * HOUR)) {
      layer.setTime(target, { interacting: true });
      for (let count = 0; count < 100 && frames.size; count++) {
        assert.equal(frames.size, 1);
        const callbacks = [...frames.values()]; frames.clear(); clock += 16;
        for (const callback of callbacks) callback(clock);
        const { position, data } = snapshots.at(-1);
        assert.equal(Number(data.trailFrameTime), position.timestamp);
        if (Number(data.routePointCount)) {
          near(Number(data.trailEndLongitude), position.longitude);
          near(Number(data.trailEndLatitude), position.latitude);
        }
        assert.ok(Number(data.routePointCount) <= 73);
      }
      assert.equal(frames.size, 0);
      assert.equal(layer.getPosition().timestamp, target);
    }
    layer.setTime(null, { immediate: true });
    assert.equal(container.dataset.routePointCount, '0');
    assert.equal(container.dataset.trailEndLongitude, '');
  } finally { layer.destroy(); }
  assert.equal(frames.size, 0); assert.equal(layers.size, 0); assert.equal(handlers.size, 0);
});

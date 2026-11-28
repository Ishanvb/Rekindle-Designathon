import test from 'node:test';
import assert from 'node:assert/strict';
import { historyAtTime, locationAt, historyTrail, interpolateGreatCircle, splitAntimeridian, prepareHistorySamples, flightAltitude } from '../src/location-history-model.js';
import { createLocationHistoryLayer } from '../src/location-history.js';
import { distanceMeters } from '../src/location-model.js';

const HOUR = 3_600_000;
const toronto = { longitude: -79.6248, latitude: 43.681, placeName: 'Toronto airport' };
const barcelona = { longitude: 2.0785, latitude: 41.2974, placeName: 'Barcelona airport' };
const samples = [
  { ...toronto, timestamp: 0, mode: 'stay' },
  { ...toronto, timestamp: 6 * HOUR, mode: 'stay' },
  { ...barcelona, timestamp: 14 * HOUR, mode: 'flight' },
  { ...barcelona, timestamp: 100 * HOUR, mode: 'stay' },
];
const near = (a, b, epsilon = 1e-7) => assert.ok(Math.abs(a - b) < epsilon, `${a} differs from ${b}`);

test('airport flight arcs take off, cruise and land at their connected ground endpoints', () => {
  near(flightAltitude(0), 0); near(flightAltitude(1), 0, .001);
  near(flightAltitude(.5), 11000);
  assert.ok(flightAltitude(.1) < flightAltitude(.3));
  const middle = historyAtTime(samples, 10 * HOUR);
  near(middle.altitude, 11000);
  const route = historyTrail(samples, 14 * HOUR).features.find(feature => feature.properties.mode === 'flight');
  near(route.geometry.coordinates[0][2], 0);
  near(route.geometry.coordinates.at(-1)[2], 0, .001);
  assert.ok(route.geometry.coordinates.some(point => point[2] > 10000));
});

test('daily location interpolation preserves dwell and moves only during travel', () => {
  const stay = historyAtTime(samples, 3 * HOUR);
  near(stay.longitude, toronto.longitude); near(stay.latitude, toronto.latitude);
  assert.equal(stay.mode, 'stay');
  const flight = historyAtTime(samples, 10 * HOUR);
  assert.equal(flight.mode, 'flight'); assert.equal(flight.progress, .5);
  near(distanceMeters(toronto, flight), distanceMeters(flight, barcelona), 1);
  assert.ok(flight.latitude > 48, 'the transatlantic flight curves north over the globe');
  const arrived = historyAtTime(samples, 20 * HOUR);
  near(arrived.longitude, barcelona.longitude);
  assert.equal(arrived.mode, 'stay');
});

test('ground travel follows every cached road corner by distance, and reverse scrubbing uses the same path', () => {
  const route = [[0, 0], [0, .01], [.02, .01]];
  const road = [{ longitude: 0, latitude: 0, timestamp: 0, mode: 'stay' },
    { longitude: .02, latitude: .01, timestamp: HOUR, mode: 'walk', route }];
  const early = historyAtTime(road, HOUR / 6);
  near(early.longitude, 0); near(early.latitude, .005, .000001);
  const late = historyAtTime(road, HOUR * 2 / 3);
  near(late.longitude, .01, .000001); near(late.latitude, .01, .000001);
  const trail = historyTrail(road, HOUR * 2 / 3);
  assert.ok(trail.features[0].geometry.coordinates.some(point => point[0] === 0 && point[1] === .01));
  near(trail.features[0].geometry.coordinates.at(-1)[0], late.longitude);
  assert.equal(trail.features[0].properties.mode, 'walk');
  historyAtTime(road, HOUR);
  assert.deepEqual(historyAtTime(road, HOUR / 6), early);
  assert.ok(historyTrail(road, HOUR / 6).features[0].geometry.coordinates.every(point => point[0] === 0));
});

test('history bounds clamp safely, All returns latest, and scrubbing is reversible', () => {
  const before = locationAt({ samples }, -HOUR), after = locationAt({ samples }, 200 * HOUR);
  assert.equal(before.timestamp, 0); assert.equal(after.timestamp, 100 * HOUR);
  assert.equal(locationAt({ samples }, null).historical, false);
  assert.equal(locationAt({ samples }, 10 * HOUR).historical, true);
  const firstPass = historyAtTime(samples, 10 * HOUR);
  historyAtTime(samples, 12 * HOUR);
  assert.deepEqual(historyAtTime(samples, 10 * HOUR), firstPass);
  assert.equal(historyAtTime([], 0), null);
  assert.equal(historyAtTime(samples, Infinity), null);
});

test('history rejects malformed coordinates and times, sorts without changing its input', () => {
  const input = [{ ...barcelona, timestamp: 20, mode: 'walk' },
    { ...toronto, timestamp: 0, mode: 'stay' },
    { ...toronto, latitude: NaN, timestamp: 1 },
    { ...toronto, longitude: 181, timestamp: 2 },
    { ...toronto, latitude: -91, timestamp: 3 },
    { ...toronto, timestamp: Infinity },
    { ...barcelona, timestamp: 20, mode: 'drive' }];
  const prepared = prepareHistorySamples(input);
  assert.deepEqual(prepared.map(sample => sample.timestamp), [0, 20]);
  assert.equal(prepared[1].mode, 'drive');
  assert.ok(prepared.every(sample => sample.demo));
  assert.equal(input[0].timestamp, 20);
  assert.equal(interpolateGreatCircle({ longitude: NaN, latitude: 0 }, toronto, .5), null);
});

test('great-circle interpolation takes the short dateline path and handles antipodes', () => {
  const from = { longitude: 179, latitude: 10 }, to = { longitude: -179, latitude: 10 };
  const middle = interpolateGreatCircle(from, to, .5);
  near(Math.abs(middle.longitude), 180);
  assert.ok(middle.latitude >= 10 && middle.latitude < 11);
  assert.deepEqual(interpolateGreatCircle(from, to, -1), from);
  assert.deepEqual(interpolateGreatCircle(from, to, 2), to);
  const antipode = interpolateGreatCircle({ longitude: 0, latitude: 0 }, { longitude: 180, latitude: 0 }, .5);
  assert.ok(Number.isFinite(antipode.longitude) && Number.isFinite(antipode.latitude));
  assert.ok(Math.abs(antipode.longitude) <= 180 && Math.abs(antipode.latitude) <= 90);
});

test('route lines split cleanly at the antimeridian in both directions', () => {
  const east = splitAntimeridian([[179, 10], [-179, 12]]);
  assert.deepEqual(east, [[[179, 10], [180, 11]], [[-180, 11], [-179, 12]]]);
  assert.deepEqual(splitAntimeridian([[-179, 12], [179, 10]]), [[[-179, 12], [-180, 11]], [[180, 11], [179, 10]]]);
  const crossing = [{ longitude: 179, latitude: 10, timestamp: 0, mode: 'stay' },
    { longitude: -179, latitude: 10, timestamp: HOUR, mode: 'flight' }];
  for (const feature of historyTrail(crossing, HOUR).features) {
    const points = feature.geometry.coordinates;
    for (let index = 1; index < points.length; index++) assert.ok(Math.abs(points[index][0] - points[index - 1][0]) <= 180);
  }
});

test('the trail ends at the scrubbed location, omits future travel, and expires after 72 hours', () => {
  const middle = historyAtTime(samples, 10 * HOUR);
  const route = historyTrail(samples, 10 * HOUR);
  const end = route.features.at(-1).geometry.coordinates.at(-1);
  near(end[0], middle.longitude); near(end[1], middle.latitude);
  assert.deepEqual(historyTrail(samples, 2 * HOUR).features, []);
  assert.deepEqual(historyTrail(samples, 100 * HOUR).features, []);
  assert.deepEqual(historyTrail(samples, null).features, []);
  assert.deepEqual(historyTrail(samples, 10 * HOUR), route);
});

function routeHarness() {
  const container = new EventTarget();
  container.dataset = { mapScope: 'personal' };
  container.closest = () => null;
  const sources = new Map(), layers = new Map(), handlers = new Map();
  let writes = 0;
  const map = {
    getContainer: () => container,
    getSource: id => sources.get(id),
    addSource: (id, spec) => sources.set(id, { data: spec.data, setData(data) { this.data = data; writes++; } }),
    removeSource: id => sources.delete(id),
    getLayer: id => layers.get(id), addLayer: spec => layers.set(spec.id, spec), removeLayer: id => layers.delete(id),
    setLayoutProperty: (id, key, value) => { layers.get(id).layout[key] = value; },
    getStyle: () => ({ layers: [{ type: 'symbol', id: 'labels' }] }),
    isStyleLoaded: () => true,
    on: (type, handler) => handlers.set(type, handler),
    off: (type, handler) => { if (handlers.get(type) === handler) handlers.delete(type); },
  };
  return { map, container, sources, layers, handlers, writes: () => writes };
}

function animatedRouteHarness(options = {}) {
  const mapHarness = routeHarness(), frames = new Map(), positions = [];
  let nextFrame = 0, timestamp = 0;
  const layer = createLocationHistoryLayer({
    controller: { map: mapHarness.map }, history: { samples },
    requestFrame: callback => { frames.set(++nextFrame, callback); return nextFrame; },
    cancelFrame: id => frames.delete(id), reducedMotion: () => false,
    onPosition: position => positions.push(position), ...options,
  });
  function step() {
    timestamp += 16;
    const callbacks = [...frames.values()];
    frames.clear();
    for (const callback of callbacks) callback(timestamp);
  }
  return { ...mapHarness, frames, positions, layer, step,
    settle() {
      for (let count = 0; count < 600 && frames.size; count++) {
        assert.equal(frames.size, 1, 'one animation follows the latest target');
        step();
      }
      assert.equal(frames.size, 0, 'seeking finishes instead of leaving an idle frame loop');
    },
  };
}

test('animated seeking moves from the presented position without immediately jumping to its target', () => {
  const h = animatedRouteHarness();
  try {
    const initial = h.layer.getPosition(), publications = h.positions.length;
    h.layer.setTime(10 * HOUR);
    assert.deepEqual(h.layer.getPosition(), initial);
    assert.equal(h.positions.length, publications, 'requesting time does not publish the target before a frame');
    assert.equal(h.frames.size, 1);
    h.step();
    const shown = h.layer.getPosition(), target = historyAtTime(samples, 10 * HOUR);
    assert.ok(shown.timestamp > target.timestamp && shown.timestamp < 14 * HOUR,
      'the first frame traverses the flight instead of waiting through the arrival dwell');
    assert.ok(distanceMeters(initial, shown) > 0);
    assert.ok(distanceMeters(shown, target) < distanceMeters(initial, target));
    assert.notDeepEqual(shown, target);
    assert.deepEqual(h.positions.at(-1), shown, 'camera/light consumers receive the actual presented position');
    h.settle();
    assert.deepEqual(h.layer.getPosition(), target);
    assert.equal(h.container.dataset.locationHistorySettling, 'false');
  } finally { h.layer.destroy(); }
});

test('rapid retargeting reverses one pending seek and settles at the exact requested dwell time', () => {
  const h = animatedRouteHarness();
  try {
    h.layer.setTime(7 * HOUR);
    h.step(); h.step(); h.step();
    const beforeReverse = h.layer.getPosition();
    h.layer.setTime(13.9 * HOUR);
    assert.deepEqual(h.layer.getPosition(), beforeReverse);
    assert.equal(h.frames.size, 1);
    h.step();
    assert.ok(h.layer.getPosition().timestamp > beforeReverse.timestamp, 'new direction replaces the old target immediately');
    for (const time of [9 * HOUR, 12 * HOUR, 4 * HOUR]) h.layer.setTime(time);
    assert.equal(h.frames.size, 1, 'rapid requests do not queue independent animations');
    h.settle();
    assert.deepEqual(h.layer.getPosition(), historyAtTime(samples, 4 * HOUR));
    assert.equal(h.layer.getPosition().timestamp, 4 * HOUR, 'settling restores the requested time within a compressed dwell');
    const publications = h.positions.length;
    h.step(); h.step();
    assert.equal(h.positions.length, publications, 'settled playback does no idle publication');
    h.layer.setTime(null);
    h.settle();
    assert.equal(h.layer.getPosition().historical, false);
    assert.equal(h.container.dataset.locationHistoryTime, 'current');
    assert.equal(h.container.dataset.routePointCount, '0');
  } finally { h.layer.destroy(); }
});

test('destroy cancels a pending animated seek and prevents later position publications', () => {
  const h = animatedRouteHarness();
  h.layer.setTime(10 * HOUR);
  h.step();
  assert.equal(h.frames.size, 1);
  const publications = h.positions.length;
  h.layer.destroy();
  assert.equal(h.frames.size, 0);
  h.step(); h.layer.setTime(12 * HOUR); h.step();
  assert.equal(h.positions.length, publications);
  assert.equal(h.frames.size, 0);
  assert.equal(h.sources.size, 0); assert.equal(h.layers.size, 0); assert.equal(h.handlers.size, 0);
});

test('reduced motion and explicit immediate seeks apply exact time without pending animation', () => {
  let reduced = true;
  const h = animatedRouteHarness({ reducedMotion: () => reduced });
  try {
    h.layer.setTime(10 * HOUR);
    assert.deepEqual(h.layer.getPosition(), historyAtTime(samples, 10 * HOUR));
    assert.equal(h.frames.size, 0);
    reduced = false;
    h.layer.setTime(12 * HOUR); h.step();
    assert.equal(h.frames.size, 1);
    h.layer.setTime(4 * HOUR, { immediate: true });
    assert.deepEqual(h.layer.getPosition(), historyAtTime(samples, 4 * HOUR));
    assert.equal(h.frames.size, 0, 'immediate updates cancel a previous animation');
    h.layer.setTime(13 * HOUR); h.step();
    reduced = true;
    h.layer.setTime(11 * HOUR);
    assert.deepEqual(h.layer.getPosition(), historyAtTime(samples, 11 * HOUR));
    assert.equal(h.frames.size, 0, 'enabling reduced motion also cancels an active seek');
  } finally { h.layer.destroy(); }
});

test('route layer publishes positions immediately, hides in Friends, restores current on All and cleans up', () => {
  const h = routeHarness(), positions = [];
  const layer = createLocationHistoryLayer({ animate: false, controller: { map: h.map }, history: { samples }, onPosition: point => positions.push(point) });
  try {
    assert.equal(positions.at(-1).historical, false);
    layer.setTime(10 * HOUR);
    assert.equal(positions.at(-1).mode, 'flight');
    h.container.dataset.mapScope = 'friends';
    h.container.dispatchEvent(new Event('map-scope-change'));
    assert.ok([...h.layers.values()].filter(entry => entry.type !== 'custom').every(entry => entry.layout.visibility === 'none'));
    const writes = h.writes();
    layer.setTime(12 * HOUR);
    assert.equal(h.writes(), writes);
    layer.setTime(null);
    assert.equal(layer.getPosition().historical, false);
    h.container.dataset.mapScope = 'personal';
    h.container.dispatchEvent(new Event('map-scope-change'));
    assert.ok([...h.layers.values()].filter(entry => entry.type !== 'custom').every(entry => entry.layout.visibility === 'visible'));
    // Republish All for consumers (location-sharing) that mounted after this layer.
    const count = positions.length; layer.setTime(null);
    assert.equal(positions.length, count + 1);
  } finally { layer.destroy(); }
  assert.equal(h.sources.size, 0); assert.equal(h.layers.size, 0); assert.equal(h.handlers.size, 0);
});

test('creation hides routes and restores the latest scrubbed path with a final capped update', async t => {
  let observerCallback, disconnected = false, creating = false;
  const originalObserver = globalThis.MutationObserver;
  globalThis.MutationObserver = class {
    constructor(callback) { observerCallback = callback; }
    observe() {}
    disconnect() { disconnected = true; }
  };
  t.after(() => { if (originalObserver) globalThis.MutationObserver = originalObserver; else delete globalThis.MutationObserver; });
  const h = routeHarness();
  h.container.closest = () => ({ classList: { contains: name => name === 'creation-open' && creating } });
  const layer = createLocationHistoryLayer({ animate: false, controller: { map: h.map }, history: { samples } });
  try {
    layer.setTime(8 * HOUR); layer.setTime(9 * HOUR); layer.setTime(10 * HOUR);
    await new Promise(resolve => setTimeout(resolve, 45));
    assert.equal(h.writes(), 2, 'three gesture frames coalesce into one final source write after initialization');
    assert.ok(Number(h.container.dataset.routePointCount) > 2);
    assert.equal(h.container.dataset.locationHistoryMode, 'flight');
    const route = [...h.sources.values()][0].data;
    const end = route.features.at(-1).geometry.coordinates.at(-1);
    near(end[0], layer.getPosition().longitude);
    creating = true; observerCallback();
    assert.ok([...h.layers.values()].filter(entry => entry.type !== 'custom').every(entry => entry.layout.visibility === 'none'));
    const writes = h.writes(); layer.setTime(11 * HOUR);
    await new Promise(resolve => setTimeout(resolve, 40));
    assert.equal(h.writes(), writes);
    creating = false; observerCallback();
    assert.ok([...h.layers.values()].filter(entry => entry.type !== 'custom').every(entry => entry.layout.visibility === 'visible'));
    assert.ok(h.writes() > writes);
    layer.setTime(null);
    assert.equal(h.container.dataset.routePointCount, '0');
    assert.equal(h.container.dataset.locationHistoryTime, 'current');
  } finally { layer.destroy(); }
  assert.equal(disconnected, true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { historyAtTime, locationAt, historyTrail, interpolateGreatCircle, splitAntimeridian, prepareHistorySamples, flightAltitude } from '../src/location-history-model.js';
import { createLocationHistoryLayer } from '../src/location-history.js';
import { distanceMeters } from '../src/location-model.js';
import { createDemoLocationHistory } from '../src/demo-location-history.js';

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
  let writes = 0, repaints = 0;
  const map = {
    getContainer: () => container,
    getSource: id => sources.get(id),
    addSource: (id, spec) => sources.set(id, { data: spec.data, setData(data) { this.data = data; writes++; } }),
    removeSource: id => sources.delete(id),
    getLayer: id => layers.get(id), addLayer: spec => layers.set(spec.id, spec), removeLayer: id => layers.delete(id),
    setLayoutProperty: (id, key, value) => { layers.get(id).layout[key] = value; },
    getStyle: () => ({ layers: [{ type: 'symbol', id: 'labels' }] }),
    isStyleLoaded: () => true,
    triggerRepaint: () => { repaints++; },
    on: (type, handler) => handlers.set(type, handler),
    off: (type, handler) => { if (handlers.get(type) === handler) handlers.delete(type); },
  };
  return { map, container, sources, layers, handlers, writes: () => writes, repaints: () => repaints };
}

function animatedRouteHarness({ initialTime = 14 * HOUR, ...options } = {}) {
  const mapHarness = routeHarness(), frames = new Map(), positions = [], snapshots = [];
  let nextFrame = 0, timestamp = 0;
  const layer = createLocationHistoryLayer({
    controller: { map: mapHarness.map }, history: { samples },
    requestFrame: callback => { frames.set(++nextFrame, callback); return nextFrame; },
    cancelFrame: id => frames.delete(id), reducedMotion: () => false,
    onPosition: (position, state) => {
      positions.push(position);
      snapshots.push({ ...mapHarness.container.dataset, state });
    }, ...options,
  });
  layer.setTime(initialTime, { immediate: true });
  function step() {
    timestamp += 16;
    const callbacks = [...frames.values()];
    frames.clear();
    for (const callback of callbacks) callback(timestamp);
  }
  return { ...mapHarness, frames, positions, snapshots, layer, step,
    settle() {
      for (let count = 0; count < 600 && frames.size; count++) {
        assert.equal(frames.size, 1, 'one animation follows the latest target');
        step();
      }
      assert.equal(frames.size, 0, 'seeking finishes instead of leaving an idle frame loop');
    },
  };
}

test('an adjacent flight seek moves from the presented position without immediately jumping to its target', () => {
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
    assert.equal(h.snapshots.at(-1).trailFrameTime, String(shown.timestamp), 'GPU geometry is published before camera/light consumers see this time');
    near(Number(h.snapshots.at(-1).trailEndLongitude), shown.longitude);
    near(Number(h.snapshots.at(-1).trailEndLatitude), shown.latitude);
    assert.equal(h.sources.size, 0, 'trail rendering never waits on an asynchronous GeoJSON source');
    h.settle();
    assert.deepEqual(h.layer.getPosition(), target);
    assert.equal(h.container.dataset.locationHistorySettling, 'false');
  } finally { h.layer.destroy(); }
});

test('a month jump publishes only the exact destination and gives the camera the original endpoint once', () => {
  const history = createDemoLocationHistory({ today: '2026-11-28' });
  const h = animatedRouteHarness({ history, initialTime: null });
  try {
    const from = h.layer.getPosition(), before = h.positions.length;
    const targetTime = Date.parse('2026-08-14T12:00:00Z');
    h.layer.setTime(targetTime);
    const destination = historyAtTime(history.samples, targetTime), snapshot = h.snapshots.at(-1);
    assert.equal(h.frames.size, 0, 'a discontinuous jump does not replay months of intermediate flights');
    assert.equal(h.positions.length, before + 1, 'only the requested point is published, never the intervening India trip');
    assert.deepEqual(h.layer.getPosition(), destination);
    assert.ok(Math.abs(destination.longitude - 2.17) < .1, 'the endpoint is the selected Barcelona visit');
    assert.deepEqual(snapshot.state.cameraFrom, from);
    assert.equal(snapshot.state.settled, true);
    assert.equal(snapshot.trailFrameTime, String(targetTime));
    assert.equal(snapshot.routePointCount, '0', 'a direct date jump has no invented motion tail');
    h.layer.setTime(targetTime + HOUR / 2);
    assert.equal('cameraFrom' in h.snapshots.at(-1).state, false, 'the discontinuity hint never leaks into the next frame');
  } finally { h.layer.destroy(); }
});

test('explicit immediate, reduced-motion and hidden updates do not invent a camera excursion', () => {
  for (const mode of ['immediate', 'reduced', 'hidden']) {
    const h = animatedRouteHarness({ initialTime: null, reducedMotion: () => mode === 'reduced' });
    try {
      if (mode === 'hidden') {
        h.container.dataset.mapScope = 'friends';
        h.container.dispatchEvent(new Event('map-scope-change'));
      }
      h.layer.setTime(10 * HOUR, { immediate: mode === 'immediate' });
      assert.equal(h.frames.size, 0);
      assert.equal(h.layer.getPosition().timestamp, 10 * HOUR);
      assert.equal('cameraFrom' in h.snapshots.at(-1).state, false);
    } finally { h.layer.destroy(); }
  }
});

test('rapid retargeting reverses one pending seek and settles at the exact requested dwell time', () => {
  const h = animatedRouteHarness();
  try {
    h.layer.setTime(7 * HOUR);
    h.step(); h.step(); h.step();
    const beforeReverse = h.layer.getPosition();
    h.layer.setTime(beforeReverse.timestamp + (14 * HOUR - beforeReverse.timestamp) * .8);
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

test('reversing travel grows the tail only from the new distance travelled', () => {
  const h = animatedRouteHarness({ initialTime: 10 * HOUR });
  try {
    h.layer.setTime(10 * HOUR + 1000, { interacting: true });
    h.step();
    const before = h.layer.getPlayback().cursor;
    h.layer.setTime(10 * HOUR - 1000, { interacting: true });
    assert.equal(h.container.dataset.trailDirection, '1', 'intent alone cannot flip the displayed tail');
    h.step();
    const travelled = Math.abs(h.layer.getPlayback().cursor - before);
    assert.equal(h.container.dataset.trailDirection, '-1');
    near(Number(h.container.dataset.trailTravel), travelled);
    assert.ok(travelled < 1000, 'a small reversal does not instantly draw a full flight tail');
    near(Number(h.container.dataset.trailEndLongitude), h.layer.getPosition().longitude);
    near(Number(h.container.dataset.trailEndLatitude), h.layer.getPosition().latitude);
  } finally { h.layer.destroy(); }
});

test('manual zoom redraws tail length without moving or republishing the historical dot', () => {
  const h = animatedRouteHarness({ initialTime: 10 * HOUR });
  try {
    h.layer.setTime(11 * HOUR, { interacting: true });
    for (let i = 0; i < 5; i++) h.step();
    const pending = h.frames.size;
    let zoom = 16;
    h.map.getZoom = () => zoom;
    const position = h.layer.getPosition(), publications = h.positions.length, paints = h.repaints();
    h.handlers.get('zoom')();
    assert.equal(h.repaints(), paints, 'a zoom that leaves the clamped tail length unchanged reuses its snapshot');
    assert.equal(h.positions.length, publications, 'zoom does not trigger camera following again');
    assert.deepEqual(h.layer.getPosition(), position);
    const closePoints = Number(h.container.dataset.routePointCount);
    zoom = 2;
    h.handlers.get('zoom')();
    assert.ok(Number(h.container.dataset.routePointCount) > closePoints);
    assert.ok(h.repaints() > paints, 'a genuinely changed tail length redraws');
    near(Number(h.container.dataset.trailEndLongitude), position.longitude);
    near(Number(h.container.dataset.trailEndLatitude), position.latitude);
    assert.equal(h.frames.size, pending, 'manual zoom does not add another route animation');
  } finally { h.layer.destroy(); }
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
    assert.equal(h.container.dataset.trailFrameTime, String(10 * HOUR));
    assert.equal(h.container.dataset.routePointCount, '0', 'nonanimated positions do not create a frozen trail');
    h.container.dataset.mapScope = 'friends';
    h.container.dispatchEvent(new Event('map-scope-change'));
    assert.equal(h.container.dataset.locationHistoryVisible, 'false');
    const renderedTime = h.container.dataset.trailFrameTime;
    layer.setTime(12 * HOUR);
    assert.equal(h.container.dataset.trailFrameTime, renderedTime, 'hidden history does not rebuild GPU snapshots');
    layer.setTime(null);
    assert.equal(layer.getPosition().historical, false);
    h.container.dataset.mapScope = 'personal';
    h.container.dispatchEvent(new Event('map-scope-change'));
    assert.equal(h.container.dataset.locationHistoryVisible, 'true');
    assert.equal(h.container.dataset.trailFrameTime, 'current');
    assert.equal(h.container.dataset.trailEndLongitude, '');
    assert.equal(h.container.dataset.routePointCount, '0');
    // Republish All for consumers (location-sharing) that mounted after this layer.
    const count = positions.length; layer.setTime(null);
    assert.equal(positions.length, count + 1);
  } finally { layer.destroy(); }
  assert.equal(h.sources.size, 0); assert.equal(h.layers.size, 0); assert.equal(h.handlers.size, 0);
});

test('creation hides routes and restores the latest point in one synchronous snapshot', t => {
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
    for (const time of [8 * HOUR, 9 * HOUR, 10 * HOUR]) {
      layer.setTime(time);
      assert.equal(h.container.dataset.trailFrameTime, String(time));
      near(Number(h.container.dataset.locationHistoryLongitude), layer.getPosition().longitude, .000001);
      near(Number(h.container.dataset.locationHistoryLatitude), layer.getPosition().latitude, .000001);
    }
    assert.equal(h.writes(), 0, 'no worker writes can lag or overtake the rendered dot');
    assert.equal(h.container.dataset.routePointCount, '0');
    assert.equal(h.container.dataset.locationHistoryMode, 'flight');
    creating = true; observerCallback();
    assert.equal(h.container.dataset.locationHistoryVisible, 'false');
    const renderedTime = h.container.dataset.trailFrameTime;
    layer.setTime(11 * HOUR);
    assert.equal(h.container.dataset.trailFrameTime, renderedTime);
    creating = false; observerCallback();
    assert.equal(h.container.dataset.locationHistoryVisible, 'true');
    assert.equal(h.container.dataset.trailFrameTime, String(11 * HOUR));
    assert.equal(h.container.dataset.routePointCount, '0');
    layer.setTime(null);
    assert.equal(h.container.dataset.routePointCount, '0');
    assert.equal(h.container.dataset.locationHistoryTime, 'current');
  } finally { layer.destroy(); }
  assert.equal(disconnected, true);
});

test('every forward and reverse playback frame shares one exact path endpoint with its presented dot', () => {
  const h = animatedRouteHarness();
  try {
    for (const target of [8 * HOUR, 13 * HOUR, 9 * HOUR]) {
      h.layer.setTime(target);
      for (let index = 0; index < 600 && h.frames.size; index++) {
        h.step();
        const point = h.layer.getPosition(), frame = h.snapshots.at(-1);
        assert.equal(frame.trailFrameTime, String(point.timestamp));
        near(Number(frame.trailEndLongitude), point.longitude);
        near(Number(frame.trailEndLatitude), point.latitude);
        assert.equal(frame.state.targetPosition.timestamp, target);
        assert.equal(frame.state.settled, h.layer.getPlayback().settled);
        if (h.container.dataset.routePointCount !== '0') {
          near(Number(h.container.dataset.trailEndLongitude), point.longitude);
          near(Number(h.container.dataset.trailEndLatitude), point.latitude);
        }
      }
      assert.equal(h.frames.size, 0);
      assert.equal(h.layer.getPosition().timestamp, target);
    }
  } finally { h.layer.destroy(); }
});


test('a stopped tail retracts into the dot, fades away and leaves no idle animation', () => {
  const h = animatedRouteHarness({ initialTime: 10 * HOUR });
  try {
    h.layer.setTime(11 * HOUR);
    for (let i = 0; i < 100 && !h.layer.getPlayback().settled; i++) h.step();
    const position = h.layer.getPosition(), publications = h.positions.length;
    const initialLength = Number(h.container.dataset.trailTravel);
    assert.ok(initialLength > 0);
    assert.equal(h.frames.size, 1, 'one finite drain continues after arrival');
    h.step();
    const length = Number(h.container.dataset.trailTravel);
    assert.ok(length < initialLength);
    assert.equal(h.container.dataset.trailDraining, 'true');
    h.step();
    assert.ok(Number(h.container.dataset.trailTravel) < length);
    assert.equal(h.positions.length, publications, 'draining never moves or republishes the parked point');
    assert.deepEqual(h.layer.getPosition(), position);
    h.settle();
    assert.equal(h.container.dataset.routePointCount, '0');
    assert.equal(h.container.dataset.trailTravel, '0');
    assert.equal(h.container.dataset.trailDraining, 'false');
    assert.equal(h.frames.size, 0);
    h.step();
    assert.equal(h.positions.length, publications);
  } finally { h.layer.destroy(); }
});

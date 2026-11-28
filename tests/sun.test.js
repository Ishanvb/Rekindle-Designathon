import test from 'node:test';
import assert from 'node:assert/strict';
import { subsolarPoint, lightPositionFor, nightFeatures } from '../src/sun.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

test('subsolar point matches known solstice/equinox positions', () => {
  // June solstice 2026 ~08:24 UTC: sun over the Tropic of Cancer.
  near(subsolarPoint(new Date('2026-06-21T08:24:00Z')).latitude, 23.44, 0.1);
  // December solstice: Tropic of Capricorn.
  near(subsolarPoint(new Date('2026-12-21T20:50:00Z')).latitude, -23.44, 0.1);
  // Around 12:00 UTC the sun is near the Greenwich meridian (± equation of time).
  near(subsolarPoint(new Date('2026-11-28T12:00:00Z')).longitude, 0, 4);
  // 17:35 UTC on demo day: overhead the Pacific off South America, roughly 87°W, 21°S.
  const demo = subsolarPoint(new Date('2026-11-28T17:35:00Z'));
  near(demo.longitude, -86.9, 0.5);
  near(demo.latitude, -21.4, 0.3);
});

test('light position is a valid MapLibre [radial, azimuthal, polar] triple', () => {
  const position = lightPositionFor({ latitude: 10, longitude: -40 });
  assert.equal(position.length, 3);
  assert.ok(position.every(Number.isFinite));
  assert.ok(position[2] >= 0 && position[2] <= 180);
});

test('night hemisphere excludes the subsolar point and covers the antipode side', () => {
  const sun = { latitude: -21, longitude: -87 };
  const [terminator] = nightFeatures(sun).features;
  const ring = terminator.geometry.coordinates[0];
  assert.deepEqual(ring[0], ring.at(-1));
  // Night is on the north-pole side when the sun is south of the equator.
  assert.equal(ring.at(-2)[1], 89.9);
  // On the sun's meridian only the polar night (north of ~69°N) is dark;
  // on the opposite meridian night reaches down to ~69°S.
  near(ring.find(([lng]) => Math.abs(lng - -87) < 1.5)[1], 69, 1.5);
  near(ring.find(([lng]) => Math.abs(lng - 93) < 1.5)[1], -69, 1.5);
});

test('street-zoom light follows the local sun but keeps roofs lit from above', async () => {
  const { localLightPositionFor } = await import('../src/sun.js');
  const sun = subsolarPoint(new Date('2026-11-28T17:35:00Z')); // ~12:35 in Toronto
  const [, azimuth, polar] = localLightPositionFor(sun, { latitude: 43.65, longitude: -79.38 });
  near(azimuth, 180, 25);           // midday sun is in the southern sky
  assert.ok(polar <= 35);           // clamped near overhead (real zenith angle ~65°)
  // Afternoon to the east of the sun → light from the west-southwest.
  const [, pmAzimuth] = localLightPositionFor(sun, { latitude: 41.39, longitude: 2.17 });
  assert.ok(pmAzimuth > 180 && pmAzimuth < 300);
  const raw = localLightPositionFor(sun, { latitude: 43.65, longitude: -79.38 }, { maxPolar: 180 });
  near(raw[2], 65, 3);
});

test('timeline sunlight visibly advances with scrub phase and retains seasonal latitude', async () => {
  const { timelineSunPoint, TIMELINE_SUN_DEGREES_PER_STEP } = await import('../src/sun.js');
  const now = new Date('2026-11-28T17:35:00Z');
  const first = timelineSunPoint('2026-06-21', { now, phase: -1 });
  const middle = timelineSunPoint(Date.parse('2026-06-21T12:00:00Z'), { now, phase: -.5 });
  const wrap = n => ((n + 180) % 360 + 360) % 360 - 180;
  near(wrap(middle.longitude - first.longitude), TIMELINE_SUN_DEGREES_PER_STEP / 2, .00001);
  near(first.latitude, 23.44, .1);
  const dayOne = timelineSunPoint('2026-11-27', { now });
  const dayTwo = timelineSunPoint('2026-11-28', { now });
  near(wrap(dayTwo.longitude - dayOne.longitude), 35, .00001);
});

test('All and malformed dates restore the actual sun; extreme phase stays finite', async () => {
  const { timelineSunPoint } = await import('../src/sun.js');
  const now = new Date('2026-11-28T17:35:00Z');
  const actual = subsolarPoint(now);
  for (const date of [null, undefined, 'not a date', '2026-02-30', NaN, Infinity]) {
    assert.deepEqual(timelineSunPoint(date, { now, phase: -20 }), actual);
  }
  const extreme = timelineSunPoint('2026-06-21', { now, phase: 1e20 });
  assert.ok(Number.isFinite(extreme.longitude) && extreme.longitude >= -180 && extreme.longitude < 180);
  assert.ok(Math.abs(extreme.latitude) <= 23.5);
});

test('sun interpolation crosses the dateline without a full reversal and clamps progress', async () => {
  const { interpolateSunPoint } = await import('../src/sun.js');
  const from = { latitude: -20, longitude: 170 }, to = { latitude: 20, longitude: -170 };
  assert.deepEqual(interpolateSunPoint(from, to, .5), { latitude: 0, longitude: -180 });
  assert.deepEqual(interpolateSunPoint(from, to, -10), from);
  assert.deepEqual(interpolateSunPoint(from, to, 10), to);
  assert.deepEqual(interpolateSunPoint(from, to, NaN), from);
});

function sunlightHarness(zoom = 2) {
  const handlers = new Map(), frames = new Map(), sources = new Map();
  const container = { dataset: {} };
  let nextFrame = 0, light = { color: '#fff', intensity: .4 }, writes = 0, lightWrites = 0;
  const map = {
    getContainer: () => container,
    getZoom: () => zoom,
    getCenter: () => ({ lat: 43.65, lng: -79.38 }),
    getLight: () => light,
    setLight: value => { light = value; lightWrites++; },
    getSource: key => sources.get(key),
    addSource: (key, value) => sources.set(key, { data: value.data, setData(data) { this.data = data; writes++; } }),
    addLayer() {},
    getStyle: () => ({ layers: [{ type: 'symbol', id: 'labels' }] }),
    isStyleLoaded: () => true,
    on: (event, handler) => handlers.set(event, handler),
    off: (event, handler) => { if (handlers.get(event) === handler) handlers.delete(event); },
  };
  return {
    map, container, handlers, frames,
    options: { now: () => new Date('2026-11-28T17:35:00Z'),
      requestFrame: callback => { frames.set(++nextFrame, callback); return nextFrame; },
      cancelFrame: id => frames.delete(id), reducedMotion: () => false },
    state: () => ({ light, writes, lightWrites }),
    setZoom: value => { zoom = value; handlers.get('moveend')?.(); },
    step(timestamp) { const callbacks = [...frames.values()]; frames.clear(); for (const callback of callbacks) callback(timestamp); },
  };
}

test('street scrubbing only stores time; globe entry applies it and All resets the live sun', async () => {
  const { installSunlight } = await import('../src/sun.js');
  const h = sunlightHarness(15), sun = installSunlight(h.map, h.options);
  try {
    const baseline = h.state();
    sun.setTimelineTime('2026-06-21', { phase: -3, animate: false });
    sun.setTimelineTime('2026-06-22', { phase: -2.8, animate: false });
    assert.equal(h.state().writes, baseline.writes);
    assert.equal(h.state().lightWrites, baseline.lightWrites);
    assert.equal(h.frames.size, 0);
    h.setZoom(2);
    assert.equal(h.container.dataset.sunlightMode, 'timeline');
    assert.ok(h.state().writes > baseline.writes);
    sun.setTimelineTime(null, { animate: false });
    const actual = subsolarPoint(h.options.now());
    near(Number(h.container.dataset.sunLongitude), actual.longitude, .01);
    assert.equal(h.container.dataset.sunlightMode, 'live');
  } finally { sun.destroy(); }
  assert.equal(h.handlers.size, 0);
  assert.equal(h.frames.size, 0);
});

test('sun step animations finish, reverse without queuing, and tear down cleanly', async () => {
  const { installSunlight } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    sun.setTimelineTime('2026-06-21', { phase: -1 });
    assert.equal(h.frames.size, 1);
    h.step(0); h.step(200);
    sun.setTimelineTime('2026-06-20', { phase: -2 });
    assert.equal(h.frames.size, 1);
    h.step(201); h.step(500); h.step(700);
    assert.equal(h.frames.size, 0);
    sun.setTimelineTime(null);
    assert.equal(h.frames.size, 1);
  } finally { sun.destroy(); }
  assert.equal(h.frames.size, 0);
  assert.equal(h.handlers.size, 0);
});

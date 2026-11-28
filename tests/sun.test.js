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

const pointInRing = (point, ring) => {
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const a = ring[index], b = ring[previous];
    if ((a[1] > point[1]) !== (b[1] > point[1])
      && point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
};
const covered = (feature, point) => feature.geometry.coordinates.some(polygon => pointInRing(point, polygon[0]));

test('night caps cover actual darkness without equinox, dateline or polar seams', () => {
  for (const latitude of [-23, -.1, 0, .1, 23]) for (const longitude of [-179, 0, 179]) {
    const features = nightFeatures({ latitude, longitude }).features;
    assert.equal(features.length, 48);
    for (const feature of features) {
      for (const [ring] of feature.geometry.coordinates) {
        assert.deepEqual(ring[0], ring.at(-1));
        assert.ok(ring.every(([lng, lat]) => Number.isFinite(lng) && Math.abs(lng) <= 180 && Number.isFinite(lat) && Math.abs(lat) <= 90));
      }
      for (let lat = -85; lat <= 85; lat += 10) for (let lng = -175; lng < 180; lng += 20) {
        const rad = Math.PI / 180;
        const elevation = Math.asin(Math.sin(lat * rad) * Math.sin(latitude * rad)
          + Math.cos(lat * rad) * Math.cos(latitude * rad) * Math.cos((lng - longitude) * rad)) / rad;
        // Ignore points within subpixel boundary sampling error.
        if (Math.abs(elevation - feature.properties.elevation) < .6) continue;
        assert.equal(covered(feature, [lng, lat]), elevation < feature.properties.elevation,
          `sun ${latitude},${longitude}; point ${lat},${lng}; band ${feature.properties.elevation}`);
      }
    }
  }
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

test('timeline sunlight matches the selected UTC time and season, independent of rail phase', async () => {
  const { timelineSunPoint } = await import('../src/sun.js');
  const now = new Date('2026-11-28T17:35:00Z');
  for (const timestamp of ['2026-03-20T05:42:00Z', '2026-06-21T20:15:00Z', '2026-11-28T23:50:00Z']) {
    assert.deepEqual(timelineSunPoint(Date.parse(timestamp), { now, phase: -100 }), subsolarPoint(new Date(timestamp)));
  }
  const start = timelineSunPoint('2026-11-07', { now, phase: -1 });
  const next = timelineSunPoint('2026-11-08', { now, phase: -100 });
  const wrap = n => ((n + 180) % 360 + 360) % 360 - 180;
  near(wrap(next.longitude - start.longitude), 0, .2); // Same UTC noon; small equation-of-time change.
  const evening = timelineSunPoint(Date.parse('2026-11-07T18:00:00Z'), { now });
  near(wrap(evening.longitude - start.longitude), -90, .2);
  near(timelineSunPoint('2026-06-21', { now }).latitude, 23.44, .1);
  near(timelineSunPoint('2026-12-21', { now }).latitude, -23.44, .1);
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
  const handlers = new Map(), frames = new Map(), sources = new Map(), layers = [];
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
    addLayer(layer) { layers.push(layer); },
    getStyle: () => ({ layers: [{ type: 'symbol', id: 'labels' }] }),
    isStyleLoaded: () => true,
    on: (event, handler) => handlers.set(event, handler),
    off: (event, handler) => { if (handlers.get(event) === handler) handlers.delete(event); },
  };
  return {
    map, container, handlers, frames, layers,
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

test('sun retargeting stays continuous through rapid reversals and settles without an idle loop', async () => {
  const { installSunlight } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    sun.setTimelineTime('2026-11-07', { animate: false });
    sun.setTimelineTime(Date.parse('2026-11-07T18:00:00Z'));
    assert.equal(h.frames.size, 1);
    h.step(0); h.step(16);
    const before = Number(h.container.dataset.sunUnwrappedLongitude);
    sun.setTimelineTime(Date.parse('2026-11-07T06:00:00Z'));
    assert.equal(h.frames.size, 1, 'one running chase is retargeted, never queued');
    h.step(32);
    const reversed = Number(h.container.dataset.sunUnwrappedLongitude);
    assert.ok(reversed > before, 'reversing the timeline reverses sunlight immediately');
    assert.ok(reversed - before <= 3, 'a reversal stays below the 180°/s speed bound');
    for (let frame = 3; frame < 150 && h.frames.size; frame++) h.step(frame * 16);
    assert.equal(h.frames.size, 0);
    const writes = h.state().writes; h.step(4000); assert.equal(h.state().writes, writes);
    sun.setTimelineTime(null); assert.equal(h.frames.size, 1);
  } finally { sun.destroy(); }
  assert.equal(h.frames.size, 0); assert.equal(h.handlers.size, 0);
});

test('unwrapped sunlight preserves a full westward turn during continuous 24-hour scrubbing', async () => {
  const { installSunlight } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    const start = Date.parse('2026-11-07T12:00:00Z');
    sun.setTimelineTime(start, { animate: false });
    const initial = Number(h.container.dataset.sunUnwrappedLongitude);
    for (let hour = 1; hour <= 24; hour++) sun.setTimelineTime(start + hour * 3600000, { animate: false });
    near(Number(h.container.dataset.sunUnwrappedLongitude) - initial, -360, .2);
    const writes = h.state().writes;
    h.handlers.get('moveend')?.({ timelineFollow: true });
    assert.equal(h.state().writes, writes, 'timeline-follow camera frames do not rebuild night geometry');
  } finally { sun.destroy(); }
});

test('large noon-to-noon jumps discard skipped revolutions and do not queue spins', async () => {
  const { installSunlight, timelineSunPoint } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    sun.setTimelineTime('2026-08-12', { animate: false });
    const initial = Number(h.container.dataset.sunUnwrappedLongitude);
    for (const date of ['2026-11-20', '2026-08-14', '2026-10-04', '2026-11-28']) sun.setTimelineTime(date);
    assert.equal(h.frames.size, 1);
    for (let frame = 0; frame < 200 && h.frames.size; frame++) h.step(frame * 16);
    assert.equal(h.frames.size, 0);
    near(Number(h.container.dataset.sunLongitude), timelineSunPoint('2026-11-28').longitude, .01);
    assert.ok(Math.abs(Number(h.container.dataset.sunUnwrappedLongitude) - initial) < 15, 'skipped days do not accumulate rotation');
  } finally { sun.destroy(); }
});

test('reduced motion applies the selected time immediately without animation frames', async () => {
  const { installSunlight, timelineSunPoint } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, { ...h.options, reducedMotion: () => true });
  try {
    const time = Date.parse('2026-08-14T03:00:00Z');
    sun.setTimelineTime(time);
    assert.equal(h.frames.size, 0);
    near(Number(h.container.dataset.sunLongitude), timelineSunPoint(time).longitude, .01);
    near(Number(h.container.dataset.sunLatitude), timelineSunPoint(time).latitude, .01);
  } finally { sun.destroy(); }
});

test('48 subtle twilight bands retain the original six-band cumulative darkness', async () => {
  const { installSunlight } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    const opacity = h.layers.find(layer => layer.id === 'night-shade').paint['fill-opacity'];
    near(1 - (1 - opacity[4]) ** 48, 1 - (1 - .16) ** 6, 1e-12);
    near(1 - (1 - opacity[6]) ** 48, 1 - (1 - .1) ** 6, 1e-12);
    assert.ok(opacity[4] < .022, 'individual boundaries have at most roughly 2% contrast');
  } finally { sun.destroy(); }
});

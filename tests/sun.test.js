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
  const handlers = new Map(), frames = new Map(), sources = new Map();
  const container = { dataset: {} }, installations = [];
  let nextFrame = 0, light = { color: '#fff', intensity: .4 }, lightWrites = 0;
  let nightWrites = 0, nightSun = null, nightDestroyed = false;
  const night = {
    install: before => installations.push(before),
    setSun: sun => { nightSun = { ...sun }; nightWrites++; },
    destroy: () => { nightDestroyed = true; },
  };
  const map = {
    getContainer: () => container,
    getZoom: () => zoom,
    getCenter: () => ({ lat: 43.65, lng: -79.38 }),
    getLight: () => light,
    setLight: value => { light = value; lightWrites++; },
    addSource: (key, value) => sources.set(key, value),
    getStyle: () => ({ layers: [{ type: 'symbol', id: 'labels' }] }),
    isStyleLoaded: () => true,
    on: (event, handler) => handlers.set(event, handler),
    off: (event, handler) => { if (handlers.get(event) === handler) handlers.delete(event); },
  };
  return {
    map, container, handlers, frames, sources, installations,
    options: { now: () => new Date('2026-11-28T17:35:00Z'),
      requestFrame: callback => { frames.set(++nextFrame, callback); return nextFrame; },
      cancelFrame: id => frames.delete(id), reducedMotion: () => false,
      createNight: () => night },
    state: () => ({ light, lightWrites, nightWrites, nightSun, nightDestroyed }),
    setZoom: (value, event) => { zoom = value; handlers.get('moveend')?.(event); },
    step(timestamp) { const callbacks = [...frames.values()]; frames.clear(); for (const callback of callbacks) callback(timestamp); },
  };
}

test('street scrubbing only stores time; globe entry applies it and All resets the live sun', async () => {
  const { installSunlight } = await import('../src/sun.js');
  const h = sunlightHarness(15), sun = installSunlight(h.map, h.options);
  try {
    const baseline = h.state();
    sun.setTimelineTime('2026-06-21', { animate: false });
    sun.setTimelineTime('2026-06-22', { animate: false });
    assert.equal(h.state().nightWrites, baseline.nightWrites);
    assert.equal(h.state().lightWrites, baseline.lightWrites);
    assert.equal(h.frames.size, 0);
    h.setZoom(2);
    assert.equal(h.container.dataset.sunlightMode, 'timeline');
    assert.ok(h.state().nightWrites > baseline.nightWrites);
    sun.setTimelineTime(null, { animate: false });
    const actual = subsolarPoint(h.options.now());
    near(h.state().nightSun.longitude, actual.longitude, .0001);
    assert.equal(h.container.dataset.sunlightMode, 'live');
  } finally { sun.destroy(); }
  assert.equal(h.handlers.size, 0);
  assert.equal(h.frames.size, 0);
  assert.equal(h.state().nightDestroyed, true);
});

test('timeline-follow zoom crossings apply stored sunlight once without redundant uniform work', async () => {
  const { installSunlight, timelineSunPoint } = await import('../src/sun.js');
  const h = sunlightHarness(13.4), sun = installSunlight(h.map, h.options);
  try {
    const selectedTime = Date.parse('2026-08-14T12:00:00Z');
    const initial = h.state();
    sun.setTimelineTime(selectedTime);
    assert.equal(h.frames.size, 0, 'street selection only stores the timeline light');
    assert.equal(h.state().lightWrites, initial.lightWrites);
    h.setZoom(2, { timelineFollow: true });
    const selected = timelineSunPoint(selectedTime);
    near(h.state().nightSun.longitude, selected.longitude, .0001);
    near(h.state().nightSun.latitude, selected.latitude, .0001);
    assert.equal(h.container.dataset.sunlightMode, 'timeline');
    const globe = h.state();
    assert.equal(globe.lightWrites, initial.lightWrites + 1);
    assert.equal(globe.nightWrites, initial.nightWrites + 1);
    for (const zoom of [1.8, 1.5, 1.2]) h.setZoom(zoom, { timelineFollow: true });
    assert.deepEqual(h.state(), globe, 'same-visibility camera frames do no extra light work');
    h.setZoom(13, { timelineFollow: true });
    const live = subsolarPoint(h.options.now());
    near(Number(h.container.dataset.sunLongitude), live.longitude, .01);
    near(Number(h.container.dataset.sunLatitude), live.latitude, .01);
    assert.equal(h.state().lightWrites, globe.lightWrites + 1);
    assert.equal(h.state().nightWrites, globe.nightWrites, 'street entry does not update hidden night uniforms');
    sun.setTimelineTime(null);
    h.setZoom(2, { timelineFollow: true });
    near(h.state().nightSun.longitude, live.longitude, .0001);
    assert.equal(h.container.dataset.sunlightMode, 'live');
    assert.equal(h.frames.size, 0);
  } finally { sun.destroy(); }
});

test('presented timeline timestamps drive sunlight immediately through reversals with no independent chase', async () => {
  const { installSunlight, timelineSunPoint } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    sun.setTimelineTime('2026-11-07', { animate: false });
    for (const hour of [18, 19, 16, 8, 6, 14]) {
      const time = Date.parse(`2026-11-07T${String(hour).padStart(2, '0')}:00:00Z`);
      const writes = h.state().nightWrites;
      sun.setTimelineTime(time, { continuous: true });
      near(h.state().nightSun.longitude, timelineSunPoint(time).longitude, .0001);
      near(h.state().nightSun.latitude, timelineSunPoint(time).latitude, .0001);
      assert.equal(h.state().nightWrites, writes + 1, 'the presented frame updates the GPU immediately');
      assert.equal(h.frames.size, 0, 'no secondary animation can lag behind the ruler');
    }
    const writes = h.state().nightWrites;
    h.step(4000);
    assert.equal(h.state().nightWrites, writes, 'no idle repaint after the ruler stops');
  } finally { sun.destroy(); }
});

test('September 25 to 24 makes one full quick turn in the presented 160ms ruler animation', async () => {
  const { installSunlight, timelineSunPoint } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    const start = Date.parse('2026-09-25T12:00:00Z');
    sun.setTimelineTime(start, { animate: false });
    const initial = Number(h.container.dataset.sunUnwrappedLongitude);
    let previous = initial;
    for (let step = 1; step <= 10; step++) {
      const time = start - step / 10 * 86400000;
      sun.setTimelineTime(time, { continuous: true });
      h.step(step * 16);
      const longitude = Number(h.container.dataset.sunUnwrappedLongitude);
      assert.ok(longitude > previous, 'moving back one day turns eastward continuously');
      near(h.state().nightSun.longitude, timelineSunPoint(time).longitude, .0001);
      assert.equal(h.frames.size, 0);
      previous = longitude;
    }
    near(previous - initial, 360, .2);
    const writes = h.state().nightWrites;
    h.handlers.get('moveend')?.({ timelineFollow: true });
    assert.equal(h.state().nightWrites, writes, 'timeline-follow camera frames add no solar work');
  } finally { sun.destroy(); }
});

test('a direct adjacent-day request keeps its full turn and finishes in 160ms', async () => {
  const { installSunlight } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    sun.setTimelineTime('2026-09-25', { animate: false });
    const initial = Number(h.container.dataset.sunUnwrappedLongitude);
    sun.setTimelineTime('2026-09-24');
    let previous = initial;
    for (let frame = 0; frame <= 10; frame++) {
      h.step(frame * 16);
      const longitude = Number(h.container.dataset.sunUnwrappedLongitude);
      assert.ok(longitude >= previous);
      previous = longitude;
    }
    assert.equal(h.frames.size, 0);
    near(previous - initial, 360, .2);
  } finally { sun.destroy(); }
});

test('large direct jumps use a short orientation blend and settle within 250ms without queued spins', async () => {
  const { installSunlight, timelineSunPoint } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    sun.setTimelineTime('2026-08-12', { animate: false });
    const initial = Number(h.container.dataset.sunUnwrappedLongitude);
    for (const date of ['2026-11-20', '2026-08-14', '2026-10-04', '2026-11-28']) {
      sun.setTimelineTime(date, { continuous: true });
      assert.equal(h.frames.size, 1, 'replace the pending orientation blend');
    }
    let frames = 0;
    while (h.frames.size && frames < 16) h.step(frames++ * 16);
    assert.equal(h.frames.size, 0);
    assert.ok(frames * 16 <= 250);
    near(h.state().nightSun.longitude, timelineSunPoint('2026-11-28').longitude, .0001);
    assert.ok(Math.abs(Number(h.container.dataset.sunUnwrappedLongitude) - initial) < 15, 'skipped days do not accumulate rotation');
  } finally { sun.destroy(); }
});

test('a new presented frame interrupts a direct-jump blend immediately', async () => {
  const { installSunlight, timelineSunPoint } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    sun.setTimelineTime('2026-08-12', { animate: false });
    sun.setTimelineTime('2026-11-28');
    h.step(0);
    assert.equal(h.frames.size, 1);
    const time = Date.parse('2026-11-28T18:00:00Z');
    sun.setTimelineTime(time, { continuous: true });
    assert.equal(h.frames.size, 0);
    near(h.state().nightSun.longitude, timelineSunPoint(time).longitude, .0001);
  } finally { sun.destroy(); }
});

test('reduced motion applies the selected time immediately without animation frames', async () => {
  const { installSunlight, timelineSunPoint } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, { ...h.options, reducedMotion: () => true });
  try {
    const time = Date.parse('2026-08-14T03:00:00Z');
    sun.setTimelineTime(time);
    assert.equal(h.frames.size, 0);
    near(h.state().nightSun.longitude, timelineSunPoint(time).longitude, .0001);
    near(h.state().nightSun.latitude, timelineSunPoint(time).latitude, .0001);
  } finally { sun.destroy(); }
});

test('sunlight installs the static GPU renderer without GeoJSON sources and cleans up on destroy', async () => {
  const { installSunlight } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  assert.deepEqual(h.installations, ['labels']);
  h.handlers.get('style.load')();
  assert.deepEqual(h.installations, ['labels', 'labels'], 'delegate style reloads to the idempotent renderer');
  assert.equal(h.sources.size, 0, 'solar updates no longer rebuild 48 GeoJSON caps');
  sun.setTimelineTime('2026-08-14');
  assert.equal(h.frames.size, 1);
  sun.destroy();
  assert.equal(h.frames.size, 0);
  assert.equal(h.handlers.size, 0);
  assert.equal(h.state().nightDestroyed, true);
});


test('unchanged manual camera-end events do not rewrite the map light style', async () => {
  const { installSunlight } = await import('../src/sun.js');
  const h = sunlightHarness(), sun = installSunlight(h.map, h.options);
  try {
    const before = h.state().lightWrites;
    for (let index = 0; index < 60; index++) h.handlers.get('moveend')?.({});
    assert.equal(h.state().lightWrites, before);
    sun.setTimelineTime('2026-09-25', { animate: false });
    assert.ok(h.state().lightWrites > before, 'changed solar orientation still updates native atmosphere');
  } finally { sun.destroy(); }
});

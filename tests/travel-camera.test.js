import test from 'node:test';
import assert from 'node:assert/strict';
import { createTravelCamera, travelFrame, travelCity } from '../src/travel-camera.js';
import { minimumGlobeZoom } from '../src/globe-view.js';

const normalize = (zoom, latitude) => zoom - Math.log2(Math.cos(latitude * Math.PI / 180));
const start = { longitude: -79.4, latitude: 43.65 };
const finish = { longitude: 2.17, latitude: 41.4 };
const toronto = { longitude: -79.3832, latitude: 43.6532 };
const barcelona = { longitude: 2.1686, latitude: 41.3874 };
function harness({ zoom = 13.4, latitude = start.latitude, reduced = false } = {}) {
  let camera = { center: { lng: start.longitude, lat: latitude }, zoom, pitch: 22, bearing: 18 };
  let id = 0, now = 0;
  const frames = new Map(), calls = [], container = { dataset: {} };
  const map = {
    getCenter: () => ({ ...camera.center }), getZoom: () => camera.zoom,
    getPitch: () => camera.pitch, getBearing: () => camera.bearing,
    getMinZoom: () => -.85, getMaxZoom: () => 20, getContainer: () => container,
    jumpTo(options, tag) {
      calls.push({ options: { ...options }, tag });
      if (options.zoom !== undefined) camera.zoom = options.zoom;
      else if (camera.zoom < 8 && options.center) camera.zoom = normalize(camera.zoom, camera.center.lat) + Math.log2(Math.cos(options.center[1] * Math.PI / 180));
      if (options.center) camera.center = { lng: options.center[0], lat: options.center[1] };
      for (const field of ['pitch', 'bearing']) if (options[field] !== undefined) camera[field] = options[field];
    },
  };
  const controller = createTravelCamera(map, { requestFrame: callback => { frames.set(++id, callback); return id; },
    cancelFrame: key => frames.delete(key), reducedMotion: () => reduced });
  function step(count = 1) {
    for (let index = 0; index < count; index++) {
      now += 1000 / 60;
      const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(now));
    }
  }
  function settle() { for (let index = 0; frames.size && index < 1200; index++) step(); assert.equal(frames.size, 0); }
  return { controller, map, calls, frames, step, settle, container, setCamera: value => { camera = { ...camera, ...value }; } };
}

test('starting a city scrub pulls back for context without waiting for long travel', () => {
  const h = harness();
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: { longitude: -79.405, latitude: 43.655 } });
  h.step(60);
  assert.ok(Math.abs(h.map.getZoom() - 11.85) < .01);
  assert.ok(h.map.getZoom() > 10, 'a short city move does not unnecessarily show the world');
  assert.deepEqual(h.calls[0].tag, { autoTilt: true, timelineFollow: true });
  h.controller.destroy();
});

test('distant intent frames both A and B around their great-circle midpoint', () => {
  const h = harness();
  const target = travelFrame(start, finish);
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: finish });
  h.step(150);
  assert.ok(Math.abs(h.map.getCenter().lng - target.center.longitude) < .001);
  assert.ok(Math.abs(h.map.getCenter().lat - target.center.latitude) < .001);
  assert.ok(h.map.getZoom() < 3);
  const wide = normalize(h.map.getZoom(), h.map.getCenter().lat);
  h.controller.follow({ longitude: -5, latitude: 43 }, { interacting: true, settled: false, targetPosition: finish });
  h.step(90);
  assert.ok(normalize(h.map.getZoom(), h.map.getCenter().lat) > wide + 2, 'approach tightens instead of retaining globe scale');
  h.controller.destroy();
});

test('release finishes within 400ms at useful regional context without idle motion', () => {
  const h = harness();
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: finish }); h.step(60);
  const wide = normalize(h.map.getZoom(), h.map.getCenter().lat);
  h.controller.follow(finish, { interacting: false, settled: true, targetPosition: finish });
  h.step(24);
  assert.equal(h.frames.size, 0);
  assert.deepEqual(h.map.getCenter(), { lng: barcelona.longitude, lat: barcelona.latitude });
  assert.ok(Math.abs(h.map.getZoom() - 12.0) < .001);
  const count = h.calls.length; h.step(180); assert.equal(h.calls.length, count);
  h.controller.destroy();
});

test('an already wide manual view stays wide regardless of route-clock distance', () => {
  const h = harness({ zoom: 1.2, latitude: 0 });
  h.controller.follow({ longitude: 0, latitude: 0 }, { interacting: true, settled: false,
    journeyDistance: 100_000_000, targetPosition: { longitude: .001, latitude: .001 } });
  h.step(80);
  assert.ok(Math.abs(normalize(h.map.getZoom(), h.map.getCenter().lat) - 1.2) < 1e-6);
  h.controller.destroy();
});

test('manual interruption cancels all pending camera motion and recaptures the next user view', () => {
  const h = harness();
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: finish }); h.step(6);
  h.controller.interrupt(); assert.equal(h.frames.size, 0);
  const count = h.calls.length; h.step(120); assert.equal(h.calls.length, count);
  h.setCamera({ zoom: 9, pitch: 0, bearing: 0 });
  const userScale = normalize(9, h.map.getCenter().lat);
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: start }); h.step(90);
  assert.ok(Math.abs(normalize(h.map.getZoom(), h.map.getCenter().lat) - userScale) < .001);
  h.controller.destroy(); h.controller.follow(finish, { interacting: true }); assert.equal(h.frames.size, 0);
});

test('reduced motion frames immediately and focuses the arrival without a loop', () => {
  const h = harness({ reduced: true });
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: finish });
  assert.ok(h.map.getZoom() < 3); assert.equal(h.frames.size, 0);
  h.controller.follow(finish, { interacting: false, settled: true, targetPosition: finish });
  assert.ok(Math.abs(h.map.getZoom() - 12.0) < .001); assert.equal(h.frames.size, 0);
  assert.deepEqual(h.map.getCenter(), { lng: barcelona.longitude, lat: barcelona.latitude });
  h.controller.destroy();
});

test('arc framing uses the short date-line path and the polar great-circle midpoint', () => {
  const dateline = travelFrame({ longitude: 179, latitude: 10 }, { longitude: -179, latitude: 10 });
  assert.ok(Math.abs(dateline.center.longitude) > 179.9);
  assert.ok(dateline.distance < 250_000);
  const polar = travelFrame({ longitude: 77.1, latitude: 28.6 }, { longitude: -79.6, latitude: 43.7 });
  assert.ok(polar.center.latitude > 65);
  assert.ok(Number.isFinite(polar.scale));
  assert.ok(polar.scale < 2);
});

test('same-position settled updates preserve the current view without starting work', () => {
  const h = harness();
  h.controller.follow(start, { settled: true, targetPosition: start });
  assert.deepEqual(h.calls[0].options, { center: [start.longitude, start.latitude] });
  assert.equal(h.frames.size, 0); assert.equal(h.map.getZoom(), 13.4);
  h.controller.destroy();
});

test('a discontinuous same-city seek stays close regardless of irrelevant route distance', () => {
  const h = harness();
  const nearby = { longitude: -79.36, latitude: 43.65 };
  h.controller.follow(nearby, { cameraFrom: start, targetPosition: nearby, settled: true, interacting: true,
    longTravel: true, journeyDistance: 30_000_000 });
  h.step(24);
  assert.equal(h.frames.size, 0);
  assert.ok(Math.abs(h.map.getZoom() - 11.85) < .001);
  assert.deepEqual(h.map.getCenter(), { lng: toronto.longitude, lat: toronto.latitude });
  h.controller.destroy();
});

test('a long discontinuous seek eases to its city in one bounded move', () => {
  const h = harness();
  h.controller.follow(finish, { cameraFrom: start, targetPosition: finish, settled: true });
  assert.equal(h.calls.length, 0, 'the first follow does not hard-jump the camera');
  h.step(24);
  assert.equal(h.frames.size, 0);
  assert.deepEqual(h.map.getCenter(), { lng: barcelona.longitude, lat: barcelona.latitude });
  assert.ok(Math.abs(h.map.getZoom() - 12.0) < .001);
  assert.ok(h.calls.length > 1 && h.calls.length <= 24);
  h.controller.destroy();
});

test('the next local seek restores the original local context instead of inheriting globe scale', () => {
  const h = harness();
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: finish }); h.step(90);
  assert.ok(h.map.getZoom() < 3);
  h.controller.follow(finish, { interacting: false, settled: true, targetPosition: finish }); h.step(24);
  h.controller.follow(finish, { interacting: true, settled: false, targetPosition: finish }); h.step(90);
  assert.ok(Math.abs(h.map.getZoom() - 12.0) < .001);
  h.controller.destroy();
});

test('direction-aware arc framing fits both endpoints inside the phone safe area', () => {
  for (const destination of [finish, { longitude: -79.4, latitude: 15 }, { longitude: 77.1, latitude: 28.6 }]) {
    const fit = travelFrame(start, destination), r = 512 * 2 ** fit.scale / (2 * Math.PI);
    const camera = 844 / (2 * Math.tan(36.87 * Math.PI / 360));
    const rad = Math.PI / 180, lat = fit.center.latitude * rad;
    for (const end of [start, destination]) {
      const endLat = end.latitude * rad, delta = (end.longitude - fit.center.longitude) * rad;
      const east = Math.cos(endLat) * Math.sin(delta);
      const north = Math.cos(lat) * Math.sin(endLat) - Math.sin(lat) * Math.cos(endLat) * Math.cos(delta);
      const normal = Math.sin(lat) * Math.sin(endLat) + Math.cos(lat) * Math.cos(endLat) * Math.cos(delta);
      const perspective = camera / (camera + r * (1 - normal));
      assert.ok(Math.abs(r * east * perspective) <= (390 - 56) / 2 + .01);
      assert.ok(Math.abs(r * north * perspective) <= (844 - 440) / 2 + .01);
    }
  }
});


test('a paused airborne point keeps safe globe context, then ground arrival regains a close view', () => {
  const h = harness();
  const flight = { longitude: -35, latitude: 50, mode: 'flight', altitude: 11_000 };
  h.controller.follow(flight, { settled: true, targetPosition: flight }); h.step(24);
  assert.equal(h.frames.size, 0);
  assert.ok(h.map.getZoom() <= 4.2 + 1e-9, 'camera remains well above the raised flight point');
  h.controller.follow(finish, { settled: false, interacting: true, targetPosition: finish }); h.step(90);
  h.controller.follow(finish, { settled: true, interacting: false, targetPosition: finish }); h.step(24);
  assert.equal(h.frames.size, 0);
  assert.ok(h.map.getZoom() > 11, 'landing promptly restores useful city context');
  h.controller.destroy();
});

test('an airborne destination also caps framing with reduced motion', () => {
  const h = harness({ reduced: true });
  const flight = { ...start, mode: 'flight', altitude: 9_000 };
  h.controller.follow(start, { settled: false, interacting: true, targetPosition: flight });
  assert.ok(h.map.getZoom() <= 4.2 + 1e-9);
  assert.equal(h.frames.size, 0);
  h.controller.destroy();
});


test('street samples across Barcelona share one stable overview with no queued follow motion', () => {
  const h = harness();
  h.controller.follow(finish, { interacting: true, settled: false, targetPosition: finish }); h.step(24);
  const baseline = h.map.getCenter(), zoom = h.map.getZoom(), count = h.calls.length;
  for (const point of [
    { longitude: 2.1744, latitude: 41.4036 },
    { longitude: 2.1765, latitude: 41.3805 },
    { longitude: 2.1866, latitude: 41.4022 },
    { longitude: 2.1874, latitude: 41.3893 },
  ]) {
    h.controller.follow(point, { interacting: true, settled: false, targetPosition: point }); h.step(24);
    assert.deepEqual(h.map.getCenter(), baseline);
    assert.equal(h.map.getZoom(), zoom);
  }
  assert.equal(h.calls.length, count, 'moving around this city does not keep moving the camera');
  assert.equal(h.frames.size, 0);
  h.controller.destroy();
});

test('city selection has a stable entry/exit band rather than flickering at the boundary', () => {
  const city = travelCity(barcelona);
  const edge = { longitude: barcelona.longitude, latitude: barcelona.latitude + .27 };
  assert.equal(travelCity(edge), null, '30km is outside the entry radius');
  assert.equal(travelCity(edge, city).id, 'barcelona', 'an existing city remains selected through the exit band');
  assert.equal(travelCity({ ...edge, latitude: barcelona.latitude + .34 }, city), null);
  assert.equal(travelCity({ ...barcelona, mode: 'flight', altitude: 9_000 }, city), null);
});

test('rapid changes replace the camera target and finish on the latest city without a queue', () => {
  const h = harness();
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: start }); h.step(4);
  h.controller.follow(finish, { interacting: true, settled: false, targetPosition: finish }); h.step(4);
  h.controller.follow(start, { interacting: false, settled: true, targetPosition: start }); h.step(24);
  assert.equal(h.frames.size, 0);
  assert.deepEqual(h.map.getCenter(), { lng: toronto.longitude, lat: toronto.latitude });
  assert.ok(Math.abs(h.map.getZoom() - 11.85) < .001);
  const count = h.calls.length; h.step(60); assert.equal(h.calls.length, count);
  h.controller.destroy();
});


test('polar travel respects the destination-latitude globe size floor throughout its camera ease', () => {
  const h = harness();
  const delhi = { longitude: 77.209, latitude: 28.6139 };
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: delhi }); h.step(24);
  assert.equal(h.frames.size, 0);
  for (const { options } of h.calls) {
    assert.ok(options.zoom >= minimumGlobeZoom({ latitude: options.center[1] }) - 1e-9);
    assert.ok(Number.isFinite(options.zoom));
  }
  h.controller.destroy();
});

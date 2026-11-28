import test from 'node:test';
import assert from 'node:assert/strict';
import { createTravelCamera, travelFrame } from '../src/travel-camera.js';

const normalize = (zoom, latitude) => zoom - Math.log2(Math.cos(latitude * Math.PI / 180));
const start = { longitude: -79.4, latitude: 43.65 };
const finish = { longitude: 2.17, latitude: 41.4 };
const journey = { longTravel: true, remainingDistance: 6_500_000, journeyDistance: 6_500_000, settled: false };
function harness({ zoom = 13.4, latitude = start.latitude, reduced = false } = {}) {
  let camera = { center: { lng: start.longitude, lat: latitude }, zoom, pitch: 22, bearing: 18 };
  let id = 0, now = 0;
  const frames = new Map(), calls = [], container = { dataset: {} };
  const map = {
    getCenter: () => ({ ...camera.center }), getZoom: () => camera.zoom,
    getPitch: () => camera.pitch, getBearing: () => camera.bearing,
    getMinZoom: () => 0, getMaxZoom: () => 20, getContainer: () => container,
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
  assert.ok(h.map.getZoom() < 11.85);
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
  assert.ok(normalize(h.map.getZoom(), h.map.getCenter().lat) <= wide + .01, 'approach does not zoom back in');
  h.controller.destroy();
});

test('release finishes within 400ms and keeps the resulting overview instead of zooming home', () => {
  const h = harness();
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: finish }); h.step(60);
  const wide = normalize(h.map.getZoom(), h.map.getCenter().lat);
  h.controller.follow(finish, { interacting: false, settled: true, targetPosition: finish });
  h.step(24);
  assert.equal(h.frames.size, 0);
  assert.deepEqual(h.map.getCenter(), { lng: finish.longitude, lat: finish.latitude });
  assert.ok(normalize(h.map.getZoom(), finish.latitude) <= wide + .01);
  const count = h.calls.length; h.step(180); assert.equal(h.calls.length, count);
  h.controller.destroy();
});

test('an already wide manual view stays wide regardless of route-clock distance', () => {
  const h = harness({ zoom: .5, latitude: 0 });
  h.controller.follow({ longitude: 0, latitude: 0 }, { interacting: true, settled: false,
    journeyDistance: 100_000_000, targetPosition: { longitude: .001, latitude: .001 } });
  h.step(80);
  assert.ok(Math.abs(normalize(h.map.getZoom(), h.map.getCenter().lat) - .5) < 1e-6);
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

test('reduced motion frames immediately and retains the overview when released', () => {
  const h = harness({ reduced: true });
  h.controller.follow(start, { interacting: true, settled: false, targetPosition: finish });
  assert.ok(h.map.getZoom() < 3); assert.equal(h.frames.size, 0);
  h.controller.follow(finish, { interacting: false, settled: true, targetPosition: finish });
  assert.ok(h.map.getZoom() < 3); assert.equal(h.frames.size, 0);
  assert.deepEqual(h.map.getCenter(), { lng: finish.longitude, lat: finish.latitude });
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

test('a discontinuous seek frames only its two endpoints and holds that midpoint after settling', () => {
  const h = harness();
  const nearby = { longitude: -79.36, latitude: 43.65 };
  const expected = travelFrame(start, nearby);
  h.controller.follow(nearby, { cameraFrom: start, targetPosition: nearby, settled: true, interacting: true,
    longTravel: true, journeyDistance: 30_000_000 });
  h.step(24);
  assert.equal(h.frames.size, 0, 'jump framing finishes even while the gesture remains active');
  assert.ok(h.map.getZoom() > 10, 'unrelated intermediate countries do not affect endpoint framing');
  assert.ok(Math.abs(h.map.getCenter().lng - expected.center.longitude) < 1e-9);
  assert.ok(Math.abs(h.map.getCenter().lat - expected.center.latitude) < 1e-9);
  h.controller.follow(nearby, { settled: true }); h.step(24);
  assert.ok(Math.abs(h.map.getCenter().lng - expected.center.longitude) < 1e-9, 'a redundant settled callback retains the jump midpoint');
  h.controller.follow(nearby, { interacting: true, settled: false, targetPosition: nearby });
  h.step(120);
  assert.ok(Math.abs(h.map.getCenter().lng - nearby.longitude) < 1e-6, 'a new scrub takes over framing');
  h.controller.destroy();
});

test('reduced motion applies discontinuous endpoint framing immediately', () => {
  const h = harness({ reduced: true });
  const expected = travelFrame(start, finish);
  h.controller.follow(finish, { cameraFrom: start, targetPosition: finish, settled: true });
  assert.equal(h.frames.size, 0);
  assert.ok(Math.abs(h.map.getCenter().lng - expected.center.longitude) < 1e-9);
  assert.ok(h.map.getZoom() < 3);
  h.controller.destroy();
});

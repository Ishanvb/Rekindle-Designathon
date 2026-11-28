import test from 'node:test';
import assert from 'node:assert/strict';
import { installWheelZoom } from '../src/zoom-input.js';
import { pitchForZoom, bearingForZoom } from '../src/camera.js';

function harness({ reduced = false } = {}) {
  const dom = new Map(), handlers = new Map(), frames = new Map(), calls = [];
  let frameId = 0, time = 0, zoom = 10, minimum = .5, disabled = 0, prevented = 0;
  const container = { addEventListener: (key, callback) => dom.set(key, callback), removeEventListener: key => dom.delete(key) };
  const map = { getCanvasContainer: () => container, getZoom: () => zoom, getBearing: () => bearingForZoom(zoom),
    getPitch: () => pitchForZoom(zoom), getMaxZoom: () => 20, scrollZoom: { disable: () => disabled++ },
    on: (key, callback) => handlers.set(key, callback), off: key => handlers.delete(key),
    easeTo(options, event) { calls.push({ options, event }); handlers.get('movestart')?.(event); } };
  const controller = installWheelZoom(map, { now: () => time, minimumZoom: () => minimum, reducedMotion: () => reduced,
    requestFrame: callback => { frames.set(++frameId, callback); return frameId; }, cancelFrame: id => frames.delete(id) });
  return { controller, calls, frames, dom, handlers, disabled: () => disabled, prevented: () => prevented,
    setZoom: value => zoom = value, setMinimum: value => minimum = value, setTime: value => time = value,
    wheel: (deltaY, options = {}) => dom.get('wheel')?.({ deltaY, deltaMode: 0, preventDefault: () => prevented++, ...options }),
    flush() { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback()); } };
}

test('high-frequency wheel bursts accumulate every delta into one camera retarget per frame', () => {
  const h = harness();
  for (let i = 0; i < 100; i++) h.wheel(1);
  assert.equal(h.disabled(), 1); assert.equal(h.prevented(), 100); assert.equal(h.calls.length, 0); assert.equal(h.frames.size, 1);
  h.flush(); assert.equal(h.calls.length, 1); assert.ok(Math.abs(h.calls[0].options.zoom - 8.6) < 1e-10);
  assert.equal(h.calls[0].options.duration, 150); assert.equal(h.calls[0].event.autoTilt, true);
  for (let i = 0; i < 25; i++) h.wheel(1);
  h.flush(); assert.equal(h.calls.length, 2); assert.ok(Math.abs(h.calls[1].options.zoom - 8.25) < 1e-10);
  h.controller.destroy();
});

test('wheel normalization keeps line/page/pinch deltas and bounded zoom targets', () => {
  const h = harness();
  h.wheel(1, { deltaMode: 1 }); h.wheel(1, { ctrlKey: true }); h.flush();
  assert.ok(Math.abs(h.calls[0].options.zoom - (10 - 32 * .014 - .025)) < 1e-10);
  h.wheel(1000, { deltaMode: 2 }); h.wheel(1000); h.wheel(1000); h.flush();
  assert.equal(h.calls.at(-1).options.zoom, .5);
  for (let i = 0; i < 10; i++) h.wheel(-1000); h.flush();
  assert.equal(h.calls.at(-1).options.zoom, 20);
  h.controller.destroy();
});

test('manual pointer, touch and keyboard input cancel queued zoom and recapture the actual camera', () => {
  for (const event of ['pointerdown', 'touchstart', 'keydown']) {
    const h = harness(); h.wheel(10); h.dom.get(event)(); h.flush();
    assert.equal(h.calls.length, 0); assert.equal(h.frames.size, 0);
    h.setZoom(8); h.wheel(10); h.flush();
    assert.ok(Math.abs(h.calls[0].options.zoom - 7.86) < 1e-10);
    h.controller.destroy();
  }
});

test('another camera intent cancels pending wheel work, while our own easing retains accumulation', () => {
  const h = harness(); h.wheel(10); h.handlers.get('movestart')({ timelineFollow: true }); h.flush();
  assert.equal(h.calls.length, 0);
  h.wheel(10); h.flush(); h.wheel(10); h.flush();
  assert.ok(Math.abs(h.calls.at(-1).options.zoom - 9.72) < 1e-10);
  h.setTime(230); h.setZoom(7); h.wheel(10); h.flush();
  assert.ok(Math.abs(h.calls.at(-1).options.zoom - 6.86) < 1e-10, 'a new wheel gesture starts from the presented camera');
  h.controller.destroy();
});

test('frame flush reapplies the current latitude limit and reduced motion remains immediate', () => {
  const h = harness({ reduced: true }); h.setZoom(2); h.wheel(1000); h.setMinimum(1.5); h.flush();
  assert.equal(h.calls[0].options.zoom, 1.5); assert.equal(h.calls[0].options.duration, 0);
  assert.equal(h.frames.size, 0); h.controller.destroy();
});

test('invalid, zero and bound-only input cannot create redundant camera work', () => {
  const h = harness(); h.wheel(NaN); h.wheel(Infinity); h.wheel(0); assert.equal(h.frames.size, 0);
  h.setZoom(.5); h.wheel(1000); h.flush(); assert.equal(h.calls.length, 0);
  h.controller.destroy();
});

test('destroy removes handlers and queued work without a late camera retarget', () => {
  const h = harness(); h.wheel(50); h.controller.destroy(); h.controller.destroy(); h.flush();
  assert.equal(h.calls.length, 0); assert.equal(h.frames.size, 0); assert.equal(h.handlers.size, 0); assert.equal(h.dom.size, 0);
});

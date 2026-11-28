import test from 'node:test';
import assert from 'node:assert/strict';
import { initTimeline } from '../src/timeline.js';

// Minimal DOM surface for exercising the real input/render loop without a
// browser dependency. Geometry, RAF timing and reduced motion are deterministic.
const abortGroups = new WeakMap();
class Element extends EventTarget {
  constructor() {
    super();
    this.dataset = {}; this.children = []; this.attributes = new Map(); this.className = '';
    this.clientWidth = 362; this.capture = new Set(); this.value = '';
    const values = new Map();
    this.style = { setProperty: (key, value) => values.set(key, value), getPropertyValue: key => values.get(key) || '' };
    this.classList = {
      add: (...names) => { this.className = [...new Set([...this.className.split(' ').filter(Boolean), ...names])].join(' '); },
      remove: (...names) => { this.className = this.className.split(' ').filter(name => !names.includes(name)).join(' '); },
      contains: name => this.className.split(' ').includes(name),
    };
  }
  set innerHTML(value) {
    this.markup = value; this.elements = new Map();
    for (const match of value.matchAll(/class="([^"]+)"/g)) {
      const element = new Element(); element.className = match[1];
      for (const name of match[1].split(' ')) this.elements.set(`.${name}`, element);
    }
  }
  querySelector(selector) { return this.elements.get(selector); }
  append(element) { element.parent = this; this.children.push(element); }
  remove() { this.parent.children = this.parent.children.filter(element => element !== this); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name); }
  getBoundingClientRect() { return { left: 0, width: this.clientWidth }; }
  setPointerCapture(id) { this.capture.add(id); }
  hasPointerCapture(id) { return this.capture.has(id); }
  releasePointerCapture(id) { this.capture.delete(id); }
  focus() {}
  animate() { return { cancel() {} }; }
  addEventListener(type, listener, options = {}) {
    super.addEventListener(type, listener, { ...options, signal: undefined });
    if (!options.signal) return;
    let removals = abortGroups.get(options.signal);
    if (!removals) {
      removals = []; abortGroups.set(options.signal, removals);
      options.signal.addEventListener('abort', () => removals.forEach(remove => remove()), { once: true });
    }
    removals.push(() => this.removeEventListener(type, listener, options));
  }
}

function harness(t, { reduced = false } = {}) {
  const originals = Object.fromEntries(['document', 'matchMedia', 'ResizeObserver'].map(key => [key, globalThis[key]]));
  globalThis.document = { createElement: () => new Element() };
  const motion = { matches: reduced };
  globalThis.matchMedia = () => motion;
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  const container = new Element(), frames = new Map(), scrub = [], settled = [];
  let frameId = 0, timestamp = 0;
  const timeline = initTimeline(container, {
    requestFrame: callback => { frames.set(++frameId, callback); return frameId; },
    cancelFrame: id => frames.delete(id), now: () => timestamp,
    onScrub: payload => scrub.push(payload), onSettle: date => settled.push(date),
  });
  timeline.setRange('2026-11-01', '2026-11-28');
  const rail = container.querySelector('.timeline-rail'), tape = container.querySelector('.timeline-tape');
  const emit = (target, type, fields = {}) => {
    const event = new Event(type, { cancelable: true });
    Object.assign(event, fields); target.dispatchEvent(event);
  };
  const step = () => {
    timestamp += 16;
    const callbacks = [...frames.values()]; frames.clear();
    for (const callback of callbacks) callback(timestamp);
  };
  t.after(() => {
    timeline.destroy();
    for (const [key, value] of Object.entries(originals)) {
      if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
    }
  });
  return { timeline, container, rail, tape, frames, scrub, settled, motion, emit, step,
    flush() {
      for (let count = 0; count < 240 && frames.size; count++) {
        assert.equal(frames.size, 1, 'input owns one finite animation loop'); step();
      }
      assert.equal(frames.size, 0);
    },
    pointer(type, x) { emit(rail, type, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: x }); },
    key(key) { emit(rail, 'keydown', { key }); },
  };
}

test('drag input is sampled by one RAF chase and publishes signed presented velocity plus release', t => {
  const h = harness(t), original = h.scrub.at(-1).phase;
  h.pointer('pointerdown', 200);
  assert.equal(h.scrub.at(-1).interacting, true);
  h.pointer('pointermove', 250); h.pointer('pointermove', 300);
  assert.equal(h.frames.size, 1);
  assert.equal(h.scrub.at(-1).phase, original, 'raw pointer events do not jump the presented ruler');
  h.step();
  assert.ok(h.scrub.at(-1).phase < original);
  assert.ok(h.scrub.at(-1).scrubVelocity < 0);
  assert.ok(h.scrub.at(-1).phase > -1, 'first frame takes a small step toward the multi-day target');
  h.pointer('pointerup', 300);
  assert.equal(h.scrub.at(-1).interacting, false, 'release metadata arrives before the settle frame');
  assert.equal(h.timeline.getSelection(), '2026-11-26', 'release adds no inertia beyond the final finger target');
  for (let count = 0; count < 10; count++) h.step();
  assert.equal(h.frames.size, 0, 'release settles within 160ms instead of continuing to feed a long catch-up');
  assert.equal(h.scrub.at(-1).scrubVelocity, 0);
  assert.equal(h.scrub.at(-1).interacting, false);
  assert.ok(h.scrub.every(payload => Number.isFinite(payload.scrubVelocity)));
  const publications = h.scrub.length; h.step(); assert.equal(h.scrub.length, publications);
});

test('the ruler follows the finger in both directions while dates move oppositely', t => {
  const h = harness(t), input = h.container.querySelector('.timeline-date-input');
  input.value = '2026-11-14'; h.emit(input, 'change');
  const translation = () => Number.parseFloat(h.tape.style.transform.match(/translate3d\(([-\d.]+)px/)[1]);
  const initialTranslation = translation(), initialPhase = h.scrub.at(-1).phase;
  h.pointer('pointerdown', 100); h.pointer('pointermove', 100 + 44 / .72); h.flush();
  assert.ok(Math.abs(translation() - initialTranslation - 44) < .001, 'rightward dragging moves the tape right');
  assert.equal(h.timeline.getSelection(), '2026-11-12');
  assert.equal(h.scrub.at(-1).phase, initialPhase - 2);
  h.pointer('pointerup', 100 + 44 / .72); h.flush();
  h.pointer('pointerdown', 200); h.pointer('pointermove', 200 - 44 / .72); h.flush();
  assert.ok(Math.abs(translation() - initialTranslation) < .001, 'leftward dragging moves the tape back left');
  assert.equal(h.timeline.getSelection(), '2026-11-14');
  assert.equal(h.scrub.at(-1).phase, initialPhase);
  h.pointer('pointerup', 200 - 44 / .72); h.flush();
});

test('long date jumps and All reset publish only their destination, never intervening months', t => {
  const h = harness(t);
  h.timeline.setRange('2026-01-01', '2026-11-28');
  const input = h.container.querySelector('.timeline-date-input');
  h.scrub.length = 0;
  input.value = '2026-02-04'; h.emit(input, 'change');
  assert.equal(h.frames.size, 0);
  assert.equal(h.scrub.length, 1);
  assert.equal(h.scrub[0].date, Date.parse('2026-02-04T12:00:00Z'));
  assert.equal(h.scrub[0].scrubVelocity, 0);
  for (const [key, expected] of [['End', null], ['Home', Date.parse('2026-01-01T12:00:00Z')]]) {
    h.scrub.length = 0; h.key(key);
    assert.equal(h.frames.size, 0);
    assert.equal(h.scrub.length, 1);
    assert.equal(h.scrub[0].date, expected);
  }
  h.pointer('pointerdown', 150); h.scrub.length = 0; h.pointer('pointerup', 150);
  assert.equal(h.frames.size, 0);
  assert.equal(h.scrub.length, 1);
  assert.equal(h.scrub[0].date, null);
  assert.equal(h.scrub[0].interacting, false);
});

test('neighboring day ticks share a broad morph while minor ticks remain quiet and nodes survive', t => {
  const h = harness(t); h.key('Home'); h.flush();
  const day = x => h.tape.children.find(element => element.className.split(' ').includes('timeline-tick') && Number.parseFloat(element.style.left) === x);
  const first = day(0), second = day(22);
  h.pointer('pointerdown', 100);
  h.pointer('pointermove', 100 - 11 / .72);
  h.flush();
  assert.equal(day(0), first); assert.equal(day(22), second, 'visible tick elements keep their identity');
  assert.ok(Number.parseFloat(first.style.getPropertyValue('--tick-height')) > 20);
  assert.ok(Number.parseFloat(second.style.getPropertyValue('--tick-height')) > 20);
  for (const minor of h.tape.children.filter(element => element.className.startsWith('timeline-minor'))) {
    assert.equal(minor.style.getPropertyValue('--tick-height'), '9.000px', 'subdivisions do not create extra gold pulses');
  }
  h.pointer('pointerup', 100 - 11 / .72); h.flush();
  h.pointer('pointerdown', 40); h.pointer('pointerup', 40); h.flush();
  assert.equal(h.timeline.getSelection(), null, 'a tap still resets to All');
  const all = h.tape.children.find(element => element.className.includes('timeline-tick--all'));
  assert.equal(all.style.getPropertyValue('--tick-height'), '4.000px');
  assert.equal(all.style.getPropertyValue('--tick-width'), '4.000px');
  assert.equal(all.style.getPropertyValue('--tick-color'), 'rgba(255.00,255.00,255.00,1.0000)');
  const future = h.tape.children.filter(element => element.classList.contains('is-future'));
  assert.ok(future.length > 0, 'the right edge of All includes future marks');
  for (const minor of h.tape.children.filter(element => element.className.startsWith('timeline-minor'))) {
    const isFuture = minor.classList.contains('is-future');
    assert.equal(minor.style.getPropertyValue('--tick-height'), isFuture ? '3.000px' : '9.000px');
    if (isFuture) {
      assert.ok(Number.parseFloat(minor.style.left) > Number.parseFloat(all.style.left));
      assert.ok(minor.classList.contains('is-outside'));
      assert.equal(minor.style.getPropertyValue('--tick-width'), '3.000px', 'future marks have equal round-dot dimensions');
    }
  }
  h.key('ArrowLeft'); h.flush();
  assert.equal(all.style.getPropertyValue('--tick-height'), '4.000px', 'All stays a dot away from the centre');
  assert.equal(all.style.getPropertyValue('--tick-width'), '4.000px');
});

test('wheel input coalesces, then settles with interacting false and finite velocity', async t => {
  const h = harness(t), start = h.scrub.at(-1).phase;
  for (let count = 0; count < 4; count++) h.emit(h.rail, 'wheel', { deltaX: 0, deltaY: 25, deltaMode: 0 });
  assert.equal(h.frames.size, 1);
  assert.equal(h.scrub.at(-1).phase, start);
  h.step();
  assert.equal(h.scrub.at(-1).interacting, true);
  assert.ok(h.scrub.at(-1).scrubVelocity < 0);
  await new Promise(resolve => setTimeout(resolve, 155));
  assert.equal(h.scrub.at(-1).interacting, false);
  h.flush();
  assert.equal(h.scrub.at(-1).scrubVelocity, 0);
  assert.equal(h.settled.length, 1);
});

test('reduced motion retains direct scrubbing and keyboard/date-picker navigation without queued frames', t => {
  const h = harness(t, { reduced: true });
  h.pointer('pointerdown', 200); h.pointer('pointermove', 300);
  assert.equal(h.frames.size, 0);
  assert.ok(h.scrub.at(-1).phase < -1);
  h.pointer('pointerup', 300);
  assert.equal(h.scrub.at(-1).interacting, false);
  assert.equal(h.scrub.at(-1).scrubVelocity, 0);
  h.key('End'); assert.equal(h.timeline.getSelection(), null);
  const input = h.container.querySelector('.timeline-date-input');
  input.value = '2026-11-12'; h.emit(input, 'change');
  assert.equal(h.timeline.getSelection(), '2026-11-12');
  assert.equal(h.frames.size, 0);
  h.timeline.destroy();
  assert.equal(h.frames.size, 0);
});

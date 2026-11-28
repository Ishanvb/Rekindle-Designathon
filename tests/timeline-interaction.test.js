import test from 'node:test';
import assert from 'node:assert/strict';
import { initTimeline } from '../src/timeline.js';

// Minimal DOM surface for exercising the real input/render loop without a
// browser dependency. Geometry, RAF timing and reduced motion are deterministic.
const abortGroups = new WeakMap();
class Element extends EventTarget {
  constructor() {
    super();
    this.work = { attributes: 0, text: 0, bounds: 0, transforms: 0 };
    this.dataset = {}; this.children = []; this.attributes = new Map(); this.className = '';
    this.clientWidth = 362; this.capture = new Set(); this.value = '';
    const values = new Map();
    this.style = { setProperty: (key, value) => values.set(key, value), getPropertyValue: key => values.get(key) || '' };
    let transform = '';
    Object.defineProperty(this.style, 'transform', { get: () => transform,
      set: value => { this.work.transforms++; transform = value; } });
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
  set textContent(value) { this.work.text++; this.text = value; }
  get textContent() { return this.text || ''; }
  setAttribute(name, value) { this.work.attributes++; this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name); }
  getBoundingClientRect() { this.work.bounds++; return { left: 0, width: this.clientWidth }; }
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
  let resizeCallback;
  globalThis.ResizeObserver = class { constructor(callback) { resizeCallback = callback; } observe() {} disconnect() {} };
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
  return { timeline, container, rail, tape, frames, scrub, settled, motion, emit, step, resize: () => resizeCallback(),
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

test('long date jumps and All jumps publish only their destination, never intervening months', t => {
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
  // A tap on a date glides the tape to All; a tap at All glides back. The tape
  // visibly scrolls, but playback hears only the destination, once, at the start.
  const translation = () => Number.parseFloat(h.tape.style.transform.match(/translate3d\(([-\d.]+)px/)[1]);
  for (const expected of [null, Date.parse('2026-01-01T12:00:00Z')]) {
    h.pointer('pointerdown', 150); h.scrub.length = 0; h.pointer('pointerup', 150);
    assert.equal(h.scrub.length, 1);
    assert.equal(h.scrub[0].date, expected);
    assert.equal(h.scrub[0].interacting, false);
    const start = translation();
    h.step(); h.step();
    const moving = translation();
    assert.notEqual(moving, start, 'the tape is visibly scrolling');
    h.flush();
    assert.notEqual(translation(), moving, 'and arrives at the destination');
    assert.equal(h.scrub.length, 1, 'no intervening days are published during the glide');
  }
});

test('a tap on a date goes to the All dot, and a tap at All returns to that date, with corner hints', t => {
  const h = harness(t), input = h.container.querySelector('.timeline-date-input');
  const back = h.container.querySelector('.timeline-hint--back'), all = h.container.querySelector('.timeline-hint--all');
  const backDate = h.container.querySelector('.timeline-hint-date');
  assert.equal(h.timeline.getSelection(), null, 'starts at All');
  assert.equal(all.hidden, true);
  assert.equal(back.hidden, false, 'at All with no visited date, the way back is the latest day');
  assert.match(backDate.textContent, /^(Today|Nov 28)$/);
  input.value = '2026-11-14'; h.emit(input, 'change');
  assert.equal(all.hidden, false, 'on a date, the top-right hint points to All');
  assert.equal(back.hidden, true);
  h.pointer('pointerdown', 150); h.pointer('pointerup', 150); h.flush();
  assert.equal(h.timeline.getSelection(), null, 'a tap on a date jumps to All');
  assert.equal(back.hidden, false, 'at All, the top-left hint points back to the date');
  assert.equal(backDate.textContent, 'Nov 14');
  assert.equal(all.hidden, true);
  h.pointer('pointerdown', 150); h.pointer('pointerup', 150); h.flush();
  assert.equal(h.timeline.getSelection(), '2026-11-14', 'a tap at All returns to that date');
  h.emit(all, 'click');
  assert.equal(h.timeline.getSelection(), null, 'the All hint does the same jump');
  h.emit(back, 'click');
  assert.equal(h.timeline.getSelection(), '2026-11-14', 'and so does the date hint');
});

test('any tick can take the gold centre, release snaps a subdivision to a day, and All stays a dot', t => {
  const h = harness(t); h.key('Home'); h.flush();
  const mark = x => h.tape.children.find(element => Math.abs(Number.parseFloat(element.style.left) - x) < .001);
  const height = element => Number.parseFloat(element.style.getPropertyValue('--tick-height'));
  const gold = element => element.style.getPropertyValue('--tick-color').startsWith('rgba(246');
  const first = mark(0), second = mark(22), minor = mark(22 / 3), later = mark(44 / 3);
  h.pointer('pointerdown', 100);
  h.pointer('pointermove', 100 - (22 / 3) / .72);
  h.flush();
  assert.equal(mark(0), first); assert.equal(mark(22), second, 'visible tick elements keep their identity');
  assert.ok(minor.className.startsWith('timeline-minor'));
  assert.ok(gold(minor) && height(minor) > 30, 'a subdivision under the centre swells gold');
  assert.ok(!gold(first) && !gold(second), 'neighbouring day ticks are not gold');
  h.pointer('pointerup', 100 - (22 / 3) / .72); h.flush();
  assert.equal(h.timeline.getSelection(), '2026-11-01', 'release on a subdivision snaps to the nearest day');
  assert.ok(gold(first) && !gold(minor));
  h.pointer('pointerdown', 100);
  h.pointer('pointermove', 100 - (44 / 3) / .72);
  h.flush();
  assert.ok(gold(later));
  h.pointer('pointerup', 100 - (44 / 3) / .72); h.flush();
  assert.equal(h.timeline.getSelection(), '2026-11-02');
  // Ticks away from the centre are uniform: memory counts never change their size.
  const distant = h.tape.children.filter(element => !element.className.includes('is-outside') && !element.className.includes('--all')
    && Math.abs(Number.parseFloat(element.style.left) - 22) > 70);
  assert.ok(distant.every(element => [10, 7].some(base => Math.abs(height(element) - base) < .05)), 'distant ticks are uniform');
  // All is a small white dot at the right end; marks beyond it are round dots.
  h.key('End'); h.flush();
  assert.equal(h.timeline.getSelection(), null);
  const allDot = h.tape.children.find(element => element.className.includes('timeline-tick--all'));
  assert.equal(allDot.style.getPropertyValue('--tick-height'), '4.000px');
  assert.equal(allDot.style.getPropertyValue('--tick-width'), '4.000px');
  assert.equal(allDot.style.getPropertyValue('--tick-color'), 'rgba(255.00,255.00,255.00,1.0000)');
  assert.ok(h.tape.children.every(element => !gold(element)), 'nothing is gold at All');
  const future = h.tape.children.filter(element => element.classList.contains('is-future'));
  assert.ok(future.length > 0);
  for (const dot of future) {
    assert.ok(Number.parseFloat(dot.style.left) > Number.parseFloat(allDot.style.left));
    assert.equal(dot.style.getPropertyValue('--tick-height'), '3.000px');
    assert.equal(dot.style.getPropertyValue('--tick-width'), '3.000px', 'future marks have equal round-dot dimensions');
  }
  // The All dot sits on the mark grid: equal gaps to its nearest neighbours on both sides.
  const allX = Number.parseFloat(allDot.style.left);
  const xs = h.tape.children.filter(element => element !== allDot).map(element => Number.parseFloat(element.style.left));
  const leftGap = allX - Math.max(...xs.filter(x => x < allX)), rightGap = Math.min(...xs.filter(x => x > allX)) - allX;
  assert.ok(Math.abs(leftGap - rightGap) < .001, `equal spacing around All (left ${leftGap}, right ${rightGap})`);
  assert.ok(Math.abs(leftGap - 22 / 3) < .001, 'and it matches the ordinary mark spacing');
  h.key('ArrowLeft'); h.flush();
  assert.equal(allDot.style.getPropertyValue('--tick-height'), '4.000px', 'All stays a dot away from the centre');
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

test('static mode shows the ruler parked on All without input or publishing, then restores the real date', t => {
  const h = harness(t), input = h.container.querySelector('.timeline-date-input');
  const label = h.container.querySelector('.timeline-date');
  const back = h.container.querySelector('.timeline-hint--back'), all = h.container.querySelector('.timeline-hint--all');
  input.value = '2026-11-14'; h.emit(input, 'change');
  const datedTransform = h.tape.style.transform;
  h.scrub.length = 0;
  h.timeline.setStatic(true);
  assert.equal(label.textContent, 'All');
  assert.equal(h.container.dataset.selection, 'all');
  assert.ok(h.container.inert, 'not interactive');
  assert.equal(back.hidden, true); assert.equal(all.hidden, true);
  assert.notEqual(h.tape.style.transform, datedTransform, 'the ruler is drawn at the All dot');
  assert.equal(h.scrub.length, 0, 'static display publishes nothing to playback');
  assert.equal(h.timeline.getSelection(), '2026-11-14', 'the real selection is untouched');
  h.timeline.setMemories([]); // a rebuild while static stays parked on All
  assert.equal(label.textContent, 'All');
  h.timeline.setStatic(false);
  assert.equal(h.timeline.getSelection(), '2026-11-14');
  assert.notEqual(label.textContent, 'All');
  assert.equal(h.tape.style.transform, datedTransform, 'the ruler returns to the same position');
  assert.equal(h.container.inert, false);
  assert.equal(all.hidden, false, 'hints come back');
});


test('sub-day dragging measures scale once and does not rewrite unchanged labels or accessibility', t => {
  const h = harness(t), label = h.container.querySelector('.timeline-date');
  const input = h.container.querySelector('.timeline-date-input');
  input.value = '2026-11-14'; h.emit(input, 'change');
  const before = { bounds: h.rail.work.bounds, label: label.work.text, attributes: h.rail.work.attributes };
  h.pointer('pointerdown', 200);
  for (let index = 1; index <= 30; index++) { h.pointer('pointermove', 200 + index / 5); h.step(); }
  h.pointer('pointerup', 206); h.flush();
  assert.equal(h.rail.work.bounds - before.bounds, 1, 'gesture scale is read at pointerdown, never per move');
  assert.equal(label.work.text - before.label, 0, 'sub-day movement leaves the current date unchanged');
  assert.equal(h.rail.work.attributes - before.attributes, 0, 'slider ARIA is not rewritten between day boundaries');
  const transforms = h.tape.work.transforms;
  h.key('Enter'); h.flush();
  assert.ok(h.tape.work.transforms > transforms, 'returning to the All endpoint visibly glides the tape');
  const stationary = h.tape.work.transforms;
  h.key('End');
  assert.equal(h.tape.work.transforms, stationary, 'reselecting the current All endpoint does not rewrite its transform');
});


test('replacing an equal-length calendar range refreshes All hint and date input', t => {
  const h = harness(t);
  h.timeline.setRange('2026-10-01', '2026-10-28');
  assert.equal(h.timeline.getSelection(), null);
  assert.equal(h.container.querySelector('.timeline-hint-date').textContent, 'Oct 28');
  assert.equal(h.container.querySelector('.timeline-date-input').value, '2026-10-28');
});


test('resizing or tapping during an All glide never publishes the intervening tape date', t => {
  const h = harness(t);
  h.key('Home'); h.key('Enter');
  h.step(); h.step();
  h.scrub.length = 0;
  h.resize();
  assert.equal(h.scrub.length, 0, 'resize keeps the already-published All destination');
  h.pointer('pointerdown', 150);
  assert.equal(h.scrub.at(-1).date, null);
  h.pointer('pointermove', 151); h.resize();
  assert.ok(h.scrub.every(payload => payload.date === null), 'tap jitter stays on the glide destination');
  h.pointer('pointerup', 151); h.flush();
  assert.equal(h.timeline.getSelection(), '2026-11-01');
  h.key('Enter'); h.step(); h.step();
  h.pointer('pointerdown', 150); h.pointer('pointermove', 190); h.step();
  assert.notEqual(h.scrub.at(-1).date, null, 'a deliberate drag takes over the actual ruler position');
  h.pointer('pointerup', 190); h.flush();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaceView } from '../src/place/place.js';
import { PLACES } from '../src/places.js';

const stc = PLACES.find(place => place.id === 'stc-waterloo');
const pho = PLACES.find(place => place.id === 'pho-tien-thanh');
const flushPromises = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };

// Real animated paths, with explicit frame/model/animation completion ordering.
// The older lifecycle harness intentionally exercises reduced motion only.
function harness(t, { cached = false, reduced = false } = {}) {
  const frames = new Map(), timers = new Map(), animations = [], prepares = [], cameras = [];
  let next = 0, surface, sheet, back, entryPage;
  class Element extends EventTarget {
    constructor() {
      super(); this.dataset = { mapScope: 'personal' }; this.children = []; this.nodes = new Map();
      this.style = {}; this.hidden = false; this.inert = false; this.isConnected = true;
      this.className = ''; this.animations = []; this.clientWidth = 390; this.clientHeight = 40;
      const classes = new Set();
      this.classList = { contains: v => classes.has(v), add: v => classes.add(v), remove: v => classes.delete(v),
        toggle(v, on) { if (on) classes.add(v); else classes.delete(v); } };
    }
    set innerHTML(value) {
      this.markup = value; this.nodes.clear();
      if (value.includes('entry-back')) for (const key of ['.entry-back', '.entry-play', '.entry-voice']) this.nodes.set(key, new Element());
    }
    get innerHTML() { return this.markup || ''; }
    append(...children) { this.children.push(...children); }
    after(...elements) { [sheet, back, entryPage] = elements; }
    querySelector(key) { return key === '#map-surface' ? surface : this.nodes.get(key) || null; }
    querySelectorAll() { return []; }
    setAttribute() {} remove() { this.isConnected = false; } focus() {}
    replaceChildren() { this.nodes.clear(); this.children = []; }
    getAnimations() { return this.animations.filter(a => !a.done); }
    getBoundingClientRect() { return { width: 390, height: 844 }; }
    getContext() { return null; }
    setPointerCapture() {} releasePointerCapture() {}
    animate() {
      const completion = deferred();
      const animation = { done: false, finished: completion.promise,
        finish() { if (!this.done) { this.done = true; completion.resolve(); } },
        cancel() { if (!this.done) { this.done = true; completion.reject(new Error('cancelled')); } } };
      this.animations.push(animation); animations.push(animation); return animation;
    }
  }
  surface = new Element();
  const screen = new Element(), container = new Element(), doc = new Element();
  doc.head = new Element(); doc.createElement = () => new Element();
  const globals = { document: doc, window: { location: { search: '' }, matchMedia: () => ({ matches: reduced }) },
    MutationObserver: class { observe() {} disconnect() {} },
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    requestAnimationFrame: cb => { frames.set(++next, cb); return next; }, cancelAnimationFrame: id => frames.delete(id),
    setTimeout: cb => { timers.set(++next, cb); return next; }, clearTimeout: id => timers.delete(id),
  };
  const originals = new Map();
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    originals.set(key, old);
  }
  const events = new Map();
  const map = { getZoom: () => 12, getContainer: () => container, getCenter: () => ({ lng: -80, lat: 43 }),
    getPitch: () => 0, getBearing: () => 0, getPadding: () => ({}), stop() {},
    easeTo: options => cameras.push(options), jumpTo: options => cameras.push(options),
    on(name, ...args) { if (!events.has(name)) events.set(name, new Set()); events.get(name).add(args.at(-1)); },
    off(name, ...args) { events.get(name)?.delete(args.at(-1)); },
  };
  const layer = { prepare(place) { const pending = deferred(); prepares.push({ place, ...pending }); return cached ? Promise.resolve({}) : pending.promise; },
    placement: () => undefined, destroy() {} };
  const view = createPlaceView(screen, map, { loadBuildingLayer: async () => ({ createBuildingLayer: () => layer }) });
  t.after(() => {
    view.destroy();
    for (const [key, old] of originals) old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key];
  });
  const clickRow = () => {
    const row = new Element(); row.dataset.entryId = 'stc-2026-11-28';
    const event = new Event('click');
    Object.defineProperty(event, 'target', { value: { closest: selector => selector === 'button[data-entry-id]' ? row : null } });
    sheet.dispatchEvent(event);
  };
  return { view, screen, container, frames, timers, animations, prepares, cameras,
    get sheet() { return sheet; }, get back() { return back; }, get entryPage() { return entryPage; },
    flushFrame() { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(cb => cb()); },
    finishAnimations() { animations.forEach(animation => animation.finish()); }, clickRow,
    escape() { const event = new Event('keydown', { cancelable: true }); Object.defineProperty(event, 'key', { value: 'Escape' }); doc.dispatchEvent(event); },
    drag(type, y) {
      const event = new Event(type); Object.assign(event, { pointerId: 1, pointerType: 'mouse', button: 0, clientY: y });
      Object.defineProperty(event, 'target', { value: { closest: selector => selector === '.place-grabber, .place-header' ? sheet : null } });
      sheet.dispatchEvent(event);
    },
  };
}

test('cached models cannot cancel the sheet entrance, including a second visit', async t => {
  const h = harness(t, { cached: true });
  for (let visit = 0; visit < 3; visit++) {
    h.view.open(stc); await flushPromises();
    assert.equal(h.frames.size, 1, 'the sheet still owns exactly one entrance frame');
    h.flushFrame();
    assert.equal(h.sheet.hidden, false); assert.equal(h.sheet.inert, false);
    assert.equal(h.sheet.classList.contains('place-sheet--down'), false);
    h.view.close();
  }
});

test('a late model from the previous visit cannot take over a reopened place', async t => {
  const h = harness(t);
  h.view.open(stc); await flushPromises();
  h.view.close(); h.view.open(stc); await flushPromises();
  h.prepares[0].resolve({}); await flushPromises();
  assert.equal(h.screen.dataset.focusedBuilding, undefined);
  h.flushFrame(); assert.equal(h.sheet.classList.contains('place-sheet--down'), false);
  h.prepares[1].resolve({}); await flushPromises();
  assert.equal(h.screen.dataset.focusedBuilding, stc.id);
});

test('switching places ignores the earlier model and clears the close timer', async t => {
  const h = harness(t);
  h.view.open(stc); await flushPromises(); h.view.close();
  const staleHide = [...h.timers.values()][0];
  h.view.open(pho); await flushPromises(); h.flushFrame();
  staleHide(); h.prepares[0].resolve({}); await flushPromises();
  assert.equal(h.sheet.hidden, false); assert.equal(h.sheet.classList.contains('place-sheet--down'), false);
  assert.equal(h.screen.dataset.focusedBuilding, undefined);
  h.prepares[1].resolve({}); await flushPromises();
  assert.equal(h.screen.dataset.focusedBuilding, pho.id);
});

test('an interrupted sheet drag cannot leave the next sheet translated offscreen', async t => {
  const h = harness(t);
  h.view.open(stc); h.flushFrame(); h.drag('pointerdown', 0); h.drag('pointermove', 600);
  assert.equal(h.sheet.style.transform, 'translateY(600px)');
  h.view.close({ animate: false }); h.view.open(stc); h.flushFrame();
  assert.equal(h.sheet.style.transform, ''); assert.equal(h.sheet.classList.contains('is-dragging'), false);
  assert.equal(h.sheet.hidden, false); assert.equal(h.sheet.classList.contains('place-sheet--down'), false);
});

test('repeated Escape during an entry return still completes the return', async t => {
  const h = harness(t, { cached: true });
  h.view.open(stc); h.flushFrame(); h.clickRow(); await flushPromises();
  h.finishAnimations(); await flushPromises();
  assert.equal(h.entryPage.hidden, false);
  h.escape(); h.escape(); h.finishAnimations(); await flushPromises();
  assert.equal(h.entryPage.hidden, true); assert.equal(h.sheet.inert, false); assert.equal(h.back.hidden, false);
});

test('same-place selection recovers the sheet while an entry is returning', async t => {
  const h = harness(t, { cached: true });
  h.view.open(stc); h.flushFrame(); h.clickRow(); await flushPromises();
  h.escape(); h.view.selectStack([{ placeId: stc.id }]); await flushPromises(); h.flushFrame();
  h.finishAnimations(); await flushPromises();
  assert.equal(h.entryPage.hidden, true); assert.equal(h.sheet.inert, false); assert.equal(h.back.hidden, false);
  assert.equal(h.sheet.hidden, false); assert.equal(h.sheet.classList.contains('place-sheet--down'), false);
});

test('closing during an entry return then reopening leaves no old page or hide timer', async t => {
  const h = harness(t, { cached: true });
  h.view.open(stc); h.flushFrame(); h.clickRow(); await flushPromises();
  h.escape(); h.view.close(); h.view.selectMemory({ placeId: stc.id });
  await flushPromises(); h.flushFrame(); h.finishAnimations(); await flushPromises();
  assert.equal(h.entryPage.hidden, true); assert.equal(h.sheet.hidden, false);
  assert.equal(h.sheet.inert, false); assert.equal(h.timers.size, 0);
});

test('scope change and teardown invalidate pending entrances and model results', async t => {
  const h = harness(t);
  h.view.open(stc); await flushPromises();
  h.container.dispatchEvent(new Event('map-scope-change'));
  h.prepares[0].resolve({}); await flushPromises(); h.flushFrame();
  assert.equal(h.sheet.hidden, true); assert.equal(h.screen.dataset.view, undefined);
  assert.equal(h.screen.dataset.focusedBuilding, undefined); assert.equal(h.frames.size, 0);
  h.view.open(stc); await flushPromises(); h.view.destroy();
  h.prepares[1].resolve({}); await flushPromises();
  assert.equal(h.frames.size, 0); assert.equal(h.timers.size, 0);
});

test('reduced motion shows the sheet immediately without an entrance frame', async t => {
  const h = harness(t, { cached: true, reduced: true });
  h.view.open(stc); await flushPromises();
  assert.equal(h.sheet.hidden, false); assert.equal(h.sheet.classList.contains('place-sheet--down'), false);
  assert.equal(h.frames.size, 0);
});

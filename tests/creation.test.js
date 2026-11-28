import test from 'node:test';
import assert from 'node:assert/strict';
import { initCreationTray, pillExpansionClip } from '../src/creation.js';

test('pill expansion bounds and corner radius stay in local CSS pixels at every phone scale', () => {
  for (const [scaleX, scaleY] of [[1, 1], [.5, .5], [.75, .75], [.5, .75]]) {
    const tray = { left: 100, top: 200, width: 360 * scaleX, height: 280 * scaleY };
    tray.right = tray.left + tray.width; tray.bottom = tray.top + tray.height;
    const pill = { left: tray.left + 10 * scaleX, right: tray.left + 66 * scaleX,
      top: tray.top + 40 * scaleY, bottom: tray.top + 76 * scaleY, height: 36 * scaleY };
    assert.equal(pillExpansionClip({ tray, pill, width: 360, height: 280 }), 'inset(40px 294px 204px 10px round 18px)');
  }
});

function harness({ reduced = false } = {}) {
  const animations = [], selections = [], timers = new Map(), frames = new Map(); let nextId = 0;
  class Node {
    constructor(id = '') {
      this.id = id; this.dataset = {}; this.attributes = {}; this.events = new Map(); this.children = [];
      this.style = { setProperty() {} }; const classes = new Set();
      this.classList = { add: name => classes.add(name), remove: name => classes.delete(name),
        toggle: (name, value) => value ? classes.add(name) : classes.delete(name) };
    }
    setAttribute(key, value) { this.attributes[key] = value; }
    addEventListener(key, callback) { this.events.set(key, callback); }
    querySelector(key) { return this.selectors?.[key] ?? null; }
    querySelectorAll() { return this.options || []; }
    getBoundingClientRect() { return this.rect; }
    append(child) { child.parent = this; this.children.push(child); }
    remove() { this.removed = true; if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); }
    contains(node) { return this.children.includes(node); }
    focus() { document.activeElement = this; }
    dispatchEvent(event) { return this.events.get(event.type)?.(event); }
    emit(type) { return this.events.get(type)?.({ type, detail: 0 }); }
    animate(keyframes, timing) {
      let resolve, reject;
      const animation = { keyframes, timing, node: this, cancelled: false,
        finished: new Promise((yes, no) => { resolve = yes; reject = no; }),
        finish: () => resolve(), cancel() { this.cancelled = true; reject(new Error('cancelled')); } };
      animations.push(animation); return animation;
    }
  }
  const ids = ['screen', 'map-surface', 'add-button', 'add-tray', 'add-dismiss', 'close-add', 'creation-status'];
  const nodes = Object.fromEntries(ids.map(id => [id, new Node(id)]));
  const choices = new Node(), composer = new Node();
  const options = ['photo', 'note', 'audio', 'video'].map(type => {
    const option = new Node(type); option.dataset.memoryType = type; option.innerText = type;
    option.selectors = { '.creation-pill': new Node() };
    option.selectors['.creation-pill'].rect = { left: 105, right: 133, top: 220, bottom: 238, width: 28, height: 18 };
    option.rect = { left: 105, right: 275, top: 220, bottom: 251, width: 170, height: 31 };
    return option;
  });
  const tray = nodes['add-tray']; tray.offsetWidth = 360; tray.offsetHeight = 280;
  tray.rect = { left: 100, right: 280, top: 200, bottom: 340, width: 180, height: 140 };
  tray.options = options; tray.selectors = { '.creation-options': choices, '#memory-composer': composer };
  const documentStub = { querySelector: key => nodes[key.slice(1)], createElement: () => new Node(), activeElement: null,
    addEventListener() {} };
  const replacements = { document: documentStub, window: { matchMedia: () => ({ matches: reduced }) },
    getComputedStyle: () => ({ backgroundColor: '#94b6ef' }),
    requestAnimationFrame: callback => { frames.set(++nextId, callback); return nextId; }, cancelAnimationFrame: id => frames.delete(id),
    setTimeout: (callback, delay) => { timers.set(++nextId, { callback, delay }); return nextId; }, clearTimeout: id => timers.delete(id),
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } } };
  const previous = Object.fromEntries(Object.keys(replacements).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(replacements)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  const controller = initCreationTray({ onSelect: type => selections.push(type) });
  return { controller, nodes, tray, choices, composer, options, animations, selections,
    landingTimers: () => [...timers.values()].filter(timer => timer.delay === 420 * .62).length,
    land() { const [id, timer] = [...timers].find(([, timer]) => timer.delay === 420 * .62); timers.delete(id); timer.callback(); },
    restore() { for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
    } } };
}

test('closing and reopening cancels old row expansion without opening an editor in the new session', async () => {
  const h = harness();
  try {
    h.controller.open(); const oldClick = h.options[0].emit('click');
    assert.equal(h.animations[0].keyframes[0].clipPath, 'inset(40px 294px 204px 10px round 18px)');
    const oldLayer = h.animations[0].node;
    h.controller.close(); assert.equal(h.animations[0].cancelled, true); assert.equal(oldLayer.removed, true);
    assert.equal(h.landingTimers(), 0, 'close clears the delayed editor trigger');
    h.controller.open(); const newClick = h.options[1].emit('click');
    await oldClick;
    assert.deepEqual(h.selections, []);
    h.options[2].emit('click'); assert.equal(h.animations.length, 2, 'old completion cannot clear the new expanding guard');
    assert.equal(h.animations[1].timing.duration, 420);
    assert.equal(h.animations[1].timing.easing, 'cubic-bezier(.32,.72,0,1)');
    h.land(); await newClick;
    assert.deepEqual(h.selections, ['note']); assert.equal(h.composer.hidden, false);
    assert.equal(h.animations.length, 2, 'editor starts at62% while its black shape is still growing');
    h.animations[1].finish(); await Promise.resolve(); await Promise.resolve();
    assert.equal(h.animations.length, 3, 'only the new session starts its editor fade');
    assert.equal(h.animations[2].timing.duration, 260);
    h.controller.close(); assert.equal(h.animations[2].cancelled, true); assert.equal(h.animations[2].node.removed, true);
    await Promise.resolve(); await Promise.resolve();
    assert.equal(h.tray.children.length, 0);
  } finally { h.restore(); }
});

test('reduced motion skips expansion and closed choices ignore clicks', async () => {
  const h = harness({ reduced: true });
  try {
    await h.options[0].emit('click'); assert.deepEqual(h.selections, [], 'closed choices cannot select an editor');
    h.controller.open(); await h.options[0].emit('click');
    assert.deepEqual(h.selections, ['photo']); assert.equal(h.animations.length, 0);
    h.controller.showChoices(); assert.equal(h.choices.hidden, false); assert.equal(h.composer.hidden, true);
    h.controller.close();
  } finally { h.restore(); }
});


test('returning to choices cancels the visible editor fade before a new selection', async () => {
  const h = harness();
  try {
    h.controller.open(); const first = h.options[0].emit('click');
    h.land(); await first;
    h.animations[0].finish(); await Promise.resolve(); await Promise.resolve();
    const fade = h.animations[1];
    h.controller.showChoices();
    assert.equal(fade.cancelled, true); assert.equal(fade.node.removed, true);
    assert.equal(h.choices.hidden, false);
    const second = h.options[1].emit('click');
    await Promise.resolve(); await Promise.resolve();
    h.land(); await second;
    assert.deepEqual(h.selections, ['photo', 'note']);
    h.controller.close(); await Promise.resolve(); await Promise.resolve();
  } finally { h.restore(); }
});

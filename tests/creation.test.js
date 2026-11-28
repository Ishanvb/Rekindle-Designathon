import test from 'node:test';
import assert from 'node:assert/strict';
import { initCreationTray } from '../src/creation.js';

function harness() {
  const selections = [], timers = new Map(), frames = new Map(); let nextId = 0;
  class Node {
    constructor(id = '') {
      this.id = id; this.dataset = {}; this.attributes = {}; this.events = new Map(); this.focusCount = 0;
      this.style = { setProperty() {} }; const classes = new Set();
      this.classList = { add: name => classes.add(name), remove: name => classes.delete(name),
        toggle: (name, value) => value ? classes.add(name) : classes.delete(name) };
    }
    setAttribute(key, value) { this.attributes[key] = value; }
    addEventListener(key, callback) { this.events.set(key, callback); }
    querySelector(key) { return this.selectors?.[key] ?? null; }
    querySelectorAll() { return this.options || []; }
    contains(node) { return this.options?.includes(node) || false; }
    focus() { this.focusCount++; document.activeElement = this; }
    dispatchEvent(event) { this.lastEvent = event; return this.events.get(event.type)?.(event); }
    emit(type) { return this.events.get(type)?.({ type, detail: 0 }); }
    animate() { throw new Error('Choosing media must not start the removed expansion animation'); }
  }
  const nodes = Object.fromEntries(['screen', 'map-surface', 'add-button', 'add-tray', 'add-dismiss', 'close-add', 'creation-status']
    .map(id => [id, new Node(id)]));
  nodes.screen.dataset.mapScope = 'personal';
  const choices = new Node(), composer = new Node();
  const options = ['photo', 'note', 'audio', 'video'].map(type => {
    const option = new Node(type); option.dataset.memoryType = type; option.innerText = type; return option;
  });
  const tray = nodes['add-tray']; tray.options = options;
  tray.selectors = { '.creation-options': choices, '#memory-composer': composer };
  const documentStub = { querySelector: key => nodes[key.slice(1)], activeElement: null, addEventListener() {},
    createElement() { throw new Error('No expansion layer should be created'); } };
  const replacements = { document: documentStub,
    requestAnimationFrame: callback => { frames.set(++nextId, callback); return nextId; }, cancelAnimationFrame: id => frames.delete(id),
    setTimeout: (callback, delay) => { timers.set(++nextId, { callback, delay }); return nextId; }, clearTimeout: id => timers.delete(id),
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } } };
  const previous = Object.fromEntries(Object.keys(replacements).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(replacements)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  const controller = initCreationTray({ onSelect: type => selections.push(type) });
  return { controller, nodes, tray, choices, composer, options, selections, documentStub,
    flushFrames() { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback()); },
    restore() { for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
    } } };
}

test('choosing each media type opens its editor immediately without the removed expansion layer', () => {
  const h = harness();
  try {
    h.controller.open();
    for (const option of h.options) {
      option.emit('click');
      assert.equal(h.selections.at(-1), option.dataset.memoryType);
      assert.equal(h.composer.hidden, false); assert.equal(h.choices.hidden, true);
      assert.deepEqual(h.tray.lastEvent.detail, { type: option.dataset.memoryType, scope: 'personal' });
      h.controller.showChoices();
    }
    assert.deepEqual(h.selections, ['photo', 'note', 'audio', 'video']);
    h.controller.close();
  } finally { h.restore(); }
});

test('closed, busy and already-editing choices cannot open duplicate editors', () => {
  const h = harness();
  try {
    h.options[0].emit('click'); assert.equal(h.selections.length, 0);
    h.controller.open(); h.controller.setBusy(true); h.options[0].emit('click'); assert.equal(h.selections.length, 0);
    h.controller.setBusy(false); h.options[0].emit('click'); h.options[1].emit('click');
    assert.deepEqual(h.selections, ['photo']);
    h.controller.close(); h.options[1].emit('click'); assert.deepEqual(h.selections, ['photo']);
  } finally { h.restore(); }
});

test('opening focus callbacks cannot steal editor focus or run in a later tray session', () => {
  const h = harness();
  try {
    h.controller.open(); h.options[0].emit('click'); h.composer.focus(); h.flushFrames();
    assert.equal(h.documentStub.activeElement, h.composer);
    h.controller.close(); h.controller.open(); h.controller.close(); h.controller.open();
    h.flushFrames();
    assert.equal(h.options[0].focusCount, 1, 'only the current open session focuses its choices');
    assert.equal(h.documentStub.activeElement, h.options[0]);
    h.controller.close();
  } finally { h.restore(); }
});

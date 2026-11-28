import test from 'node:test';
import assert from 'node:assert/strict';
import { setMaxListeners } from 'node:events';
import { createMemoryLayer } from '../src/memory-layer.js';
import { initLocationSharing } from '../src/location.js';
import { mountNoteEditor } from '../src/note-editor.js';
import { initMemoryComposer } from '../src/memory-composer.js';

function harness(t) {
  const work = { writes: 0, projects: 0, offsets: 0, positions: 0 }, frames = new Map(), timers = new Map(), activeMarkers = new Set();
  let id = 0;
  class Element extends EventTarget {
    constructor() {
      super(); this.children = []; this.nodes = new Map(); this.attributes = new Map(); this.className = '';
      this.clientWidth = 390; this.clientHeight = 844; this.value = ''; this.selectionStart = 0; this.selectionEnd = 0; this.scrollTop = 0;
      this.dataset = new Proxy({}, { set(object, key, value) { work.writes++; object[key] = value; return true; } });
      const styles = new Map();
      this.style = { setProperty: (key, value) => { work.writes++; styles.set(key, value); }, getPropertyValue: key => styles.get(key), removeProperty: key => styles.delete(key) };
      this.classList = {
        contains: name => this.className.split(' ').includes(name),
        toggle: (name, force) => { work.writes++; const names = new Set(this.className.split(' ').filter(Boolean)); if (force ?? !names.has(name)) names.add(name); else names.delete(name); this.className = [...names].join(' '); },
        add: (...names) => names.forEach(name => this.classList.toggle(name, true)),
        remove: (...names) => names.forEach(name => this.classList.toggle(name, false)),
      };
    }
    addEventListener(type, listener, options) { if (options?.signal) setMaxListeners(0, options.signal); super.addEventListener(type, listener, options); }
    set innerHTML(value) {
      work.writes++; this.markup = value; this.nodes.clear();
      for (const match of value.matchAll(/class="([^"]+)"/g)) {
        const node = new Element(); node.className = match[1];
        for (const name of match[1].split(' ')) this.nodes.set(`.${name}`, node);
      }
    }
    get innerHTML() { return this.markup || ''; }
    set textContent(value) { work.writes++; this.text = value; }
    get textContent() { return this.text || ''; }
    set inert(value) { work.writes++; this.inertValue = value; }
    get inert() { return this.inertValue || false; }
    querySelector(selector) { return this.nodes.get(selector); }
    querySelectorAll() { return []; }
    append(...nodes) { for (const node of nodes) { this.children.push(node); node.parent = this; } }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(node => node !== this); }
    setAttribute(name, value) { work.writes++; this.attributes.set(name, value); }
    getAttribute(name) { return this.attributes.get(name); }
    removeAttribute(name) { this.attributes.delete(name); }
    focus() { document.activeElement = this; }
    contains(element) { return this.children.includes(element); }
  }
  const container = new Element(), screen = new Element(), sheet = new Element(), documentTarget = new Element();
  container.dataset.mapScope = screen.dataset.mapScope = 'personal';
  screen.nodes.set('#map', container);
  sheet.innerHTML = '<div class="location-body"></div><div class="location-grabber"></div>';
  documentTarget.nodes.set('#location-sheet', sheet);
  documentTarget.createElement = () => new Element(); documentTarget.createElementNS = () => new Element();
  const originals = new Map();
  for (const [key, value] of Object.entries({ document: documentTarget, matchMedia: () => ({ matches: false }),
    requestAnimationFrame: callback => { frames.set(++id, callback); return id; }, cancelAnimationFrame: key => frames.delete(key),
    setTimeout: callback => { timers.set(++id, callback); return id; }, clearTimeout: key => timers.delete(key),
    setInterval: callback => { timers.set(++id, callback); return id; }, clearInterval: key => timers.delete(key) })) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  const handlers = new Map(), center = { lng: -79, lat: 43 };
  const map = {
    getContainer: () => container, getCanvasContainer: () => container, getCenter: () => center,
    getZoom: () => 12, getPitch: () => 0, getBearing: () => 0, getMaxZoom: () => 20,
    project: ([lng, lat]) => { work.projects++; return { x: (lng - center.lng) * 100, y: (lat - center.lat) * 100 }; },
    unproject: ([x, y]) => ({ lng: x / 100 + center.lng, lat: y / 100 + center.lat }),
    on(name, callback) { if (!handlers.has(name)) handlers.set(name, new Set()); handlers.get(name).add(callback); },
    off(name, callback) { handlers.get(name)?.delete(callback); if (!handlers.get(name)?.size) handlers.delete(name); },
    fire(name, event = {}) { for (const callback of handlers.get(name) || []) callback(event); },
  };
  class Marker {
    constructor({ element, anchor }) { this.element = element; this.anchor = anchor; }
    getElement() { return this.element; }
    setLngLat(value) { work.positions++; this.position = value; return this; }
    setOffset(value) { work.offsets++; this.offset = value; return this; }
    addTo() { activeMarkers.add(this); return this; }
    remove() { activeMarkers.delete(this); }
  }
  t.after(() => { for (const [key, descriptor] of originals) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; } });
  return { work, map, screen, container, document: documentTarget, frames, timers, activeMarkers, Marker, Element, center, handlers,
    flush() { const callbacks = [...frames.values()]; frames.clear(); for (const callback of callbacks) callback(); },
    clearWork() { for (const key of Object.keys(work)) work[key] = 0; },
  };
}

test('memory clustering projects each place once and skips unchanged camera/DOM work', async t => {
  const h = harness(t), layer = createMemoryLayer({ screen: h.screen, getMapController: () => ({ map: h.map, ready: Promise.resolve() }), loadMarker: async () => ({ Marker: h.Marker }) });
  const memories = [-79, -79, -78, -77].map((longitude, index) => ({ id: String(index), type: 'photo', src: 'sample.jpg',
    experienceDate: '2026-11-28', location: { longitude, latitude: 43 } }));
  try {
    await layer.seed(memories);
    assert.equal(h.work.projects, 3, 'four memories at three places use three projections');
    h.clearWork();
    for (let index = 0; index < 20; index++) { h.map.fire('move'); h.flush(); }
    assert.deepEqual(h.work, { writes: 0, projects: 0, offsets: 0, positions: 0 }, 'stationary camera notifications do no marker work');
    h.center.lng += .001; h.map.fire('move'); h.flush();
    assert.equal(h.work.projects, 3);
    assert.equal(h.work.writes, 0, 'panning unchanged memberships does not rewrite visibility or classes');
    h.map.fire('move'); assert.equal(h.frames.size, 1);
    layer.setDate(null);
    assert.equal(h.frames.size, 0, 'a synchronous rebuild cancels its pending duplicate frame');
    h.container.dataset.mapScope = h.screen.dataset.mapScope = 'friends';
    h.container.dispatchEvent(new Event('map-scope-change')); h.clearWork();
    h.center.lng += 1; h.map.fire('move'); h.flush();
    assert.equal(h.work.projects, 0, 'hidden personal memories are not projected');
  } finally { layer.destroy(); }
  assert.equal(h.handlers.size, 0); assert.equal(h.activeMarkers.size, 0);
});

test('Friends markers do no personal-map projection work and unchanged historical positions do no DOM work', t => {
  const h = harness(t), sharing = initLocationSharing({ controller: { map: h.map }, MarkerClass: h.Marker });
  try {
    assert.equal(h.activeMarkers.size, 1, 'only the personal dot is mounted outside Friends');
    const personal = [...h.activeMarkers][0];
    assert.equal(personal.anchor, 'center', 'the personal dot stays aligned with the GPU travel point');
    assert.doesNotMatch(personal.element.innerHTML, /stick-avatar/);
    assert.match(personal.element.innerHTML, /loc-self-core/);
    assert.equal(h.timers.size, 0, 'no live-fixture interval wakes while Friends is hidden');
    const position = { longitude: -79, latitude: 43, historical: true, mode: 'stay', placeName: 'Demo place' };
    sharing.setSelfPosition(position); h.clearWork();
    for (let index = 0; index < 60; index++) sharing.setSelfPosition(position);
    assert.deepEqual(h.work, { writes: 0, projects: 0, offsets: 0, positions: 0 });
    h.container.dataset.mapScope = 'friends'; h.container.dispatchEvent(new Event('map-scope-change')); h.flush(); h.flush();
    assert.ok(h.activeMarkers.size > 1);
    for (const marker of h.activeMarkers) if (marker.element.classList.contains('loc-marker')) {
      assert.equal(marker.anchor, 'center', 'compact Friends rings stay on their coordinates');
      assert.doesNotMatch(marker.element.querySelector('.loc-avatar').innerHTML, /stick-avatar/);
      assert.match(marker.element.querySelector('.loc-avatar').innerHTML, /<img|icon-user/);
    }
    assert.equal([...h.activeMarkers].filter(marker => marker.element.classList.contains('loc-cluster')).length, 0,
      'different physical places never group just because this projected view overlaps');
    const together = { longitude: -80.53, latitude: 43.47, historical: true, timestamp: Date.parse('2026-11-28T12:00:00Z'), placeName: 'Campus' };
    sharing.setFriendPosition('friend-raghav', together); sharing.setFriendPosition('friend-owen', together); h.flush();
    const clusters = [...h.activeMarkers].filter(marker => marker.element.classList.contains('loc-cluster'));
    assert.ok(clusters.length, 'people physically together produce a compact group');
    for (const { element } of clusters) {
      const members = element.dataset.members.split('|').length;
      const layout = members === 2 ? 'pair' : members === 3 ? 'triangle' : 'square';
      assert.match(element.innerHTML, new RegExp(`data-layout="${layout}"`));
      assert.equal((element.innerHTML.match(/class="loc-cluster-person"/g) || []).length, members > 4 ? 3 : members);
      assert.doesNotMatch(element.innerHTML, /loc-cluster-face|loc-cluster-label/);
      if (members > 4) assert.match(element.innerHTML, new RegExp(`loc-cluster-more">\\+${members - 3}<`));
    }
    h.clearWork();
    for (let index = 0; index < 20; index++) { h.map.fire('move'); h.flush(); }
    assert.deepEqual(h.work, { writes: 0, projects: 0, offsets: 0, positions: 0 });
    h.container.dataset.mapScope = 'personal'; h.container.dispatchEvent(new Event('map-scope-change'));
    assert.ok(h.activeMarkers.size > 1, 'the exit animation is retained before detaching');
    const callbacks = [...h.timers.values()]; h.timers.clear(); callbacks.forEach(callback => callback());
    assert.equal(h.activeMarkers.size, 1);
  } finally { sharing.destroy(); }
  assert.equal(h.handlers.size, 0); assert.equal(h.activeMarkers.size, 0); assert.equal(h.timers.size, 0);
});

test('closing and reopening Notes removes selection listeners and pending work', t => {
  const h = harness(t), host = new h.Element();
  for (let index = 0; index < 8; index++) {
    const editor = mountNoteEditor(host, { value: 'A memory' });
    h.document.dispatchEvent(new Event('selectionchange'));
    assert.equal(h.frames.size, 0, 'unrelated document selections do not schedule editor work');
    h.document.activeElement = editor.field;
    editor.field.selectionStart = editor.field.selectionEnd = 2;
    h.document.dispatchEvent(new Event('selectionchange'));
    assert.equal(h.frames.size, 1);
    editor.field.dispatchEvent(new Event('blur'));
    editor.destroy();
    assert.equal(h.frames.size, 0); assert.equal(h.timers.size, 0);
    h.document.dispatchEvent(new Event('selectionchange'));
    assert.equal(h.frames.size, 0, 'closed notes never schedule detached redraws');
  }
});

test('composer reset destroys its note editor instead of retaining detached selection listeners', t => {
  const h = harness(t), host = new h.Element();
  const composer = initMemoryComposer(host, { onClearPreview() {} });
  for (let index = 0; index < 4; index++) {
    composer.open('note');
    h.flush();
    const body = host.children.find(node => node.className.includes('composer-body'));
    const field = body.children[0].querySelector('.note-editor');
    h.document.activeElement = field;
    field.selectionStart = field.selectionEnd = 1;
    h.document.dispatchEvent(new Event('selectionchange'));
    assert.equal(h.frames.size, 1);
    composer.reset();
    assert.equal(host.children.length, 0);
    assert.equal(h.frames.size, 0, 'reset cancels the active editor selection redraw');
    h.document.dispatchEvent(new Event('selectionchange'));
    assert.equal(h.frames.size, 0, 'reset removes the document selection listener');
  }
});


test('same-place stack callbacks can open a place without losing clustering caches', async t => {
  const h = harness(t), opened = [];
  const layer = createMemoryLayer({ screen: h.screen,
    getMapController: () => ({ map: h.map, ready: Promise.resolve() }),
    loadMarker: async () => ({ Marker: h.Marker }),
    onStackSelect: (memories, element) => { opened.push({ memories, element }); return true; },
  });
  try {
    await layer.seed(['one', 'two'].map(id => ({ id, type: 'photo', src: 'sample.jpg',
      experienceDate: '2026-11-28', location: { longitude: -79, latitude: 43 } })));
    const stack = [...h.activeMarkers].find(marker => marker.element.className === 'memory-stack');
    assert.ok(stack);
    stack.element.dispatchEvent(new Event('click'));
    assert.equal(opened.length, 1);
    assert.deepEqual(opened[0].memories.map(memory => memory.id), ['one', 'two']);
    assert.equal(opened[0].element, stack.element);
    h.clearWork(); h.map.fire('move'); h.flush();
    assert.deepEqual(h.work, { writes: 0, projects: 0, offsets: 0, positions: 0 });
  } finally { layer.destroy(); }
});

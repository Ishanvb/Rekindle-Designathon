import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceLine } from '../src/place/voice.js';

const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};

function harness(t, { src = '/memo.wav', reduced = false } = {}) {
  const originals = new Map(), frames = new Map(), clicks = new Map(), windowEvents = new Map();
  const resume = deferred(), play = deferred();
  const calls = { contexts: 0, canvasContexts: 0, layouts: 0, gradients: 0, play: 0, pause: 0, close: 0, draws: 0 };
  let sequence = 0, observer;
  const install = (name, value) => {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  };
  const ctx = {
    setTransform() {}, clearRect() { calls.draws++; },
    createLinearGradient() { calls.gradients++; return { addColorStop() {} }; },
    beginPath() {}, moveTo() {}, quadraticCurveTo() {}, lineTo() {}, stroke() {},
  };
  const canvas = {
    width: 0, height: 0,
    get clientWidth() { calls.layouts++; return 180; },
    get clientHeight() { calls.layouts++; return 24; },
    getContext() { calls.canvasContexts++; return ctx; },
  };
  const attributes = new Map();
  const button = {
    innerHTML: '', disabled: false,
    addEventListener: (name, fn) => clicks.set(name, fn),
    removeEventListener: name => clicks.delete(name),
    setAttribute: (name, value) => attributes.set(name, value),
  };
  install('window', {
    devicePixelRatio: 2, matchMedia: () => ({ matches: reduced }),
    addEventListener: (name, fn) => windowEvents.set(name, fn),
    removeEventListener: name => windowEvents.delete(name),
  });
  install('requestAnimationFrame', fn => { frames.set(++sequence, fn); return sequence; });
  install('cancelAnimationFrame', id => frames.delete(id));
  install('ResizeObserver', class {
    constructor(callback) { this.callback = callback; observer = this; }
    observe(target) { this.target = target; }
    disconnect() { this.disconnected = true; }
  });
  install('Audio', class {
    constructor() { this.events = new Map(); }
    addEventListener(name, fn) { this.events.set(name, fn); }
    removeEventListener(name) { this.events.delete(name); }
    play() { calls.play++; return play.promise; }
    pause() { calls.pause++; }
  });
  install('AudioContext', class {
    constructor() { calls.contexts++; this.sampleRate = 44100; this.destination = {}; }
    createMediaElementSource() { return { connect() {}, disconnect() {} }; }
    createAnalyser() { return { connect() {}, disconnect() {}, getFloatTimeDomainData(buffer) { buffer.fill(0); } }; }
    resume() { return resume.promise; }
    close() { calls.close++; return Promise.resolve(); }
  });
  const voice = createVoiceLine({ canvas, button, src, playIcon: 'play', pauseIcon: 'pause' });
  t.after(() => {
    voice.dispose();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });
  return {
    voice, canvas, button, attributes, calls, frames, clicks, windowEvents, resume, play,
    get observer() { return observer; },
    click: () => clicks.get('click')?.(),
    flush() { const pending = [...frames.values()]; frames.clear(); pending.forEach(fn => fn(16)); },
    resize(width, height) { observer.callback([{ target: canvas, contentRect: { width, height } }]); },
  };
}

test('disposing while audio resumes prevents late playback and cancels mounting work', async t => {
  const h = harness(t), pending = h.click();
  assert.equal(h.frames.size, 1);
  h.voice.dispose(); h.voice.dispose();
  h.resume.resolve(); await pending;
  assert.equal(h.calls.play, 0);
  assert.equal(h.calls.close, 1);
  assert.equal(h.frames.size, 0);
  assert.equal(h.clicks.size, 0);
  assert.equal(h.windowEvents.size, 0);
  assert.equal(h.observer.disconnected, true);
});

test('disposing while play resolves cannot restart waveform rendering', async t => {
  const h = harness(t), pending = h.click();
  h.resume.resolve(); await Promise.resolve();
  assert.equal(h.calls.play, 1);
  h.voice.dispose();
  h.play.resolve(); await pending;
  assert.equal(h.frames.size, 0);
  assert.notEqual(h.attributes.get('aria-pressed'), 'true');
  assert.ok(h.calls.pause >= 1);
});

test('a second tap cancels an in-flight playback request', async t => {
  const h = harness(t), pending = h.click();
  await h.click();
  h.resume.resolve(); await pending; h.flush();
  assert.equal(h.calls.play, 0);
  assert.equal(h.attributes.get('aria-pressed'), 'false');
  assert.equal(h.frames.size, 0);
});

test('missing recordings stay disabled without an idle animation loop', async t => {
  const missing = harness(t, { src: '' });
  assert.equal(missing.button.disabled, true);
  await missing.click(); missing.flush();
  assert.equal(missing.calls.contexts, 0);
  assert.equal(missing.frames.size, 0);
  assert.equal(missing.attributes.get('aria-label'), 'No voice memo yet');
});

test('waveform frames reuse canvas measurements and resize both backing dimensions', async t => {
  const h = harness(t), pending = h.click();
  h.resume.resolve(); await Promise.resolve(); h.play.resolve(); await pending;
  h.flush();
  const layouts = h.calls.layouts, gradients = h.calls.gradients;
  for (let i = 0; i < 5; i++) h.flush();
  assert.equal(h.calls.canvasContexts, 1);
  assert.equal(h.calls.layouts, layouts);
  assert.equal(h.calls.gradients, gradients);
  h.resize(180, 30);
  assert.equal(h.canvas.width, 360);
  assert.equal(h.canvas.height, 60, 'height-only resizes update backing storage');
  assert.equal(h.calls.layouts, layouts, 'observer sizes avoid a forced layout read');
  h.voice.dispose();
  const draws = h.calls.draws;
  h.resize(180, 80);
  assert.equal(h.calls.draws, draws);
  assert.equal(h.canvas.height, 60);
});

test('reduced motion supports audio playback without an animation loop', async t => {
  const h = harness(t, { reduced: true }), pending = h.click();
  h.resume.resolve(); await Promise.resolve(); h.play.resolve(); await pending;
  h.flush();
  assert.equal(h.attributes.get('aria-pressed'), 'true');
  assert.equal(h.frames.size, 0);
});

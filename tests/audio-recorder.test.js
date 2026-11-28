import test from 'node:test';
import assert from 'node:assert/strict';
import { mountAudioRecorder, levelFromRms, liftRows, trackNoise, blinkAmount, GRID_COLUMNS, GRID_ROWS, HALF_ROWS, BACKGROUND_DOT } from '../src/audio-recorder.js';

// A small DOM/media harness exercises lifecycle races without opening a microphone.
class Element extends EventTarget {
  constructor() {
    super();
    this.dataset = {};
    this.attributes = {};
    this.children = [];
    this.paused = true;
    this.clientWidth = 340;
    this.clientHeight = 140;
    this.style = { values: {}, setProperty(name, value) { this.values[name] = value; } };
  }
  set innerHTML(value) {
    this.markup = value;
    if (this.nodes) return; // icon swaps inside a button keep the harness nodes
    this.nodes = new Map([
      '.audio-recorder__grid', '.audio-recorder__time', '.audio-recorder__error',
      '.audio-recorder__recorded', '.audio-recorder__transcript', '.audio-recorder__words',
      '.audio-recorder__visual', '.audio-recorder__readout',
      '[data-audio-action="primary"]', '[data-audio-action="cancel"]', '[data-audio-action="pause"]',
      '.audio-recorder__announcement',
    ].map(selector => [selector, new Element()]));
  }
  get innerHTML() { return this.markup; }
  append(child) { this.children.push(child); child.parent = this; }
  remove() { this.parent.children = this.parent.children.filter(child => child !== this); }
  querySelector(selector) { return this.nodes.get(selector); }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name]; }
  removeAttribute(name) { delete this.attributes[name]; }
  focus() {}
  play() { this.paused = false; this.onplay?.(); return Promise.resolve(); }
  pause() { this.paused = true; this.onpause?.(); }
  load() {}
  click() { this.dispatchEvent(new Event('click')); }
}

/** Fake 2D context: from the last full redraw, counts the voice shape's dots per column
    (white core + grey twinkling border; not the faint background or the halo flecks). */
const SHAPE = new Set(['#fff', 'rgba(255,255,255,.55)', 'rgb(206,206,212)']);
function fakeCanvas(canvas) {
  let dots = [];
  canvas.getContext = () => ({
    setTransform() {}, clearRect() { dots = []; }, beginPath() {},
    fill() { dots.push({ x: Math.round(this.x * 100), y: this.y, r: this.r, style: this.fillStyle, alpha: this.globalAlpha }); },
    arc(x, y, r) { this.x = x; this.y = y; this.r = r; },
  });
  return () => {
    const columns = new Map();
    for (const dot of dots) if (SHAPE.has(dot.style)) columns.set(dot.x, (columns.get(dot.x) || 0) + 1);
    const xs = [...columns.keys()].sort((a, b) => a - b);
    return { dots, total: dots.length, lit: xs.map(x => columns.get(x)), xs, styles: new Set(dots.map(dot => dot.style)) };
  };
}

function harness(t, getUserMedia, onComplete, options = {}) {
  const original = new Map();
  const install = (key, value) => {
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  };
  const recorders = [];
  const players = [];
  const previewUrls = [];
  const revokedUrls = [];
  const recognitions = [];
  const mediaQuery = Object.assign(new EventTarget(), { matches: options.reducedMotion ?? false });
  class Recorder {
    static isTypeSupported(type) { return type === 'audio/webm;codecs=opus'; }
    constructor(stream, options) {
      this.stream = stream;
      this.mimeType = options?.mimeType || 'audio/webm';
      this.state = 'inactive';
      recorders.push(this);
    }
    start() { this.state = 'recording'; }
    pause() { this.state = 'paused'; }
    resume() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; }
    finish() {
      this.ondataavailable?.({ data: new Blob(['sample audio'], { type: this.mimeType }) });
      this.onstop?.();
    }
  }
  class Recognition {
    constructor() { this.running = false; recognitions.push(this); }
    start() { this.running = true; }
    stop() { this.running = false; this.onend?.(); }
    abort() { this.running = false; this.aborted = true; }
    say(text, isFinal) {
      const result = Object.assign([{ transcript: text }], { isFinal });
      this.onresult?.({ resultIndex: 0, results: [result] });
    }
  }
  let now = 0;
  let requests = 0;
  let signal = options.signal ?? 0;
  let reads = 0;
  let closedContexts = 0;
  let nextCallback = 0;
  const intervals = new Map();
  const frames = new Map();
  let resizeCallback;
  let resizeDisconnects = 0;
  install('ResizeObserver', class {
    constructor(callback) { resizeCallback = callback; }
    observe() {}
    disconnect() { resizeDisconnects++; }
  });
  class AudioContext {
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createAnalyser() {
      return { getByteTimeDomainData(samples) {
        reads++;
        for (let i = 0; i < samples.length; i++) samples[i] = 128 + (i % 2 ? signal : -signal);
      } };
    }
    resume() { return Promise.resolve(); }
    close() { closedContexts++; return Promise.resolve(); }
  }
  install('document', { createElement: tag => {
    const node = new Element();
    if (tag === 'audio') players.push(node);
    return node;
  } });
  install('URL', {
    createObjectURL() { const url = `blob:preview-${previewUrls.length}`; previewUrls.push(url); return url; },
    revokeObjectURL(url) { revokedUrls.push(url); },
  });
  install('navigator', { language: 'en-CA', mediaDevices: { getUserMedia: (...args) => { requests++; return getUserMedia(...args); } } });
  install('window', {
    MediaRecorder: Recorder,
    AudioContext: options.signal === undefined ? undefined : AudioContext,
    SpeechRecognition: options.speech ? Recognition : undefined,
    devicePixelRatio: 1,
    matchMedia: () => mediaQuery,
    setInterval(callback) { const id = ++nextCallback; intervals.set(id, callback); return id; },
  });
  install('performance', { now: () => now });
  install('clearInterval', id => intervals.delete(id));
  install('setTimeout', () => 0);
  install('clearTimeout', () => {});
  install('requestAnimationFrame', callback => { const id = ++nextCallback; frames.set(id, callback); return id; });
  install('cancelAnimationFrame', id => frames.delete(id));
  let editor;
  t.after(() => {
    editor?.destroy();
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const container = new Element();
  // The canvas context must exist before mount, so patch the factory for the root node.
  const realCreate = document.createElement;
  let grid;
  document.createElement = tag => {
    const node = realCreate(tag);
    const assign = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML').set;
    Object.defineProperty(node, 'innerHTML', {
      configurable: true,
      set(value) { assign.call(node, value); grid = fakeCanvas(node.nodes.get('.audio-recorder__grid')); },
      get() { return node.markup; },
    });
    document.createElement = realCreate;
    return node;
  };
  const completions = [];
  editor = mountAudioRecorder(container, { onComplete: result => {
    completions.push(result);
    onComplete?.(result, editor);
  } });
  const root = container.children[0];
  return {
    editor, root, container, recorders, completions, players, previewUrls, revokedUrls, recognitions,
    primary: root.querySelector('[data-audio-action="primary"]'),
    cancel: root.querySelector('[data-audio-action="cancel"]'),
    pause: root.querySelector('[data-audio-action="pause"]'),
    grid: () => grid(),
    setTime(value) { now = value; },
    tick(value) { now = value; for (const callback of [...intervals.values()]) callback(); },
    renderFrame() {
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback();
    },
    setSignal(value) { signal = value; },
    setReducedMotion(value) { mediaQuery.matches = value; mediaQuery.dispatchEvent(new Event('change')); },
    reads: () => reads,
    frames: () => frames.size,
    closedContexts: () => closedContexts,
    requests: () => requests,
    resize: () => resizeCallback?.(),
    resizeDisconnects: () => resizeDisconnects,
  };
}

function capture() {
  let stopped = 0;
  return { stream: { getTracks: () => [{ stop() { stopped++; } }] }, stopped: () => stopped };
}

test('recording frames reuse canvas measurements and resize cleanup disconnects the observer', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream, undefined, { signal: 18 });
  const canvas = h.root.querySelector('.audio-recorder__grid');
  let reads = 0, width = 340, height = 140;
  Object.defineProperty(canvas, 'clientWidth', { get() { reads++; return width; } });
  Object.defineProperty(canvas, 'clientHeight', { get() { reads++; return height; } });
  h.primary.click();
  await Promise.resolve();
  for (let index = 1; index <= 20; index++) { h.setTime(index * 16); h.renderFrame(); }
  assert.equal(reads, 0, 'active frames do not read canvas layout');
  width = 360; height = 160;
  h.resize();
  assert.equal(reads, 2, 'only the resize notification reads dimensions');
  assert.equal(canvas.width, 360); assert.equal(canvas.height, 160);
  h.editor.destroy();
  assert.equal(h.resizeDisconnects(), 1);
  assert.equal(h.frames(), 0);
  assert.equal(mic.stopped(), 1);
});

test('meter maps loudness in decibels to taller columns, with silence on the centre baseline', () => {
  assert.equal(levelFromRms(0), 0);
  assert.equal(levelFromRms(0.0005), 0); // ≈ -66 dB: below the floor
  assert.equal(levelFromRms(1), 1);
  assert.ok(levelFromRms(0.05) > levelFromRms(0.01));
  assert.equal(liftRows(0), 0);
  assert.equal(liftRows(1), HALF_ROWS);
  assert.ok(liftRows(.5) > 0 && liftRows(.5) < HALF_ROWS);
  assert.equal(liftRows(.06), 0, 'faint noise stays on the baseline');
  // A steady room hum (~-45 dB) becomes the floor, so it sits on the baseline.
  let noise = -58;
  for (let i = 0; i < 400; i++) noise = trackNoise(noise, 10 ** (-45 / 20));
  assert.equal(liftRows(levelFromRms(10 ** (-45 / 20), noise + 8)), 0);
  assert.ok(liftRows(levelFromRms(10 ** (-20 / 20), noise + 8)) > HALF_ROWS / 2, 'speech still rises well above it');
  assert.ok(trackNoise(-30, 1) <= -36, 'loud sound is never mistaken for background');
});

test('border blinks are rare, single, and irregular rather than a repeating pattern', () => {
  let blinkingSamples = 0;
  let samples = 0;
  const gaps = new Set();
  for (let column = 0; column < 40; column++) {
    for (let row = 2; row < 8; row++) {
      let lastStart = null;
      let inBlink = false;
      for (let time = 0; time < 120000; time += 40) {
        const dip = blinkAmount(column, row, time);
        assert.ok(dip >= 0 && dip <= 1);
        samples++;
        if (dip > 0) blinkingSamples++;
        if (dip > 0 && !inBlink) {
          if (lastStart !== null) gaps.add(Math.round((time - lastStart) / 400));
          lastStart = time;
        }
        inBlink = dip > 0;
      }
    }
  }
  const share = blinkingSamples / samples;
  assert.ok(share > 0 && share < .03, `only a small share of border dots blink at once (${share.toFixed(3)})`);
  assert.ok(gaps.size > 10, 'time between a dot\'s blinks varies instead of repeating');
});

test('Record → Stop listening splits the controls; duration excludes time spent paused', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream);
  assert.equal(h.requests(), 0);
  assert.equal(h.root.dataset.controls, 'single');
  assert.equal(h.cancel.disabled, true);
  h.primary.click();
  await Promise.resolve();
  assert.equal(h.requests(), 1);
  assert.equal(h.root.dataset.state, 'recording');
  assert.equal(h.root.dataset.controls, 'split');
  assert.equal(h.primary.textContent, 'Stop listening');
  assert.equal(h.cancel.getAttribute('aria-label'), 'Cancel recording');
  assert.equal(h.pause.getAttribute('aria-label'), 'Pause recording');
  h.setTime(2500);
  h.pause.click();
  assert.equal(h.root.dataset.state, 'paused');
  assert.equal(h.pause.getAttribute('aria-label'), 'Resume recording');
  assert.equal(h.pause.dataset.icon, 'play');
  h.setTime(8500);
  h.pause.click();
  assert.equal(h.root.dataset.state, 'recording');
  h.setTime(10000);
  h.primary.click();
  assert.equal(mic.stopped(), 1, 'stop releases the microphone before final data arrives');
  h.setTime(11000);
  h.recorders[0].finish();
  assert.equal(h.root.dataset.state, 'recorded');
  assert.equal(h.completions.length, 0, 'recording remains a draft until Continue');
  assert.equal(h.primary.textContent, 'Continue');
  assert.equal(h.cancel.getAttribute('aria-label'), 'Discard recording');
  assert.equal(h.pause.getAttribute('aria-label'), 'Play recording');
  h.primary.click();
  assert.equal(h.completions.length, 1);
  assert.equal(h.completions[0].duration, 4);
  assert.equal(h.completions[0].mimeType, 'audio/webm;codecs=opus');
  assert.equal(h.completions[0].transcript, '');
  assert.ok(h.completions[0].blob.size > 0);
  h.recorders[0].finish();
  h.primary.click();
  assert.equal(h.completions.length, 1);
});

test('X cancels an active recording completely and returns to Record audio', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream, undefined, { signal: 20, speech: true });
  h.primary.click();
  await Promise.resolve();
  h.tick(800);
  h.recognitions[0].say('never mind', true);
  const lateStop = h.recorders[0].onstop;
  h.cancel.click();
  lateStop?.();
  assert.equal(h.root.dataset.state, 'idle');
  assert.equal(h.root.dataset.controls, 'single');
  assert.equal(h.primary.textContent, 'Record audio');
  assert.equal(h.root.querySelector('.audio-recorder__time').textContent, '0:00');
  assert.equal(h.root.querySelector('.audio-recorder__words').textContent, '');
  assert.equal(h.recognitions[0].aborted, true);
  assert.equal(h.recorders[0].state, 'inactive');
  assert.equal(mic.stopped(), 1);
  assert.equal(h.completions.length, 0);
  assert.equal(h.grid().lit.length, 0, 'meter is cleared');
});

test('live transcript accumulates final words, survives recognition restarts and is returned', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream, undefined, { speech: true });
  h.primary.click();
  await Promise.resolve();
  const first = h.recognitions[0];
  assert.equal(first.running, true);
  assert.equal(first.lang, 'en-CA');
  const words = h.root.querySelector('.audio-recorder__words');
  first.say('the park was', false);
  assert.equal(words.textContent, 'the park was');
  first.say('the bark was', false); // a revision never rewrites words already shown
  assert.equal(words.textContent, 'the park was');
  first.say('the park', false); // nor does a shorter revision remove or repeat them
  assert.equal(words.textContent, 'the park was');
  first.say('the park was quiet', true);
  assert.equal(words.textContent, 'the park was quiet');
  first.say('and then', false); // the same slot reused after a finished phrase adds on
  first.say('and then home', true);
  assert.equal(words.textContent, 'the park was quiet and then home');
  h.pause.click(); // pausing stops listening for words too
  assert.equal(first.running, false);
  h.pause.click();
  const second = h.recognitions[1];
  assert.equal(second.running, true);
  second.say('by the water', true);
  h.primary.click();
  h.recorders[0].finish();
  h.primary.click();
  assert.equal(h.completions[0].transcript, 'the park was quiet and then home by the water');
});

test('closing while permission is pending releases a late stream without recording', async t => {
  const mic = capture();
  let allow;
  const h = harness(t, () => new Promise(resolve => { allow = resolve; }));
  h.primary.click();
  h.editor.destroy();
  allow(mic.stream);
  await Promise.resolve();
  assert.equal(mic.stopped(), 1);
  assert.equal(h.recorders.length, 0);
  assert.equal(h.completions.length, 0);
  assert.equal(h.container.children.length, 0);
});

test('closing after stop suppresses a late completion callback', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream);
  h.primary.click();
  await Promise.resolve();
  h.primary.click();
  const lateStop = h.recorders[0].onstop;
  h.editor.destroy();
  lateStop();
  assert.equal(mic.stopped(), 1);
  assert.equal(h.completions.length, 0);
});

test('the parent can synchronously destroy on completion and retain the captured Blob', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream, (result, editor) => editor.destroy());
  h.primary.click();
  await Promise.resolve();
  h.setTime(2000);
  h.primary.click();
  h.recorders[0].finish();
  h.primary.click();
  assert.equal(h.completions.length, 1);
  assert.equal(await h.completions[0].blob.text(), 'sample audio');
  assert.equal(h.completions[0].duration, 2);
  assert.equal(h.container.children.length, 0);
  assert.equal(mic.stopped(), 1);
});

test('back during active recording stops capture and discards the cancelled recording', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream);
  h.primary.click();
  await Promise.resolve();
  const lateData = h.recorders[0].ondataavailable;
  const lateStop = h.recorders[0].onstop;
  h.editor.destroy();
  lateData({ data: new Blob(['cancelled']) });
  lateStop();
  assert.equal(h.recorders[0].state, 'inactive');
  assert.equal(mic.stopped(), 1);
  assert.equal(h.completions.length, 0);
});

test('a denied permission can be retried from an explicit button press', async t => {
  const mic = capture();
  let denied = true;
  const h = harness(t, async () => {
    if (denied) throw Object.assign(new Error('Denied'), { name: 'NotAllowedError' });
    return mic.stream;
  });
  h.primary.click();
  await Promise.resolve();
  assert.equal(h.root.dataset.state, 'error');
  assert.match(h.root.querySelector('.audio-recorder__error').textContent, /Allow microphone/);
  denied = false;
  h.primary.click();
  await Promise.resolve();
  assert.equal(h.root.dataset.state, 'recording');
  assert.equal(h.requests(), 2);
});

test('the voice shape is born at the centre, glides left, and leaves the right half empty', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream, undefined, { signal: 0 });
  assert.ok(h.grid().total > 0, 'idle shows the faint background lattice');
  assert.equal(h.grid().lit.length, 0);
  assert.ok([...h.grid().styles].every(style => style === BACKGROUND_DOT));
  h.primary.click();
  await Promise.resolve();
  for (let time = 50; time <= 600; time += 50) h.tick(time);
  h.renderFrame();
  assert.ok(h.grid().lit.length >= 3, 'one column per slice of time');
  assert.ok(h.grid().lit.every(rows => rows === 1), 'silence lights only the centre baseline');
  const baseline = h.grid().dots.filter(dot => dot.style === '#fff').map(dot => Math.round(dot.y));
  assert.ok(baseline.every(y => y === Math.round(140 / 2)), 'the baseline is the middle row');
  const centre = 340 / 2 * 100;
  assert.ok(h.grid().xs.every(x => x <= centre), 'nothing is drawn right of the centre');
  h.setSignal(40);
  for (let time = 650; time <= 1400; time += 50) h.tick(time);
  h.renderFrame();
  assert.ok(Math.max(...h.grid().lit) > GRID_ROWS / 2, 'speech raises the newest columns');
  const shape = h.grid().dots.filter(dot => dot.style === '#fff' || dot.style === 'rgb(206,206,212)');
  const above = shape.filter(dot => dot.y < 70).length;
  const below = shape.filter(dot => dot.y > 70).length;
  assert.equal(above, below, 'the shape is mirrored above and below the baseline');
  const border = h.grid().dots.filter(dot => dot.style === 'rgb(206,206,212)');
  const core = h.grid().dots.find(dot => dot.style === '#fff');
  assert.ok(border.length > 0, 'the shape has a grey border');
  assert.ok(border.every(dot => dot.r < core.r), 'border dots are smaller than the white core');
  assert.ok(Number(h.root.style.values['--voice']) > .3, 'the button aura follows the voice');
  const before = h.grid().xs.at(-1);
  h.setTime(1430); // same column period (8.75 → 8.94 columns): only the glide changes
  h.renderFrame();
  assert.ok(h.grid().xs.at(-1) < before, 'history glides left continuously between columns');
  for (let time = 1500; time <= 12000; time += 50) h.tick(time);
  h.renderFrame();
  const columns = h.grid().lit.length;
  assert.ok(columns <= Math.ceil(GRID_COLUMNS / 2) + 2, 'history fills only the left half');
  h.pause.click();
  assert.equal(h.root.style.values['--voice'], '0.000', 'aura settles when paused');
  const paused = h.grid();
  assert.ok(paused.styles.has('rgba(255,255,255,.55)'), 'paused history dims');
  h.tick(15000);
  h.renderFrame();
  assert.deepEqual(h.grid().lit, paused.lit, 'pause freezes the history');
  assert.equal(h.frames(), 0);
  h.editor.destroy();
  assert.equal(h.closedContexts(), 1);
});

test('reduced motion still samples real audio and redraws per sample, not per frame', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream, undefined, { signal: 30, reducedMotion: true });
  h.primary.click();
  await Promise.resolve();
  for (let time = 50; time <= 1000; time += 50) h.tick(time);
  assert.equal(h.frames(), 0);
  assert.ok(h.reads() >= 20);
  assert.ok(Math.max(...h.grid().lit) > 1);
  assert.equal(h.root.querySelector('.audio-recorder__time').textContent, '0:01');
});

test('the review preview plays only on request from the right button; X discards it', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream, undefined, { signal: 18 });
  h.primary.click();
  await Promise.resolve();
  h.tick(1000);
  h.primary.click();
  h.recorders[0].finish();
  assert.equal(h.players[0].paused, true, 'recorded preview never autoplays');
  h.pause.click();
  await Promise.resolve();
  assert.equal(h.players[0].paused, false);
  assert.equal(h.pause.getAttribute('aria-label'), 'Pause playback');
  h.cancel.click();
  assert.equal(h.root.dataset.state, 'idle');
  assert.equal(h.primary.textContent, 'Record audio');
  assert.equal(h.root.querySelector('.audio-recorder__time').textContent, '0:00');
  assert.equal(h.players[0].paused, true);
  assert.deepEqual(h.revokedUrls, h.previewUrls);
  assert.equal(h.completions.length, 0);
  assert.equal(mic.stopped(), 1);
});

test('closing the recorded preview revokes its local URL without completing the draft', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream);
  h.primary.click();
  await Promise.resolve();
  h.primary.click();
  h.recorders[0].finish();
  h.editor.destroy();
  assert.deepEqual(h.revokedUrls, h.previewUrls);
  assert.equal(h.completions.length, 0);
  assert.equal(h.players[0].paused, true);
});

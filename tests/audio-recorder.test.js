import test from 'node:test';
import assert from 'node:assert/strict';
import { mountAudioRecorder } from '../src/audio-recorder.js';

// A small DOM/media harness exercises lifecycle races without opening a microphone.
class Element extends EventTarget {
  constructor() {
    super();
    this.dataset = {};
    this.attributes = {};
    this.children = [];
    this.paused = true;
  }
  set innerHTML(value) {
    this.markup = value;
    this.nodes = new Map([
      '.audio-recorder__time', '.audio-recorder__error',
      '.audio-recorder__ruler',
      '.audio-recorder__recorded', '.audio-recorder__play',
      '[data-audio-action="primary"]', '[data-audio-action="pause"]',
      '.audio-recorder__announcement',
    ].map(selector => [selector, new Element()]));
    this.bars = Array.from({ length: (value.match(/<rect /g) || []).length }, () => new Element());
  }
  append(child) { this.children.push(child); child.parent = this; }
  remove() { this.parent.children = this.parent.children.filter(child => child !== this); }
  querySelector(selector) { return this.nodes.get(selector); }
  querySelectorAll() { return this.bars; }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  focus() {}
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; this.onpause?.(); }
  load() {}
  click() { this.dispatchEvent(new Event('click')); }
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
  let now = 0;
  let requests = 0;
  let signal = options.signal ?? 0;
  let reads = 0;
  let closedContexts = 0;
  let nextCallback = 0;
  const intervals = new Map();
  const frames = new Map();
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
  install('navigator', { mediaDevices: { getUserMedia: (...args) => { requests++; return getUserMedia(...args); } } });
  install('window', {
    MediaRecorder: Recorder,
    AudioContext: options.signal === undefined ? undefined : AudioContext,
    matchMedia: () => mediaQuery,
    setInterval(callback) { const id = ++nextCallback; intervals.set(id, callback); return id; },
  });
  install('performance', { now: () => now });
  install('clearInterval', id => intervals.delete(id));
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
  const completions = [];
  editor = mountAudioRecorder(container, { onComplete: result => {
    completions.push(result);
    onComplete?.(result, editor);
  } });
  const root = container.children[0];
  return {
    editor, root, container, recorders, completions, players, previewUrls, revokedUrls,
    primary: root.querySelector('[data-audio-action="primary"]'),
    pause: root.querySelector('[data-audio-action="pause"]'),
    play: root.querySelector('.audio-recorder__play'),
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
  };
}

function capture() {
  let stopped = 0;
  return { stream: { getTracks: () => [{ stop() { stopped++; } }] }, stopped: () => stopped };
}

test('audio access is explicit and completed duration excludes time spent paused', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream);
  assert.equal(h.requests(), 0);
  h.primary.click();
  await Promise.resolve();
  assert.equal(h.requests(), 1);
  assert.equal(h.root.dataset.state, 'recording');
  h.setTime(2500);
  h.pause.click();
  assert.equal(h.root.dataset.state, 'paused');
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
  assert.equal(h.pause.textContent, 'Discard');
  h.primary.click();
  assert.equal(h.completions.length, 1);
  assert.equal(h.completions[0].duration, 4);
  assert.equal(h.completions[0].mimeType, 'audio/webm;codecs=opus');
  assert.ok(h.completions[0].blob.size > 0);
  assert.equal(mic.stopped(), 1);
  h.recorders[0].finish();
  h.primary.click();
  assert.equal(h.completions.length, 1);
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

test('the waveform preserves real amplitude history and moves it left without reshaping past samples', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream, undefined, { signal: 0 });
  h.primary.click();
  await Promise.resolve();
  for (let time = 50; time <= 400; time += 50) h.tick(time);
  h.renderFrame();
  const visible = () => h.root.bars.filter(bar => bar.attributes.opacity === '1');
  assert.ok(visible().length > 0);
  assert.ok(visible().every(bar => Number(bar.attributes.height) === 5), 'silence stays flat');
  h.setSignal(20);
  for (let time = 450; time <= 1600; time += 50) h.tick(time);
  h.renderFrame();
  const before = visible().map(bar => ({ ...bar.attributes }));
  assert.ok(before.some(bar => Number(bar.height) > 40), 'microphone energy creates the history');
  h.tick(1650);
  h.renderFrame();
  const after = visible().map(bar => ({ ...bar.attributes }));
  assert.equal(before.length, after.length);
  assert.ok(Number(after[0].x) < Number(before[0].x), 'history travels left');
  assert.equal(after[0].height, before[0].height, 'past amplitudes remain fixed');
  assert.ok(after.every(bar => Number(bar.x) < 160), 'recorded history stays left of the cursor');
  h.setSignal(0);
  for (let time = 1700; time <= 3000; time += 50) h.tick(time);
  h.renderFrame();
  assert.ok(Number(visible().at(-1).attributes.height) < 10, 'silence decays gently back to baseline');
  h.pause.click();
  const paused = h.root.bars.map(bar => ({ ...bar.attributes }));
  h.tick(8000);
  h.renderFrame();
  assert.deepEqual(h.root.bars.map(bar => bar.attributes), paused, 'pause freezes the recorded timeline');
  assert.equal(h.frames(), 0);
  h.editor.destroy();
  assert.equal(h.closedContexts(), 1);
});

test('reduced motion captures actual history while keeping the waveform still', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream, undefined, { signal: 18, reducedMotion: true });
  h.primary.click();
  await Promise.resolve();
  const initial = h.root.bars.map(bar => ({ ...bar.attributes }));
  for (let time = 50; time <= 1000; time += 50) h.tick(time);
  assert.equal(h.frames(), 0);
  assert.ok(h.reads() >= 20);
  assert.deepEqual(h.root.bars.map(bar => bar.attributes), initial);
  assert.equal(h.root.querySelector('.audio-recorder__time').textContent, '0:01');
  h.setReducedMotion(false);
  h.renderFrame();
  assert.ok(h.root.bars.some(bar => Number(bar.attributes.height) > 30), 'recorded history remains available');
});

test('a recording preview only plays on request and Discard releases it and resets capture', async t => {
  const mic = capture();
  const h = harness(t, async () => mic.stream, undefined, { signal: 18 });
  h.primary.click();
  await Promise.resolve();
  h.tick(1000);
  h.renderFrame();
  h.primary.click();
  h.recorders[0].finish();
  assert.equal(h.players[0].paused, true, 'recorded preview never autoplays');
  h.play.click();
  await Promise.resolve();
  assert.equal(h.players[0].paused, false);
  assert.equal(h.play.textContent, 'Pause');
  h.pause.click();
  assert.equal(h.root.dataset.state, 'idle');
  assert.equal(h.primary.textContent, 'Record audio');
  assert.equal(h.root.querySelector('.audio-recorder__time').textContent, '0:00');
  assert.ok(h.root.bars.every(bar => bar.attributes.opacity === '0'));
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

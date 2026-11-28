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
  }
  set innerHTML(value) {
    this.markup = value;
    this.nodes = new Map([
      '.audio-recorder__time', '.audio-recorder__error',
      '[data-audio-action="primary"]', '[data-audio-action="pause"]',
      '.audio-recorder__announcement',
    ].map(selector => [selector, new Element()]));
    this.bars = Array.from({ length: 48 }, () => new Element());
  }
  append(child) { this.children.push(child); child.parent = this; }
  remove() { this.parent.children = this.parent.children.filter(child => child !== this); }
  querySelector(selector) { return this.nodes.get(selector); }
  querySelectorAll() { return this.bars; }
  setAttribute(name, value) { this.attributes[name] = value; }
  click() { this.dispatchEvent(new Event('click')); }
}

function harness(t, getUserMedia, onComplete) {
  const original = new Map();
  const install = (key, value) => {
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  };
  const recorders = [];
  const mediaQuery = Object.assign(new EventTarget(), { matches: false });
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
  install('document', { createElement: () => new Element() });
  install('navigator', { mediaDevices: { getUserMedia: (...args) => { requests++; return getUserMedia(...args); } } });
  install('window', { MediaRecorder: Recorder, matchMedia: () => mediaQuery, setInterval: () => 0 });
  install('performance', { now: () => now });
  install('requestAnimationFrame', () => 1);
  install('cancelAnimationFrame', () => {});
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
    editor, root, container, recorders, completions,
    primary: root.querySelector('[data-audio-action="primary"]'),
    pause: root.querySelector('[data-audio-action="pause"]'),
    setTime(value) { now = value; },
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
  h.setTime(11000);
  h.recorders[0].finish();
  assert.equal(h.completions.length, 1);
  assert.equal(h.completions[0].duration, 4);
  assert.equal(h.completions[0].mimeType, 'audio/webm;codecs=opus');
  assert.ok(h.completions[0].blob.size > 0);
  assert.equal(mic.stopped(), 1);
  h.recorders[0].finish();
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

const BAR_COUNT = 48;
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];

/** A local-only microphone editor. Requesting access always follows a Record tap. */
export function mountAudioRecorder(container, { onComplete } = {}) {
  const root = document.createElement('div');
  root.className = 'audio-recorder';
  root.innerHTML = `
    <div class="audio-recorder__visual">
      <svg class="audio-recorder__waveform" viewBox="0 0 320 132" aria-hidden="true">
        ${Array.from({ length: BAR_COUNT }, (_, i) => `<rect x="${3.5 + i * 6.6}" y="64" width="3.5" height="4" rx="1.75"/>`).join('')}
      </svg>
      <p class="audio-recorder__time" role="timer" aria-live="off" aria-label="0 seconds">0:00</p>
    </div>
    <p class="audio-recorder__error" role="alert" hidden></p>
    <div class="audio-recorder__controls">
      <button class="audio-recorder__button audio-recorder__button--secondary" type="button" data-audio-action="pause" hidden>Pause</button>
      <button class="audio-recorder__button audio-recorder__button--primary" type="button" data-audio-action="primary">Record audio</button>
    </div>
    <span class="audio-recorder__announcement" role="status" aria-live="polite"></span>
  `;
  container.append(root);

  const bars = [...root.querySelectorAll('rect')];
  const timer = root.querySelector('.audio-recorder__time');
  const error = root.querySelector('.audio-recorder__error');
  const primary = root.querySelector('[data-audio-action="primary"]');
  const pause = root.querySelector('[data-audio-action="pause"]');
  const announcement = root.querySelector('.audio-recorder__announcement');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let state = 'idle';
  let destroyed = false;
  let attempt = 0;
  let stream = null;
  let recorder = null;
  let context = null;
  let source = null;
  let analyser = null;
  let samples = null;
  let chunks = [];
  let frame = 0;
  let interval = 0;
  let activeMilliseconds = 0;
  let segmentStarted = null;
  let completed = false;
  const heights = Array(BAR_COUNT).fill(4);

  function elapsed() {
    return activeMilliseconds + (segmentStarted === null ? 0 : performance.now() - segmentStarted);
  }

  function renderTime() {
    const seconds = Math.floor(elapsed() / 1000);
    timer.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    timer.setAttribute('aria-label', `${seconds} seconds`);
  }

  function endSegment() {
    if (segmentStarted !== null) {
      activeMilliseconds += performance.now() - segmentStarted;
      segmentStarted = null;
    }
    renderTime();
  }

  function setState(next, message = '') {
    if (destroyed) return;
    state = next;
    root.dataset.state = state;
    const recording = state === 'recording' || state === 'paused';
    pause.hidden = !recording;
    pause.textContent = state === 'paused' ? 'Resume' : 'Pause';
    primary.disabled = ['requesting', 'stopping', 'complete'].includes(state);
    primary.textContent = state === 'requesting' ? 'Connecting…'
      : state === 'stopping' ? 'Finishing…'
      : state === 'complete' ? 'Recorded'
      : recording ? 'Stop recording'
      : state === 'error' ? 'Try again' : 'Record audio';
    error.hidden = !message;
    error.textContent = message;
    announcement.textContent = state === 'recording' ? 'Recording' : state === 'paused' ? 'Recording paused' : '';
  }

  function stopAnimation() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearInterval(interval);
    interval = 0;
  }

  function drawBaseline() {
    for (let i = 0; i < bars.length; i++) {
      heights[i] = 4;
      bars[i].setAttribute('y', '64');
      bars[i].setAttribute('height', '4');
    }
  }

  function drawWaveform() {
    frame = 0;
    if (destroyed || state !== 'recording' || reducedMotion.matches || !analyser) return;
    analyser.getByteTimeDomainData(samples);
    const width = Math.floor(samples.length / BAR_COUNT);
    for (let i = 0; i < BAR_COUNT; i++) {
      let energy = 0;
      for (let j = 0; j < width; j++) {
        const amplitude = (samples[i * width + j] - 128) / 128;
        energy += amplitude * amplitude;
      }
      const target = Math.max(4, Math.min(116, Math.sqrt(energy / width) * 520));
      heights[i] = heights[i] * .62 + target * .38;
      bars[i].setAttribute('y', String(66 - heights[i] / 2));
      bars[i].setAttribute('height', String(heights[i]));
    }
    frame = requestAnimationFrame(drawWaveform);
  }

  function startAnimation() {
    stopAnimation();
    renderTime();
    interval = window.setInterval(renderTime, 200);
    if (reducedMotion.matches) drawBaseline();
    else frame = requestAnimationFrame(drawWaveform);
  }

  function releaseCapture() {
    stopAnimation();
    source?.disconnect();
    source = null;
    analyser = null;
    samples = null;
    if (context) {
      const closing = context;
      context = null;
      closing.close().catch(() => {});
    }
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      stream = null;
    }
  }

  function resetRecorder() {
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== 'inactive') {
        try { recorder.stop(); } catch { /* A device may already have ended capture. */ }
      }
      recorder = null;
    }
    releaseCapture();
    chunks = [];
  }

  function fail(message) {
    if (destroyed) return;
    endSegment();
    resetRecorder();
    drawBaseline();
    setState('error', message);
  }

  function permissionError(cause) {
    if (cause?.name === 'NotAllowedError' || cause?.name === 'SecurityError') return 'Allow microphone access, then try again.';
    if (cause?.name === 'NotFoundError') return 'No microphone found. Connect one and try again.';
    if (cause?.name === 'NotReadableError') return 'Your microphone is busy. Try again in a moment.';
    return 'Couldn’t start recording. Try again.';
  }

  function connectWaveform(capturedStream) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      context = new AudioContext();
      source = context.createMediaStreamSource(capturedStream);
      analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      samples = new Uint8Array(analyser.fftSize);
      source.connect(analyser);
      // Do not connect to the destination: the microphone must never play back.
      context.resume().catch(() => {});
    } catch {
      source?.disconnect();
      source = null;
      analyser = null;
      if (context) context.close().catch(() => {});
      context = null;
    }
  }

  async function start() {
    if (destroyed || !['idle', 'error'].includes(state)) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder !== 'function') {
      setState('error', 'Audio recording isn’t available in this browser.');
      return;
    }
    const currentAttempt = ++attempt;
    resetRecorder();
    activeMilliseconds = 0;
    segmentStarted = null;
    completed = false;
    renderTime();
    drawBaseline();
    setState('requesting');
    try {
      const capturedStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (destroyed || currentAttempt !== attempt) {
        capturedStream.getTracks().forEach(track => track.stop());
        return;
      }
      stream = capturedStream;
      const mimeType = MIME_TYPES.find(type => window.MediaRecorder.isTypeSupported?.(type));
      const currentRecorder = new window.MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorder = currentRecorder;
      currentRecorder.ondataavailable = event => {
        if (!destroyed && currentAttempt === attempt && event.data.size > 0) chunks.push(event.data);
      };
      currentRecorder.onerror = () => {
        if (!destroyed && currentAttempt === attempt) fail('Recording was interrupted. Try again.');
      };
      currentRecorder.onstop = () => {
        if (destroyed || currentAttempt !== attempt || completed || state === 'error') return;
        endSegment();
        releaseCapture();
        const type = currentRecorder.mimeType || chunks[0]?.type || 'audio/webm';
        const blob = new Blob(chunks, { type });
        if (blob.size === 0) {
          fail('No audio was captured. Try recording again.');
          return;
        }
        completed = true;
        const duration = activeMilliseconds / 1000;
        setState('complete');
        onComplete?.({ blob, duration, mimeType: type });
      };
      connectWaveform(stream);
      currentRecorder.start(250);
      segmentStarted = performance.now();
      setState('recording');
      startAnimation();
    } catch (cause) {
      if (!destroyed && currentAttempt === attempt) fail(permissionError(cause));
    }
  }

  function togglePause() {
    if (!recorder || destroyed) return;
    try {
      if (state === 'recording') {
        recorder.pause();
        endSegment();
        stopAnimation();
        setState('paused');
      } else if (state === 'paused') {
        recorder.resume();
        segmentStarted = performance.now();
        setState('recording');
        startAnimation();
      }
    } catch {
      fail('Recording was interrupted. Try again.');
    }
  }

  function stop() {
    if (!recorder || destroyed || !['recording', 'paused'].includes(state)) return;
    endSegment();
    stopAnimation();
    setState('stopping');
    try { recorder.stop(); } catch { fail('Couldn’t finish recording. Try again.'); }
  }

  function primaryAction() {
    if (state === 'recording' || state === 'paused') stop();
    else void start();
  }

  function motionChanged() {
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      drawBaseline();
    } else if (state === 'recording' && !frame) {
      frame = requestAnimationFrame(drawWaveform);
    }
  }

  primary.addEventListener('click', primaryAction);
  pause.addEventListener('click', togglePause);
  reducedMotion.addEventListener('change', motionChanged);
  setState('idle');

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      attempt++;
      resetRecorder();
      primary.removeEventListener('click', primaryAction);
      pause.removeEventListener('click', togglePause);
      reducedMotion.removeEventListener('change', motionChanged);
      root.remove();
    },
  };
}

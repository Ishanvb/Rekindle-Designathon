const HISTORY_BARS = 22;
const HISTORY_STEP = 8;
const HISTORY_BIN_MS = 250;
const SAMPLE_INTERVAL_MS = 50;
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
let recorderSequence = 0;

/** A local-only microphone editor. Requesting access always follows a Record tap. */
export function mountAudioRecorder(container, { onComplete } = {}) {
  const root = document.createElement('div');
  const gradientId = `audio-capsule-${++recorderSequence}`;
  root.className = 'audio-recorder';
  root.innerHTML = `
    <div class="audio-recorder__visual">
      <svg class="audio-recorder__waveform" viewBox="0 0 320 148" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="${gradientId}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0" stop-color="#ffac88"/>
            <stop offset=".25" stop-color="#ff7059"/>
            <stop offset=".65" stop-color="#f34d43"/>
            <stop offset="1" stop-color="#c32e31"/>
          </linearGradient>
        </defs>
        <path class="audio-recorder__baseline" d="M0 66H320"/>
        <svg class="audio-recorder__history" x="0" y="0" width="160" height="132" viewBox="0 0 160 132" overflow="hidden">
          ${Array.from({ length: HISTORY_BARS }, () => `<rect class="audio-recorder__capsule" x="0" y="63.5" width="5" height="5" rx="2.5" fill="url(#${gradientId})" opacity="0"/>`).join('')}
        </svg>
        <path class="audio-recorder__ruler" d="${Array.from({ length: 49 }, (_, index) => {
          const x = (index - 4) * 8;
          return `M${x} 139v${index % 4 === 0 ? 5 : 2}`;
        }).join('')}"/>
        <path class="audio-recorder__cursor" d="M160 12V128"/>
        <circle class="audio-recorder__head" cx="160" cy="10" r="3"/>
      </svg>
      <div class="audio-recorder__readout">
        <span class="audio-recorder__recorded" hidden>Recorded</span>
        <p class="audio-recorder__time" role="timer" aria-live="off" aria-label="0 seconds">0:00</p>
        <button class="audio-recorder__play" type="button" aria-label="Play recording" hidden>Play</button>
      </div>
    </div>
    <p class="audio-recorder__error" role="alert" hidden></p>
    <div class="audio-recorder__controls">
      <button class="audio-recorder__button audio-recorder__button--secondary" type="button" data-audio-action="pause" hidden>Pause</button>
      <button class="audio-recorder__button audio-recorder__button--primary" type="button" data-audio-action="primary">Record audio</button>
    </div>
    <span class="audio-recorder__announcement" role="status" aria-live="polite"></span>
  `;
  container.append(root);

  const bars = [...root.querySelectorAll('.audio-recorder__history rect')];
  const ruler = root.querySelector('.audio-recorder__ruler');
  const timer = root.querySelector('.audio-recorder__time');
  const recordedLabel = root.querySelector('.audio-recorder__recorded');
  const play = root.querySelector('.audio-recorder__play');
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
  let recordingResult = null;
  let playback = null;
  let playbackUrl = null;
  let playbackAttempt = 0;
  let history = [];
  let envelope = 0;
  let lastSampleAt = null;

  function elapsed() {
    return activeMilliseconds + (segmentStarted === null ? 0 : performance.now() - segmentStarted);
  }

  function renderTime() {
    const seconds = Math.floor(elapsed() / 1000);
    const value = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (timer.textContent !== value) {
      timer.textContent = value;
      timer.setAttribute('aria-label', `${seconds} seconds`);
    }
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
    const recorded = state === 'recorded';
    pause.hidden = !recording && !recorded;
    pause.textContent = recorded ? 'Discard' : state === 'paused' ? 'Resume' : 'Pause';
    recordedLabel.hidden = !recorded;
    play.hidden = !recorded;
    primary.disabled = ['requesting', 'stopping', 'complete'].includes(state);
    primary.textContent = state === 'requesting' ? 'Connecting…'
      : state === 'stopping' ? 'Finishing…'
      : state === 'complete' ? 'Recorded'
      : recorded ? 'Continue'
      : recording ? 'Stop recording'
      : state === 'error' ? 'Try again' : 'Record audio';
    error.hidden = !message;
    error.textContent = message;
    announcement.textContent = state === 'recording' ? 'Recording'
      : state === 'paused' ? 'Recording paused'
      : recorded ? 'Recording stopped. Review, discard, or continue.' : '';
  }

  function stopAnimation() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearInterval(interval);
    interval = 0;
  }

  function drawBaseline() {
    history = [];
    envelope = 0;
    lastSampleAt = null;
    for (const bar of bars) bar.setAttribute('opacity', '0');
    ruler.setAttribute('transform', 'translate(0 0)');
  }

  function sampleVoice() {
    if (destroyed || state !== 'recording') return;
    renderTime();
    if (!analyser) return;
    const time = elapsed();
    analyser.getByteTimeDomainData(samples);
    let energy = 0;
    for (const sample of samples) {
      const amplitude = (sample - 128) / 128;
      energy += amplitude * amplitude;
    }
    // A noise floor, soft compression, and slower release keep speech readable
    // without making every transient jump. These are real amplitude samples,
    // not frequency bars or a repeated decorative waveform.
    const rms = Math.sqrt(energy / samples.length);
    const target = Math.min(1, Math.sqrt(Math.max(0, rms - .008) / .22));
    const delta = lastSampleAt === null ? SAMPLE_INTERVAL_MS : Math.min(200, Math.max(0, time - lastSampleAt));
    const response = target > envelope ? 150 : 340;
    envelope += (target - envelope) * (1 - Math.exp(-delta / response));
    lastSampleAt = time;
    const index = Math.floor(time / HISTORY_BIN_MS);
    const bin = history[index] ?? { sum: 0, count: 0, level: 0 };
    bin.sum += envelope;
    bin.count++;
    bin.level = bin.sum / bin.count;
    history[index] = bin;
  }

  function renderHistory() {
    const position = elapsed() / HISTORY_BIN_MS;
    const latest = Math.floor(position);
    // A one-second repeating ruler moves beneath the fixed recording head.
    ruler.setAttribute('transform', `translate(${-((position * HISTORY_STEP) % 32)} 0)`);
    for (let i = 0; i < bars.length; i++) {
      const index = latest - (bars.length - 1 - i);
      const bin = history[index];
      bars[i].setAttribute('opacity', bin ? '1' : '0');
      if (!bin) continue;
      const height = 5 + bin.level * 91;
      bars[i].setAttribute('x', String(157.5 - (position - index) * HISTORY_STEP));
      bars[i].setAttribute('y', String(66 - height / 2));
      bars[i].setAttribute('height', String(height));
    }
  }

  function drawWaveform() {
    frame = 0;
    if (destroyed || state !== 'recording' || reducedMotion.matches) return;
    renderHistory();
    frame = requestAnimationFrame(drawWaveform);
  }

  function startAnimation() {
    stopAnimation();
    renderTime();
    sampleVoice();
    // Capture a modest 20 samples/sec even under reduced motion. Rendering is
    // independent, so the history moves smoothly without resampling every frame.
    interval = window.setInterval(sampleVoice, SAMPLE_INTERVAL_MS);
    if (!reducedMotion.matches) frame = requestAnimationFrame(drawWaveform);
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
    releasePreview();
    chunks = [];
  }

  function releasePreview() {
    playbackAttempt++;
    if (playback) {
      playback.onended = null;
      playback.onpause = null;
      playback.onerror = null;
      playback.pause();
      playback.removeAttribute('src');
      playback.load();
      playback = null;
    }
    if (playbackUrl) URL.revokeObjectURL(playbackUrl);
    playbackUrl = null;
    recordingResult = null;
    play.textContent = 'Play';
    play.setAttribute('aria-label', 'Play recording');
  }

  function showRecorded(result) {
    recordingResult = result;
    playbackUrl = URL.createObjectURL(result.blob);
    playback = document.createElement('audio');
    playback.src = playbackUrl;
    playback.preload = 'metadata';
    const resetPlay = () => {
      if (destroyed) return;
      play.textContent = 'Play';
      play.setAttribute('aria-label', 'Play recording');
    };
    playback.onended = resetPlay;
    playback.onpause = resetPlay;
    playback.onerror = () => {
      if (destroyed || state !== 'recorded') return;
      resetPlay();
      error.hidden = false;
      error.textContent = 'Couldn’t play this recording.';
    };
    setState('recorded');
  }

  async function togglePlayback() {
    if (state !== 'recorded' || !playback) return;
    const currentPlayer = playback;
    const currentAttempt = ++playbackAttempt;
    if (!currentPlayer.paused) { currentPlayer.pause(); return; }
    try {
      await currentPlayer.play();
      if (destroyed || currentPlayer !== playback || currentAttempt !== playbackAttempt || state !== 'recorded') return;
      error.hidden = true;
      play.textContent = 'Pause';
      play.setAttribute('aria-label', 'Pause recording playback');
    } catch {
      if (destroyed || currentPlayer !== playback || currentAttempt !== playbackAttempt || state !== 'recorded') return;
      error.hidden = false;
      error.textContent = 'Couldn’t play this recording. Try again.';
    }
  }

  function discard() {
    if (state !== 'recorded') return;
    resetRecorder();
    activeMilliseconds = 0;
    segmentStarted = null;
    completed = false;
    drawBaseline();
    renderTime();
    setState('idle');
    primary.focus({ preventScroll: true });
  }

  function continueRecording() {
    if (state !== 'recorded' || !recordingResult || completed) return;
    completed = true;
    const result = recordingResult;
    releasePreview();
    setState('complete');
    onComplete?.(result);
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
        if (destroyed || currentAttempt !== attempt || completed || recordingResult || state === 'error') return;
        endSegment();
        releaseCapture();
        const type = currentRecorder.mimeType || chunks[0]?.type || 'audio/webm';
        const blob = new Blob(chunks, { type });
        if (blob.size === 0) {
          fail('No audio was captured. Try recording again.');
          return;
        }
        const duration = activeMilliseconds / 1000;
        showRecorded({ blob, duration, mimeType: type });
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
    if (state === 'recorded') { discard(); return; }
    if (!recorder || destroyed) return;
    try {
      if (state === 'recording') {
        recorder.pause();
        sampleVoice();
        endSegment();
        if (!reducedMotion.matches) renderHistory();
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
    if (!reducedMotion.matches) renderHistory();
    stopAnimation();
    setState('stopping');
    try {
      recorder.stop();
      // Stop capture immediately. Final buffered data arrives in the stop event,
      // while the local preview no longer holds the microphone open.
      releaseCapture();
    } catch { fail('Couldn’t finish recording. Try again.'); }
  }

  function primaryAction() {
    if (state === 'recording' || state === 'paused') stop();
    else if (state === 'recorded') continueRecording();
    else void start();
  }

  function motionChanged() {
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (state === 'recording' && !frame) {
      frame = requestAnimationFrame(drawWaveform);
    }
  }

  primary.addEventListener('click', primaryAction);
  pause.addEventListener('click', togglePause);
  play.addEventListener('click', togglePlayback);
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
      play.removeEventListener('click', togglePlayback);
      reducedMotion.removeEventListener('change', motionChanged);
      root.remove();
    },
  };
}

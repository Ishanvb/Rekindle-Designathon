// Voice memo recorder: a dot-grid level meter (silence at the bottom row, louder
// speech lights taller columns), a timer, a live transcript that rolls up and
// fades beneath the timer, and [cancel] [Stop listening] [pause] controls.

export const GRID_COLUMNS = 34;
export const GRID_ROWS = 15;  // odd, so there is a true centre row for the baseline
export const HALF_ROWS = (GRID_ROWS - 1) / 2;
const COLUMN_MS = 160;          // one column of history per 160 ms (~5.4 s across)
const SAMPLE_INTERVAL_MS = 50;
const FLOOR_DB = -58;           // quietest floor; the live floor adapts upward to room noise
const NOISE_MARGIN_DB = 8;      // sound must clear the room's hum by this much to rise
const MAX_NOISE_DB = -36;       // never treat anything louder than this as background
const CEILING_DB = -12;         // at or above this, the column is full
export const BACKGROUND_DOT = 'rgba(255,255,255,.055)';
const BORDER_DOT = 'rgb(206,206,212)';
const HALO_DOT = 'rgb(170,170,178)';
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];

/** Root-mean-square amplitude → 0…1 meter level on a decibel scale. */
export function levelFromRms(rms, floorDb = FLOOR_DB) {
  if (!(rms > 0)) return 0;
  const db = 20 * Math.log10(rms);
  return Math.max(0, Math.min(1, (db - floorDb) / (CEILING_DB - floorDb)));
}

/**
 * Tracks the room's background level: drops at once to anything quieter, creeps up
 * slowly, so steady hum or fan noise settles onto the baseline instead of lifting it.
 */
export function trackNoise(noiseDb, rms) {
  const db = rms > 0 ? 20 * Math.log10(rms) : FLOOR_DB;
  const next = db < noiseDb ? db : noiseDb + (db - noiseDb) * .004;
  return Math.max(FLOOR_DB, Math.min(MAX_NOISE_DB, next));
}

/** Rows a column reaches above (and, mirrored, below) the centre baseline for a 0…1
    level. Silence is 0: just the baseline. Rounding down keeps faint noise flat. */
export function liftRows(level, half = HALF_ROWS) {
  return Math.max(0, Math.min(half, Math.floor(level * (half + .999))));
}

/** Stable pseudo-random 0…1 per dot, so a dot keeps its own twinkle as it scrolls. */
function hash(column, row) {
  const value = Math.sin(column * 12.9898 + row * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

const BLINK_WINDOW_MS = 2400;  // each dot gets one fresh chance to blink per window…
const BLINK_CHANCE = .07;       // …and only a few take it, so most border dots stay steady
const BLINK_MS = 520;

/**
 * 0…1 dip for a dot's occasional single blink. Every window re-rolls whether (and
 * when) a dot blinks, using the window number in the hash, so blinks land at random
 * and a dot never settles into a repeating rhythm.
 */
export function blinkAmount(column, row, time) {
  const offset = hash(row, column) * BLINK_WINDOW_MS; // dots don't share window edges
  const shifted = time + offset;
  const epoch = Math.floor(shifted / BLINK_WINDOW_MS);
  if (hash(column + epoch * 7.31, row - epoch * 3.17) >= BLINK_CHANCE) return 0;
  const start = hash(epoch * 1.7 + row, column * .37 - epoch) * (BLINK_WINDOW_MS - BLINK_MS);
  const elapsedInBlink = shifted - epoch * BLINK_WINDOW_MS - start;
  if (elapsedInBlink < 0 || elapsedInBlink > BLINK_MS) return 0;
  return Math.sin(Math.PI * elapsedInBlink / BLINK_MS);
}

const ICON_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M8 5.5v13l10.5-6.5z"/></svg>';

/** A local microphone editor. Requesting access always follows a Record tap. */
export function mountAudioRecorder(container, { onComplete } = {}) {
  const root = document.createElement('div');
  root.className = 'audio-recorder';
  root.innerHTML = `
    <div class="audio-recorder__visual">
      <canvas class="audio-recorder__grid" aria-hidden="true"></canvas>
      <div class="audio-recorder__readout">
        <span class="audio-recorder__recorded" hidden>Recorded</span>
        <p class="audio-recorder__time" role="timer" aria-live="off" aria-label="0 seconds">0:00</p>
      </div>
      <div class="audio-recorder__transcript" aria-label="Live transcript">
        <p class="audio-recorder__words" aria-live="polite"></p>
      </div>
    </div>
    <p class="audio-recorder__error" role="alert" hidden></p>
    <div class="audio-recorder__controls">
      <button class="audio-recorder__round" type="button" data-audio-action="cancel" aria-label="Cancel recording" tabindex="-1">${ICON_CLOSE}</button>
      <span class="audio-recorder__aura" aria-hidden="true"><i></i><i></i><i></i></span>
      <button class="audio-recorder__button audio-recorder__button--primary" type="button" data-audio-action="primary">Record audio</button>
      <button class="audio-recorder__round" type="button" data-audio-action="pause" aria-label="Pause recording" tabindex="-1">${ICON_PAUSE}</button>
    </div>
    <span class="audio-recorder__announcement" role="status" aria-live="polite"></span>
  `;
  container.append(root);

  const canvas = root.querySelector('.audio-recorder__grid');
  const gridContext = canvas.getContext?.('2d');
  let gridWidth = canvas.clientWidth, gridHeight = canvas.clientHeight;
  const timer = root.querySelector('.audio-recorder__time');
  const recordedLabel = root.querySelector('.audio-recorder__recorded');
  const transcriptBox = root.querySelector('.audio-recorder__transcript');
  const wordsEl = root.querySelector('.audio-recorder__words');
  const visual = root.querySelector('.audio-recorder__visual');
  const gridEl = canvas;
  const readout = root.querySelector('.audio-recorder__readout');
  const error = root.querySelector('.audio-recorder__error');
  const primary = root.querySelector('[data-audio-action="primary"]');
  const cancel = root.querySelector('[data-audio-action="cancel"]');
  const pause = root.querySelector('[data-audio-action="pause"]');
  const announcement = root.querySelector('.audio-recorder__announcement');
  const auraBlobs = [...(root.querySelectorAll?.('.audio-recorder__aura i') ?? [])];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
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
  let twinkleClock = 0;
  let noiseDb = FLOOR_DB;
  let timerValue = '';
  let voiceLevel = 0;
  let auraLevel = 0;
  let recognition = null;
  let recognitionBlocked = false;
  let restartTimer = 0;
  // Append-only transcript: once a word is shown it stays as first heard (this is an
  // aesthetic surface, not a corrected record); later words are simply added on.
  let words = [];        // { text, final }

  function elapsed() {
    return activeMilliseconds + (segmentStarted === null ? 0 : performance.now() - segmentStarted);
  }

  function renderTime() {
    const seconds = Math.floor(elapsed() / 1000);
    const value = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (timerValue === value) return;
    const previous = timerValue;
    timerValue = value;
    timer.setAttribute('aria-label', `${seconds} seconds`);
    rollDigits(previous, value);
  }

  /**
   * Odometer timer: each character sits in its own window. When a digit changes,
   * the old one slides up and out of the window and the new one rises in from below.
   */
  function rollDigits(previous, value) {
    if (typeof timer.replaceChildren !== 'function') { timer.textContent = value; return; }
    const slots = [...timer.children];
    if (!previous || previous.length !== value.length || slots.length !== value.length || reducedMotion.matches) {
      timer.replaceChildren(...[...value].map(character => {
        const slot = document.createElement('span');
        slot.className = 'audio-recorder__slot';
        const digit = document.createElement('span');
        digit.className = 'audio-recorder__digit';
        digit.textContent = character;
        slot.append(digit);
        return slot;
      }));
      return;
    }
    [...value].forEach((character, i) => {
      if (previous[i] === character) return;
      const slot = slots[i];
      for (const leaving of slot.querySelectorAll('.is-leaving')) leaving.remove(); // fast ticks: drop stale exits
      const current = slot.lastElementChild;
      const next = document.createElement('span');
      next.className = 'audio-recorder__digit is-entering';
      next.textContent = character;
      if (current) {
        current.classList.remove('is-entering');
        current.classList.add('is-leaving');
        current.addEventListener('animationend', () => current.remove(), { once: true });
      }
      slot.append(next);
    });
  }

  function endSegment() {
    if (segmentStarted !== null) {
      activeMilliseconds += performance.now() - segmentStarted;
      segmentStarted = null;
    }
    renderTime();
  }

  function setRound(button, { label, icon, enabled }) {
    button.setAttribute('aria-label', label);
    if (button.dataset.icon !== icon) {
      button.innerHTML = icon === 'play' ? ICON_PLAY : icon === 'pause' ? ICON_PAUSE : ICON_CLOSE;
      button.dataset.icon = icon;
    }
    button.disabled = !enabled;
    button.tabIndex = enabled ? 0 : -1;
  }

  function setState(next, message = '') {
    if (destroyed) return;
    state = next;
    root.dataset.state = state;
    const recording = state === 'recording' || state === 'paused';
    const recorded = state === 'recorded';
    // The side buttons exist only while there is something to cancel or pause.
    root.dataset.controls = recording || recorded || state === 'stopping' ? 'split' : 'single';
    setRound(cancel, { label: recorded ? 'Discard recording' : 'Cancel recording', icon: 'close', enabled: recording || recorded });
    setRound(pause, recorded
      ? { label: playback && !playback.paused ? 'Pause playback' : 'Play recording', icon: playback && !playback.paused ? 'pause' : 'play', enabled: true }
      : { label: state === 'paused' ? 'Resume recording' : 'Pause recording', icon: state === 'paused' ? 'play' : 'pause', enabled: recording });
    recordedLabel.hidden = !recorded;
    primary.disabled = ['requesting', 'stopping', 'complete'].includes(state);
    primary.textContent = state === 'requesting' ? 'Connecting…'
      : state === 'stopping' ? 'Finishing…'
      : state === 'complete' ? 'Recorded'
      : recorded ? 'Continue'
      : recording ? 'Stop listening'
      : state === 'error' ? 'Try again' : 'Record audio';
    error.hidden = !message;
    error.textContent = message;
    announcement.textContent = state === 'recording' ? 'Recording'
      : state === 'paused' ? 'Recording paused'
      : recorded ? 'Recording stopped. Play, discard, or continue.' : '';
    if (state !== 'recording') setVoice(0);
    renderGrid();
  }

  // ── Transcript ────────────────────────────────────────────────────────────
  /**
   * Words appear one at a time: grey while still being recognised, then, once the
   * recogniser settles a sentence, they fill to white left to right (staggered).
   */
  function renderTranscript() {
    const tokens = words;
    if (typeof wordsEl.replaceChildren !== 'function') { // minimal DOMs (tests): plain text
      wordsEl.textContent = tokens.map(token => token.text).join(' ');
      sizeTranscript();
      return;
    }
    const spans = [...wordsEl.children];
    let filling = 0;
    tokens.forEach((token, i) => {
      let span = spans[i];
      if (!span) {
        span = document.createElement('span');
        span.className = 'audio-recorder__word is-new';
        span.addEventListener('animationend', () => span.classList.remove('is-new'), { once: true });
        wordsEl.append(span);
      }
      const text = `${token.text} `;
      if (span.textContent !== text) span.textContent = text;
      const wasFinal = span.classList.contains('is-final');
      if (token.final && !wasFinal) {
        span.style.transitionDelay = `${filling++ * 55}ms`; // left → right sweep
        span.classList.add('is-final');
      } else if (!token.final && wasFinal) {
        span.classList.remove('is-final');
        span.style.transitionDelay = '0ms';
      }
    });
    for (const extra of spans.slice(tokens.length)) extra.remove();
    sizeTranscript();
  }

  /**
   * The transcript starts at zero height and grows smoothly with its text (CSS
   * transitions the height), easing the graph and timer upwards. Once the graph is
   * near the top it stops growing; older lines then roll up and fade under the timer.
   */
  function sizeTranscript() {
    if (!transcriptBox.style || typeof wordsEl.scrollHeight !== 'number') return;
    const content = wordsEl.textContent.trim() ? wordsEl.scrollHeight : 0;
    const used = (gridEl.offsetHeight || 0) + (readout.offsetHeight || 0) + 26;
    const room = Math.max(40, (visual.clientHeight || 0) - used);
    const height = Math.min(content, room);
    transcriptBox.style.height = `${height}px`;
    // Text is pinned to the top while the area grows, so a new line is revealed from
    // below instead of shoving the others up. Once full, the text rolls up by the
    // overflow with the same easing as the height, so nothing ever snaps.
    wordsEl.style.transform = `translateY(${-Math.max(0, content - height)}px)`;
    transcriptBox.classList.toggle('is-full', content > room + 1);
  }

  function clearTranscript() {
    words = [];
    renderTranscript();
  }

  function transcript() {
    return words.map(word => word.text).join(' ');
  }

  function startRecognition() {
    if (!SpeechRecognition || recognitionBlocked || destroyed || state !== 'recording' || recognition) return;
    const current = new SpeechRecognition();
    recognition = current;
    current.continuous = true;
    current.interimResults = true;
    current.lang = navigator.language || 'en-US';
    // Per phrase slot: the indices in `words` that slot has contributed so far.
    const slots = new Map();
    current.onresult = event => {
      if (current !== recognition || destroyed) return;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const heard = (event.results[i][0]?.transcript || '').trim().split(/\s+/).filter(Boolean);
        let owned = slots.get(i) || [];
        // A slot whose phrase already finished, now reused, is a fresh phrase.
        if (owned.done && !(event.results[i].isFinal && heard.length === owned.length)) owned = [];
        // Only ever add: new words go on the end; words already shown are never rewritten.
        for (const text of heard.slice(owned.length)) {
          owned.push(words.length);
          words.push({ text, final: false });
        }
        slots.set(i, owned);
        if (event.results[i].isFinal) {
          for (const index of owned) words[index].final = true;
          owned.done = true;
        }
      }
      renderTranscript();
    };
    current.onerror = event => {
      // Permission or service refusals are final: recording carries on without words.
      if (['not-allowed', 'service-not-allowed', 'language-not-supported'].includes(event.error)) recognitionBlocked = true;
    };
    current.onend = () => {
      if (current !== recognition) return;
      recognition = null;
      for (const word of words) word.final = true; // a finished session settles its words
      renderTranscript();
      // Browsers end recognition after a silence; keep listening while recording.
      if (!destroyed && state === 'recording' && !recognitionBlocked) {
        clearTimeout(restartTimer);
        restartTimer = setTimeout(startRecognition, 200);
      }
    };
    try { current.start(); } catch { recognition = null; }
  }

  function stopRecognition({ discard = false } = {}) {
    clearTimeout(restartTimer);
    restartTimer = 0;
    const current = recognition;
    if (!current) return;
    if (discard) {
      recognition = null;
      current.onresult = null;
      current.onend = null;
      try { current.abort(); } catch { /* already ended */ }
    } else {
      try { current.stop(); } catch { recognition = null; } // final words still arrive via onresult/onend
    }
  }

  // ── Level meter ───────────────────────────────────────────────────────────
  function stopAnimation() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearInterval(interval);
    interval = 0;
  }

  function resetMeter() {
    history = [];
    envelope = 0;
    noiseDb = FLOOR_DB;
    lastSampleAt = null;
    renderGrid();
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
    const rms = Math.sqrt(energy / samples.length);
    noiseDb = trackNoise(noiseDb, rms);
    const target = levelFromRms(rms, noiseDb + NOISE_MARGIN_DB);
    const delta = lastSampleAt === null ? SAMPLE_INTERVAL_MS : Math.min(200, Math.max(0, time - lastSampleAt));
    const response = target > envelope ? 60 : 220; // quick attack, gentler release
    envelope += (target - envelope) * (1 - Math.exp(-delta / response));
    lastSampleAt = time;
    const index = Math.floor(time / COLUMN_MS);
    const column = history[index] ?? { peak: 0 };
    column.peak = Math.max(column.peak, envelope);
    history[index] = column;
    setVoice(envelope);
  }

  /** Drives the glow that radiates around Stop listening as you speak. */
  function setVoice(level) {
    voiceLevel = level;
    root.style?.setProperty('--voice', level.toFixed(3));
    if (level === 0 && state !== 'recording') {
      auraLevel = 0;
      for (const blob of auraBlobs) blob.style.opacity = '0';
    }
  }

  /** Lit height per history column, keyed by absolute column index. */
  /** Rows above/below the baseline per history column; -1 where no column exists yet. */
  function columnHeight(index, latest) {
    if (index < 0 || index > latest) return -1;
    return liftRows(history[index]?.peak ?? 0);
  }

  function renderGrid() {
    const context2d = gridContext;
    if (!context2d) return;
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    const width = gridWidth;
    const height = gridHeight;
    if (!width || !height) return;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    context2d.setTransform(ratio, 0, 0, ratio, 0, 0);
    context2d.clearRect(0, 0, width, height);
    const pitchX = width / GRID_COLUMNS;
    const pitchY = height / GRID_ROWS;
    const radius = Math.max(1.3, Math.min(pitchX, pitchY) * .3);
    const active = ['recording', 'paused', 'stopping', 'recorded'].includes(state);
    const still = reducedMotion.matches;
    // The newest column is born at the centre and the whole lattice glides left
    // continuously; the right half stays empty, like the earlier voice-memo head.
    const position = active ? elapsed() / COLUMN_MS : 0;
    const latest = Math.floor(position);
    const phase = still ? 0 : position - latest;
    const center = width / 2;
    const twinkling = state === 'recording' && !still;
    const clock = twinkling ? performance.now() : twinkleClock;
    if (twinkling) twinkleClock = clock;
    const core = state === 'paused' ? 'rgba(255,255,255,.55)' : '#fff';
    const span = Math.ceil(GRID_COLUMNS / 2) + 1;
    for (let k = -span; k <= span; k++) {
      const x = center + (k - phase) * pitchX;
      if (x < -pitchX || x > width + pitchX) continue;
      // Soft fade where history leaves the left edge.
      const edgeFade = Math.max(0, Math.min(1, x / (pitchX * 3)));
      const index = latest + k;
      const h = active ? columnHeight(index, latest) : -1;
      const left = active ? columnHeight(index - 1, latest) : -1;
      const right = active ? columnHeight(index + 1, latest) : -1;
      // Mirrored like Voice Memos: the baseline is the centre row and each column
      // reaches the same distance up and down from it.
      for (let r = 0; r < GRID_ROWS; r++) {
        const y = height - pitchY * (r + .5);
        const offset = r - HALF_ROWS;     // + above the baseline, − below
        const d = Math.abs(offset);
        const blinkRow = offset + 100;    // up and down mirror the shape, but blink independently
        let fill = BACKGROUND_DOT;
        let size = radius;
        let alpha = edgeFade;
        if (d <= h) {
          // Border dots (each column's tips, and any side exposed to a shorter
          // neighbour) are smaller and light grey; now and then one blinks out and back.
          const border = d >= 2 && (d === h || d > left || d > right);
          if (border) {
            fill = BORDER_DOT;
            size = radius * .74;
            alpha *= 1 - .85 * blinkAmount(index, blinkRow, clock);
          } else fill = core;
        } else if (d === h + 1 && h > 0) {
          // Now and then a faint, tiny fleck flickers just beyond each tip.
          fill = HALO_DOT;
          size = radius * .55;
          alpha *= .6 * blinkAmount(index, blinkRow + 40, clock);
        }
        if (alpha <= .02) continue;
        context2d.globalAlpha = alpha;
        context2d.fillStyle = fill;
        context2d.beginPath();
        context2d.arc(x, y, size, 0, Math.PI * 2);
        context2d.fill();
      }
    }
    context2d.globalAlpha = 1;
  }

  function drawLoop() {
    frame = 0;
    if (destroyed || state !== 'recording' || reducedMotion.matches) return;
    renderGrid();
    renderAura();
    frame = requestAnimationFrame(drawLoop);
  }

  /**
   * Three soft, blurred red lobes behind Stop listening. They breathe with your
   * voice and drift slightly out of step, so the glow is gently uneven, never a ring.
   */
  function renderAura() {
    auraLevel += (voiceLevel - auraLevel) * .12; // per-frame easing keeps it smooth
    const t = performance.now() / 1000;
    auraBlobs.forEach((blob, i) => {
      const wobble = Math.sin(t * (1.3 + i * .37) + i * 2.1);
      const sway = Math.sin(t * (.9 + i * .23) + i * 4.2);
      const sx = .96 + auraLevel * (.1 + .03 * wobble);
      const sy = .9 + auraLevel * (.45 + .12 * sway);
      const x = (2 + auraLevel * 8) * Math.sin(t * (.7 + i * .31) + i);
      const y = (1 + auraLevel * 3) * wobble;
      blob.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      // Always gently present while recording; brighter as you speak.
      blob.style.opacity = ((.32 + auraLevel * .68) * (.8 - i * .18)).toFixed(3);
    });
  }

  function startAnimation() {
    stopAnimation();
    renderTime();
    sampleVoice();
    // Sampling continues under reduced motion; the grid then redraws once per sample instead of per frame.
    interval = window.setInterval(() => { sampleVoice(); if (reducedMotion.matches) renderGrid(); }, SAMPLE_INTERVAL_MS);
    if (!reducedMotion.matches) frame = requestAnimationFrame(drawLoop);
  }

  // ── Capture lifecycle ─────────────────────────────────────────────────────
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
    stopRecognition({ discard: true });
    releaseCapture();
    releasePreview();
    chunks = [];
  }

  function releasePreview() {
    playbackAttempt++;
    if (playback) {
      playback.onended = null;
      playback.onpause = null;
      playback.onplay = null;
      playback.onerror = null;
      playback.pause();
      playback.removeAttribute('src');
      playback.load();
      playback = null;
    }
    if (playbackUrl) URL.revokeObjectURL(playbackUrl);
    playbackUrl = null;
    recordingResult = null;
  }

  function showRecorded(result) {
    recordingResult = result;
    playbackUrl = URL.createObjectURL(result.blob);
    playback = document.createElement('audio');
    playback.src = playbackUrl;
    playback.preload = 'metadata';
    const refresh = () => { if (!destroyed && state === 'recorded') setState('recorded'); };
    playback.onended = refresh;
    playback.onpause = refresh;
    playback.onplay = refresh;
    playback.onerror = () => {
      if (destroyed || state !== 'recorded') return;
      setState('recorded', 'Couldn’t play this recording.');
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
      setState('recorded');
    } catch {
      if (destroyed || currentPlayer !== playback || currentAttempt !== playbackAttempt || state !== 'recorded') return;
      setState('recorded', 'Couldn’t play this recording. Try again.');
    }
  }

  /** X: throw the take away (while recording, paused, or reviewing) and start fresh. */
  function cancelRecording() {
    if (!['recording', 'paused', 'recorded'].includes(state)) return;
    const wasRecording = state !== 'recorded';
    attempt++; // late recorder events from this take are ignored
    resetRecorder();
    activeMilliseconds = 0;
    segmentStarted = null;
    completed = false;
    clearTranscript();
    setState('idle');
    resetMeter();
    renderTime();
    announcement.textContent = wasRecording ? 'Recording cancelled' : 'Recording discarded';
    primary.focus({ preventScroll: true });
  }

  function continueRecording() {
    if (state !== 'recorded' || !recordingResult || completed) return;
    completed = true;
    const result = { ...recordingResult, transcript: transcript() };
    stopRecognition({ discard: true });
    releasePreview();
    setState('complete');
    onComplete?.(result);
  }

  function fail(message) {
    if (destroyed) return;
    endSegment();
    resetRecorder();
    resetMeter();
    setState('error', message);
  }

  function permissionError(cause) {
    if (cause?.name === 'NotAllowedError' || cause?.name === 'SecurityError') return 'Allow microphone access, then try again.';
    if (cause?.name === 'NotFoundError') return 'No microphone found. Connect one and try again.';
    if (cause?.name === 'NotReadableError') return 'Your microphone is busy. Try again in a moment.';
    return 'Couldn’t start recording. Try again.';
  }

  function connectMeter(capturedStream) {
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
    clearTranscript();
    renderTime();
    resetMeter();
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
        showRecorded({ blob, duration: activeMilliseconds / 1000, mimeType: type });
      };
      connectMeter(stream);
      currentRecorder.start(250);
      segmentStarted = performance.now();
      setState('recording');
      startAnimation();
      startRecognition();
    } catch (cause) {
      if (!destroyed && currentAttempt === attempt) fail(permissionError(cause));
    }
  }

  function togglePause() {
    if (state === 'recorded') { void togglePlayback(); return; }
    if (!recorder || destroyed) return;
    try {
      if (state === 'recording') {
        recorder.pause();
        sampleVoice();
        endSegment();
        stopAnimation();
        stopRecognition();
        setState('paused');
      } else if (state === 'paused') {
        recorder.resume();
        segmentStarted = performance.now();
        setState('recording');
        startAnimation();
        startRecognition();
      }
    } catch {
      fail('Recording was interrupted. Try again.');
    }
  }

  function stop() {
    if (!recorder || destroyed || !['recording', 'paused'].includes(state)) return;
    endSegment();
    stopAnimation();
    stopRecognition(); // let the last words settle into the transcript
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
      frame = requestAnimationFrame(drawLoop);
    }
  }

  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    gridWidth = canvas.clientWidth; gridHeight = canvas.clientHeight;
    renderGrid(); sizeTranscript();
  }) : null;
  resizeObserver?.observe(canvas);
  if (visual) resizeObserver?.observe(visual);
  primary.addEventListener('click', primaryAction);
  cancel.addEventListener('click', cancelRecording);
  pause.addEventListener('click', togglePause);
  reducedMotion.addEventListener('change', motionChanged);
  setState('idle');

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      attempt++;
      resetRecorder();
      resizeObserver?.disconnect();
      primary.removeEventListener('click', primaryAction);
      cancel.removeEventListener('click', cancelRecording);
      pause.removeEventListener('click', togglePause);
      reducedMotion.removeEventListener('change', motionChanged);
      root.remove();
    },
  };
}
